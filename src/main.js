import qrcode from 'qrcode-generator'
import { makeMap, zoneAt, ZONES } from './core/map.js'
import { PROPS, T, formOf, formType, bodyDims } from './core/props.js'
import { Game, RULES } from './core/game.js'
import { castShot } from './core/bot.js'
import { dirOf } from './core/world.js'
import { clamp, lerp, lerpAngle, wrapPi } from './core/rng.js'
import { View } from './view/view.js'
import { PLAYER_COLORS } from './view/models.js'
import { Net, probe } from './net/net.js'
import { Input } from './ui/input.js'
import { Sheet, ICON_GAME, ICON_SHEET } from './ui/sheet.js'
import * as snd from './ui/audio.js'

const $ = s => document.querySelector(s)
const el = (tag, attrs = {}, ...kids) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(attrs)) { if (k === 'on') for (const [n, f] of Object.entries(v)) e.addEventListener(n, f); else if (k === 'class') e.className = v; else if (v === true) e.setAttribute(k, ''); else if (v !== false && v != null) e.setAttribute(k, v) } e.append(...kids.flat(9).filter(x => x != null)); return e }
const store = (area, k, v) => { try { if (v === undefined) return area.getItem(k); area.setItem(k, v) } catch { return null } }
const ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
const rid = n => Array.from(crypto.getRandomValues(new Uint8Array(n)), b => ABC[b % ABC.length]).join('')
const clean = s => s.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5)
const cleanName = s => String(s || '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 14)
const mmss = t => { t = Math.max(0, Math.ceil(t)); return Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0') }

const app = {
  id: store(sessionStorage, 'nup.id') || rid(8), name: store(localStorage, 'nup.name') || '',
  screen: 'home', net: null, game: null, full: null, epoch: 0, host: null, by: new Map(), buf: new Map(), tl: 0, delay: 130,
  code: '', body: null, form: -1, py: 0, yaw: 0, pitch: -0.1, tcd: 0, still: 0, dist: 3, boss: false, roundKey: '', lastHost: 0
}
store(sessionStorage, 'nup.id', app.id)
window.__nup = app

const icon = document.querySelector('link[rel=icon]'); icon.href = ICON_GAME
let view, input
const sheet = new Sheet($('#sheet'), () => boss(false))

// ============ nút che màn hình ============
function boss(on) {
  app.boss = on
  snd.setBoss(on)
  document.title = on ? 'KQKD_2026_v3_final.xlsx' : 'Núp'
  icon.href = on ? ICON_SHEET : ICON_GAME
  if (on) { input.unlock(); input.reset(); sheet.open() } else { sheet.close(); hint() }
}

// ============ phòng ============
const isHost = () => !!app.game
const mine = () => app.full && app.full.pl.find(p => p.id === app.id)
const humans = () => app.full.pl.filter(p => !p.bot && p.id !== app.id).map(p => p.id)
const cast = (d, lossy) => app.net && app.net.cast(d, humans(), lossy)

function emit(ev) { onEvent(ev); cast({ k: 'E', e: app.epoch, v: ev }) }
// số người thật mà chủ phòng còn nghe thấy trong 5 giây gần nhất, dùng để phân xử khi có hai chủ phòng
const heard = () => { const now = performance.now(); return now - (app.wokeAt || -1e9) < 7000 ? 1 : 1 + app.game.list.filter(p => !p.bot && p.id !== app.id && p.at && now - p.at < 5000).length }
const packF = () => ({ k: 'F', e: app.epoch, h: app.id, a: heard(), g: app.game.full() })
function pushFull() { app.full = app.game.full(); app.sentRev = app.game.rev; app.sentAt = performance.now(); applyFull(app.full); cast(packF()) }
const told = new Map()
function tellF(id) { const now = performance.now(); if (now - (told.get(id) || -1e9) < 900) return; told.set(id, now); app.net.send(id, packF()) }

function hostRoom(code, solo) {
  leaveRoom()
  app.code = code; app.epoch = 1; app.host = app.id; app.solo = !!solo
  app.game = new Game(emit)
  app.game.add(app.id, app.name)
  if (solo) app.game.set.fill = 8
  app.game.fillBots()
  if (!solo) { openNet(code); location.hash = code; store(sessionStorage, 'nup.host', code) }
  app.screen = 'lobby'
  pushFull()
  menu()
}
function joinRoomAs(code) {
  leaveRoom()
  app.code = code; app.epoch = 0; app.host = null; app.solo = false; app.joinT = performance.now()
  openNet(code); location.hash = code
  app.screen = 'joining'
  menu()
}
function leaveRoom() {
  if (app.net) { try { app.net.shout({ k: 'bye' }) } catch {} const n = app.net; setTimeout(() => n.close(), 250) }
  Object.assign(app, { net: null, game: null, full: null, host: null, roundKey: '', phase: null, code: '' })
  app.buf.clear(); app.by.clear()
  if (location.hash) history.replaceState(null, '', location.pathname + location.search)
}
function goHome() { store(sessionStorage, 'nup.host', ''); leaveRoom(); app.screen = 'home'; play3d(false); menu() }

function openNet(code) {
  app.net = new Net(code, app.id, {
    msg: onMsg,
    hello: send => { if (app.game) send(packF()); else send({ k: 'hi', name: app.name }) },
    lost: id => {
      if (app.game) { const p = app.net && app.net.peers.get(id); if (p) p.gone = performance.now() }
      else if (id === app.host) app.lastHost = Math.min(app.lastHost, performance.now() - 2600)
    },
    path: () => { if (app.screen === 'lobby') menu() }
  })
}
function onMsg(id, m) {
  if (!m || !app.net) return
  const now = performance.now()
  if (m.k === 'F' && m.g && Array.isArray(m.g.pl)) {
    const older = m.e < app.epoch || (m.e === app.epoch && app.host && app.host !== m.h && app.host < m.h)
    if (app.game) {
      if (m.h === app.id) return
      if (older) return tellF(id) // chủ cũ quay lại: báo cho họ biết phòng đã đổi chủ
      if (heard() > (m.a || 1)) { app.epoch = m.e + 1; pushFull(); app.net.shout(packF()); return } // bên kia chỉ là máy bị rớt mạng tự lập phòng
      app.game = null // nhường
    } else if (older) return
    app.epoch = m.e; app.host = m.h; app.lastHost = now; app.full = m.g
    if (!m.g.pl.some(p => p.id === app.id)) { if (!app.hiAt || now - app.hiAt > 900) { app.hiAt = now; app.net.send(id, { k: 'hi', name: app.name }) } if (m.g.pl.filter(p => !p.bot).length >= RULES.max) app.fullRoom = true }
    applyFull(m.g)
  } else if (m.k === 'S') { if (m.e === app.epoch && id === app.host && !app.game) { app.lastHost = now; applyFast(m.s) } }
  else if (m.k === 'E') { if (m.e === app.epoch && id === app.host && !app.game) onEvent(m.v) }
  else if (m.k === 'H') { if (app.game) tellF(id) } // hai chủ phòng nghe thấy nhau
  else if (app.game) {
    if (m.k !== 'hi' && m.k !== 'bye' && !app.game.players.has(id)) return tellF(id)
    if (m.k === 'hi') { const had = app.game.players.has(id), p = app.game.add(id, cleanName(m.name) || 'Khách'); if (p) { p.seen = app.game.now; if (!had) { if (app.game.phase === 'lobby') app.game.fillBots(); emit({ e: 'join', name: p.name }) } pushFull() } }
    else if (m.k === 'I' && Array.isArray(m.s)) { touch(id); app.game.input(id, m.s) }
    else if (m.k === 'A' && m.a) { touch(id); app.game.action(id, m.a) }
    else if (m.k === 'pg') { touch(id); app.net.send(id, { k: 'po', t: m.t }) }
    else if (m.k === 'bye') drop(id)
  } else if (m.k === 'po') app.ping = lerp(app.ping || now - m.t, now - m.t, 0.3)
  else if (m.k === 'bye' && id === app.host) app.lastHost = Math.min(app.lastHost, now - 4200)
}
const touch = id => { const p = app.game.players.get(id); if (p) p.at = performance.now(); const q = app.net.peers.get(id); if (q) q.gone = 0 }
function drop(id) { if (app.game && app.game.players.has(id)) { app.game.remove(id); if (app.game.phase === 'lobby') app.game.fillBots(); pushFull() } }

// Chủ phòng biến mất: người vào sớm nhất trong số còn lại tiếp quản
function checkHost(now) {
  if (!app.full || app.game) return
  if (now - app.lastHost > 1800 && now - (app.askAt || 0) > 1000) { app.askAt = now; app.net.shout({ k: 'hi', name: app.name }) } // hỏi lại trước khi coi là chủ phòng đã thoát
  if (now - app.lastHost < 4200) return
  const line = app.full.pl.filter(p => !p.bot && p.id !== app.host).sort((a, b) => a.n - b.n), k = line.findIndex(p => p.id === app.id)
  if (k < 0 || now - app.lastHost < 4200 + k * 3000) return
  const st = new Map(); for (const [n, b] of app.buf) if (b.length) st.set(n, b[b.length - 1])
  const f = { ...app.full, t: app.tl, pl: app.full.pl.filter(p => p.id !== app.host) }
  app.epoch += 1; app.host = app.id
  app.game = Game.restore(f, st, emit)
  for (const p of app.game.players.values()) if (!p.bot) p.at = now
  const me = app.game.players.get(app.id); if (me && app.body) Object.assign(me, { x: app.body.x, y: app.body.y, z: app.body.z, form: app.form, py: app.py })
  if (app.game.phase === 'lobby') app.game.fillBots()
  else if (!app.game.count('hunter')) { const c = app.game.list.sort((a, b) => b.bot - a.bot)[0]; app.game.toHunter(c) }
  store(sessionStorage, 'nup.host', app.code)
  app.net.shout(packF())
  pushFull()
  emit({ e: 'newhost', name: app.name })
}

// ============ nhịp chung (chạy trong luồng riêng để ván không đứng khi tab bị ẩn) ============
let last = performance.now()
function beat() {
  const now = performance.now(), dt = Math.min(0.5, (now - last) / 1000)
  const gap = now - app.beatAt; app.beatAt = now
  if (gap > 1500) { app.wokeAt = now; app.lastHost += gap; if (app.game) for (const p of app.game.players.values()) if (p.at) p.at += gap } // máy vừa ngủ dậy, tính giờ lại
  last = now
  if (app.game) {
    const g = app.game
    let left = dt; while (left > 1e-4) { const s = Math.min(0.06, left); g.tick(s); left -= s }
    if (!app.solo) for (const p of g.list) if (!p.bot && p.id !== app.id) { const q = app.net.peers.get(p.id), quiet = now - (p.at || (p.at = now)); if (quiet > 9000 || (q && q.gone && now - q.gone > 3500 && quiet > 3000)) drop(p.id) }
    if (!app.solo && now - (app.beacon || 0) > 3000) { app.beacon = now; app.net.shout({ k: 'H' }) }
    if (g.rev !== app.sentRev || now - app.sentAt > 2000) pushFull()
    if (g.phase !== 'lobby') { const f = g.fast(); applyFast(f); cast({ k: 'S', e: app.epoch, s: f }, true) }
  } else if (app.net) {
    if (app.screen === 'joining' && !app.full && now - (app.hiAt || 0) > 1500) {
      app.hiAt = now; app.net.shout({ k: 'hi', name: app.name })
      if (store(sessionStorage, 'nup.host') === app.code && now - app.joinT > 8000) { const c = app.code; hostRoom(c); return }
      if (now - app.joinT > 14000 && !app.slow) { app.slow = true; menu() }
    }
    if (app.full && now - (app.pgAt || 0) > 2000) { app.pgAt = now; app.net.send(app.host, { k: 'pg', t: now }) }
    checkHost(now)
  }
  sendMe()
}
function sendMe() {
  if (!app.body || !app.full || app.full.ph === 'lobby') return
  const b = app.body, r = v => Math.round(v * 100) / 100
  const s = [r(b.x), r(b.y), r(b.z), r(app.bodyYaw || 0), r(app.pitch), app.form, r(app.py), (app.moving ? 1 : 0) | (b.ground ? 0 : 4), app.full.rd]
  if (app.game) app.game.input(app.id, s)
  else if (app.net) { const relay = app.net.pathOf(app.host) === 'relay'; if (!relay || (app.sk2 = !app.sk2)) app.net.send(app.host, { k: 'I', s }) }
}
const act = a => { if (app.game) app.game.action(app.id, a); else if (app.net) app.net.send(app.host, { k: 'A', a }) }
try {
  const w = new Worker(URL.createObjectURL(new Blob(['setInterval(()=>postMessage(0),60)'], { type: 'text/javascript' }))); w.onmessage = beat
  w.onerror = () => setInterval(beat, 60)
} catch { setInterval(beat, 60) }

// ============ nhận trạng thái ============
function applyFull(f) {
  const old = app.by; app.by = new Map(f.pl.map(p => [p.n, p]))
  for (const n of [...app.buf.keys()]) if (!app.by.has(n)) app.buf.delete(n)
  const me = mine()
  app.fullRoom = app.fullRoom && !me
  const key = f.rd + ':' + f.seed
  if (f.ph !== 'lobby' && me) {
    app.map = makeMap(f.seed)
    if (key !== app.roundKey) startRound(f, me)
    const was = me && old.get(me.n)
    if (was && was.role === 'hider' && me.role === 'hunter' && key === app.roundKey && app.role === 'hider') becomeHunter()
    app.role = me.role
    if (app.role === 'hunter' && app.form >= 0 && app.body) setForm(-1)
  }
  app.tl = f.t
  if (f.ph !== app.phase) { const p = app.phase; app.phase = f.ph; phase(f, p) }
  else if (f.ph === 'lobby' && me) menu()
  hud()
}
function applyFast(s) {
  if (!app.full || s[0] !== app.full.rd) return
  app.tl = s[1]
  const t = performance.now()
  for (const a of s[2]) {
    const o = { t, x: a[1], y: a[2], z: a[3], yaw: a[4], pitch: a[5], form: a[6], py: a[7], fl: a[8] }
    let b = app.buf.get(a[0]); if (!b) app.buf.set(a[0], (b = []))
    const l = b[b.length - 1]
    if (l && l.form !== o.form && app.phase !== 'result') { const me = mine(); if (!(me && a[0] === me.n)) { view.poof(o.x, o.y, o.z, '#fff', 12); snd.play('poof', [o.x, o.y + 0.4, o.z], 0.9) } }
    b.push(o); if (b.length > 24) b.shift()
  }
}
function startRound(f, me) {
  app.roundKey = f.rd + ':' + f.seed
  app.buf.clear()
  view.buildMap(app.map)
  const d = bodyDims(-1)
  app.body = { x: me.sp[0], y: 0, z: me.sp[1], vy: 0, r: d.r, h: d.h, ground: true }
  const free = app.map.world.unstick(app.body.x, 0, app.body.z, d.r, d.h); if (free) { app.body.x = free[0]; app.body.z = free[2] }
  Object.assign(app, { form: -1, py: 0, yaw: Math.atan2(-me.sp[0], -me.sp[1]) || 0, pitch: -0.12, stun: 0, tcd: 0, role: me.role, moving: false, cd: 0, warned: false })
  app.bodyYaw = app.yaw
  play3d(true)
}
function play3d(on) {
  input.live = on; input.reset(); $('#hud').hidden = !on
  if (!on) input.unlock()
  hint()
}
function phase(f, was) {
  const me = mine()
  if (f.ph === 'lobby') { app.screen = 'lobby'; app.roundKey = ''; play3d(false); $('#blind').hidden = true; menu(); return }
  if (!me) return
  app.screen = 'game'
  if (f.ph === 'hide') {
    menu(); $('#feed').textContent = ''
    if (me.role === 'hider') banner('Trốn đi!', input.touch ? 'Hướng vào một món đồ rồi chạm Biến' : 'Ngắm một món đồ rồi bấm chuột trái để biến thành nó')
    snd.play('go')
  } else if (f.ph === 'hunt') {
    menu()
    if (me.role === 'hunter') banner('Đi săn!', 'Tìm món đồ đáng ngờ rồi bắn', true)
    else { banner('Thợ săn đã xuất phát', app.form < 0 ? 'Bạn chưa biến hình, nhanh lên' : 'Đứng yên và giữ bình tĩnh', true) }
    snd.play('go')
  } else if (f.ph === 'result' || f.ph === 'final') {
    const win = (f.res.win === 'hider') === (me.role === 'hider' || (!me.first && f.res.win === 'hider' && f.res.alive.includes(me.n)))
    snd.play(win ? 'win' : 'lose')
    setTimeout(() => { if (app.full && (app.full.ph === 'result' || app.full.ph === 'final')) { input.unlock(); menu() } }, 1500)
    if (was === 'hunt') banner(f.res.win === 'hider' ? 'Người trốn thắng!' : 'Thợ săn thắng!', '', f.res.win !== 'hider')
  }
}
function becomeHunter() {
  const b = app.body
  view.poof(b.x, b.y, b.z, '#ee6a58', 20, 1.2)
  setForm(-1); app.stun = RULES.caughtStun
  banner('Bị bắt!', 'Vài giây nữa bạn thành thợ săn', true); snd.play('caught')
}
function setForm(f) {
  const b = app.body, d = bodyDims(f), p = app.map.world.unstick(b.x, b.y, b.z, d.r, d.h, f < 0 ? 2.5 : 1.1)
  if (!p) return false
  b.x = p[0]; b.y = p[1]; b.z = p[2]; b.r = d.r; b.h = d.h; b.vy = 0; app.form = f
  return true
}
const nameOf = n => { const p = app.by.get(n); return p ? p.name : '?' }
function onEvent(v) {
  const me = mine()
  if (v.e === 'shot') {
    const s = app.by.get(v.n), b = app.buf.get(v.n), l = b && b[b.length - 1]
    const self = me && v.n === me.n
    if (l && !self) { const f = dirOf(l.yaw, l.pitch); view.beam([l.x + f[0] * 0.5 - f[2] * 0.2, l.y + 0.95, l.z + f[2] * 0.5 + f[0] * 0.2], v.end, '#ff5b4d'); snd.play('scan', [l.x, l.y + 1, l.z]) }
    if (v.res === 'wrong') { view.bump(v.o); view.text(v.end[0], v.end[1] + 0.35, v.end[2], 'Đồ thật!', '#d83a34', 0.26); snd.play('wrong', self ? null : v.end); if (self) app.stun = RULES.wrongStun }
    if (v.res === 'hit') { view.poof(v.end[0], Math.max(0, v.end[1] - 0.3), v.end[2], '#f2b134', 22, 1.2); view.text(v.end[0], v.end[1] + 0.5, v.end[2], 'Bắt được!', '#1f7a72', 0.36); snd.play('hit', self ? null : v.end) }
  } else if (v.e === 'caught') feed([nameOf(v.by), ' bắt được ', el('em', {}, nameOf(v.n)), v.f >= 0 ? ' (' + PROPS[formType(v.f)].name.toLowerCase() + ')' : ''])
  else if (v.e === 'taunt') {
    snd.playTaunt(v.k, [v.x, v.y + 0.3, v.z])
    if (!me) return
    if (me.role === 'hider') { const p = me.n === v.n; view.text(v.x, v.y + (p ? 1.0 : 0.9), v.z, '♪', '#2f5178', 0.3); if (p && !v.own) toast('Bạn vừa phát ra tiếng') }
    else ear(v)
  } else if (v.e === 'join') { feed([v.name + ' vào phòng']); snd.play('ui') }
  else if (v.e === 'left') feed([v.name + ' đã rời phòng'])
  else if (v.e === 'newhost') feed([v.name + ' giữ phòng thay chủ cũ'])
}
function ear(v) { // vòng cung chỉ hướng tiếng động, để chơi được cả khi tắt tiếng
  const b = app.body, dx = v.x - b.x, dz = v.z - b.z, d = Math.hypot(dx, dz)
  if (d > 24) return
  const w = d < 6 ? 34 : d < 13 ? 24 : 15, s = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
  s.setAttribute('viewBox', '-160 -160 320 320'); s.innerHTML = `<path d="M ${-Math.sin(w * 0.01745) * 130} ${-Math.cos(w * 0.01745) * 130} A 130 130 0 0 1 ${Math.sin(w * 0.01745) * 130} ${-Math.cos(w * 0.01745) * 130}" fill="none" stroke="#ff5b4d" stroke-width="${d < 6 ? 15 : d < 13 ? 10 : 6}" stroke-linecap="round"/>`
  s.dataset.a = Math.atan2(dx, dz); $('#ears').append(s); setTimeout(() => s.remove(), 1900)
}

// ============ điều khiển nhân vật ============
input = new Input($('#c'), $('#pad'), {
  boss: () => boss(!app.boss), bossOn: () => app.boss,
  lock: () => hint(),
  act: () => { snd.initAudio(); if (!app.body || app.boss) return; app.role === 'hunter' ? shoot() : morph() },
  taunt: () => { if (app.phase === 'hunt' && app.role === 'hider') { if (app.tauntAt && performance.now() - app.tauntAt < RULES.tauntGap * 1000) return toast('Chờ vài giây rồi trêu tiếp'); app.tauntAt = performance.now(); act({ a: 'taunt', k: (Math.random() * 6) | 0 }); toast('+10 điểm vì liều') } },
  turn: d => { if (app.form >= 0) app.py += (d * Math.PI) / 12 }
})
const canMove = () => !(app.stun > 0) && !(app.role === 'hunter' && app.phase === 'hide') && !app.boss
function aimProp() {
  const w = app.map.world, c = view.cam.position, b = app.body, d = dirOf(app.yaw, app.pitch), o = [c.x, c.y, c.z], far = w.castStatic(o, d, 9)
  const ok = p => Math.hypot(p.x - b.x, p.z - b.z) < 4.4 && Math.abs(p.y - b.y) < 2.4
  const h = w.castProps(o, d, far)
  if (h.i >= 0 && ok(app.map.props[h.i])) return app.map.props[h.i]
  let best = null, bs = input.touch ? 0.2 : 0.11
  for (const p of app.map.props) if (ok(p)) {
    const s = PROPS[p.t], x = p.x - o[0], y = p.y + s.h / 2 - o[1], z = p.z - o[2], L = Math.hypot(x, y, z), a = Math.acos(clamp((x * d[0] + y * d[1] + z * d[2]) / L, -1, 1))
    if (a < bs && w.sees(o[0], o[1], o[2], p.x, p.y + s.h * 0.6, p.z)) { bs = a; best = p }
  }
  return best
}
function morph() {
  if (app.phase !== 'hide' && app.phase !== 'hunt') return
  if (app.stun > 0) return
  if (app.tcd > 0) return toast(`Chờ ${Math.ceil(app.tcd)} giây mới biến tiếp được`)
  const p = aimProp()
  if (!p) return toast('Lại gần và ngắm vào một món đồ nhỏ')
  const f = formOf(p.t, p.c)
  if (f === app.form) return toast('Bạn đang là món này rồi')
  if (!setForm(f)) return toast('Chỗ này chật quá, ra chỗ rộng hơn')
  app.py = p.yaw; if (app.phase === 'hunt') app.tcd = 3
  view.poof(app.body.x, app.body.y, app.body.z, '#ffffff', 16); snd.play('poof'); app.dist = Math.min(app.dist, 1.4); hud()
}
function shoot() {
  if (app.phase !== 'hunt' || app.stun > 0 || app.cd > 0) return
  app.cd = RULES.shotGap
  const b = app.body, o = [b.x, b.y + 1.32, b.z], d = dirOf(app.yaw, app.pitch)
  const a = castShot(app.map.world, o, d, app.states.filter(s => s.role === 'hider'))
  const h = view.hand.getWorldPosition(view.cam.position.clone())
  view.beam([h.x, h.y, h.z], a.end, '#ff5b4d'); view.recoil = 1; snd.play('scan')
  act(a)
}
function stepMe(dt) {
  const b = app.body, i = input.read()
  if (!b || !app.map) return
  const s = input.touch ? 0.0042 : 0.0023, fine = app.role === 'hunter' ? 1 : 1.1
  if (!app.boss) { app.yaw = wrapPi(app.yaw - i.dx * s * fine); app.pitch = clamp(app.pitch - i.dy * s * fine, app.role === 'hunter' ? -1.45 : -1.25, app.role === 'hunter' ? 1.3 : 0.75) }
  for (const k of ['stun', 'cd', 'tcd']) app[k] = Math.max(0, (app[k] || 0) - dt)
  const go = canMove(), sp = app.role === 'hunter' ? RULES.speed.hunter : app.form < 0 ? RULES.speed.human : RULES.speed.prop
  const fx = Math.sin(app.yaw), fz = Math.cos(app.yaw), x = go ? i.x : 0, z = go ? i.z : 0
  const vx = (fx * z - fz * x) * sp, vz = (fz * z + fx * x) * sp
  app.vx = lerp(app.vx || 0, vx, 1 - Math.exp(-dt * 16)); app.vz = lerp(app.vz || 0, vz, 1 - Math.exp(-dt * 16))
  if (go && i.jump && b.ground) { b.vy = RULES.jump; snd.play('jump') }
  b.vy = Math.max(-20, b.vy - RULES.gravity * dt)
  const was = b.ground
  app.map.world.move(b, app.vx * dt, b.vy * dt, app.vz * dt)
  if (b.y < 0) b.y = 0
  const v = Math.hypot(app.vx, app.vz)
  app.moving = v > 0.35 || !b.ground
  if (app.role === 'hunter') app.bodyYaw = app.yaw
  else if (v > 0.4) app.bodyYaw = lerpAngle(app.bodyYaw, Math.atan2(app.vx, app.vz), 1 - Math.exp(-dt * 14))
  if (app.form >= 0 && v > 0.4) app.py = lerpAngle(app.py, app.yaw, 1 - Math.exp(-dt * 10))
  if (app.form < 0 && b.ground && v > 1) { app.st = (app.st || 0) + v * dt; if (app.st > 1.9) { app.st = 0; snd.play('step', null, 0.7) } }
  if (!was && b.ground && b.vy > -1) snd.play('step', null, 1)
}
function camera(dt) {
  const c = view.cam
  if (!app.body || app.screen !== 'game' || !app.map) return
  const b = app.body, w = app.map.world, hunter = app.role === 'hunter', want = (hunter ? 76 : 66) + (c.aspect < 1 ? 14 : 0)
  if (c.fov !== want) { c.fov = want; c.updateProjectionMatrix() }
  const d = dirOf(app.yaw, app.pitch)
  if (hunter && app.stun > 0 && app.stun > RULES.wrongStun + 0.05 === false && app.phase === 'hunt') view.shake = Math.max(view.shake, 0.12)
  if (hunter) {
    const k = app.moving && b.ground ? Math.sin(performance.now() * 0.0125) * 0.022 : 0
    app.eyeY = lerp(app.eyeY == null ? b.y : app.eyeY, b.y, 1 - Math.exp(-dt * 22))
    c.position.set(b.x, app.eyeY + 1.32 + k, b.z); c.lookAt(b.x + d[0], app.eyeY + 1.32 + k + d[1], b.z + d[2]); app.dist = 0.3
  } else {
    const h = b.h, mid = b.y + h * 0.5, up = h * 0.5 + (app.form < 0 ? 0.26 : 0.34), hh = mid + Math.max(0, Math.min(up, w.castStatic([b.x, mid, b.z], [0, 1, 0], up + 0.1) - 0.1))
    app.eyeY = lerp(app.eyeY == null ? hh : app.eyeY, hh, 1 - Math.exp(-dt * 18))
    const far = app.form < 0 ? 3.1 : 1.75 + h * 1.35, o = [b.x, app.eyeY, b.z], back = [-d[0], -d[1], -d[2]]
    let t = Math.max(0.35, w.castStatic(o, back, far + 0.2) - 0.2)
    app.dist = t < app.dist ? t : lerp(app.dist, t, 1 - Math.exp(-dt * 7))
    t = app.dist
    c.position.set(o[0] + back[0] * t, clamp(o[1] + back[1] * t, 0.08, 3.05), o[2] + back[2] * t); c.lookAt(c.position.x + d[0], c.position.y + d[1], c.position.z + d[2])
  }
  if (view.shake > 0) c.rotation.z += Math.sin(performance.now() * 0.05) * view.shake * 0.05
  snd.listener(c.position.x, c.position.y, c.position.z, d[0], d[2])
}

// ============ nội suy người khác ============
function states(now) {
  const out = [], me = mine(), at = now - (app.game && app.solo ? 90 : app.net && app.net.pathOf(app.host) === 'relay' ? 330 : app.delay)
  for (const p of app.by.values()) {
    if (me && p.n === me.n) { const b = app.body; out.push({ ...p, x: b.x, y: b.y, z: b.z, yaw: app.bodyYaw, pitch: app.pitch, form: app.form, py: app.py, moving: app.moving, stun: app.stun > 0, air: !b.ground, role: app.role }); continue }
    const b = app.buf.get(p.n)
    if (!b || !b.length) { out.push({ ...p, x: p.sp[0], y: 0, z: p.sp[1], yaw: 0, pitch: 0, form: -1, py: 0 }); continue }
    let i = b.length - 1; while (i > 0 && b[i - 1].t > at) i--
    const a = b[Math.max(0, i - 1)], c = b[i], k = c.t === a.t ? 1 : clamp((at - a.t) / (c.t - a.t), 0, 1), jump = Math.hypot(a.x - c.x, a.z - c.z) > 3 ? 1 : k
    const l = at >= c.t || k >= 1 ? c : a
    out.push({ ...p, x: lerp(a.x, c.x, jump), y: lerp(a.y, c.y, jump), z: lerp(a.z, c.z, jump), yaw: lerpAngle(a.yaw, c.yaw, k), pitch: lerp(a.pitch, c.pitch, k), form: p.role === 'hunter' ? -1 : l.form, py: lerpAngle(a.py, c.py, k), moving: !!(l.fl & 1), stun: !!(l.fl & 8), air: !!(l.fl & 4) })
  }
  return out
}

// ============ vòng vẽ ============
let t0 = performance.now(), hudT = 0
function frame(now) {
  requestAnimationFrame(frame)
  const ms = now - t0, dt = Math.min(0.05, ms / 1000); t0 = now
  if (app.boss) { if (app.screen === 'game') stepMe(dt); return }
  if (app.screen === 'game' && app.map && app.body && app.full) {
    stepMe(dt); app.states = states(now)
    camera(dt)
    const h = app.role === 'hunter'
    view.players(app.states, { ...mine(), role: app.role }, h || app.dist < app.body.r + 0.45, dt); view.clearLens(!h)
    view.hand.visible = h; if (h) view.handAnim(now / 1000, app.moving, app.stun > 0)
    const aim = !h && (app.phase === 'hide' || app.phase === 'hunt') && app.tcd <= 0 ? aimProp() : null
    view.highlight(aim); app.aim = aim
    for (const s of $('#ears').children) s.style.transform = `rotate(${-wrapPi(+s.dataset.a - app.yaw)}rad)`
    if (now - hudT > 90) { hudT = now; hudFast() }
    view.adapt(ms)
  } else diorama(now / 1000, dt)
  view.fx(dt); view.render()
}
// nền phòng chờ: dàn nhân vật giữa văn phòng
let dio
function diorama(t, dt) {
  if (!dio) { const m = makeMap(4242); dio = { m, c: m.zones.find(z => z.kind === 'lounge') } }
  if (view.map !== dio.m) view.buildMap(dio.m)
  view.highlight(null); view.hand.visible = false
  const pl = app.full ? app.full.pl : ['#0', '#1', '#2', '#3', '#4', '#5'].map((_, i) => ({ n: 100 + i, name: '', color: i, role: i === 2 ? 'hunter' : 'hider' }))
  const spots = (dio.p = dio.p || dio.m.hunterSpawn && line(dio))
  view.players(pl.slice(0, 10).map((p, i) => { const s = spots[i], cyc = (t * 0.22 + i * 0.37) % 1, prop = !app.full && p.role !== 'hunter' && cyc > 0.5; return { ...p, x: s[0], y: 0, z: s[1], yaw: s[2] + Math.sin(t * 0.7 + i) * 0.25, pitch: 0, form: prop ? formOf([T.plant, T.box, T.chair, T.bin, T.fan, T.ext, T.cooler][(i + Math.floor(t * 0.22 + i * 0.37)) % 7], i % 3) : -1, py: s[2] + 0.2, moving: false } }), { n: -1, role: app.full ? 'hider' : 'hunter' }, false, dt)
  const c = view.cam, a = dio.ang + Math.sin(t * 0.12) * 0.12
  if (c.fov !== 52) { c.fov = 52; c.updateProjectionMatrix() }
  c.position.set(dio.o[0] + Math.sin(a) * 6.1, 1.95, dio.o[1] + Math.cos(a) * 6.1); c.lookAt(dio.o[0], 0.78, dio.o[1])
  if (innerWidth > 800) c.rotateY(0.3)
}
function line(d) { // tìm khoảng trống rộng nhất để đứng xếp hàng
  let best = null, bs = -1
  for (let x = -16; x <= 16; x += 1) for (let z = -11; z <= 11; z += 1) for (let k = 0; k < 4; k++) {
    const a = (k * Math.PI) / 2, n = [Math.sin(a), Math.cos(a)]; let s = 0
    for (let u = -2.5; u <= 2.5; u += 0.5) for (let v = 0; v <= 5.5; v += 0.5) if (d.m.nav.open(x + n[0] * v + n[1] * u, z + n[1] * v - n[0] * u)) s += v < 2 ? 2 : 1
    if (s > bs) { bs = s; best = [x, z, a, n] }
  }
  const [x, z, a, n] = best; d.o = [x + n[0] * 0.6, z + n[1] * 0.6]; d.ang = a
  return Array.from({ length: 10 }, (_, i) => { const r = i < 5 ? 0 : 1, u = ((i % 5) - 2) * 0.92 + r * 0.46, v = 1.1 - r * 0.85; return [x + n[0] * v + n[1] * u, z + n[1] * v - n[0] * u, a] })
}

// ============ HUD ============
let toastT, bannerT
function toast(s) { const t = $('#toast'); t.replaceChildren(el('span', {}, s)); t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 1900) }
function banner(a, b, red) { const e = $('#banner'); e.className = ''; void e.offsetWidth; e.replaceChildren(el('b', {}, a), b ? el('p', {}, b) : ''); e.className = 'on' + (red ? ' red' : ''); clearTimeout(bannerT); bannerT = setTimeout(() => (e.className = ''), 2900) }
function feed(parts) { const f = $('#feed'), d = el('div', {}, parts.map(x => (typeof x === 'string' ? document.createTextNode(x) : x))); f.append(d); while (f.children.length > 5) f.firstChild.remove(); setTimeout(() => d.remove(), 6000) }
let keyState = ''
function hud() {
  const f = app.full, me = mine()
  if (!f || !me || f.ph === 'lobby') return
  const hunter = app.role === 'hunter'
  document.body.classList.toggle('hunting', hunter)
  $('#phase').textContent = { hide: 'Đang trốn', hunt: 'Đang săn', result: 'Hết ván', final: 'Hết trận' }[f.ph] + ` · Ván ${f.rd}/${f.set.rounds}`
  const left = f.pl.filter(p => p.role === 'hider').length
  $('#left').textContent = `Còn ${left} người trốn`
  $('#me').className = 'tag' + (hunter ? ' hunter' : '')
  $('#me .who').textContent = hunter ? 'Bạn là' : app.form < 0 ? 'Bạn chưa biến hình' : 'Bạn đang là'
  $('#me .form').textContent = hunter ? 'Thợ săn' : app.form < 0 ? 'Nhân viên' : PROPS[formType(app.form)].name
  $('#cross').className = hunter ? '' : 'hider'
  $('#pad [data-k=act]').textContent = hunter ? 'Bắn' : 'Biến'
  const ks = hunter ? [['W A S D', 'Di chuyển'], ['Chuột trái', 'Bắn'], ['Space', 'Nhảy'], ['`', 'Che màn hình']] : [['W A S D', 'Di chuyển'], ['Chuột trái', 'Biến hình'], ['Q R', 'Xoay'], ['Space', 'Nhảy'], ['T', 'Trêu, +10 điểm'], ['`', 'Che màn hình']]
  if (keyState !== String(hunter)) { keyState = String(hunter); $('#keys').replaceChildren(...ks.map(([k, v]) => el('div', {}, v, el('kbd', {}, k)))) }
}
let lastSec = -1
function hudFast() {
  const f = app.full, me = mine(); if (!me) return
  $('#time').textContent = mmss(app.tl); $('.clock').classList.toggle('hot', app.tl < 30 && f.ph === 'hunt')
  const s = Math.ceil(app.tl); if (s !== lastSec) { lastSec = s; if ((f.ph === 'hide' && s <= 5) || (f.ph === 'hunt' && s <= 10)) if (s > 0) snd.play('tick') }
  const blind = app.role === 'hunter' && f.ph === 'hide'
  $('#blind').hidden = !blind; if (blind) $('#blindt').textContent = s
  $('#me .pts').textContent = `Điểm: ${me.score}`
  if (app.role === 'hunter') $('#cross').className = app.stun > 0 ? 'stun' : ''
  else { $('#cross').className = 'hider' + (app.aim ? ' ok' : ''); if (f.ph === 'hide' && s === 6 && app.form < 0 && !app.warned) { app.warned = true; toast('Sắp hết giờ, biến hình ngay') } }
}
let hintEl
function hint() {
  const need = app.screen === 'game' && input && input.live && !input.touch && !input.locked && !input.noLock && !app.boss && !$('#menu').children.length && $('#modal').hidden
  if (need && !hintEl) { hintEl = el('div', { class: 'resume' }, el('span', {}, 'Bấm vào màn hình để điều khiển')); document.body.append(hintEl) }
  if (!need && hintEl) { hintEl.remove(); hintEl = null }
}
document.querySelector('.tools').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; b.blur(); const t = b.dataset.t; if (t === 'boss') boss(true); if (t === 'mute') { snd.initAudio(); snd.setMuted(!snd.isMuted()); document.body.classList.toggle('muted', snd.isMuted()) } if (t === 'menu') pause() })

