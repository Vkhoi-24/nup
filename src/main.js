import qrcode from 'qrcode-generator'
import { makeMap, propBox, THEMES, FURN } from './core/map.js'
import { THEME_IDS } from './core/themes/index.js'
import { PROPS, T, formOf, formType, bodyDims } from './core/props.js'
import { Game, RULES, decoyGap, swapGap, EVENTS, swapForm, tune, huntersFor, MODES } from './core/game.js'
import { castShot } from './core/bot.js'
import { dirOf } from './core/world.js'
import { clamp, lerp, lerpAngle, wrapPi } from './core/rng.js'
import { View } from './view/view.js'
import { PLAYER_COLORS } from './view/models.js'
import { Net, probe } from './net/net.js'
import { Input } from './ui/input.js'
import { Sheet, ICON_GAME, ICON_SHEET } from './ui/sheet.js'
import * as snd from './ui/audio.js'
import { THUMBS } from './ui/thumbs.js'
import { ICONS } from './ui/icons.js'
import { scr, fit, lockWide, freeWide } from './ui/screen.js'
import { MiniMap } from './ui/minimap.js'
import { cleanName, short, initial } from './ui/names.js'
import { FACES, faceOf, imgOf, known, okFace, setFace, shrink } from './ui/avatar.js'

const $ = s => document.querySelector(s)
const el = (tag, attrs = {}, ...kids) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(attrs)) { if (k === 'on') for (const [n, f] of Object.entries(v)) e.addEventListener(n, f); else if (k === 'class') e.className = v; else if (v === true) e.setAttribute(k, ''); else if (v !== false && v != null) e.setAttribute(k, v) } e.append(...kids.flat(9).filter(x => x != null)); return e }
const store = (area, k, v) => { try { if (v === undefined) return area.getItem(k); area.setItem(k, v) } catch { return null } }
const ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
const rid = n => Array.from(crypto.getRandomValues(new Uint8Array(n)), b => ABC[b % ABC.length]).join('')
const clean = s => s.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5)
const mmss = t => { t = Math.max(0, Math.ceil(t)); return Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0') }

const app = {
  id: store(sessionStorage, 'nup.id') || rid(8), name: store(localStorage, 'nup.name') || '',
  screen: 'home', net: null, game: null, full: null, epoch: 0, host: null, by: new Map(), buf: new Map(), tl: 0, delay: 130,
  code: '', body: null, form: -1, py: 0, yaw: 0, pitch: -0.1, tcd: 0, still: 0, dist: 3, boss: false, roundKey: '', lastHost: 0, off: null, late: 0, sw: 0, rdc: 0, dk: 0, blind: 0, rp: new Map(), ice: 0, am: RULES.ammo, rl: 0, ft: 0, ey: 0, cold: new Map(), bump: new Map(), shows: []
}
const opt = Object.assign({ sens: 1, vol: 0.7, gfx: 'auto', inv: false }, (() => { try { return JSON.parse(localStorage.getItem('nup.opt')) } catch { return null } })())
const saveOpt = () => store(localStorage, 'nup.opt', JSON.stringify(opt))
store(sessionStorage, 'nup.id', app.id)
setFace(app.id, store(localStorage, 'nup.ava') || '')
window.__nup = app
const modeOf = f => MODES[f && f.md] || MODES.classic
const K = () => tune((app.full && app.full.aid) || 0) // các mốc thời gian tự chỉnh theo cỡ phòng

const icon = document.querySelector('link[rel=icon]'); icon.href = ICON_GAME
let view, input
const mini = new MiniMap($('#mini'))
const sheet = new Sheet($('#sheet'), () => bossOff())

// ============ nút che màn hình ============
// who: người bấm báo động ở máy khác. Không có who nghĩa là chính mình bấm, và mình báo cho cả phòng
// Ai bấm cũng báo, kể cả khi máy mình đang mở sẵn bảng tính: người khác có thể đã tắt rồi
let ask = 0
function shoutAlarm() {
  const net = app.net, k = app.full.al ? app.full.al[0] : 0, i = Math.random().toString(36).slice(2, 9), t0 = performance.now(), id = ++ask
  const go = () => {
    const me = mine(); if (id !== ask || app.net !== net || !me || performance.now() - t0 > 9000) return
    const al = app.full.al; if (al && al[0] > k && al[1] === me.n) return // chủ phòng đã nhận
    act({ a: 'alarm', i }); if (!app.game) setTimeout(go, 600) // gói rơi hoặc đang đổi chủ phòng thì gửi lại
  }
  go()
}
function boss(on, who) {
  if (on && !who && app.full && mine()) shoutAlarm()
  if (on === app.boss) return
  app.boss = on
  snd.setBoss(on)
  document.title = on ? 'KQKD_2026_v3_final.xlsx' : 'Núp'
  icon.href = on ? ICON_SHEET : ICON_GAME
  if (on) { input.unlock(); input.reset(); app.onAt = performance.now(); sheet.open(who, input.touch) } else { app.offAt = performance.now(); sheet.close(); input.grab() }
  hint()
}
// Nút Xong trên điện thoại nằm gần nút Báo động, nên cú chạm thừa ngay sau khi báo động không được tính
function bossOff() { if (input.touch && performance.now() - app.onAt < 700) return; boss(false) }

// ============ phòng ============
const isHost = () => !!app.game
const mine = () => app.full && app.full.pl.find(p => p.id === app.id)
const humans = () => app.full.pl.filter(p => !p.bot && p.id !== app.id).map(p => p.id)
const cast = (d, lossy) => app.net && app.net.cast(d, humans(), lossy)

function emit(ev) { onEvent(ev); cast({ k: 'E', e: app.epoch, v: ev }) }
// số người thật mà chủ phòng còn nghe thấy trong 5 giây gần nhất, dùng để phân xử khi có hai chủ phòng. Tính theo tin thật sự nhận được (hd), không theo at, vì at được đặt sẵn lúc tiếp quản
const heard = () => { const now = performance.now(); return now - (app.wokeAt || -1e9) < 7000 ? 1 : 1 + app.game.list.filter(p => !p.bot && p.id !== app.id && p.hd && now - p.hd < 5000).length }
const packF = () => ({ k: 'F', e: app.epoch, h: app.id, a: heard(), g: app.game.full() })
function pushFull() { const G = app.game; if (G.phase === 'lobby' && (!G.nx || !G.set.maps.includes(G.nx[0]))) G.nx = G.draw(); app.full = app.game.full(); app.sentRev = app.game.rev; app.sentAt = performance.now(); applyFull(app.full); cast(packF()) }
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
  Object.assign(app, { net: null, game: null, full: null, host: null, roundKey: '', phase: null, code: '', off: null, alk: null, pz: null }); dark(0); snd.ambient('')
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
  if (m.k === 'av' || m.k === 'aq') return onFace(id, m)
  if (m.k === 'F' && m.g && Array.isArray(m.g.pl)) {
    const older = m.e < app.epoch || (m.e === app.epoch && app.host && app.host !== m.h && app.host < m.h)
    if (app.game) {
      if (m.h === app.id) return
      if (older) return tellF(id) // chủ cũ quay lại: báo cho họ biết phòng đã đổi chủ
      if (heard() > (m.a || 1)) { app.epoch = m.e + 1; pushFull(); app.net.shout(packF()); return } // bên kia chỉ là máy bị rớt mạng tự lập phòng
      app.game = null // nhường
    } else if (older) return
    if (app.epoch !== m.e || app.host !== m.h) app.off = app.alk = null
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
// Ảnh đại diện: thiếu của ai thì hỏi người đó ('aq'), ai đổi ảnh thì tự báo ('av'). Chỉ trao đổi với người đang ở trong phòng
const human = id => app.full && app.full.pl.some(p => p.id === id && !p.bot)
const askedFace = new Map(), sentFace = new Map()
function onFace(id, m) {
  if (id === app.id || !human(id)) return
  if (m.k === 'aq') { const t = performance.now(); if (t - (sentFace.get(id) || -9e9) < 1000) return; sentFace.set(id, t); return app.net.send(id, { k: 'av', d: faceOf(app.id) }) }
  if (setFace(id, m.d)) facesNew()
}
function facesTick(now) {
  if (!app.net || !app.full || app.solo || now - (app.faceAt || 0) < 1000) return
  app.faceAt = now
  for (const p of app.full.pl) if (!p.bot && p.id !== app.id && !known(p.id)) { const [t, n] = askedFace.get(p.id) || [0, 0]; if (now - t > Math.min(15000, 1500 * (n + 1))) { askedFace.set(p.id, [now, n + 1]); app.net.send(p.id, { k: 'aq' }) } }
  if (app.faceAgain && now > app.faceAgain) { app.faceAgain = 0; tellFace() } // gửi lại một lần, phòng khi đường dự phòng làm rơi gói
}
const tellFace = () => { if (app.net && app.full && !app.solo) app.net.cast({ k: 'av', d: faceOf(app.id) }, app.full.pl.filter(p => !p.bot && p.id !== app.id).map(p => p.id)) }
function facesNew() { app.faceRev = (app.faceRev || 0) + 1; menu(); if (app.screen === 'game' && app.full) hud() }
function myFace(d) { d = okFace(d); if (!setFace(app.id, d)) return; store(localStorage, 'nup.ava', d); tellFace(); app.faceAgain = performance.now() + 3000; facesNew() }
const touch = id => { const p = app.game.players.get(id); if (p) p.at = p.hd = performance.now(); const q = app.net.peers.get(id); if (q) q.gone = 0 }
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
  app.epoch += 1; app.host = app.id; app.off = null
  app.game = Game.restore(f, st, emit)
  for (const p of app.game.players.values()) if (!p.bot) p.at = now
  for (const p of app.full.pl) if (!p.bot && !app.game.players.has(p.id)) app.game.gone.set(p.id, { score: p.score, hc: p.hc, s: p.s }) // chủ cũ quay lại thì vẫn còn điểm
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
  facesTick(now)
  clocks(dt)
  sendMe()
}
// Đồng hồ riêng của mình: hạn đổi đồ, máy dò, cúp điện. Chạy ở đây để vẫn đúng khi tab bị ẩn.
function clocks(dt) {
  if (app.phase !== 'hunt' || !app.full || app.pz) return
  if (app.rdc > 0) app.rdc = Math.max(0, app.rdc - dt)
  if (app.dcd > 0) app.dcd = Math.max(0, app.dcd - dt)
  if (app.dk > 0 && (app.dk -= dt) <= 0) dark(0)
  if (app.role === 'ice' && !(app.rp.get(mine()?.n) > 0)) app.ice = Math.max(0, (app.ice || 0) - dt)
  if (app.rl > 0 && (app.rl -= dt) <= 0) { app.rl = 0; app.am = RULES.ammo; if (app.role === 'hunter') snd.play('lock') }
  if (app.ft > 0) app.ft = Math.max(0, app.ft - dt)
  if (app.ey > 0) app.ey = Math.max(0, app.ey - dt)
  const S = app.full.set
  if (app.role !== 'hider' || !S.swap || !app.body) return
  const was = app.sw; app.sw -= dt
  if (was > 5 && app.sw <= 5) { snd.play('tick'); toast('Sắp bị đổi sang món khác, chuẩn bị chỗ đứng') }
  if (app.sw <= 0) forceSwap('Hết hạn, bạn thành')
}
function sendMe() {
  if (!app.body || !app.full || app.full.ph === 'lobby') return
  const b = app.body, r = v => Math.round(v * 100) / 100
  const s = [r(b.x), r(b.y), r(b.z), r(app.bodyYaw || 0), r(app.pitch), app.form, r(app.py), (app.moving ? 1 : 0) | (b.ground ? 0 : 4), app.full.rd, app.boss ? 1 : 0]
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
    if (key !== app.roundKey || !app.map) app.map = app.nextMap && app.nextMap.seed === f.seed && app.nextMap.th === f.th ? app.nextMap : makeMap(f.seed, f.th)
    if (key !== app.roundKey) startRound(f, me)
    const was = me && old.get(me.n)
    if (was && key === app.roundKey && app.role !== me.role) { if (me.role === 'hunter') becomeHunter(app.role === 'ice'); else if (me.role === 'ice') becomeIce(); else if (app.role === 'ice') becomeFree() }
    app.role = me.role
    if (app.role !== 'hider' && app.form >= 0 && app.body) setForm(-1)
  }
  if (me && f.ph === 'hunt') {
    if (app.ch && !app.ch[0] && me.ch[0] && me.role === 'hider') { app.refill = performance.now(); snd.play('lock') } // mồi vừa hồi
    app.ch = me.ch; if (Math.abs((app.dcd || 0) - (me.dcd || 0)) > 1.6) app.dcd = me.dcd || 0
    if (app.role === 'hunter' && Math.abs(app.rdc - me.rdc) > 1.6) app.rdc = me.rdc; if (me.am != null && (me.am < app.am - 1 || me.am > app.am)) app.am = me.am; if (Math.abs(app.rl - (me.rl || 0)) > 0.8) app.rl = me.rl || 0; if (Math.abs(app.ft - (me.ft || 0)) > 0.8) app.ft = me.ft || 0; if (Math.abs(app.ey - (f.ey || 0)) > 0.8) app.ey = f.ey || 0; if (me.ice != null && Math.abs(app.ice - me.ice) > 1.2) app.ice = me.ice; if (f.dk > 0 !== app.dk > 0) dark(f.dk) }
  if (f.ph !== 'hunt' && app.dk) dark(0)
  { const now = performance.now(); for (const p of f.pl) if (p.role === 'ice') app.cold.set(p.n, now + (p.ice || 0) * 1000); else app.cold.delete(p.n) }
  app.tl = f.t; app.pz = f.pz ? [f.pz.n, f.pz.c, f.pz.w] : null
  if (f.al) { if (app.alk != null && f.al[0] > app.alk) alarm(f.al[0], f.al[1]); app.alk = Math.max(app.alk || 0, f.al[0]) } // phòng khi gói báo động bị rơi
  if (f.ph !== app.phase) { const p = app.phase; app.phase = f.ph; phase(f, p) }
  else if (f.ph === 'lobby' && me) menu()
  hud()
}
function applyFast(s) {
  if (!app.full || s[0] !== app.full.rd) return
  app.tl = s[1]; app.pz = s[4] || null
  // giờ của chủ phòng: lọc lấy độ lệch nhỏ nhất để hình chạy đều dù gói tin đến lúc nhanh lúc chậm
  const t = s[3], d = performance.now() - t
  if (app.off == null || Math.abs(d - app.off) > 900) { app.off = d; app.late = 30; for (const b of app.buf.values()) if (b.length) b.splice(0, b.length, { ...b[b.length - 1], t: t - 60 }) }
  app.off = d < app.off ? d : app.off + (d - app.off) * 0.008
  app.late = Math.max(app.late * 0.992, d - app.off)
  app.delay = lerp(app.delay, clamp(72 + app.late * 1.1, 80, 460), 0.05)
  for (const a of s[2]) {
    const o = { t, x: a[1], y: a[2], z: a[3], yaw: a[4], pitch: a[5], form: a[6], py: a[7], fl: a[8] }
    if (a[9] || app.rp.get(a[0])) app.rp.set(a[0], a[9] || 0)
    let b = app.buf.get(a[0]); if (!b) app.buf.set(a[0], (b = []))
    const l = b[b.length - 1]
    if (l && l.form !== o.form && app.phase !== 'result') { const me = mine(); if (!(me && a[0] === me.n)) { view.poof(o.x, o.y, o.z, '#fff', 12); snd.play('poof', [o.x, o.y + 0.4, o.z], 0.9) } }
    b.push(o); if (b.length > 24) b.shift()
  }
}
function startRound(f, me) {
  app.roundKey = f.rd + ':' + f.seed
  app.buf.clear(); app.rp.clear()
  view.buildMap(app.map)
  const d = bodyDims(-1)
  app.body = { x: me.sp[0], y: 0, z: me.sp[1], vy: 0, r: d.r, h: d.h, ground: true }
  const free = app.map.world.unstick(app.body.x, 0, app.body.z, d.r, d.h); if (free) { app.body.x = free[0]; app.body.z = free[2] }
  Object.assign(app, { form: -1, py: 0, yaw: Math.atan2(-me.sp[0], -me.sp[1]) || 0, pitch: -0.12, stun: 0, tcd: 0, role: me.role, moving: false, cd: 0, warned: false, sw: swapGap(f.set), ch: me.ch || [0, 0], dcd: 0, rdc: 4, blind: 0, eyeY: null, vx: 0, vz: 0, coy: 0, buff: 0, lockd: false, near: 0, ice: 0, am: RULES.ammo, rl: 0, ft: 0, ey: 0 }); app.cold.clear(); app.bump.clear(); app.shows = []
  mini.set(app.map)
  // quay mặt về hướng thoáng để máy quay phía sau không bị tường hay ghế che
  let bs = -1; for (let i = 0; i < 12; i++) { const a = app.yaw + i * 0.5236, c = (k, q, m) => app.map.world.castStatic([app.body.x, 0.9, app.body.z], [Math.sin(a) * k, q, Math.cos(a) * k], m), v = Math.min(3.4, c(-1, 0.1, 3.4)) * 3 + c(1, 0, 14) * 0.5 - (i ? 0.6 : 0); if (v > bs) { bs = v; app.bodyYaw = a } }
  app.yaw = wrapPi(app.bodyYaw); app.nextMap = null
  dark(0); snd.ambient(f.th)
  play3d(true)
}
function dark(t) { app.dk = t > 0 ? t : 0; if (view) { view.darkTo = t > 0 ? 1 : 0; view.torchOn = app.role === 'hunter' } document.body.classList.toggle('dark', t > 0) }
// điện thoại đang chơi thì luôn là màn hình ngang; phòng chờ và trang đầu vẫn theo chiều cầm máy
const turned = () => { fit(input && input.touch && input.live); if (view) view.size() }
function play3d(on) {
  input.live = on; input.reset(); input.fresh = true; $('#hud').hidden = !on; turned(); if (!on) { app.wide = false; if (input.touch) freeWide() } if (!on) $('#reveal').hidden = true
  if (!on) input.unlock()
  hint()
}
function phase(f, was) {
  const me = mine()
  if (f.ph === 'lobby') { app.screen = 'lobby'; app.roundKey = ''; snd.ambient(''); play3d(false); $('#blind').hidden = true; menu(); return }
  if (!me) return
  app.screen = 'game'
  if (f.ph === 'hide') {
    menu(); $('#feed').textContent = ''
    reveal(f, me.role === 'hunter'); if (scr.rot && f.rd === 1) toast('Cầm ngang điện thoại để chơi')
    if (me.role === 'hider') tip('morph')
    input.grab()
    snd.play('go')
  } else if (f.ph === 'hunt') {
    menu()
    app.sw = swapGap(f.set)
    if (me.role === 'hunter') { banner('Đi săn!', { rescue: 'Bắn trúng là đóng băng. Coi chừng đồng đội họ tới cứu', star: 'Canh các ngôi sao, đừng để họ gom đủ' }[f.md] || 'Tìm món đồ đáng ngờ rồi bắn', true); tip('hunt') }
    else { if (app.form < 0) forceSwap('Hết giờ, bạn thành'); banner('Thợ săn đã xuất phát', f.md === 'star' ? `Gom đủ ${f.sc[1]} sao trước khi hết giờ` : f.md === 'rescue' ? 'Thấy biển cứu hộ thì chạy tới ngay, cứu được có thưởng' : f.set.swap ? `Cứ ${swapGap(f.set)} giây phải đổi sang món khác` : 'Đứng yên và giữ bình tĩnh', true); tip(f.md === 'star' ? 'star' : f.md === 'rescue' ? 'rescue' : 'swap') }
    snd.play('go')
  } else if (f.ph === 'result' || f.ph === 'final') {
    const win = (f.res.win === 'hider') === (me.role !== 'hunter' || (!me.first && f.res.win === 'hider' && f.res.alive.includes(me.n)))
    snd.play(win ? 'win' : 'lose')
    setTimeout(() => { if (app.full && (app.full.ph === 'result' || app.full.ph === 'final')) { input.unlock(); menu() } }, 1500)
    if (was === 'hunt') banner(f.res.win === 'hider' ? 'Người trốn thắng!' : 'Thợ săn thắng!', '', f.res.win !== 'hider')
  }
}
function becomeHunter(cold) {
  const b = app.body
  view.poof(b.x, b.y, b.z, '#ee6a58', 20, 1.2)
  setForm(-1); app.stun = RULES.caughtStun; app.rdc = 8; app.dcd = 0; app.lockd = false; mini.seen.clear(); if (view) view.torchOn = true
  clearTimeout(tipT); $('#tip').classList.remove('on'); tip('hunt')
  banner(cold ? 'Không ai cứu kịp' : 'Bị bắt!', 'Vài giây nữa bạn thành thợ săn', true); snd.play('caught')
}
function becomeIce() {
  const b = app.body
  view.poof(b.x, b.y, b.z, '#bfeaff', 24, 1.2); setForm(-1); app.lockd = false; app.ice = RULES.ice; app.dcd = 0
  clearTimeout(tipT); $('#tip').classList.remove('on')
  banner('Đóng băng!', `${RULES.ice} giây để được cứu. ${input.touch ? 'Chạm nút tròn' : 'Bấm chuột'} để kêu cứu`, true); snd.play('ice')
}
function becomeFree() {
  app.sw = swapGap(app.full.set); app.tcd = 0; app.dcd = 0; app.ice = 0
  banner('Được cứu rồi!', 'Biến hình lại ngay, bạn đang chạy nhanh. Bị bắt lần nữa là thành thợ săn'); snd.play('thaw')
}
function setForm(f) {
  const b = app.body, d = bodyDims(f), p = app.map.world.unstick(b.x, b.y, b.z, d.r, d.h, f < 0 ? 2.5 : 1.1)
  if (!p) return false
  b.x = p[0]; b.y = p[1]; b.z = p[2]; b.r = d.r; b.h = d.h; b.vy = 0; app.form = f
  return true
}
// Đổi bắt buộc: thử vài món, ưu tiên món đứng vừa đúng chỗ hiện tại
function forceSwap(say) {
  const b = app.body, w = app.map.world
  for (let i = 0; i < 26; i++) {
    const f = swapForm(app.map, app.form, b.y - app.map.base(b.y) > 0.3), d = bodyDims(f)
    if (i < 16 && !w.free(b.x, b.y, b.z, d.r, d.h)) continue
    if (setForm(f)) break
  }
  app.sw = swapGap(app.full.set); app.tcd = 0
  if (app.form < 0) return
  view.poof(b.x, b.y, b.z, '#f2b134', 18, 1.1); snd.play('poof'); toast(`${say} ${PROPS[formType(app.form)].name.toLowerCase()}`); hud()
}
const nameOf = (n, k = 20) => { const p = app.by.get(n); return p ? short(p.name, k) : '?' }
const ic = k => { const e = el('span', { class: 'ic' }); e.innerHTML = ICONS[k]; return e }
const tagOf = n => { const p = app.by.get(n); return el('b', { style: '--c:' + PLAYER_COLORS[((p && p.color) || 0) % 10] }, nameOf(n, 16)) }
// Báo động từ một người trong phòng: máy mình cũng mở bảng tính ngay
function alarm(k, n) {
  if (k <= (app.alk || 0)) return
  app.alk = k; const me = mine()
  if (!app.boss && !(me && me.n === n)) boss(true, nameOf(n, 18))
}
function onEvent(v) {
  const me = mine()
  if (v.e === 'alarm') return alarm(v.k, v.n)
  if (v.e === 'go') { if (app.screen === 'game' && !app.boss) { snd.play('go'); hint() } return }
  if (v.e === 'shot') {
    const s = app.by.get(v.n), b = app.buf.get(v.n), l = b && b[b.length - 1]
    const self = me && v.n === me.n
    if (l && !self) { const f = dirOf(l.yaw, l.pitch); view.beam([l.x + f[0] * 0.5 - f[2] * 0.2, l.y + 0.95, l.z + f[2] * 0.5 + f[0] * 0.2], v.end, '#ff5b4d'); snd.play('scan', [l.x, l.y + 1, l.z]) }
    if (v.res === 'decoy') { view.poof(v.end[0], Math.max(0, v.end[1] - 0.3), v.end[2], '#b58be0', 24, 1.2); view.text(v.end[0], v.end[1] + 0.45, v.end[2], 'Mồi giả!', '#7a4fb0', 0.34); snd.play('wrong', self ? null : v.end); if (self) app.stun = K().wrongStun; if (me && v.q === me.n) { pop(`+${RULES.fool}`, `Mồi giả lừa được ${nameOf(v.n)}`); snd.play('pop') } }
    if (v.res === 'wrong') { view.bump(v.o); view.text(v.end[0], v.end[1] + 0.35, v.end[2], 'Đồ thật!', '#d83a34', 0.26); snd.play('wrong', self ? null : v.end); if (self) app.stun = K().wrongStun }
    if (v.res === 'hit') { view.poof(v.end[0], Math.max(0, v.end[1] - 0.3), v.end[2], '#f2b134', 22, 1.2); view.text(v.end[0], v.end[1] + 0.5, v.end[2], 'Bắt được!', '#1f7a72', 0.36); snd.play('hit', self ? null : v.end) }
    if (self && v.res && v.res !== 'miss') hitmark(v.res === 'hit')
  } else if (v.e === 'caught') {
    feed([tagOf(v.by), ic('gun'), tagOf(v.n), v.f >= 0 ? el('small', {}, PROPS[formType(v.f)].name.toLowerCase()) : null], 'k' + (me && (v.by === me.n || v.n === me.n) ? ' mine' : ''))
    if (me && v.by === me.n) pop('+60', (v.i ? 'Đóng băng ' : 'Bắt được ') + nameOf(v.n))
    if (v.i && me && v.n !== me.n && app.role === 'hider') { banner(`Cứu ${nameOf(v.n, 14)}!`, `Chạy theo biển cứu hộ, đứng cạnh ${RULES.save} giây`, false, 'ice'); app.bump.set(v.n, performance.now()); snd.play('sos') }
  }
  else if (v.e === 'thaw') {
    view.poof(v.x, v.y + 0.4, v.z, '#bfeaff', 26, 1.3); snd.play('thaw', me && (v.by === me.n || v.n === me.n) ? null : [v.x, v.y + 1, v.z])
    feed([tagOf(v.by), ic('ice'), tagOf(v.n), el('small', {}, 'được cứu')], 'k' + (me && (v.by === me.n || v.n === me.n) ? ' mine' : ''))
    if (me && v.by === me.n) pop(`+${RULES.saved}`, 'Cứu được ' + nameOf(v.n) + ', hồi đủ kỹ năng')
  } else if (v.e === 'sos') {
    if (me && app.role === 'hider') { app.bump.set(v.n, performance.now()); snd.play('sos', [v.x, v.y + 1, v.z]) }
    else snd.play('ice', [v.x, v.y + 1, v.z])
  } else if (v.e === 'reload') {
    const self = me && v.n === me.n; snd.play('reload', self ? null : [v.x, v.y + 1, v.z])
    if (v.c) view.ring(v.x, v.y, v.z, RULES.startle, '#f2b134')
    if (self) { app.rl = RULES.reload; app.am = 0; banner(v.c ? `${v.c} người giật mình` : 'Hết đạn', v.c ? 'Bóng của họ đang hiện xuyên tường' : `Đang thay băng, ${RULES.reload} giây nữa bắn tiếp`, true) }
    else if (me && app.role === 'hider' && dist3(v, app.body) < 16) toast(`Thợ săn hết đạn, bạn có ${RULES.reload} giây để đổi chỗ`)
  } else if (v.e === 'melt') feed([tagOf(v.n), ' thành thợ săn'])
  else if (v.e === 'star') {
    view.poof(v.x, v.y + 0.4, v.z, '#ffd23e', 22, 1.1); snd.play('star', me && v.n === me.n ? null : [v.x, v.y + 0.6, v.z])
    if (me && v.n === me.n) { pop(`+${RULES.star}`, `Sao ${v.c}/${app.full.sc[1]}` + ({ decoy: ', hồi mồi giả', smoke: ', hồi bom khói' }[v.k] || '')); app.ft = RULES.haste }
    if (v.ey) { app.ey = RULES.eye; if (app.role === 'hider') { banner('Mắt thần!', `Cả đội nhìn thấy thợ săn trong ${RULES.eye} giây`); snd.play('radar') } else if (app.role === 'hunter') toast('Người trốn vừa mở Mắt thần, họ đang thấy bạn') }
    if (app.role === 'hunter') ear(v)
  }
  else if (v.e === 'taunt') {
    snd.playTaunt(v.k, [v.x, v.y + 0.3, v.z])
    if (!me) return
    if (me.role === 'hider') view.text(v.x, v.y + (me.n === v.n ? 1.0 : 0.9), v.z, '♪', '#2f5178', 0.3)
    else ear(v)
  } else if (v.e === 'show') { // bóng xuyên tường
    if (!me) return
    if (app.role === 'hunter') { app.shows = app.shows.filter(s => s.n !== v.n); app.shows.push({ n: v.n, d: v.d, x: v.x, y: v.y, z: v.z, t: performance.now() }); if (!app.showAt || performance.now() - app.showAt > 700) { app.showAt = performance.now(); snd.play('show') } }
    else if (v.n !== me.n) { if (app.role === 'hider') view.text(v.x, v.y + 0.9, v.z, '!', '#d83a34', 0.34) }
    else if (v.d) toast('Mồi giả vừa bị lộ thay bạn')
    else { toast(`Bạn vừa bị lộ! Thợ săn thấy bóng bạn xuyên tường ${String(RULES.show).replace('.', ',')} giây`); snd.play('seen'); const e = $('#seen'); e.className = ''; void e.offsetWidth; e.className = 'on' }
  } else if (v.e === 'drop') { snd.play('drop', [v.x, v.y + 0.5, v.z]); view.poof(v.x, v.y + 0.3, v.z, '#e6ebe8', 12); toast(app.role === 'hunter' ? 'Một quả bom khói vừa rơi xuống map' : 'Bom khói vừa rơi xuống map, chạy qua để nhặt') }
  else if (v.e === 'bomb') {
    view.poof(v.x, v.y + 0.4, v.z, '#cfd8d4', 14); snd.play('pop', me && v.n === me.n ? null : [v.x, v.y + 0.5, v.z])
    if (me && v.n === me.n) pop('+1', 'Bom khói' + (input.touch ? '' : ', bấm G để ném')); else if (app.role === 'hunter') toast('Có người vừa nhặt mất bom khói')
  } else if (v.e === 'haze') { if (me && v.n === me.n) fog(v.t) } else if (v.e === 'smoke') {
    view.smoke(v.x, v.y, v.z, RULES.smokeR, RULES.smokeT); snd.play('smoke', [v.x, v.y + 0.5, v.z])
    if (me && v.b.includes(me.n) && app.role === 'hunter') fog(RULES.smokeT)
    if (me && v.n === me.n) toast(v.b.length ? `Che mắt được ${v.b.length} thợ săn, chạy đi` : 'Không có thợ săn nào ở gần')
  } else if (v.e === 'radar') {
    view.ring(v.x, v.y, v.z, v.r || 10, '#ff5b4d'); snd.play('radar', me && v.n === me.n ? null : [v.x, v.y + 1, v.z])
    if (me && v.n === me.n) { app.rdc = Math.max(app.rdc, K().radarGap); mini.ping(v.x, v.z, v.r || 10); banner(v.c ? `${v.c} món đáng ngờ` : 'Không có ai', `trong vòng ${Math.round(v.r || 10)} mét quanh bạn`, !!v.c) }
    else if (me && v.q.includes(me.n)) toast('Máy dò của thợ săn vừa quét trúng bạn')
  } else if (v.e === 'warn') { banner(EVENTS[v.k], { dark: app.role === 'hunter' ? 'Sắp tối đen, bạn chỉ còn đèn pin để soi' : 'Sắp tối đen. Né luồng đèn pin của thợ săn', swap: 'Mọi người trốn sắp phải đổi đồ cùng lúc', roll: app.role === 'hunter' ? 'Bóng của mọi người trốn sắp hiện xuyên tường' : 'Mọi người trốn sắp bị lộ bóng cùng lúc' }[v.k]); snd.play('warn') }
  else if (v.e === 'event') {
    if (v.k === 'dark') { dark(RULES.dark); snd.play('power') }
    if (v.k === 'swap' && app.role === 'hider') forceSwap('Tổng đổi đồ, bạn thành')
    if (v.k !== 'swap' || app.role === 'hunter') feed([EVENTS[v.k]])
  } else if (v.e === 'join') { feed([short(v.name, 22) + ' vào phòng']); snd.play('ui') }
  else if (v.e === 'left') feed([short(v.name, 22) + ' đã rời phòng'])
  else if (v.e === 'newhost') feed([short(v.name, 22) + ' giữ phòng thay chủ cũ'])
}
function fog(t) { app.blind = t; const s = $('#smoke'); s.style.setProperty('--t', t + 's'); s.className = ''; void s.offsetWidth; s.className = 'on' } // mù vì bom khói
function ear(v) { // vòng cung chỉ hướng tiếng động, để chơi được cả khi tắt tiếng
  const b = app.body, dx = v.x - b.x, dz = v.z - b.z, d = Math.hypot(dx, dz)
  if (d > 24) return
  const w = d < 6 ? 34 : d < 13 ? 24 : 15, s = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
  s.setAttribute('viewBox', '-160 -160 320 320'); s.innerHTML = `<path d="M ${-Math.sin(w * 0.01745) * 130} ${-Math.cos(w * 0.01745) * 130} A 130 130 0 0 1 ${Math.sin(w * 0.01745) * 130} ${-Math.cos(w * 0.01745) * 130}" fill="none" stroke="#ff5b4d" stroke-width="${d < 6 ? 15 : d < 13 ? 10 : 6}" stroke-linecap="round"/>`
  s.dataset.a = Math.atan2(dx, dz); $('#ears').append(s); setTimeout(() => s.remove(), 1900)
}

