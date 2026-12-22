// Kết nối giữa các máy. Hai đường chạy song song:
//  1. Trực tiếp máy-tới-máy (WebRTC, thư viện Trystero tự tìm nhau qua mạng Nostr công cộng).
//  2. Dự phòng qua trạm MQTT công cộng, dùng khi mạng chặn đường 1. Nội dung được mã hóa bằng mã phòng.
import { joinRoom, getRelaySockets, defaultRelayUrls } from 'trystero'
import { Mqtt, te, td } from './mqtt.js'

const local = ['localhost', '127.0.0.1'].includes(location.hostname)
const q = new URLSearchParams(location.search)
const opt = k => (local ? q.get(k) : null) // tham số thử nghiệm chỉ có tác dụng trên máy lập trình
export const BROKERS = opt('mqtt') ? opt('mqtt').split(',') : ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt', 'wss://mqtt.eclipseprojects.io:443/mqtt', 'wss://test.mosquitto.org:8081/mqtt']
// Mọi máy dùng chung một danh sách cố định để chắc chắn gặp nhau
const NOSTR = opt('nostr') ? opt('nostr').split(',') : [...new Set(['wss://nos.lol', 'wss://relay.damus.io', ...defaultRelayUrls.slice(0, 6)])]
const P2P = opt('p2p') !== '0', RELAY = opt('relay') !== '0'
const APP = 'nup-tron-tim-van-phong/v2'

const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('')

export class Net {
  constructor(code, id, on) {
    Object.assign(this, { code, id, on, peers: new Map(), byPeer: new Map(), relays: [], closed: false, n: 0 })
    if (P2P) this.p2p()
    if (RELAY) this.relay()
  }
  peer(id) { let p = this.peers.get(id); if (!p) this.peers.set(id, (p = { id, p2p: null, relay: null, seen: 0 })); return p }
  p2p() {
    try {
      const relayConfig = { warnOnRelayFailure: false, urls: NOSTR }
      this.room = joinRoom({ appId: APP, identity: 'none', relayConfig, ...(local ? { rtcConfig: { iceServers: [] } } : {}) }, this.code)
      this.act = this.room.makeAction('m')
      this.act.onMessage((m, c) => {
        if (!m || typeof m.i !== 'string' || m.i === this.id) return
        const p = this.peer(m.i)
        if (p.p2p !== c.peerId) { p.p2p = c.peerId; this.byPeer.set(c.peerId, m.i); this.on.path && this.on.path(m.i) }
        p.seen = performance.now()
        this.on.msg(m.i, m.d)
      })
      this.room.onPeerJoin(({ peerId }) => { this.raw(peerId, { k: 'id' }); this.on.hello && this.on.hello(d => this.raw(peerId, d)) }, { replay: true })
      this.room.onPeerLeave(({ peerId }) => {
        const id = this.byPeer.get(peerId)
        this.byPeer.delete(peerId)
        if (id) { const p = this.peer(id); if (p.p2p === peerId) { p.p2p = null; this.on.lost && this.on.lost(id) } }
      })
      this.room.onError(e => { this.err = e.code })
    } catch (e) { this.err = String(e && e.message) }
  }
  raw(peerId, d) { this.act.send({ i: this.id, d }, { target: peerId }).catch(() => {}) }
  async relay() {
    const k = await crypto.subtle.digest('SHA-256', te.encode('nup|key|' + this.code))
    this.key = await crypto.subtle.importKey('raw', k, 'AES-GCM', false, ['encrypt', 'decrypt'])
    const topic = 'nup2/' + hex(await crypto.subtle.digest('SHA-256', te.encode('nup|topic|' + this.code))).slice(0, 28)
    if (this.closed) return
    this.relays = BROKERS.map(u => new Mqtt(u, topic, (b, m) => this.relayIn(b, m), m => { if (m.up) this.on.hello && this.on.hello(d => this.pub([m], '*', d)) }))
  }
  async pub(list, to, d) {
    if (!this.key) return
    const iv = crypto.getRandomValues(new Uint8Array(12))
    const c = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, this.key, te.encode(JSON.stringify({ i: this.id, t: to, n: ++this.n, d }))))
    const out = new Uint8Array(12 + c.length); out.set(iv); out.set(c, 12)
    for (const m of list) m.pub(out)
  }
  async relayIn(b, m) {
    let o
    try { o = JSON.parse(td.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.slice(0, 12) }, this.key, b.slice(12)))) } catch { return }
    if (this.closed || o.i === this.id || (o.t !== '*' && o.t !== this.id)) return
    const p = this.peer(o.i)
    if (p.p2p) return
    if (o.n <= p.rn && p.rn - o.n < 500) return // bản sao từ trạm khác hoặc gói cũ
    p.rn = o.n
    if (p.relay !== m) { p.relay = m; this.on.path && this.on.path(o.i) }
    p.seen = performance.now()
    this.on.msg(o.i, o.d)
  }
  // Gửi cho một người. Có đường trực tiếp thì đi đường trực tiếp
  send(id, d) {
    const p = this.peers.get(id)
    if (!p) return
    if (p.p2p) this.raw(p.p2p, d)
    else if (p.relay) this.pub([p.relay], id, d)
  }
  // Gửi cho nhiều người. Gói vị trí (lossy) được giảm nhịp khi đi đường dự phòng
  cast(d, ids, lossy) {
    const direct = [], via = new Set()
    for (const id of ids) { const p = this.peers.get(id); if (!p) continue; if (p.p2p) direct.push(p.p2p); else if (p.relay) via.add(p.relay) }
    if (direct.length) this.act.send({ i: this.id, d }, { target: direct }).catch(() => {})
    if (via.size && !(lossy && (this.sk = !this.sk))) this.pub([...via], '*', d)
  }
  // Gọi to cho tất cả, kể cả người chưa biết mặt
  shout(d) {
    if (this.act) for (const pid of Object.keys(this.room.getPeers())) this.raw(pid, d)
    this.pub(this.relays.filter(m => m.up), '*', d)
  }
  pathOf(id) { const p = this.peers.get(id); return !p ? '' : p.p2p ? 'p2p' : p.relay ? 'relay' : '' }
  ready() { return this.relays.some(m => m.up) || Object.values(socks()).some(s => s && s.readyState === 1) }
  close() { this.closed = true; for (const m of this.relays) m.close(); if (this.room) this.room.leave().catch(() => {}) }
}
const socks = () => { try { return getRelaySockets() || {} } catch { return {} } }