// ============ màn hình menu ============
const card = (cls, strip, ...kids) => el('section', { class: 'card ' + (cls || '') }, el('div', { class: 'strip' }, el('span', { class: 'hole' }), ...strip), el('div', { class: 'in' }, kids))
const link = () => location.origin === 'null' || location.protocol === 'file:' ? '' : location.origin + location.pathname + '#' + app.code
function askName(input, go) { const n = cleanName(input.value); if (!n) { input.focus(); input.style.borderColor = 'var(--red)'; return } app.name = n; store(localStorage, 'nup.name', n); snd.initAudio(); go() }
let menuKey = ''
function menu() {
  const m = $('#menu')
  const key = [app.screen, app.code, app.phase, app.slow, app.fullRoom, app.full && app.full.rev, app.net && [...app.net.peers.values()].map(p => app.net.pathOf(p.id)).join()].join('|')
  if (key === menuKey && m.children.length) return
  menuKey = key
  m.className = ''
  if (app.screen === 'home') return home(m)
  if (app.screen === 'joining' && (!app.full || !mine())) return joining(m)
  if (app.screen === 'joining') app.screen = 'lobby'
  if (app.full && app.full.ph === 'lobby') return lobby(m)
  if (app.full && (app.full.ph === 'result' || app.full.ph === 'final')) return results(m)
  m.replaceChildren(); hint()
}
function home(m) {
  const inv = clean(location.hash.slice(1)), name = el('input', { type: 'text', id: 'nm', maxlength: 14, placeholder: 'Ví dụ: Lan Kế Toán', value: app.name, autocomplete: 'off', spellcheck: 'false' })
  const code = el('input', { type: 'text', class: 'code', maxlength: 5, placeholder: 'MÃ PHÒNG', 'aria-label': 'Mã phòng', autocomplete: 'off', spellcheck: 'false', autocapitalize: 'characters' })
  const join = () => { const c = clean(code.value); if (c.length < 5) { code.focus(); code.style.borderColor = 'var(--red)'; return } askName(name, () => joinRoomAs(c)) }
  code.addEventListener('keydown', e => e.key === 'Enter' && join())
  const kids = inv.length === 5
    ? [el('button', { class: 'btn go full', on: { click: () => askName(name, () => joinRoomAs(inv)) } }, 'Vào phòng ' + inv), el('div', { class: 'gap' }), el('button', { class: 'btn full', on: { click: () => { history.replaceState(null, '', location.pathname + location.search); menuKey = ''; menu() } } }, 'Làm việc khác')]
    : [el('button', { class: 'btn go full', on: { click: () => askName(name, () => hostRoom(rid(5))) } }, 'Tạo phòng'), el('div', { class: 'gap' }), el('div', { class: 'row' }, code, el('button', { class: 'btn', on: { click: join } }, 'Vào phòng')), el('div', { class: 'gap' }), el('button', { class: 'btn full', on: { click: () => askName(name, () => hostRoom('SOLO', true)) } }, 'Chơi thử với bot')]
  name.addEventListener('keydown', e => e.key === 'Enter' && kids[0].click())
  m.replaceChildren(card('', [el('span', {}, 'Thẻ tài sản ', el('b', {}, 'VP-' + app.id.slice(0, 4))), el('span', { class: 'bars' })],
    el('h1', {}, 'Núp', el('span', {}, '!')), el('p', { class: 'lead' }, inv.length === 5 ? 'Bạn được mời vào phòng ' + inv + '. Nhập tên rồi vào chơi.' : 'Biến thành đồ vật trong văn phòng và đừng để đồng nghiệp tìm ra.'),
    el('label', { for: 'nm' }, 'Tên của bạn'), name, el('div', { class: 'gap' }), kids,
    el('div', { class: 'links' }, el('button', { on: { click: help } }, 'Cách chơi'), el('button', { on: { click: netTest } }, 'Kiểm tra mạng'))))
}
function joining(m) {
  const body = app.fullRoom ? [el('h2', {}, 'Phòng đã đủ 10 người'), el('p', { class: 'note' }, 'Chờ có người rời phòng, hoặc tạo phòng mới.')]
    : app.slow ? [el('h2', {}, 'Chưa tìm thấy phòng ' + app.code), el('p', { class: 'note' }, 'Kiểm tra lại mã và chắc chắn người tạo phòng vẫn đang mở trang. Nếu mã đúng, mạng của bạn có thể đang chặn kết nối.'), el('div', { class: 'foot' }, el('button', { class: 'btn go', on: { click: netTest } }, 'Kiểm tra mạng'))]
      : [el('h2', {}, 'Đang tìm phòng ' + app.code), el('p', { class: 'note' }, 'Thường mất từ 2 đến 10 giây.')]
  m.replaceChildren(card('', [el('b', {}, app.name)], ...body, el('div', { class: 'foot' }, el('button', { class: 'btn full', on: { click: goHome } }, 'Về trang đầu'))))
}
function dot(p) { return el('i', { style: 'background:' + PLAYER_COLORS[p.color % 10] }) }
function lobby(m) {
  const f = app.full, host = isHost(), real = f.pl.filter(p => !p.bot).length, u = link()
  const step = (get, set, lo, hi, by = 1, show = x => x) => el('span', { class: 'stepper' }, el('button', { 'aria-label': 'Giảm', disabled: !host, on: { click: () => { set(clamp(get() - by, lo, hi)) } } }, '−'), el('b', {}, String(show(get()))), el('button', { 'aria-label': 'Tăng', disabled: !host, on: { click: () => { set(clamp(get() + by, lo, hi)) } } }, '+'))
  const g = app.game, upd = () => { g.fillBots(); g.touch(); pushFull() }, S = f.set
  const copy = el('button', { class: 'btn', on: { click: async () => { try { await navigator.clipboard.writeText(u) } catch { const t = el('textarea'); t.value = u; document.body.append(t); t.select(); document.execCommand('copy'); t.remove() } copy.textContent = 'Đã sao chép'; setTimeout(() => (copy.textContent = 'Sao chép link'), 1600) } } }, 'Sao chép link')
  const pathName = p => p.bot ? 'bot' : p.id === app.host ? 'chủ phòng' : p.id === app.id ? 'bạn' : host && app.net ? ({ p2p: 'trực tiếp', relay: 'dự phòng' })[app.net.pathOf(p.id)] || '' : ''
  let qr
  if (u && !app.solo) { const q = qrcode(0, 'M'); q.addData(u); q.make(); qr = el('div', { class: 'qr', title: 'Quét bằng điện thoại để vào phòng' }); qr.innerHTML = q.createSvgTag({ scalable: true, margin: 0 }) }
  const y = m.firstChild ? m.scrollTop : 0
  m.replaceChildren(card('wide', [el('span', {}, app.solo ? 'Chơi thử với bot' : el('span', {}, 'Phòng chờ ', el('b', {}, real + ' người thật'))), el('span', { class: 'bars' })],
    app.solo ? el('h2', {}, 'Chọn số người rồi bắt đầu') : [el('div', { class: 'room' }, el('div', {}, el('label', {}, 'Mã phòng'), el('div', { class: 'big' }, app.code)), qr), el('div', { class: 'row' }, copy, el('p', { class: 'note', style: 'margin:0;align-self:center' }, 'Gửi link vào nhóm chat. Ai mở link cũng vào được.'))],
    el('div', { class: 'pl' }, f.pl.map(p => el('div', { class: p.bot ? 'bot' : '' }, dot(p), el('span', {}, p.name), el('small', {}, pathName(p))))),
    el('div', { class: 'set' }, el('span', {}, 'Số người chơi', el('small', {}, 'Thiếu người thì bot vào thay')), step(() => S.fill, v => { g.set.fill = Math.max(v, real); upd() }, RULES.min, RULES.max)),
    el('div', { class: 'set' }, el('span', {}, 'Số ván', el('small', {}, 'Khoảng ' + Math.round((S.rounds * (RULES.hide + S.hunt + RULES.result)) / 60) + ' phút cả trận')), step(() => S.rounds, v => { g.set.rounds = v; upd() }, 1, 8)),
    el('div', { class: 'set' }, el('span', {}, 'Thời gian săn'), step(() => S.hunt, v => { g.set.hunt = v; upd() }, 60, 240, 30, mmss)),
    el('div', { class: 'foot' }, el('button', { class: 'btn', on: { click: goHome } }, 'Rời phòng'), host ? el('button', { class: 'btn go', on: { click: () => { snd.initAudio(); app.game.start(); pushFull(); if (!input.touch) input.lock() } } }, 'Bắt đầu') : el('button', { class: 'btn', disabled: true, style: 'flex:1' }, 'Chờ chủ phòng bắt đầu'))))
  m.scrollTop = y
}
function results(m) {
  const f = app.full, me = mine(), fin = f.ph === 'final', by = [...f.pl].sort((a, b) => b.score - a.score), hiderWin = f.res.win === 'hider', top = by[0]
  m.className = 'side'
  m.replaceChildren(card('wide', [el('span', {}, fin ? 'Tổng kết trận' : `Hết ván ${f.rd}/${f.set.rounds}`), el('span', { class: 'bars' })],
    el('div', { class: 'verdict' + (hiderWin ? ' good' : '') }, fin ? top.name + ' vô địch' : hiderWin ? 'Người trốn thắng' : 'Thợ săn thắng'),
    el('p', { class: 'note', style: 'margin:0' }, hiderWin ? `${f.res.alive.length} người trốn được tới cùng: ${f.res.alive.map(nameOf).join(', ')}` : `Bắt hết sau ${Math.round(f.set.hunt - f.res.left)} giây.`),
    el('div', { class: 'res' }, by.map(p => el('div', { class: p === me ? 'self' : '' }, dot(p), el('span', { class: 'n' }, p.name, el('small', {}, p.first ? `thợ săn, bắt ${p.got}` : p.role === 'hider' ? 'trốn được' : p.got ? `bị bắt, bắt lại ${p.got}` : 'bị bắt')), el('span', { class: 'p' }, '+' + p.rs), el('span', { class: 't' }, String(p.score))))),
    el('div', { class: 'foot' }, el('button', { class: 'btn', on: { click: goHome } }, 'Rời phòng'),
      fin ? (isHost() ? el('button', { class: 'btn go', on: { click: () => { app.game.toLobby(); pushFull() } } }, 'Về phòng chờ') : el('button', { class: 'btn', disabled: true, style: 'flex:1' }, 'Chờ chủ phòng'))
        : isHost() ? el('button', { class: 'btn go', on: { click: () => { app.game.t = 0; if (!input.touch) input.lock() } } }, 'Ván tiếp theo') : el('button', { class: 'btn', disabled: true, style: 'flex:1' }, 'Ván mới tự bắt đầu'))))
  hint()
}
function modal(...kids) { const d = $('#modal'); d.replaceChildren(card('wide', [el('b', {}, 'Núp!'), el('span', { class: 'bars' })], ...kids)); d.hidden = false; hint(); return d }
function closeModal() { $('#modal').hidden = true; hint() }
$('#modal').addEventListener('click', e => { if (e.target.id === 'modal') closeModal() })
const closeBtn = (t = 'Đóng') => el('button', { class: 'btn go', on: { click: closeModal } }, t)
function help() {
  modal(el('h2', {}, 'Cách chơi'), el('div', { class: 'help' },
    el('p', {}, 'Người trốn có 25 giây để biến thành một món đồ nhỏ và tìm chỗ hợp lý. Đứng yên thì không ai phân biệt được.'),
    el('p', { class: 'r' }, 'Thợ săn đi tìm và bắn món đáng ngờ. Bắn nhầm đồ thật thì bị khựng 2 giây. Ai bị bắt sẽ thành thợ săn.'),
    el('p', { class: 'y' }, 'Khoảng 30 giây một lần, người trốn tự phát ra tiếng. Thợ săn thấy vòng cung đỏ chỉ hướng, nên tắt loa vẫn chơi được.'),
    el('p', {}, 'Trốn được 1 giây là 1 điểm, gấp đôi khi thợ săn ở gần. Sống tới cùng thêm 50 điểm. Bắt một người được 60 điểm.')),
    el('div', { class: 'ktab' }, ...[['W A S D', 'Di chuyển (điện thoại: vuốt nửa trái màn hình)'], ['Chuột trái', 'Biến hình hoặc bắn'], ['Q R', 'Xoay món đồ, hoặc lăn chuột'], ['Space', 'Nhảy, kể cả nhảy lên bàn'], ['T', 'Trêu thợ săn, +10 điểm'], ['` (dưới Esc)', 'Hiện bảng tính che màn hình. Bấm lại để chơi tiếp. Điện thoại: chạm 3 ngón tay']].flatMap(([a, b]) => [el('kbd', {}, a), el('span', {}, b)])), closeBtn('Đã hiểu'))
}
function pause() {
  input.unlock()
  modal(el('h2', {}, app.solo ? 'Tạm nghỉ' : 'Phòng ' + app.code), app.net && !isHost() ? el('p', { class: 'note', style: 'margin:0 0 14px' }, `Kết nối ${app.net.pathOf(app.host) === 'relay' ? 'dự phòng' : 'trực tiếp'}${app.ping ? ', độ trễ ' + Math.round(app.ping) + ' ms' : ''}`) : null,
    el('div', { class: 'foot', style: 'flex-wrap:wrap' }, el('button', { class: 'btn', on: { click: help } }, 'Cách chơi'), el('button', { class: 'btn', on: { click: () => { closeModal(); goHome() } } }, 'Rời phòng'), closeBtn('Chơi tiếp')))
}
function netTest() {
  const list = el('div', { class: 'probe' }), out = el('p', { class: 'note' }, 'Đang kiểm tra, mất khoảng 10 giây...'), acts = el('div', { class: 'foot' }, closeBtn())
  modal(el('h2', {}, 'Kiểm tra mạng'), el('p', { class: 'note', style: 'margin:0' }, 'Chạy ở đúng mạng bạn sẽ dùng để chơi, ví dụ wifi công ty và 4G.'), list, out, acts)
  const say = r => r.kind === 'direct' ? (r.ok ? (r.strict ? ['Chặt, có thể khó nối', 'n'] : ['Mở', 'y']) : ['Bị chặn', 'n']) : r.kind === 'find' ? (r.ok ? [`Tới được ${r.n}/${r.all}`, 'y'] : ['Không tới được', 'n']) : r.ok ? [`Tới được, ${r.ms} ms`, 'y'] : ['Không tới được', 'n']
  const draw = rows => list.replaceChildren(...rows.map(r => { const [t, c] = say(r); return el('div', {}, el('span', {}, r.kind === 'relay' ? 'Trạm dự phòng ' + r.name : r.name), el('b', { class: c }, t)) }))
  probe(draw).then(r => {
    const v = r.direct ? 'Mạng này chơi tốt. Các máy nối thẳng với nhau.' : r.relay ? 'Mạng này chơi được qua đường dự phòng. Độ trễ cao hơn một chút.' : 'Mạng này đang chặn cả hai đường. Thử chuyển sang 4G, hoặc nhờ IT mở các địa chỉ bên trên.'
    out.textContent = v; out.style.fontWeight = 700
    acts.prepend(el('button', { class: 'btn', on: { click: e => { const t = v + '\n' + r.rows.map(x => `- ${x.name}: ${say(x)[0]}`).join('\n'); navigator.clipboard && navigator.clipboard.writeText(t).then(() => (e.target.textContent = 'Đã sao chép')) } } }, 'Sao chép kết quả'))
  })
}