// ============ điều khiển nhân vật ============
input = new Input($('#c'), $('#pad'), {
  boss: () => boss(true), bossOff: () => bossOff(), bossOn: () => app.boss,
  lock: () => hint(), turned: () => turned(), tap: () => { if (!app.wide) { app.wide = true; lockWide() } },
  esc: () => { if (!app.boss && performance.now() - (app.offAt || -1e9) > 500 && app.screen === 'game') pause() }, paused: () => !$('#modal').hidden && !!$('#modal').dataset.pause, resume: () => { if (!$('#modal').hidden) closeModal() }, mute: () => { mute(); toast(snd.isMuted() ? 'Đã tắt tiếng' : 'Đã bật tiếng') },
  playing: () => app.screen === 'game' && !app.boss && !$('#menu').children.length && $('#modal').hidden,
  hold: () => hold(), map: () => { if (app.screen === 'game') mini.toggle() },
  act: () => { snd.initAudio(); if (!app.body || app.boss) return; app.role === 'hunter' ? shoot() : app.role === 'ice' ? sos() : morph() },
  taunt: () => { if (app.role === 'ice') return sos(); if (!app.pz && app.phase === 'hunt' && app.role === 'hider') { if (app.tauntAt && performance.now() - app.tauntAt < RULES.tauntGap * 1000) return toast('Chờ vài giây rồi trêu tiếp'); app.tauntAt = performance.now(); act({ a: 'taunt', k: (Math.random() * 6) | 0 }); pop('+10', 'Trêu thợ săn') } },
  turn: d => { if (app.lockd || app.pz) return; if (app.form >= 0) app.py += (d * Math.PI) / 12 },
  skill: i => {
    if (app.pz || app.role === 'ice') return
    if (!app.body || app.boss || !app.full || !app.full.set.skill || app.phase !== 'hunt') { if (app.phase === 'hide' && app.role === 'hider') toast('Kỹ năng dùng được khi thợ săn xuất phát'); return }
    const b = app.body
    if (app.role === 'hunter') { if (app.rdc > 0) return toast(`Máy dò hồi sau ${Math.ceil(app.rdc)} giây`); if (!(app.stun > 0) && !(app.blind > 0)) act({ a: 'radar' }); return }
    if (i === 0 && app.dcd > 0) return toast(`Mồi giả hồi sau ${Math.ceil(app.dcd)} giây`)
    if (!app.ch || !app.ch[i]) return toast(i ? 'Hết bom khói. Nhặt thêm quả rơi trên map' : 'Bạn đã dùng kỹ năng này trong ván')
    if (i === 0) { if (app.form < 0) return toast('Biến hình trước đã'); act({ a: 'decoy', s: [b.x, b.y, b.z, app.py, app.form] }); snd.play('ui'); const old = (app.full.dc || []).some(d => d[6] === mine().n); toast(old ? 'Đã đặt mồi mới, mồi cũ biến mất' : 'Đã để lại mồi giả, chuồn thôi'); if (mine().dcd != null) app.dcd = decoyGap(app.full.set) }
    else act({ a: 'smoke', s: [b.x, b.y, b.z] })
    app.ch = app.ch.map((c, k) => (k === i ? c - 1 : c)); hud()
  }
})
// Khóa đứng yên, giống lệnh freeze của các máy chủ Prop Hunt trong CS: giữ nguyên vị trí và hướng xoay, chỉ còn máy quay là xoay được
function hold(v = !app.lockd) {
  if (app.pz || app.role !== 'hider' || !app.body || app.boss || (app.phase !== 'hide' && app.phase !== 'hunt')) return
  if (v && app.form < 0) return toast('Biến thành đồ vật rồi mới khóa được')
  app.lockd = v; app.nudge = performance.now(); snd.play('lock'); hud()
  toast(v ? `Đã khóa đứng yên. ${input.touch ? 'Chạm Khóa' : 'Bấm E'} lần nữa để mở` : 'Đã mở khóa')
}
// đang bị đóng băng thì kêu cứu: biển cứu hộ trên màn hình đồng đội nháy to lên
function sos() { const now = performance.now(); if (app.pz || app.phase !== 'hunt' || now - (app.sosAt || 0) < 3000) return; app.sosAt = now; act({ a: 'sos' }); snd.play('sos'); toast('Đã gọi đồng đội') }
const dist3 = (a, b) => Math.hypot(a.x - b.x, a.z - b.z) + (Math.abs(a.y - b.y) > 2.2 ? 7 : 0)
const canMove = () => !(app.stun > 0) && app.role !== 'ice' && !(app.role === 'hunter' && app.phase === 'hide') && !app.boss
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
const canMorph = () => app.phase === 'hide' || (app.phase === 'hunt' && app.form < 0) // hết giờ trốn thì chỉ người vừa được cứu, chưa có hình, mới được biến
function morph() {
  if (app.pz) return
  if (app.phase !== 'hide' && app.phase !== 'hunt') return
  if (app.stun > 0) return
  if (!canMorph()) return toast('Hết giờ trốn, không tự biến hình được nữa')
  if (app.lockd) return toast(`Đang khóa. ${input.touch ? 'Chạm Khóa' : 'Bấm E'} để mở rồi hãy biến hình`)
  const p = aimProp()
  if (!p) return toast('Lại gần và ngắm vào một món đồ nhỏ')
  const f = formOf(p.t, p.c)
  if (f === app.form) return toast('Bạn đang là món này rồi')
  if (!setForm(f)) return toast('Chỗ này chật quá, ra chỗ rộng hơn')
  app.py = p.yaw; if (app.phase === 'hunt') app.sw = swapGap(app.full.set)
  tip('still')
  view.poof(app.body.x, app.body.y, app.body.z, '#ffffff', 16); snd.play('poof'); app.dist = Math.min(app.dist, 1.4); hud()
}
function shoot() {
  if (app.pz || app.phase !== 'hunt' || app.stun > 0 || app.cd > 0) return
  if (app.full.set.ammo) { if (app.am < 1 || app.rl > 0) { snd.play('tick'); return } app.am-- }
  app.cd = RULES.shotGap
  const b = app.body, o = [b.x, b.y + 1.32, b.z], d = dirOf(app.yaw, app.pitch)
  const a = castShot(app.map.world, o, d, app.states.filter(s => s.role === 'hider'), app.full.dc || [])
  const h = view.hand.getWorldPosition(view.cam.position.clone())
  view.beam([h.x, h.y, h.z], a.end, '#ff5b4d'); view.recoil = 1; snd.play('scan')
  act(a)
}
function stepMe(dt) {
  const b = app.body, i = input.read()
  if (!b || !app.map) return
  if (app.pz) { app.vx = app.vz = 0; app.moving = false; return } // ván đang tạm dừng
  const s = (input.touch ? 0.0042 : 0.0023) * opt.sens, fine = app.role === 'hunter' ? 1 : 1.1
  if (!app.boss) { app.yaw = wrapPi(app.yaw - i.dx * s * fine); app.pitch = clamp(app.pitch - (opt.inv ? -1 : 1) * i.dy * s * fine, app.role === 'hunter' ? -1.45 : -1.25, app.role === 'hunter' ? 1.3 : 0.75) }
  app.mdx = i.dx; app.mdy = i.dy
  for (const k of ['stun', 'cd', 'tcd', 'blind']) app[k] = Math.max(0, (app[k] || 0) - dt)
  if (app.lockd && (i.x || i.z || i.jump) && performance.now() - app.nudge > 1600) { app.nudge = performance.now(); toast(`Đang khóa đứng yên. ${input.touch ? 'Chạm Khóa' : 'Bấm E'} để mở`) }
  const go = canMove() && !app.lockd, sp = app.role === 'hunter' ? RULES.speed.hunter : app.form < 0 ? RULES.speed.human : RULES.speed.prop, fast = app.ft > 0 ? RULES.hasteX : 1
  const fx = Math.sin(app.yaw), fz = Math.cos(app.yaw), x = go ? i.x : 0, z = go ? i.z : 0
  const vx = (fx * z - fz * x) * sp * fast, vz = (fz * z + fx * x) * sp * fast
  app.vx = lerp(app.vx || 0, vx, 1 - Math.exp(-dt * 16)); app.vz = lerp(app.vz || 0, vz, 1 - Math.exp(-dt * 16))
  // cho nhảy trễ một nhịp khi vừa rời mép bàn, và nhớ phím nhảy bấm sớm trước khi chạm đất
  app.coy = b.ground ? 0.1 : Math.max(0, (app.coy || 0) - dt); app.buff = i.jump ? 0.13 : Math.max(0, (app.buff || 0) - dt)
  if (go && app.buff > 0 && app.coy > 0) { b.vy = RULES.jump; app.buff = app.coy = 0; snd.play('jump') }
  b.vy = Math.max(-20, b.vy - RULES.gravity * dt)
  const was = b.ground
  const w = app.map.world
  if (app.role === 'hunter' && app.states) { // người trốn đứng yên và mồi giả cũng cản đường như đồ thật
    const box = (x, y, z, f, yaw) => propBox({ t: formType(f), x, y, z, yaw })
    for (const q of app.states) if (q.role === 'hider' && q.form >= 0 && !q.moving && Math.hypot(q.x - b.x, q.z - b.z) < 2) w.extra.push(box(q.x, q.y, q.z, q.form, q.py))
    for (const q of app.full.dc || []) if (Math.hypot(q[1] - b.x, q[3] - b.z) < 2) w.extra.push(box(q[1], q[2], q[3], q[5], q[4]))
  }
  w.move(b, app.vx * dt, b.vy * dt, app.vz * dt); w.extra.length = 0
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
  if (hunter && app.stun > 0 && app.stun > K().wrongStun + 0.05 === false && app.phase === 'hunt') view.shake = Math.max(view.shake, 0.12)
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
    c.position.set(o[0] + back[0] * t, clamp(o[1] + back[1] * t, 0.08, app.map.sky ? Math.max(7, b.y + 4) : app.map.roof(o[0] + back[0] * t, o[2] + back[2] * t, b.y) - 0.12), o[2] + back[2] * t); c.lookAt(c.position.x + d[0], c.position.y + d[1], c.position.z + d[2])
  }
  if (view.shake > 0) c.rotation.z += Math.sin(performance.now() * 0.05) * view.shake * 0.05
  snd.listener(c.position.x, c.position.y, c.position.z, d[0], d[2])
}

