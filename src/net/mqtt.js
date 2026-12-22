// Máy khách MQTT 3.1.1 tối giản qua WebSocket (chỉ QoS 0), dùng cho đường dự phòng.
const te = new TextEncoder(), td = new TextDecoder()
const str = s => { const b = te.encode(s); return [b.length >> 8, b.length & 255, ...b] }
const pack = (type, head, body) => {
  const n = head.length + (body ? body.length : 0), len = []
  let x = n
  do { let b = x % 128; x = Math.floor(x / 128); if (x) b |= 128; len.push(b) } while (x)
  const out = new Uint8Array(1 + len.length + n)
  out[0] = type; out.set(len, 1); out.set(head, 1 + len.length); if (body) out.set(body, 1 + len.length + head.length)
  return out
}
export class Mqtt {
  constructor(url, topic, onData, onState) { Object.assign(this, { url, topic, onData, onState, up: false, dead: false, tries: 0, buf: new Uint8Array(0) }); this.open() }
  open() {
    if (this.dead) return
    this.t0 = performance.now()
    let ws
    try { ws = this.ws = new WebSocket(this.url, ['mqtt']) } catch { return this.again() }
    ws.binaryType = 'arraybuffer'
    ws.onopen = () => ws.send(pack(0x10, [...str('MQTT'), 4, 2, 0, 40, ...str('nup' + Math.random().toString(36).slice(2, 12))]))
    ws.onmessage = e => this.feed(new Uint8Array(e.data))
    ws.onclose = () => { const was = this.up; this.up = false; clearInterval(this.ping); if (was) this.onState && this.onState(this); this.again() }
    ws.onerror = () => {}
  }
  again() { if (!this.dead && this.tries++ < 8) setTimeout(() => this.open(), Math.min(15000, 1200 * this.tries)) }
  feed(d) {
    if (this.buf.length) { const n = new Uint8Array(this.buf.length + d.length); n.set(this.buf); n.set(d, this.buf.length); d = n }
    let p = 0
    for (;;) {
      if (d.length - p < 2) break
      let len = 0, m = 1, i = p + 1, ok = false
      while (i < d.length && i < p + 5) { const b = d[i++]; len += (b & 127) * m; m *= 128; if (!(b & 128)) { ok = true; break } }
      if (!ok || d.length < i + len) break
      this.packet(d[p] >> 4, d.subarray(i, i + len))
      p = i + len
    }
    this.buf = d.slice(p)
  }
  packet(type, b) {
    if (type === 2) {
      if (b[1] !== 0) return this.ws.close()
      this.ws.send(pack(0x82, [0, 1, ...str(this.topic), 0]))
    } else if (type === 9) {
      this.up = true; this.tries = 0; this.ms = Math.round(performance.now() - this.t0)
      this.ping = setInterval(() => this.ws.readyState === 1 && this.ws.send(new Uint8Array([0xc0, 0])), 25000)
      this.onState && this.onState(this)
    } else if (type === 3) { const n = (b[0] << 8) | b[1]; this.onData(b.slice(2 + n), this) }
  }
  pub(bytes) { if (this.up && this.ws.readyState === 1 && this.ws.bufferedAmount < 65536) this.ws.send(pack(0x30, str(this.topic), bytes)) }
  close() { this.dead = true; clearInterval(this.ping); try { this.ws.close() } catch {} }
}
export { te, td }