// ============ khởi động ============
;(async () => {
  try { await Promise.race([Promise.all([500, 700, 900].map(w => document.fonts.load(`${w} 20px "Be Vietnam Pro"`, 'Núp ẩế'))), new Promise(r => setTimeout(r, 1500))]) } catch {}
  try { view = new View($('#c')) } catch (e) { $('#menu').replaceChildren(card('', [el('b', {}, 'Núp!')], el('h2', {}, 'Máy này chưa mở được đồ họa 3D'), el('p', { class: 'note' }, 'Thử Chrome hoặc Edge bản mới, và bật tăng tốc phần cứng trong cài đặt trình duyệt.'))); throw e }
  app.view = view; app.input = input; app.Game = Game
  addEventListener('resize', () => view.size())
  addEventListener('hashchange', () => { if (app.screen === 'home') { menuKey = ''; menu() } })
  addEventListener('pagehide', () => { if (app.net) app.net.shout({ k: 'bye' }) })
  addEventListener('beforeunload', e => { if (app.net && app.screen === 'game') e.preventDefault() })
  if (input.touch) document.body.classList.add('touch')
  const c = clean(location.hash.slice(1))
  if (c.length === 5 && app.name && store(sessionStorage, 'nup.host') === c) joinRoomAs(c) // chủ phòng tải lại trang
  else menu()
  requestAnimationFrame(frame)
})()