// ============ nội suy người khác ============
function states(now) {
  const out = [], me = mine(), at = now - (app.off || 0) - app.delay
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

// Những bóng thợ săn đang thấy xuyên tường. Bóng đi theo người thật, hoặc đứng yên nếu là mồi giả lộ thay
function shades(now) {
  if (!app.shows.length) return app.shows
  app.shows = app.shows.filter(s => now - s.t < RULES.show * 1000 && app.role === 'hunter' && app.phase === 'hunt')
  return app.shows.map(s => {
    const k = (now - s.t) / (RULES.show * 1000), d = s.d && (app.full.dc || []).find(q => q[0] === s.d), q = !s.d && app.states.find(q => q.n === s.n && q.role === 'hider')
    return d ? { k, n: s.n, x: d[1], y: d[2], z: d[3], yaw: d[4], form: d[5] } : q ? { k, n: s.n, x: q.x, y: q.y, z: q.z, yaw: q.form < 0 ? q.yaw : q.py, form: q.form } : null
  }).filter(Boolean)
}

// ============ vòng vẽ ============
let t0 = performance.now(), hudT = 0
function frame(now) {
  requestAnimationFrame(frame)
  const ms = now - t0, dt = Math.min(0.05, ms / 1000); t0 = now
  if (app.hold) return
  if (app.boss) { if (app.screen === 'game') stepMe(dt); return }
  if (app.screen === 'game' && app.map && app.body && app.full) {
    stepMe(dt); app.states = states(now)
    camera(dt)
    const h = app.role === 'hunter'
    view.players(app.states, { ...mine(), role: app.role }, h || app.dist < app.body.r + 0.45, dt, app.full.dc); view.clearLens(!h)
    view.hand.visible = h; if (h) view.handAnim(now / 1000, app.moving, app.stun > 0, app.mdx, app.mdy)
    view.marks(app.phase === 'hunt' ? app.full.sr || [] : [], app.states.filter(s => s.role === 'ice').map(s => ({ ...s, rp: app.rp.get(s.n) })), app.phase === 'hunt' ? app.full.bm || [] : [])
    view.shades(shades(now), now)
    const aim = app.role === 'hider' && canMorph() && !app.lockd ? aimProp() : null
    view.highlight(aim); app.aim = aim; pins(now, aim)
    for (const s of $('#ears').children) s.style.transform = `rotate(${-wrapPi(+s.dataset.a - app.yaw)}rad)`
    if (now - hudT > 90) { hudT = now; hudFast() }
    view.adapt(ms, app.phase === 'hunt' ? 'play' : app.phase === 'result' || app.phase === 'final' ? 'calm' : '')
    // đứng chờ kết quả thì tranh thủ dựng sẵn map kế tiếp
    if ((app.phase === 'result' || (app.phase === 'hide' && h)) && app.full.nx) preload(4)
  } else { view.marks([], []); view.shades([], now); diorama(now / 1000, dt); view.adapt(ms, 'menu') }
  view.fx(dt); view.render()
}
function preload(ms) { const [th, sd] = app.full.nx; if (!app.nextMap || app.nextMap.seed !== sd || app.nextMap.th !== th) app.nextMap = makeMap(sd, th); view.prepare(app.nextMap, ms) }
// nền phòng chờ: dàn nhân vật giữa một map bất kỳ, bấm vào ảnh map nào thì nền đổi sang map đó
let dio
function stage(th) { if (dio && dio.m.th === th) return; const m = makeMap(4242, th); dio = { m }; dio.p = line(dio); dio.f = m.types.filter(t => PROPS[t].surf === 'floor') }
function diorama(t, dt) {
  if (!dio) stage(app.stage || ['cafe', 'tet', 'beach', 'office', 'home'][(Math.random() * 5) | 0])
  if (view.map !== dio.m) { view.buildMap(dio.m); dioName() }
  if (app.screen === 'home' && !app.boss) nextScene(t); else if (dio.go) { dio.go = 0; $('#c').style.opacity = '' }
  view.highlight(null); view.hand.visible = false
  if (app.full && app.full.nx) preload(3)
  const pl = app.full ? app.full.pl : ['#0', '#1', '#2', '#3', '#4', '#5'].map((_, i) => ({ n: 100 + i, name: '', color: i, role: i === 2 ? 'hunter' : 'hider' }))
  view.players(pl.slice(0, 10).map((p, i) => { const s = dio.p[i], q = t * 0.22 + i * 0.37, prop = !app.full && p.role !== 'hunter' && q % 1 > 0.5; return { ...p, x: s[0], y: 0, z: s[1], yaw: s[2] + Math.sin(t * 0.7 + i) * 0.25, pitch: 0, wave: !prop && p.role !== 'hunter' && (t * 0.3 + i * 0.7) % 5 < 0.6, form: prop ? formOf(dio.f[(i * 3 + Math.floor(q)) % dio.f.length], i % 3) : -1, py: s[2] + 0.2, moving: false } }), { n: -1, role: app.full ? 'hider' : 'hunter' }, false, dt)
  const c = view.cam, a = dio.ang + Math.sin(t * 0.12) * 0.12
  if (c.fov !== 52) { c.fov = 52; c.updateProjectionMatrix() }
  c.position.set(dio.o[0] + Math.sin(a) * 6.1, 1.95, dio.o[1] + Math.cos(a) * 6.1); c.lookAt(dio.o[0], 0.78, dio.o[1])
  const low = app.screen === 'home' && innerWidth >= 1000 && innerHeight <= 740 // laptop thấp: tên game ở trên, nhân vật ở dưới, thẻ bên phải
  if (low) { c.rotateX(0.13); c.rotateY(-0.27) } else if (innerWidth > 800) c.rotateY(app.screen === 'lobby' && innerWidth > 1000 ? 0.56 : 0.3)
}
// trang đầu: cứ 14 giây đổi sang một map khác, dựng dần trước nên không khựng
const dioName = () => { const e = $('#scene'); if (e) e.textContent = THEMES[dio.m.th].name }
function nextScene(t) {
  if (!dio.t0) dio.t0 = t
  if (t - dio.t0 < 9 || document.hidden) return
  if (!dio.nm) { const l = THEME_IDS; dio.nm = makeMap(4242, l[(l.indexOf(dio.m.th) + 1) % l.length]) }
  if (!view.prepare(dio.nm, 4) || t - dio.t0 < 14) return
  if (!dio.go) { dio.go = t; $('#c').style.opacity = 0 }
  else if (t - dio.go > 0.55) { const m = dio.nm; app.stage = m.th; dio = { m, go: 0 }; dio.p = line(dio); dio.f = m.types.filter(q => PROPS[q].surf === 'floor'); $('#c').style.opacity = '' }
}
function line(d) { // tìm khoảng trống rộng nhất để đứng xếp hàng
  let best = null, bs = -1e9
  const X = Math.floor(d.m.W / 2) - 3, Z = Math.floor(d.m.D / 2) - 3
  for (let x = -X; x <= X; x += 1) for (let z = -Z; z <= Z; z += 1) for (let k = 0; k < 4; k++) {
    const a = (k * Math.PI) / 2, n = [Math.sin(a), Math.cos(a)]; let s = 0
    for (let u = -2.5; u <= 2.5; u += 0.5) for (let v = 0; v <= 5.5; v += 0.5) if (d.m.nav.open(x + n[0] * v + n[1] * u, z + n[1] * v - n[0] * u)) s += v < 2 ? 2 : 1
    if (s < bs - 6) continue
    // máy quay đứng cách 6 mét, đừng để cây hay ô che nằm ngay trước ống kính
    const cx = x + n[0] * 6.7, cz = z + n[1] * 6.7; let back = 0; for (const f of d.m.furn) { const F = FURN[f.type], q = Math.hypot(f.x - cx, f.z - cz), h = F.h || 1, w = (f.x - x) * n[0] + (f.z - z) * n[1], v = Math.abs((f.x - x) * n[1] - (f.z - z) * n[0]); if (h > 1.3 && (q < 2.6 + Math.max(F.w, F.d) / 2 || (w > 1.5 && w < 7 && v < 2.2))) s -= 14; if (w < -1 && w > -7 && v < 4.5 && back < 8) { back++; s += 3 } }
    // tường, hàng rào chắn giữa máy quay và nhân vật thì gần như loại hẳn
    if (Math.abs(cx) > d.m.W / 2 - 0.4 || Math.abs(cz) > d.m.D / 2 - 0.4) s -= 200
    if (s > bs) for (const o of [-0.14, 0, 0.14]) for (const y of [1, 1.95]) s -= Math.max(0, 7.2 - d.m.world.castStatic([x, y, z], [Math.sin(a + o), 0, Math.cos(a + o)], 7.4, true)) * 12
    if (s > bs) for (const o of [-0.55, 0.55]) s -= Math.max(0, 5 - d.m.world.castStatic([x + n[0] * 6.7, 1.9, z + n[1] * 6.7], [-Math.sin(a + o), 0, -Math.cos(a + o)], 5, true)) * 5
    if (s > bs) { bs = s; best = [x, z, a, n] }
  }
  const [x, z, a, n] = best; d.o = [x + n[0] * 0.6, z + n[1] * 0.6]; d.ang = a
  return Array.from({ length: 10 }, (_, i) => { const r = i < 5 ? 0 : 1, u = ((i % 5) - 2) * 0.92 + r * 0.46, v = 1.1 - r * 0.85; return [x + n[0] * v + n[1] * u, z + n[1] * v - n[0] * u, a] })
}

// ============ HUD ============
let toastT, bannerT
function toast(s) { const t = $('#toast'); t.replaceChildren(el('span', {}, s)); t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 1900) }
function banner(a, b, red, cls) { const e = $('#banner'); e.className = ''; void e.offsetWidth; e.replaceChildren(el('b', {}, a), b ? el('p', {}, b) : ''); e.className = 'on' + (red ? ' red' : cls ? ' ' + cls : ''); clearTimeout(bannerT); bannerT = setTimeout(() => (e.className = ''), 2900) }
// điểm bay lên dưới tâm ngắm
function pop(n, why) { const d = el('div', {}, el('b', {}, n), why); $('#pops').append(d); while ($('#pops').children.length > 3) $('#pops').firstChild.remove(); setTimeout(() => d.remove(), 1700) }
function hitmark(ok) { const e = $('#hitm'); e.className = ''; void e.offsetWidth; e.className = ok ? 'on ok' : 'on' }
// ---- biển chỉ dẫn trong cảnh: đồng đội cần cứu, sao, thợ săn khi có Mắt thần, món đang ngắm ----
// Khuất màn hình thì biển nằm ở mép và có mũi tên, nên không cần mở bản đồ cũng biết chạy hướng nào
const pinEl = new Map()
function pins(now, aim) {
  const l = [], b = app.body, me = mine(), far = o => Math.round(Math.hypot(o.x - b.x, o.y - b.y, o.z - b.z)) + 'm' + (o.y - b.y > 2.2 ? ' ▲' : b.y - o.y > 2.2 ? ' ▼' : '')
  if (app.phase === 'hunt' && app.role === 'hider') {
    for (const p of app.states) if (p.role === 'ice') { const s = Math.max(0, Math.ceil(((app.cold.get(p.n) || now) - now) / 1000)); l.push({ k: 'i' + p.n, c: 'sos' + (now - (app.bump.get(p.n) || -9e9) < 1600 ? ' up' : ''), i: 'ice', t: 'Cứu ' + nameOf(p.n, 12), s: (app.rp.get(p.n) > 0 ? 'đang cứu' : s + ' giây') + ' · ' + far(p), x: p.x, y: p.y + 2.1, z: p.z, edge: 1 }) }
    if (app.ey > 0) for (const p of app.states) if (p.role === 'hunter') l.push({ k: 'h' + p.n, c: 'foe', i: 'eye', s: far(p), x: p.x, y: p.y + 1.9, z: p.z, edge: 1 })
    const st = (app.full.sr || []).map(q => ({ k: 's' + q[0], c: 'star', i: 'star', x: q[1], y: (q[4] || 0) + 1.15, z: q[2] })).sort((p, q) => dist3(p, b) - dist3(q, b)); st.forEach((q, i) => { q.s = far({ ...q, y: q.y - 1.15 }); q.edge = i < 2; l.push(q) })
  }
  if (app.phase === 'hunt') {
    const bm = (app.full.bm || []).map(q => ({ k: 'b' + q[0], c: 'star bomb', i: 'smoke', x: q[1], y: q[3] + 1.05, z: q[2] })).sort((p, q) => dist3(p, b) - dist3(q, b)); for (const q of bm) { q.s = far({ ...q, y: q.y - 1.05 }); q.edge = app.role === 'hider'; l.push(q) }
    if (app.role === 'hunter') for (const s of shades(now)) l.push({ k: 'v' + s.n, c: 'foe', i: 'eye', s: far(s), x: s.x, y: s.y + (s.form < 0 ? 1.7 : PROPS[formType(s.form)].h + 0.3), z: s.z, edge: 1 })
  }
  if (aim) l.push({ k: 'aim', c: 'aim', key: input.touch ? 'Biến' : 'Chuột trái', t: PROPS[aim.t].name, x: aim.x, y: aim.y + PROPS[aim.t].h + 0.22, z: aim.z })
  const c = view.cam, live = new Set(); c.updateMatrixWorld(); const e = c.matrixWorldInverse.elements, f = 1 / Math.tan((c.fov * Math.PI) / 360)
  for (const p of l) {
    const X = e[0] * p.x + e[4] * p.y + e[8] * p.z + e[12], Y = e[1] * p.x + e[5] * p.y + e[9] * p.z + e[13], Z = -(e[2] * p.x + e[6] * p.y + e[10] * p.z + e[14])
    let u = (X * f) / c.aspect / Math.max(0.05, Math.abs(Z)), v = (Y * f) / Math.max(0.05, Math.abs(Z)), out = Z < 0.05 || Math.abs(u) > 0.9 || Math.abs(v) > 0.8
    if (out && !p.edge) continue
    if (out) { if (Z < 0.05) v = -Math.abs(v) - 0.4; const m = Math.max(Math.abs(u) / 0.86, Math.abs(v) / 0.62) || 1; u /= m; v = Math.max(v / m, -0.42) }
    live.add(p.k); let o = pinEl.get(p.k)
    if (!o) { o = el('div', {}, p.i ? el('span', { class: 'ic' }) : null, p.key ? el('kbd', {}, p.key) : null, el('span', { class: 'x' }, el('b'), el('small')), el('u')); if (p.i) o.firstChild.innerHTML = ICONS[p.i]; $('#pins').append(o); pinEl.set(p.k, o) }
    const cls = 'pin ' + p.c + (out ? ' out' : ''); if (o.className !== cls) o.className = cls
    const T = o.querySelector('.x'), a = T.firstChild, s = T.lastChild; if (a.textContent !== (p.t || '')) a.textContent = p.t || ''; if (s.textContent !== (p.s || '')) s.textContent = p.s || ''
    o.style.left = ((u + 1) * 50).toFixed(2) + '%'; o.style.top = ((1 - v) * 50).toFixed(2) + '%'; if (out) { const a = Math.atan2(u * c.aspect, v), S = Math.sin(a), C = Math.cos(a), r = Math.min((o.offsetWidth / 2) / Math.max(0.01, Math.abs(S)), (o.offsetHeight / 2) / Math.max(0.01, Math.abs(C))) + 11; o.lastChild.style.transform = `translate(${(S * r).toFixed(1)}px,${(-C * r).toFixed(1)}px) rotate(${a.toFixed(3)}rad)` }
  }
  for (const [k, o] of pinEl) if (!live.has(k)) { o.remove(); pinEl.delete(k) }
}
let revT
function reveal(f, hunter) { // màn lộ vai đầu ván
  const e = $('#reveal'), n = f.pl.filter(p => p.role === 'hunter').length; clearTimeout(revT); e.hidden = false; e.className = hunter ? 'red' : ''
  e.replaceChildren(el('div', { class: 'band' }), el('div', { class: 'tx' }, ic(hunter ? 'gun' : 'morph'), el('small', {}, `Ván ${f.rd}/${f.set.rounds} · ${THEMES[f.th].name} · ${modeOf(f).name}`), el('b', {}, hunter ? 'Thợ săn' : 'Người trốn'), el('p', {}, hunter ? 'Soi từng phòng, bắn trúng món đồ giả' : `${RULES.hide} giây để biến thành đồ vật. ${n > 1 ? n + ' thợ săn' : 'Một thợ săn'} đang nhắm mắt`), f.md && f.md !== 'classic' ? el('p', {}, modeOf(f).say) : null))
  void e.offsetWidth; e.classList.add('on'); revT = setTimeout(() => (e.hidden = true), 2900)
}
function feed(parts, cls) { const f = $('#feed'), d = el('div', { class: cls }, parts.filter(x => x != null).map(x => (typeof x === 'string' ? document.createTextNode(x) : x))); f.append(d); while (f.children.length > 5) f.firstChild.remove(); setTimeout(() => d.remove(), 6000) }
// mẹo theo tình huống, mỗi mẹo chỉ hiện vài lần đầu
const TIPS = {
  morph: () => input.touch ? 'Hướng tâm vào một món nhỏ ở gần rồi chạm Biến' : 'Ngắm một món nhỏ ở gần rồi bấm chuột trái để biến thành nó',
  still: () => input.touch ? 'Tìm chỗ hợp lý rồi đứng yên. Chạm Khóa để không lỡ tay nhúc nhích' : 'Tìm chỗ hợp lý rồi đứng yên. E để khóa, lỡ bấm nhầm cũng không nhúc nhích',
  swap: () => app.full.set.skill ? (input.touch ? 'Chạm Mồi để lại bản sao, Khói để che mắt thợ săn. Mỗi ván có 2 bom khói rơi trên map để nhặt' : 'F để lại mồi giả, G ném bom khói khi bị dồn. Mỗi ván có 2 bom khói rơi trên map để nhặt') : null,
  star: () => `Mỗi sao: hồi một kỹ năng, chạy nhanh, ${RULES.hush} giây không bị lộ bóng. Đủ một phần ba số sao thì cả đội thấy thợ săn`,
  rescue: () => `Có người bị đóng băng thì biển cứu hộ hiện ngay trên màn hình. Cứu được: +${RULES.saved} điểm, hồi đủ kỹ năng, chạy nhanh`,
  hunt: () => 'Bàn, kệ, sofa, tủ to luôn là đồ thật. ' + (app.full.set.skill ? (input.touch ? 'Chạm Dò để đếm người trốn quanh bạn' : 'F để dò người trốn quanh bạn') : '') + ' Thấy bóng đỏ xuyên tường thì chạy tới ngay'
}
let tipT, seenTips = (() => { try { return JSON.parse(localStorage.getItem('nup.tips')) || {} } catch { return {} } })()
function tip(k) {
  const n = seenTips[k] || 0, t = n < 3 && TIPS[k](); if (!t) return
  seenTips[k] = n + 1; store(localStorage, 'nup.tips', JSON.stringify(seenTips))
  const e = $('#tip'); clearTimeout(tipT)
  tipT = setTimeout(() => { e.textContent = t; e.classList.add('on'); tipT = setTimeout(() => e.classList.remove('on'), 6500) }, k === 'still' ? 200 : 2600)
}
let keyState = '', slots = []
function hud() {
  const f = app.full, me = mine()
  if (!f || !me || f.ph === 'lobby') return
  const hunter = app.role === 'hunter', ice = app.role === 'ice', S = f.set
  document.body.classList.toggle('hunting', hunter); document.body.classList.toggle('frozen', ice && f.ph === 'hunt')
  $('#phase').textContent = (f.md && f.md !== 'classic' ? modeOf(f).name : THEMES[f.th].name) + ` · Ván ${f.rd}/${S.rounds}`
  const left = f.pl.filter(p => p.role === 'hider').length, cold = f.pl.filter(p => p.role === 'ice').length
  $('#left').textContent = { hide: 'Đang trốn', hunt: f.md === 'star' ? `Sao ${f.sc[0]}/${f.sc[1]} · còn ${left} người` : cold ? `Còn ${left}, đóng băng ${cold}` : `Còn ${left} người trốn`, result: 'Hết ván', final: 'Hết trận' }[f.ph]
  $('#strip').replaceChildren(...[...f.pl].sort((a, b) => (a.role === 'hunter') - (b.role === 'hunter') || a.n - b.n).map(p => el('i', { class: (p.role === 'hunter' ? 'h' : p.role === 'ice' ? 'ice' : '') + (p === me ? ' me' : ''), title: p.name, style: '--c:' + PLAYER_COLORS[p.color % 10] }, face(p))))
  const G = $('#goal'); G.hidden = f.md !== 'star' || f.ph !== 'hunt'
  if (!G.hidden) { const [a, b] = f.sc, k = Math.ceil(b / 3), key = a + '/' + b; if (G.dataset.k !== key) { G.dataset.k = key; G.replaceChildren(...Array.from({ length: b }, (_, i) => { const e = el('i', { class: (i < a ? 'on' : '') + ((i + 1) % k === 0 && i + 1 < b ? ' eye' : '') + (i === b - 1 ? ' end' : '') }); e.innerHTML = ICONS[i === b - 1 ? 'crown' : (i + 1) % k === 0 ? 'eye' : 'star']; return e })) } }
  $('#me').className = 'tag' + (hunter ? ' hunter' : ice ? ' frozen' : '')
  $('#me .who').textContent = hunter ? 'Bạn là' : ice ? 'Bạn đang bị' : app.form < 0 ? 'Bạn chưa biến hình' : 'Bạn đang là'
  $('#me .form').textContent = hunter ? 'Thợ săn' : ice ? 'Đóng băng' : app.form < 0 ? 'Nhân viên' : PROPS[formType(app.form)].name
  $('#me .swap').hidden = hunter || ice || !S.swap || f.ph !== 'hunt'
  $('#cross').className = hunter ? '' : 'hider'
  $('#me .lk').hidden = !app.lockd; document.body.classList.toggle('lockd', !!app.lockd); $('#pad [data-k=hold]').hidden = hunter; $('#pad [data-k=hold]').textContent = app.lockd ? 'Mở' : 'Khóa'
  $('.tools [data-t=boss] em').textContent = alarmOn() ? 'Báo động' : 'Che màn'
  $('#pad [data-k=act]').textContent = hunter ? 'Bắn' : ice ? 'Cứu!' : 'Biến'; $('#pad [data-k=act]').classList.toggle('off', !hunter && !ice && !canMorph())
  const ch = app.ch || me.ch || [0, 0], key = [app.role, S.skill, S.ammo, ch, app.lockd, canMorph()].join()
  if (keyState === key) return
  keyState = key
  const ks = hunter ? [['W A S D', 'Di chuyển'], ['Chuột trái', 'Bắn'], ['Space', 'Nhảy'], ['M', 'Bản đồ lớn'], ['Esc', 'Menu'], ['`', app.solo ? 'Che màn hình' : 'Báo động']] : [['W A S D', 'Di chuyển'], ...(canMorph() ? [['Chuột trái', 'Biến hình']] : []), ['Q R', 'Xoay'], ['Space', 'Nhảy'], ['M', 'Bản đồ lớn'], ['Esc', 'Menu'], ['`', app.solo ? 'Che màn hình' : 'Báo động']]
  $('#keys').replaceChildren(...ks.map(([k, v]) => el('div', {}, v, el('kbd', {}, k))))
  // ô kỹ năng: phím, tên, số lượt còn lại, thời gian hồi
  const list = ice ? [['ice', 'T', 'Kêu cứu', null, () => app.sosAt ? 1 - (performance.now() - app.sosAt) / 3000 : 0]] : hunter ? [...(S.skill ? [['radar', 'F', 'Máy dò', null, () => app.rdc / K().radarGap]] : [])] : [['lock', 'E', app.lockd ? 'Đang khóa' : 'Khóa', null, null], ...(S.skill ? [['decoy', 'F', 'Mồi giả', ch[0], () => app.dcd / decoyGap(S), () => app.dcd], ['smoke', 'G', 'Bom khói', ch[1]]] : []), ['taunt', 'T', 'Trêu +10', null, () => app.tauntAt ? 1 - (performance.now() - app.tauntAt) / (RULES.tauntGap * 1000) : 0]]
  slots = list.map(([ic, k, n, c, cd, sec]) => { const e = el('div', { class: 'slot' + (c === 0 && !(sec && sec() > 0) ? ' off' : '') + (ic === 'decoy' && performance.now() - (app.refill || -9e9) < 500 ? ' up' : '') + (ic === 'lock' && app.lockd ? ' on' : '') }, el('span', { class: 'ic' }), k ? el('kbd', {}, k) : null, el('small', {}, n)); e.firstChild.innerHTML = ICONS[ic]; if (c != null) e.append(el('em', {}, String(c))); return { e, cd, ic, sec, c } })
  $('#skills').replaceChildren(...slots.map(q => q.e))
  const p1 = $('#pad [data-k=s0]'), p2 = $('#pad [data-k=s1]')
  p1.hidden = !S.skill; p2.hidden = hunter || !S.skill
  p1.classList.toggle('off', !hunter && !ch[0] && !(app.dcd > 0)); p2.classList.toggle('off', !ch[1])
}
let lastSec = -1
// Màn tạm dừng sau báo động: che kín để không ai ngắm trước, ghi rõ đang chờ ai
function pauseUi(f) {
  const e = $('#pause'), z = app.pz; if (e.hidden === !!z) e.hidden = !z
  if (!z) return
  const w = f.pl.filter(p => !p.bot && p.cv && p.id !== app.id), n = Math.ceil(z[1]), run = z[1] < RULES.count, me = mine()
  const k = [run && n, w.map(p => p.n), z[0], Math.ceil(RULES.wait - z[2])].join('|'); if (e.dataset.k === k) return
  e.dataset.k = k; const who = me && z[0] === me.n ? 'Bạn' : nameOf(z[0], 30)
  if (run) snd.play('tick')
  e.replaceChildren(el('div', {}, el('p', {}, run ? 'Chơi tiếp sau' : 'Ván đang tạm dừng'), run ? el('b', {}, String(n)) : el('span', { class: 'ic' }),
    el('p', { class: 'sm' }, `${who} vừa báo động nên cả phòng mở bảng tính.`),
    run ? null : el('p', { class: 'sm' }, w.length ? `Đang chờ ${w.length} người: ${w.map(p => short(p.name, 20)).join(', ')}` : 'Đang chờ mọi người quay lại'),
    !run && z[2] > 0 && w.length ? el('p', { class: 'sm' }, `Tự chơi tiếp sau ${Math.max(1, Math.ceil(RULES.wait - z[2]))} giây`) : null))
  const ic = e.querySelector('.ic'); if (ic) ic.innerHTML = ICONS.pause
}
// Người được vẽ trên bản đồ nhỏ: chỉ những ai mình vốn đã được biết chỗ. Thợ săn: thợ săn khác, người đang bị lộ bóng.
// Người trốn: đồng đội trong lúc trốn, còn khi đi săn thì chỉ đồng đội đang đóng băng. Mồi giả lộ bóng thì vẽ y hệt người thật.
const tag = n => { const p = app.by.get(n) || { id: '', color: 0, name: '' }, d = faceOf(p.id); return { img: imgOf(p.id), txt: d[0] === 'e' ? FACES[+d.slice(1)] : initial(p.name), c: PLAYER_COLORS[p.color % 10] } }
function seen(f, me, isH, hs, cold) {
  const l = (p, k) => ({ x: p.x, y: p.y, z: p.z, k, ...tag(p.n) })
  if (isH) return [...hs.map(p => l(p, 'mate')), ...shades(performance.now()).map(p => l(p, 'foe'))]
  return f.ph === 'hide' ? (app.states || []).filter(p => p.role === 'hider' && p.n !== me.n).map(p => l(p, 'mate')) : f.ph === 'hunt' ? cold.map(p => l(p, 'ice')) : []
}
function hudFast() {
  const f = app.full, me = mine(); if (!me) return
  pauseUi(f); if (app.pz) { app.near = 0; $('#danger').style.opacity = 0; return }
  $('#time').textContent = mmss(app.tl); $('.clock').classList.toggle('hot', app.tl < 30 && f.ph === 'hunt')
  const s = Math.ceil(app.tl); if (s !== lastSec) { lastSec = s; if ((f.ph === 'hide' && s <= 5) || (f.ph === 'hunt' && s <= 10)) if (s > 0) snd.play('tick') }
  if (f.ph === 'result') { const c = $('#cd'); if (c) c.textContent = `Ván mới sau ${Math.max(0, s)} giây` }
  const blind = app.role === 'hunter' && f.ph === 'hide'
  if ($('#blind').hidden === blind) { $('#blind').hidden = !blind; if (blind) { $('#blindmap').textContent = THEMES[f.th].name; const t = THUMBS[f.th]; $('#blind').style.setProperty('--bg', t ? `url(${t})` : 'none') } }
  if (blind) $('#blindt').textContent = s
  $('#me .pts').textContent = `Điểm: ${me.score}`
  const hs = (app.states || []).filter(p => p.role === 'hunter' && p.n !== me.n), isH = app.role === 'hunter', cold = (app.states || []).filter(p => p.role === 'ice' && p.n !== me.n)
  mini.draw({ x: app.body.x, y: app.body.y, z: app.body.z, yaw: app.yaw }, { ppl: seen(f, me, isH, hs, cold), stars: isH || f.ph !== 'hunt' ? [] : f.sr || [], bombs: f.ph === 'hunt' ? f.bm || [] : [], hunter: isH, self: tag(me.n) })
  // thanh tiến độ: đang được cứu, đang cứu ai, còn bao lâu thì tan băng
  const P = $('#prog'), sv = app.role === 'hider' && f.ph === 'hunt' && cold.find(p => app.rp.get(p.n) > 0 && dist3(p, app.body) < RULES.saveR + 0.3), rp = app.role === 'ice' ? app.rp.get(me.n) || 0 : sv ? app.rp.get(sv.n) : 0, on = f.ph === 'hunt' && (app.role === 'ice' || !!sv)
  if (P.hidden === on) P.hidden = !on
  if (on) { P.firstChild.textContent = sv ? `Đang cứu ${nameOf(sv.n, 14)}` : rp > 0 ? 'Đang được cứu' : `Tan băng sau ${Math.ceil(app.ice)} giây`; P.style.setProperty('--v', rp > 0 ? rp : app.ice / RULES.ice); P.style.setProperty('--k', rp > 0 ? '#f2b134' : '#8fdcff') }
  // băng đạn dưới tâm ngắm
  const M = $('#mag'), mg = isH && f.set.ammo && f.ph === 'hunt'; if (M.hidden === mg) M.hidden = !mg
  if (mg) { const k = app.rl > 0 ? 'r' + Math.ceil(app.rl) : String(app.am); M.style.setProperty('--v', app.rl > 0 ? 1 - app.rl / RULES.reload : 0); if (M.dataset.k !== k) { M.dataset.k = k; M.className = app.rl > 0 ? 'rl' : ''; M.replaceChildren(...(app.rl > 0 ? [el('span', {}, `Thay băng ${Math.ceil(app.rl)}s`), el('u')] : Array.from({ length: RULES.ammo }, (_, i) => el('i', { class: i < app.am ? 'on' : '' })))) } }
  // hiệu ứng đang có
  const B = [app.role === 'hider' && app.ft > 0 && ['Chạy nhanh', app.ft, 'jump'], app.role === 'hider' && app.ey > 0 && ['Mắt thần', app.ey, 'eye']].filter(Boolean), bk = f.ph === 'hunt' ? B.map(q => q[0] + Math.ceil(q[1])).join() : ''
  if ($('#buffs').dataset.k !== bk) { $('#buffs').dataset.k = bk; $('#buffs').replaceChildren(...(bk ? B : []).map(q => el('div', {}, ic(q[2]), q[0], el('b', {}, Math.ceil(q[1]) + 's')))) }
  // thợ săn tới gần: viền đỏ và nhịp tim, càng gần càng dồn
  let d = 99, x2 = false; if (app.role === 'hider' && f.ph === 'hunt') for (const h of hs) { const q = dist3(h, app.body); d = Math.min(d, q); if (q < 5 && Math.abs(h.y - app.body.y) < 2.5) x2 = true }
  app.near = clamp((11 - d) / 8, 0, 1); $('#danger').style.opacity = (app.near * 0.78).toFixed(2); $('#me .dz').hidden = !x2
  if (app.near > 0 && performance.now() - (app.beatS || 0) > lerp(1250, 480, app.near)) { app.beatS = performance.now(); snd.play('beat', null, 0.25 + app.near * 0.75); const e = $('#danger'); e.classList.remove('b'); void e.offsetWidth; e.classList.add('b') }
  for (const q of slots) if (q.cd) { const v = f.ph === 'hunt' ? clamp(q.cd(), 0, 1) : 1; q.e.style.setProperty('--cd', v); q.e.classList.toggle('wait', v > 0); if (q.sec) { const m = q.e.lastChild, t = q.sec() > 0 ? Math.ceil(q.sec()) + 's' : String(q.c); if (m.textContent !== t) m.textContent = t } }
  if (input.touch) { // nút Dò và Mồi trên điện thoại: phần tối và số giây còn lại
    const h = app.role === 'hunter', c = f.ph !== 'hunt' ? 0 : h ? app.rdc : app.dcd || 0, b = $('#pad [data-k=s0]'), t = (h ? 'Dò' : 'Mồi') + (!h && c > 0 ? ' ' + Math.ceil(c) : '')
    b.style.setProperty('--cd', clamp(c / (h ? K().radarGap : decoyGap(f.set)), 0, 1)); if (b.textContent !== t) b.textContent = t
  }
  if (app.role === 'hunter') $('#cross').className = app.stun > 0 || (f.set.ammo && app.rl > 0) ? 'stun' : ''
  else if (app.role === 'hider') {
    $('#cross').className = 'hider' + (app.aim ? ' ok' : '')
    if (f.set.swap && f.ph === 'hunt') { const v = Math.max(0, app.sw), e = $('#me .swap'); e.style.setProperty('--v', v / swapGap(f.set)); e.classList.toggle('hot', v < 6); e.lastChild.textContent = `Đổi món sau ${Math.ceil(v)} giây` }
    if (f.ph === 'hide' && s === 6 && app.form < 0 && !app.warned) { app.warned = true; toast('Sắp hết giờ, biến hình ngay') }
  }
}
let hintEl
function hint() {
  document.body.classList.toggle('play', !!(input && input.live && !input.touch && input.on.playing())) // đang chơi thì ẩn con trỏ
  const need = app.screen === 'game' && input && input.live && !input.touch && !input.locked && !input.noLock && !app.boss && !$('#menu').children.length && $('#modal').hidden
  if (need && !hintEl) { hintEl = el('div', { class: 'resume' }, el('span', {}, 'Bấm chuột để chơi tiếp, Esc để mở menu')); document.body.append(hintEl) }
  if (!need && hintEl) { hintEl.remove(); hintEl = null }
}
function mute() { snd.initAudio(); snd.setMuted(!snd.isMuted()); document.body.classList.toggle('muted', snd.isMuted()) }
$('#mini').addEventListener('pointerdown', e => { e.preventDefault(); mini.toggle() })
document.querySelector('.tools').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; b.blur(); const t = b.dataset.t; if (t === 'boss') boss(true); if (t === 'mute') mute(); if (t === 'menu') pause() })