// Kiểm tra mạng: trạm dự phòng nào tới được, đường trực tiếp có mở không
export async function probe(report) {
  const rows = []
  const add = r => { rows.push(r); report(rows.slice()) }
  const tcp = BROKERS.map(u => new Promise(res => {
    const m = new Mqtt(u, 'nup2/probe' + Math.random().toString(36).slice(2), () => {}, x => { if (x.up) fin(true, x.ms) })
    const t = setTimeout(() => fin(false), 8000)
    const fin = (ok, ms) => { clearTimeout(t); m.close(); add({ kind: 'relay', name: new URL(u).hostname, ok, ms }); res(ok) }
  }))
  const stun = async () => {
    const ports = new Map()
    try {
      const pc = new RTCPeerConnection({ iceServers: [{ urls: 'stun:stun.l.google.com:19302' }, { urls: 'stun:stun.cloudflare.com:3478' }] })
      pc.createDataChannel('x')
      pc.onicecandidate = e => { const c = e.candidate; if (c && c.type === 'srflx') { const k = c.relatedPort || 0; if (!ports.has(k)) ports.set(k, new Set()); ports.get(k).add(c.port) } }
      await pc.setLocalDescription(await pc.createOffer())
      await new Promise(r => { const t = setTimeout(r, 7000); pc.onicegatheringstatechange = () => pc.iceGatheringState === 'complete' && (clearTimeout(t), r()) })
      pc.close()
    } catch {}
    const open = ports.size > 0, strict = [...ports.values()].some(s => s.size > 1)
    add({ kind: 'direct', name: 'Nối trực tiếp', ok: open, strict })
    return open && !strict
  }
  const nostr = async () => {
    let room
    try { room = joinRoom({ appId: APP, identity: 'none', relayConfig: { warnOnRelayFailure: false, urls: NOSTR } }, 'probe-' + Math.random().toString(36).slice(2)) } catch {}
    let n = 0, all = 0
    for (let i = 0; i < 16; i++) { await new Promise(r => setTimeout(r, 500)); const s = Object.values(socks()); all = s.length; n = s.filter(x => x && x.readyState === 1).length; if (n >= 3) break }
    if (room) room.leave().catch(() => {})
    add({ kind: 'find', name: 'Trạm tìm phòng', ok: n > 0, n, all })
    return n > 0
  }
  const [direct, find, ...r] = await Promise.all([stun(), nostr(), ...tcp])
  const relay = r.some(Boolean)
  return { direct: direct && find, relay, ok: (direct && find) || relay, rows }
}