// Điện thoại: nhận ngay lúc ngón tay chạm xuống. Đợi click thì khi tay kia đang giữ cần di chuyển, trình duyệt sẽ không báo
$('.tools [data-t=boss]').addEventListener('touchstart', e => { e.preventDefault(); e.stopPropagation(); input.setTouch(); boss(true) }, { passive: false })
const alarmOn = () => !!app.full && !app.solo
const alarmBtn = () => input.touch ? el('button', { class: 'btn alarm', title: 'Hiện bảng tính', on: { click: () => boss(true) } }, alarmOn() ? 'Báo động' : 'Che màn') : null

// ============ màn hình menu ============
const wideNote = () => (input && input.touch && innerHeight > innerWidth ? ' Vào ván thì cầm ngang máy, màn hình tự xoay theo.' : '')
const card = (cls, strip, ...kids) => el('section', { class: 'card ' + (cls || '') }, el('div', { class: 'strip' }, el('span', { class: 'hole' }), ...strip), el('div', { class: 'in' }, kids))
const link = () => location.origin === 'null' || location.protocol === 'file:' ? '' : location.origin + location.pathname + '#' + app.code
const face = p => { const d = p.bot ? '' : faceOf(p.id); return d[0] === 'd' ? el('img', { src: d, alt: '', draggable: 'false' }) : d ? el('span', { class: 'emo' }, FACES[+d.slice(1)]) : initial(p.name) }
const ava = p => el('i', { class: 'av', style: '--c:' + PLAYER_COLORS[p.color % 10] }, face(p))
// Nút ảnh của chính mình, bấm vào để đổi
const myAva = (color = 1) => el('button', { class: 'myav', title: 'Đổi ảnh đại diện', 'aria-label': 'Đổi ảnh đại diện', on: { click: pickFace } }, el('i', { class: 'av', style: '--c:' + PLAYER_COLORS[color % 10] }, face({ id: app.id, name: app.name || '?' })), el('em', {}, 'Đổi'))
function pickFace() {
  const nm = document.querySelector('#nm'); if (nm) app.name = cleanName(nm.value) || app.name // giữ tên đang gõ dở
  const msg = el('p', { class: 'note', 'aria-live': 'polite' }, 'Ảnh được thu nhỏ ngay trên máy bạn và chỉ gửi cho người trong phòng.')
  const file = el('input', { type: 'file', accept: 'image/*', hidden: true, on: { change: async () => { const q = file.files[0]; file.value = ''; if (!q) return; msg.textContent = 'Đang xử lý ảnh...'; const d = await shrink(q); if (!d) { msg.textContent = 'Không đọc được ảnh này. Hãy thử ảnh JPG hoặc PNG khác.'; return } myFace(d); pickFace() } } })
  const mine = faceOf(app.id)
  modal(el('h2', {}, 'Ảnh đại diện'), el('div', { class: 'facepick' }, el('div', { class: 'now' }, el('i', { class: 'av', style: '--c:' + PLAYER_COLORS[((app.full && app.full.pl.find(p => p.id === app.id)) || { color: 1 }).color % 10] }, face({ id: app.id, name: app.name || '?' })), el('button', { class: 'btn go', on: { click: () => file.click() } }, 'Chọn ảnh từ máy'), file),
    el('div', { class: 'grid' }, FACES.map((e, i) => el('button', { class: mine === 'e' + i ? 'on' : '', 'aria-pressed': String(mine === 'e' + i), 'aria-label': 'Hình ' + e, on: { click: () => { myFace('e' + i); pickFace() } } }, e)), el('button', { class: 'let' + (mine ? '' : ' on'), 'aria-pressed': String(!mine), 'aria-label': 'Dùng chữ cái đầu của tên', on: { click: () => { myFace(''); pickFace() } } }, initial(app.name || '?'))), msg), closeBtn('Xong'))
}
function askName(input, go) { const n = cleanName(input.value); if (!n) { input.focus(); input.style.borderColor = 'var(--red)'; return } app.name = n; store(localStorage, 'nup.name', n); snd.initAudio(); go() }
let menuKey = ''
function menu() {
  const m = $('#menu')
  const key = [app.faceRev, app.screen, app.code, app.phase, app.slow, app.fullRoom, app.full && app.full.rev, app.net && [...app.net.peers.values()].map(p => app.net.pathOf(p.id)).join()].join('|')
  if (key === menuKey && m.children.length) return
  menuKey = key
  if (m.dataset.at !== app.screen + app.phase) { m.dataset.at = app.screen + app.phase; m.scrollTop = 0; m.replaceChildren() }
  m.className = ''
  document.body.classList.toggle('over', app.phase === 'result' || app.phase === 'final')
  if (app.screen === 'home') return home(m)
  if (app.screen === 'joining' && (!app.full || !mine())) return joining(m)
  if (app.screen === 'joining') app.screen = 'lobby'
  if (app.full && app.full.ph === 'lobby') return lobby(m)
  if (app.full && (app.full.ph === 'result' || app.full.ph === 'final')) return results(m)
  m.replaceChildren(); hint()
}
function home(m) {
  const inv = clean(location.hash.slice(1)), name = el('input', { type: 'text', id: 'nm', placeholder: 'Đặt dài bao nhiêu cũng được', value: app.name, autocomplete: 'off', spellcheck: 'false' })
  const code = el('input', { type: 'text', class: 'code', maxlength: 5, placeholder: 'MÃ PHÒNG', 'aria-label': 'Mã phòng', autocomplete: 'off', spellcheck: 'false', autocapitalize: 'characters' })
  const join = () => { const c = clean(code.value); if (c.length < 5) { code.focus(); code.style.borderColor = 'var(--red)'; return } askName(name, () => joinRoomAs(c)) }
  code.addEventListener('keydown', e => e.key === 'Enter' && join())
  const kids = inv.length === 5
    ? [el('button', { class: 'btn go full', on: { click: () => askName(name, () => joinRoomAs(inv)) } }, 'Vào phòng ' + inv), el('div', { class: 'gap' }), el('button', { class: 'btn full', on: { click: () => { history.replaceState(null, '', location.pathname + location.search); menuKey = ''; menu() } } }, 'Làm việc khác')]
    : [el('button', { class: 'btn go full', on: { click: () => askName(name, () => hostRoom(rid(5))) } }, 'Tạo phòng'), el('div', { class: 'gap' }), el('div', { class: 'row' }, code, el('button', { class: 'btn', on: { click: join } }, 'Vào phòng')), el('div', { class: 'gap' }), el('button', { class: 'btn full', on: { click: () => askName(name, () => hostRoom('SOLO', true)) } }, 'Chơi thử với bot')]
  name.addEventListener('keydown', e => e.key === 'Enter' && kids[0].click())
  const box = el('i', { class: 'bx' }); box.innerHTML = '<svg viewBox="0 0 100 100"><path d="M8 32h84v58a5 5 0 0 1-5 5H13a5 5 0 0 1-5-5z" fill="#c98f55"/><path d="M8 32h84v12H8z" fill="#a9713c"/><path d="M42 32h16v26l-8-6-8 6z" fill="#f2dcb0"/><path d="M8 32L20 12h60l12 20z" fill="#dca76b"/><path d="M42 32l2-20h12l2 20z" fill="#f2dcb0"/><circle cx="35" cy="70" r="4.500" fill="#27323f"/><circle cx="65" cy="70" r="4.500" fill="#27323f"/></svg>'
  m.className = 'home'
  m.replaceChildren(el('div', { class: 'hero' }, el('h1', { 'aria-label': 'Núp!' }, ...[...'Núp!'].map((c, i) => el('span', { class: 'l' + i, 'aria-hidden': 'true', 'data-c': i === 1 ? null : c }, i === 1 ? [el('em', { 'data-c': c }, c), box] : c))),
    el('p', { class: 'say' }, inv.length === 5 ? `Bạn được mời vào phòng ${inv}` : 'Biến thành đồ vật. Trà trộn vào phòng. Đừng để đồng nghiệp tìm ra.'),
    el('div', { class: 'chips' }, ['4 đến 10 người', '8 map', '3 chế độ', '10 đến 15 phút', 'Thiếu người có bot'].map(t => el('span', {}, t)))),
    card('', [el('span', {}, 'Thẻ tài sản ', el('b', {}, 'VP-' + app.id.slice(0, 4))), el('span', { class: 'bars' })],
      el('label', { for: 'nm' }, 'Tên và ảnh của bạn'), el('div', { class: 'row' }, myAva(), name), el('div', { class: 'gap' }), kids,
      el('div', { class: 'links' }, el('button', { on: { click: help } }, 'Cách chơi'), el('button', { on: { click: settings } }, 'Cài đặt'), el('button', { on: { click: netTest } }, 'Kiểm tra mạng'))),
    el('div', { class: 'scene' }, 'Đang ở ', el('b', { id: 'scene' }, dio ? THEMES[dio.m.th].name : '')))
}
function joining(m) {
  const body = app.fullRoom ? [el('h2', {}, `Phòng đã đủ ${RULES.max} người`), el('p', { class: 'note' }, 'Chờ có người rời phòng, hoặc tạo phòng mới.')]
    : app.slow ? [el('h2', {}, 'Chưa tìm thấy phòng ' + app.code), el('p', { class: 'note' }, 'Kiểm tra lại mã và chắc chắn người tạo phòng vẫn đang mở trang. Nếu mã đúng, mạng của bạn có thể đang chặn kết nối. Game vừa có bản mới thì cả hai bên cần tải lại trang.'), el('div', { class: 'foot' }, el('button', { class: 'btn go', on: { click: netTest } }, 'Kiểm tra mạng'))]
      : [el('h2', {}, 'Đang tìm phòng ' + app.code), el('p', { class: 'note' }, 'Thường mất từ 2 đến 10 giây.')]
  m.replaceChildren(card('', [el('b', { class: 'cut' }, app.name)], ...body, el('div', { class: 'foot' }, el('button', { class: 'btn full', on: { click: goHome } }, 'Về trang đầu'))))
}
function lobby(m) {
  const f = app.full, host = isHost(), real = f.pl.filter(p => !p.bot).length, u = link()
  const step = (get, set, lo, hi, by = 1, show = x => x) => el('span', { class: 'stepper' }, el('button', { 'aria-label': 'Giảm', disabled: !host, on: { click: () => { set(clamp(get() - by, lo, hi)) } } }, '−'), el('b', {}, String(show(get()))), el('button', { 'aria-label': 'Tăng', disabled: !host, on: { click: () => { set(clamp(get() + by, lo, hi)) } } }, '+'))
  const g = app.game, upd = () => { g.fillBots(); g.touch(); pushFull() }, S = f.set
  const copy = el('button', { class: 'btn', on: { click: async () => { try { await navigator.clipboard.writeText(u) } catch { const t = el('textarea'); t.value = u; document.body.append(t); t.select(); document.execCommand('copy'); t.remove() } copy.textContent = 'Đã sao chép'; setTimeout(() => (copy.textContent = 'Sao chép link'), 1600) } } }, 'Sao chép link')
  const pathName = p => p.bot ? 'bot' : p.id === app.host ? (scr.w < 560 ? 'chủ' : 'chủ phòng') : p.id === app.id ? 'bạn' : host && app.net ? ({ p2p: 'trực tiếp', relay: 'dự phòng' })[app.net.pathOf(p.id)] || '' : ''
  let qr
  if (u && !app.solo) { const q = qrcode(0, 'M'); q.addData(u); q.make(); qr = el('div', { class: 'qr', title: 'Quét bằng điện thoại để vào phòng' }); qr.innerHTML = q.createSvgTag({ scalable: true, margin: 0 }) }
  const seg = (get, set, opts) => el('span', { class: 'seg', role: 'group' }, opts.map(([v, t]) => el('button', { class: get() === v ? 'on' : '', 'aria-pressed': String(get() === v), disabled: !host, on: { click: () => { set(v); upd() } } }, t)))
  const sw = (k, a, b) => el('div', { class: 'set' }, el('span', {}, a, el('small', {}, b)), el('button', { class: 'switch' + (S[k] ? ' on' : ''), role: 'switch', 'aria-checked': String(!!S[k]), 'aria-label': a, disabled: !host, on: { click: () => { g.set[k] = !g.set[k]; upd() } } }, el('i')))
  const modes = [['classic', 'virus', MODES.classic], ['rescue', 'ice', MODES.rescue], ['star', 'star', MODES.star], ['mix', 'dice', { name: 'Ngẫu nhiên', say: 'Mỗi ván một chế độ khác với ván trước' }]], md = modes.find(q => q[0] === S.mode) || modes[0]
  const mapCard = id => { const on = S.maps.includes(id), e = el('button', { class: 'mapc' + (on ? ' on' : ''), 'aria-pressed': String(on), on: { click: () => { app.stage = id; stage(id); if (host) { const l = on ? S.maps.filter(x => x !== id) : [...S.maps, id]; g.set.maps = l.length ? l : [id]; upd() } } } }, el('span', { class: 'th', style: THUMBS[id] ? `background-image:url(${THUMBS[id]})` : '' }), el('b', {}, THEMES[id].name), el('i', { class: 'ck' })); e.querySelector('.ck').innerHTML = ICONS.check; return e }
  const y = m.firstChild ? m.scrollTop : 0
  m.replaceChildren(card('xl', [el('span', {}, app.solo ? 'Chơi thử với bot' : el('span', {}, 'Phòng chờ ', el('b', {}, real + ' người thật'))), el('span', { class: 'bars' })],
    el('div', { class: 'cols' },
      el('div', {},
        app.solo ? [el('h2', {}, 'Chơi với bot'), el('p', { class: 'note', style: 'margin:4px 0 0' }, 'Chọn map và luật, rồi bấm Bắt đầu.' + wideNote())] : [el('div', { class: 'room' }, el('div', {}, el('label', {}, 'Mã phòng'), el('div', { class: 'big' }, app.code)), qr), el('div', { class: 'row' }, copy, el('p', { class: 'note', style: 'margin:0;align-self:center' }, 'Gửi link vào nhóm chat. Ai mở link cũng vào được.' + wideNote()))],
        el('div', { class: 'pl' }, f.pl.map(p => el('div', { class: p.bot ? 'bot' : '', title: p.name }, p.id === app.id ? myAva(p.color) : ava(p), el('span', {}, p.name), el('small', {}, pathName(p))))),
        el('div', { class: 'set' }, el('span', {}, 'Số người chơi', el('small', {}, `${huntersFor(f.pl.length)} thợ săn, ${f.pl.length - huntersFor(f.pl.length)} người trốn. Thiếu người có bot`)), step(() => S.fill, v => { g.set.fill = Math.max(v, real); upd() }, RULES.min, RULES.max)),
        el('div', { class: 'set' }, el('span', {}, 'Số ván', el('small', {}, 'Khoảng ' + Math.round((S.rounds * (RULES.hide + S.hunt + RULES.result)) / 60) + ' phút cả trận')), step(() => S.rounds, v => { g.set.rounds = v; upd() }, 1, 10)),
        el('div', { class: 'set' }, el('span', {}, 'Thời gian săn'), step(() => S.hunt, v => { g.set.hunt = v; upd() }, 60, 240, 30, mmss))),
      el('div', {},
        el('div', { class: 'maph' }, el('b', {}, 'Chế độ chơi')),
        el('div', { class: 'modes', role: 'group' }, modes.map(([k, i, q]) => el('button', { class: k === md[0] ? 'on' : '', 'aria-pressed': String(k === md[0]), disabled: !host, on: { click: () => { g.set.mode = k; upd() } } }, ic(i), q.name))),
        el('p', { class: 'note' }, md[2].say + '.'),
        el('div', { class: 'maph' }, el('b', {}, `Map: ${S.maps.length}/${THEME_IDS.length}`), el('small', {}, host ? 'Bấm để chọn hoặc bỏ. Mỗi ván đổi một map' : 'Mỗi ván đổi một map')),
        el('div', { class: 'maps' }, THEME_IDS.map(mapCard)),
        el('div', { class: 'set' }, el('span', {}, 'Đổi đồ bắt buộc', el('small', {}, S.swap ? `Mỗi hình chỉ giữ được ${swapGap(S)} giây` : 'Giữ một hình bao lâu cũng được')), seg(() => S.swap, v => { g.set.swap = v }, [[0, 'Tắt'], [30, '30s'], [45, '45s'], [60, '60s']])),
        sw('skill', 'Kỹ năng', `Mồi giả (hồi ${decoyGap(S)} giây), bom khói, máy dò`), sw('event', 'Sự kiện bất ngờ', 'Cúp điện, tổng đổi đồ, điểm danh'), sw('ammo', 'Đạn có hạn', `Băng ${RULES.ammo} viên. Hết đạn: ${RULES.reload} giây thay băng, người trốn quanh đó giật mình lộ bóng. Người trốn phải đổi đồ sớm hơn`),
        el('div', { class: 'set' }, el('span', {}, 'Độ khó của bot'), seg(() => S.lv, v => { g.set.lv = v }, [[0, 'Dễ'], [1, 'Vừa'], [2, 'Khó']])))),
    el('div', { class: 'foot' }, el('button', { class: 'btn', on: { click: goHome } }, 'Rời phòng'), alarmBtn(), el('button', { class: 'btn hm', on: { click: help } }, 'Cách chơi'), host ? el('button', { class: 'btn go', on: { click: () => { snd.initAudio(); app.game.start(); pushFull(); if (input.touch) { app.wide = true; lockWide() } else input.lock() } } }, 'Bắt đầu') : el('button', { class: 'btn', disabled: true, style: 'flex:1' }, 'Chờ chủ phòng bắt đầu'))))
  m.scrollTop = y
}
function results(m) {
  const f = app.full, me = mine(), fin = f.ph === 'final', by = [...f.pl].sort((a, b) => b.score - a.score), hiderWin = f.res.win === 'hider', top = by[0]
  m.className = 'side'
  const pod = fin && by.length > 2 ? el('div', { class: 'pod' }, [1, 0, 2].map(i => el('div', { class: 'p' + i }, i ? null : ic('crown'), ava(by[i]), el('b', { title: by[i].name }, short(by[i].name, 22)), el('span', {}, el('em', {}, String(i + 1)), by[i].score + ' điểm')))) : null
  const best = Math.max(1, ...f.pl.map(p => p.rs)); if (fin && app.conf !== f.rd + ':' + f.seed) { app.conf = f.rd + ':' + f.seed; confetti() }
  m.replaceChildren(card('wide', [el('span', {}, fin ? 'Tổng kết trận' : `Hết ván ${f.rd}/${f.set.rounds} · ${modeOf(f).name}`), fin ? el('span', { class: 'bars' }) : el('b', { id: 'cd' })],
    el('div', { class: 'verdict' + (hiderWin ? ' good' : '') }, fin ? short(top.name, 26) + ' vô địch' : hiderWin ? 'Người trốn thắng' : 'Thợ săn thắng'),
    pod,
    el('p', { class: 'note', style: 'margin:0' }, f.md === 'star' ? (hiderWin ? `Gom đủ ${f.sc[1]} sao sau ${Math.round(f.set.hunt - f.res.left)} giây.` : `Người trốn mới gom được ${f.sc[0]}/${f.sc[1]} sao.`) : hiderWin ? `${f.res.alive.length} người trốn được tới cùng: ${f.res.alive.map(n => nameOf(n)).join(', ')}` : `Bắt hết sau ${Math.round(f.set.hunt - f.res.left)} giây.`),
    el('div', { class: 'res' }, by.map(p => el('div', { class: p === me ? 'self' : '' }, ava(p), el('span', { class: 'n', title: p.name, style: `--w:${Math.round((clamp(p.rs, 0, best) / best) * 100)}%` }, el('b', {}, p.name), el('small', {}, p.first ? `thợ săn, bắt ${p.got}` : p.role === 'hider' ? 'trốn được' : p.role === 'ice' ? 'đang đóng băng' : p.got ? `bị bắt, bắt lại ${p.got}` : 'bị bắt')), el('span', { class: 'p' }, '+' + p.rs), el('span', { class: 't' }, String(p.score))))),
    fin && f.res.aw && f.res.aw.length ? el('div', { class: 'aw' }, f.res.aw.map(([t, n, d]) => el('div', {}, el('b', {}, t), el('span', {}, ava(app.by.get(n) || { color: 0, name: '?' }), nameOf(n)), el('small', {}, d)))) : null,
    !fin && f.nx ? el('div', { class: 'next', style: THUMBS[f.nx[0]] ? `background-image:linear-gradient(90deg,rgba(39,50,63,.9),rgba(39,50,63,.15)),url(${THUMBS[f.nx[0]]})` : '' }, el('small', {}, 'Ván sau'), el('b', {}, THEMES[f.nx[0]].name)) : null,
    el('div', { class: 'foot' }, el('button', { class: 'btn', on: { click: goHome } }, 'Rời phòng'), alarmBtn(),
      fin ? (isHost() ? el('button', { class: 'btn go', on: { click: () => { app.game.toLobby(); pushFull() } } }, 'Về phòng chờ') : el('button', { class: 'btn', disabled: true, style: 'flex:1' }, 'Chờ chủ phòng'))
        : isHost() ? el('button', { class: 'btn go', on: { click: () => { app.game.t = 0; if (!input.touch) input.lock() } } }, 'Ván tiếp theo') : el('button', { class: 'btn', disabled: true, style: 'flex:1' }, 'Ván mới tự bắt đầu'))))
  hint()
}
function confetti() { const b = el('div', { class: 'conf' }, Array.from({ length: 44 }, (_, i) => el('i', { style: `left:${Math.random() * 100}%;--c:${PLAYER_COLORS[i % 10]};--d:${(Math.random() * 1.6).toFixed(2)}s;--r:${Math.round(Math.random() * 900 - 450)}deg;--x:${Math.round(Math.random() * 160 - 80)}px` }))); document.body.append(b); setTimeout(() => b.remove(), 6000) }
function modal(...kids) { const d = $('#modal'); d.replaceChildren(card('wide', [el('b', {}, 'Núp!'), el('span', { class: 'bars' })], ...kids)); d.hidden = false; delete d.dataset.pause; hint(); return d }
function closeModal() { $('#modal').hidden = true; delete $('#modal').dataset.pause; input.grab(); hint() }
$('#modal').addEventListener('click', e => { if (e.target.id === 'modal') closeModal() })
const closeBtn = (t = 'Đóng') => el('button', { class: 'btn go', on: { click: closeModal } }, t)
function help() {
  modal(el('h2', {}, 'Cách chơi'), el('div', { class: 'help' },
    el('p', {}, el('b', {}, 'Người trốn'), ` có ${RULES.hide} giây để biến thành một món đồ nhỏ và tìm chỗ hợp lý. Hết giờ trốn thì không tự biến hình được nữa. Đứng yên thì không ai phân biệt được.`),
    el('p', { class: 'r' }, el('b', {}, 'Thợ săn'), ' đi tìm và bắn món đáng ngờ. Bắn nhầm thì bị khựng. Ai bị bắt sẽ thành thợ săn.'),
    el('p', { class: 'y' }, el('b', {}, 'Đổi đồ bắt buộc.'), ' Mỗi hình chỉ giữ được một lúc. Hết hạn thì máy tự đổi bạn sang món ngẫu nhiên.'),
    el('p', {}, el('b', {}, 'Kỹ năng.'), ` Mồi giả để lại bản sao của bạn, thợ săn bắn trúng thì bạn được ${RULES.fool} điểm. Mồi hồi lại đúng bằng hạn đổi đồ của phòng, đặt mồi mới thì mồi cũ biến mất. Bom khói che mắt thợ săn trong ${String(RULES.smokeR).replace('.', ',')} mét suốt ${RULES.smokeT} giây, ai chạy vào khói cũng bị mù. Mỗi người có sẵn một quả, và mỗi ván có ${RULES.bombs} quả rơi trên map ở hai lúc khác nhau: cả hai phe đều thấy, chỉ người trốn nhặt được. Máy dò đếm số món đáng ngờ ở gần, kể cả mồi giả.`),
    el('p', { class: 'y' }, el('b', {}, 'Lộ bóng.'), ` Cứ một lúc, từng người trốn lại bị lộ: thợ săn thấy bóng đỏ của họ xuyên qua tường trong ${String(RULES.show).replace('.', ',')} giây. Bạn được báo ngay khi mình bị lộ để kịp đổi chỗ. Đang có mồi giả thì một nửa số lần mồi bị lộ thay. Không cần bật loa vẫn chơi đủ.`),
    el('p', {}, el('b', {}, 'Khóa đứng yên.'), ' Núp xong thì bấm E: lỡ chạm phím hay lăn chuột cũng không nhúc nhích, chỉ còn nhìn quanh. Bấm E lần nữa để mở.'),
    el('p', { class: 'y' }, el('b', {}, 'Giải cứu.'), ` Bị bắn trúng thì đóng băng ${RULES.ice} giây. Biển cứu hộ hiện ngay trên màn hình đồng đội. Đứng cạnh ${RULES.save} giây là cứu được: người cứu thêm ${RULES.saved} điểm, hồi đủ kỹ năng và chạy nhanh; người được cứu cũng hồi kỹ năng, có ${RULES.safe} giây an toàn. Không ai cứu, hoặc bị bắt lần hai, thì thành thợ săn. Mọi người trốn cùng bị đóng băng hoặc bị bắt là thua.`),
    el('p', { class: 'y' }, el('b', {}, 'Nhặt sao.'), ` Người trốn chạy qua sao để nhặt. Mỗi sao: ${RULES.star} điểm, hồi một kỹ năng, chạy nhanh và ${RULES.hush} giây không bị lộ bóng. Cứ đủ một phần ba số sao thì cả đội nhìn thấy thợ săn ${RULES.eye} giây. Gom đủ là thắng ngay, hết giờ mà chưa đủ thì thợ săn thắng. Mỗi lần nhặt, thợ săn ở gần nghe thấy.`),
    el('p', { class: 'r' }, el('b', {}, 'Đạn có hạn.'), ` Thợ săn có ${RULES.ammo} viên, bắt được người thì đầy lại. Bắn hết thì tự thay băng trong ${RULES.reload} giây, và mọi người trốn cùng tầng trong ${RULES.startle} mét giật mình và lộ bóng. Người trốn phải đổi đồ sớm hơn và lộ bóng dày hơn.`),
    el('p', {}, el('b', {}, 'Bản đồ nhỏ.'), ' Hiện ảnh đại diện của bạn và người bạn được phép biết: thợ săn thấy đồng đội và người đang bị lộ bóng, người trốn thấy đồng đội lúc đi trốn và khi ai đó bị đóng băng. Bấm vào ảnh cạnh tên ở trang đầu hoặc phòng chờ để đổi ảnh.'),
    el('p', {}, el('b', {}, 'Tầng lầu.'), ' Map nào cũng có lầu với hai cầu thang. Nhảy qua lan can là xuống tầng dưới. Máy dò chỉ dò tầng đang đứng.'),
    el('p', { class: 'r' }, el('b', {}, 'Cúp điện.'), ` Cả map tối đen ${RULES.dark} giây. Thợ săn phải soi đèn pin, người trốn nhìn thấy luồng đèn đang quét tới đâu.`),
    el('p', {}, 'Trốn được 1 giây là 1 điểm, gấp đôi khi thợ săn ở gần. Sống tới cùng thêm 50 điểm. Bắt một người được 60 điểm.')),
    el('div', { class: 'ktab' }, ...[['W A S D', 'Di chuyển (điện thoại: vuốt nửa trái màn hình)'], ['Chuột trái', 'Biến hình hoặc bắn'], ['E', 'Khóa đứng yên, bấm lại để mở'], ['F', 'Mồi giả, hoặc máy dò nếu là thợ săn'], ['G', 'Bom khói'], ['Q R', 'Xoay món đồ, hoặc lăn chuột'], ['Space', 'Nhảy, kể cả nhảy lên bàn'], ['T', 'Trêu thợ săn, +10 điểm'], ['M', 'Phóng to bản đồ'], ['Esc', 'Menu tạm nghỉ, hiện lại con trỏ'], ['` (dưới Esc)', 'Báo động: mọi máy trong phòng cùng hiện bảng tính, ván tạm dừng. An toàn rồi thì bấm Esc để thoát, đủ người quay lại thì đếm ngược rồi chơi tiếp. Điện thoại: chạm nút Báo động, thoát bằng nút Xong']].flatMap(([a, b]) => [el('kbd', {}, a), el('span', {}, b)])), closeBtn('Đã hiểu'))
}
function settings() {
  if (input) input.unlock()
  const slide = (t, k, lo, hi, by, show, fn) => { const o = el('b', {}, show(opt[k])), i = el('input', { type: 'range', min: lo, max: hi, step: by, value: opt[k], 'aria-label': t, on: { input: () => { opt[k] = +i.value; o.textContent = show(opt[k]); saveOpt(); fn && fn() } } }); return el('div', { class: 'set' }, el('span', {}, t), el('span', { class: 'sl' }, i, o)) }
  const draw = () => {
    const pick = (t, k, l, fn) => el('div', { class: 'set' }, el('span', {}, t), el('span', { class: 'seg' }, l.map(([v, n]) => el('button', { class: opt[k] === v ? 'on' : '', on: { click: () => { opt[k] = v; saveOpt(); fn && fn(); draw() } } }, n))))
    modal(el('h2', {}, 'Cài đặt'), slide('Độ nhạy xoay', 'sens', 0.3, 2.5, 0.1, v => v.toFixed(1)), slide('Âm lượng', 'vol', 0, 1, 0.05, v => Math.round(v * 100) + '%', () => { snd.initAudio(); snd.setVolume(opt.vol) }),
      pick('Đồ họa', 'gfx', [['auto', 'Tự động'], ['low', 'Nhẹ'], ['med', 'Vừa'], ['high', 'Đẹp']], () => view.setQuality(opt.gfx)), pick('Đảo trục dọc', 'inv', [[false, 'Tắt'], [true, 'Bật']]), el('div', { class: 'gap' }), closeBtn('Xong'))
  }
  draw()
}
function pause() {
  input.unlock()
  modal(el('h2', {}, app.solo ? 'Tạm nghỉ' : 'Phòng ' + app.code), app.net && !isHost() ? el('p', { class: 'note', style: 'margin:0 0 14px' }, `Kết nối ${app.net.pathOf(app.host) === 'relay' ? 'dự phòng' : 'trực tiếp'}${app.ping ? ', độ trễ ' + Math.round(app.ping) + ' ms' : ''}`) : null,
    el('div', { class: 'foot', style: 'flex-wrap:wrap' }, el('button', { class: 'btn', on: { click: settings } }, 'Cài đặt'), el('button', { class: 'btn', on: { click: help } }, 'Cách chơi'), input.touch ? null : el('button', { class: 'btn', on: { click: e => { mute(); e.target.textContent = snd.isMuted() ? 'Bật tiếng' : 'Tắt tiếng' } } }, snd.isMuted() ? 'Bật tiếng' : 'Tắt tiếng'), el('button', { class: 'btn', on: { click: () => { closeModal(); goHome() } } }, 'Rời phòng'), alarmBtn(), closeBtn('Chơi tiếp')), !input.touch && app.screen === 'game' ? el('p', { class: 'note' }, 'Bấm Esc hoặc một phím di chuyển để chơi tiếp ngay. Ván vẫn đang chạy.') : null)
  if (app.screen === 'game') $('#modal').dataset.pause = 1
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
  view.setQuality(opt.gfx); snd.setVolume(opt.vol)
  app.view = view; app.input = input; app.opt = opt; app.stageTo = stage; app.Game = Game; app.makeMap = makeMap
  addEventListener('resize', turned); if (screen.orientation && screen.orientation.addEventListener) screen.orientation.addEventListener('change', () => setTimeout(turned, 60))
  addEventListener('hashchange', () => { if (app.screen === 'home') { menuKey = ''; menu() } })
  addEventListener('pagehide', () => { if (app.net) app.net.shout({ k: 'bye' }) })
  addEventListener('beforeunload', e => { if (app.net && app.screen === 'game') e.preventDefault() })
  if (input.touch) document.body.classList.add('touch')
  const c = clean(location.hash.slice(1))
  if (c.length === 5 && app.name && store(sessionStorage, 'nup.host') === c) joinRoomAs(c) // chủ phòng tải lại trang
  else menu()
  requestAnimationFrame(frame)
})()
