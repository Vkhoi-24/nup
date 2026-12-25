// Bot. Bot thợ săn chỉ dựa vào thứ nó nhìn thấy, nghe thấy và nhớ được, không đọc danh sách người trốn.
import { PROPS, bodyDims, formOf, formType, VARIANTS, HUMAN } from './props.js'
import { rayObb } from './world.js'
import { RULES, swapForm } from './game.js'
import { wrapPi, clamp } from './rng.js'

const gap = (a, b) => Math.hypot(a.x - b.x, a.z - b.z) + (Math.abs(a.y - b.y) > 2.2 ? 7 : 0) // khác tầng thì coi như xa thêm
const R = Math.random, pick = a => a[(R() * a.length) | 0], range = (a, b) => a + R() * (b - a)

export class BotBrain {
  constructor(p) { this.p = p; this.base = R(); this.skill = 0.55 + this.base * 0.45; this.reset() }
  reset(g, keep) {
    const p = this.p
    if (g) this.skill = [0.25, 0.55, 0.95][g.set.lv ?? 1] + this.base * 0.45
    Object.assign(this, { path: null, pi: 0, wait: range(0.2, 1.2), spot: null, mode: 'idle', mem: new Map(), job: null, look: 0, aim: null, aimT: 0, interest: null, tries: 0, next: 0, done: new Set(), hop: 0, stuck: 0, heat: null })
    const d = bodyDims(p.form == null ? -1 : p.form)
    this.b = { x: p.x || 0, y: p.y || 0, z: p.z || 0, vy: 0, r: d.r, h: d.h, ground: true }
    if (keep && p.role === 'hider' && p.form >= 0) { this.mode = 'hidden'; this.next = range(10, 30) }
  }
  sync() { const p = this.p, b = this.b; p.x = b.x; p.y = b.y; p.z = b.z }
  hear(ev) {
    // bóng xuyên tường thì thấy từ xa và biết khá đúng chỗ, tiếng động thì chỉ đoán được khoảng
    const d = gap(ev, this.b), eye = ev.e === 'show'
    if (d > (eye ? 26 : 17) || (eye && (this.p.blind > 0 || this.p.stun > 0)) || R() < (eye ? 0.3 : 0.25) || (this.interest && this.interest.d < d)) return
    const e = eye ? 0.4 + d * 0.06 * (1.5 - this.skill * 0.6) : 1.5 + d * 0.17 * (1.5 - this.skill * 0.6)
    this.interest = { x: ev.x + range(-e, e), z: ev.z + range(-e, e), y: ev.y || 0, r: e + 0.9, d, until: 11, tries: 0 }
    this.path = null
  }
  exposed() { if (this.mode === 'hidden' && R() < 0.3 + this.skill * 0.4) this.next = Math.min(this.next, range(0.6, 3.5)) } // vừa bị lộ bóng thì tính chuyện đổi chỗ
  go(g, x, z, y = 0) { this.path = g.map.nav.path(this.b.x, this.b.z, x, z, this.b.y, y); this.pi = 0; this.stuck = this.lost = this.jam = 0; return !!this.path }
  again(g) { const e = this.path[this.path.length - 1], q = g.map.nav.path(this.b.x, this.b.z, e[0], e[1], this.b.y, e[2]); if (q) { this.path = q; this.pi = 0 } }
  // đi theo đường, trả về true khi tới nơi
  walk(g, dt, speed) {
    const b = this.b, p = this.p, w = g.map.world
    if (!this.path || this.pi >= this.path.length) return true
    const [tx, tz] = this.path[this.pi], dx = tx - b.x, dz = tz - b.z, L = Math.hypot(dx, dz)
    if (L < 0.05) { if (Math.abs(this.path[this.pi][2] - b.y) > 1.6 && (this.lost = (this.lost || 0) + 1) < 4) { this.again(g); return false } this.pi++; return this.pi >= this.path.length } // rơi sang tầng khác thì tìm đường lại
    const w0 = this.path[this.pi]; if (!this.at || this.at[0] !== w0[0] || this.at[1] !== w0[1]) { this.at = w0; this.atT = 0 } else if ((this.atT += dt) > 2 + L / speed) { this.atT = 0; [b.x, b.z, b.y] = this.at; b.vy = 0; return false } // mắc góc quá lâu
    if (p.ft > 0) speed *= RULES.hasteX
    const s = Math.min(speed * dt, L), ox = b.x, oz = b.z
    b.vy -= RULES.gravity * dt
    w.move(b, (dx / L) * s, b.vy * dt, (dz / L) * s)
    const want = Math.atan2(dx, dz)
    p.yaw += clamp(wrapPi(want - p.yaw), -7 * dt, 7 * dt)
    if (p.form >= 0) p.py = p.yaw
    p.fl |= 1
    if (Math.hypot(b.x - ox, b.z - oz) < s * 0.25) { this.stuck += dt; if (this.stuck > 0.5) { const q = g.map.nav.near(b.x, b.z, 2, b.y); if (++this.jam > 3) { this.jam = 0; [b.x, b.z, b.y] = this.path[this.pi]; b.vy = 0 } else if (q && R() < 0.6) { b.x = q[0]; b.z = q[1]; b.y = q[2]; b.vy = 0; this.again(g) } else this.pi++; this.stuck = 0 } } else this.stuck = 0
    return false
  }
  // đổi sang món khác: ưu tiên món hợp với chỗ đang núp
  reform(g) {
    const p = this.p, cur = p.form >= 0 ? formType(p.form) : -1, l = this.spot && this.mode !== 'walk' ? this.spot.list.filter(t => t !== cur) : []
    this.setForm(l.length && R() < 0.7 ? formOf(pick(l), (R() * VARIANTS) | 0) : swapForm(g.map, p.form, this.b.y - g.map.base(this.b.y) > 0.3))
    g.swapped(p)
  }
  glimpse(g, q) { // thấy một món vừa biến thành món khác ngay trước mắt
    const p = this.p, dx = q.x - p.x, dz = q.z - p.z, d = gap(q, p)
    if (g.phase !== 'hunt' || p.stun > 0 || p.blind > 0 || d > (g.dk > 0 ? 5 : 12) || Math.abs(wrapPi(Math.atan2(dx, dz) - p.yaw)) > 0.9 || R() > 0.35 + this.skill * 0.4) return
    if (g.map.world.sees(p.x, p.y + 1.32, p.z, q.x, q.y + 0.3, q.z)) { const t = q.form < 0 ? -1 : formType(q.form); this.target({ x: q.x, y: q.y, z: q.z, t, d, key: 'g' + q.n + g.t, h: t < 0 ? HUMAN.h : PROPS[t].h }) }
  }
  setForm(f) { const d = bodyDims(f); this.p.form = f; this.b.r = d.r; this.b.h = d.h }
  tick(dt, g) {
    const p = this.p
    p.fl &= ~1
    if (p.role === 'ice') return
    if (p.role === 'hider') this.hide(dt, g)
    else if (g.phase === 'hunt' && p.stun <= 0) { if (p.blind > 0) { this.aim = null; this.interest = null; this.path = null; p.yaw += dt * 2.4 } else this.hunt(dt, g) }
    this.sync()
  }

  // ---- trốn ----
  chooseSpot(g, minD) {
    const b = this.b, hs = g.list.filter(q => q.role === 'hunter'), taken = g.list.filter(q => q !== this.p && q.role === 'hider').map(q => (q.brain && q.brain.spot) || q)
    let best = null, bs = -1e9
    for (let i = 0; i < 24; i++) {
      const s = pick(g.map.spots), d = gap(s, b)
      if (d < minD || taken.some(q => gap(q, s) < 1.2)) continue
      let v = R() * 9 - (g.phase === 'hunt' ? d * 0.15 : Math.max(0, d - 26))
      if (g.phase === 'hunt') for (const h of hs) v += Math.min(12, gap(h, s)) * 0.8
      if (v > bs) { bs = v; best = s }
    }
    return best
  }
  // Việc của cả đội: đi cứu người bị đóng băng, hoặc đi nhặt sao. Chỉ rời chỗ khi quanh đó không có thợ săn
  errand(g, near, seen) {
    if (seen || near < 7 || R() > (g.mode === 'rescue' ? 0.12 + this.skill * 0.2 : g.mode === 'star' ? 0.03 + this.skill * 0.05 : 0.01 + this.skill * 0.025)) return false // có người kêu cứu thì phải chạy ngay
    const b = this.b, hs = g.list.filter(q => q.role === 'hunter'), safe = (o, d) => !hs.some(h => gap(h, o) < d), L = o => gap(o, b)
    let l = []
    if (g.mode === 'rescue') l = g.list.filter(q => q.role === 'ice' && L(q) < q.ice * RULES.speed.prop * 0.8 && safe(q, 5) && !g.list.some(o => o !== this.p && o.brain && o.brain.job && o.brain.job.n === q.n)).map(q => ({ n: q.n, x: q.x, y: q.y, z: q.z }))
    else if (g.mode === 'star') l = g.stars.map(s => ({ s: s[0], x: s[1], y: s[4], z: s[2] })).filter(s => safe(s, 6) && !g.list.some(o => o !== this.p && o.brain && o.brain.job && o.brain.job.s === s.s))
    if (!l.length && this.p.ch[1] < 1) l = g.bombs.map(s => ({ m: s[0], x: s[1], y: s[3], z: s[2] })).filter(s => L(s) < 22 && safe(s, 6) && !g.list.some(o => o !== this.p && o.brain && o.brain.job && o.brain.job.m === s.m))
    const o = l.sort((a, c) => L(a) - L(c))[0], q = o && g.map.nav.near(b.x, b.z, 1.6, g.map.base(b.y))
    if (!q) return false
    b.x = q[0]; b.z = q[1]; b.y = q[2]
    if (!this.go(g, o.x, o.z, o.y)) return false
    this.job = o; this.mode = 'job'; this.wait = 6; this.p.fl = 0
    return true
  }
  hide(dt, g) {
    const p = this.p, b = this.b
    if (this.mode === 'job') {
      const j = this.job, live = g.phase === 'hunt' && (j.n != null ? g.list.some(q => q.n === j.n && q.role === 'ice') : j.m != null ? g.bombs.some(s => s[0] === j.m) : g.stars.some(s => s[0] === j.s))
      const flee = g.list.some(h => h.role === 'hunter' && gap(h, b) < 4.5 && g.map.world.sees(h.x, h.y + 1.3, h.z, b.x, b.y + 0.3, b.z))
      if (live && !flee) { if (!this.walk(g, dt, RULES.speed.prop)) return; if ((this.wait -= dt) > 0) return }
      this.job = null; this.mode = 'idle'; this.wait = 0; this.path = null
    }
    if (this.mode === 'idle') {
      if ((this.wait -= dt) > 0) return
      this.spot = this.chooseSpot(g, 3) || pick(g.map.spots)
      this.mode = this.go(g, this.spot.nx, this.spot.nz, this.spot.ny) ? 'walk' : 'idle'
      this.wait = 0.5
    } else if (this.mode === 'walk') {
      if (p.form < 0 && g.phase === 'hide' && this.pi > 0 && R() < dt * 0.25) this.setForm(formOf(pick(this.spot.list), (R() * VARIANTS) | 0))
      if (this.walk(g, dt, p.form < 0 ? RULES.speed.human : RULES.speed.prop)) {
        if (Math.abs(b.y - this.spot.ny) > 1) { this.mode = 'idle'; this.wait = 0.1; this.path = null; return } // rơi khỏi lầu giữa đường
        if (p.form < 0 || !this.spot.list.includes(formType(p.form))) this.setForm(formOf(pick(this.spot.list), (R() * VARIANTS) | 0))
        this.mode = 'hop'; this.hop = 0; this.from = [b.x, b.y, b.z]
      }
    } else if (this.mode === 'hop') {
      this.hop = Math.min(1, this.hop + dt * 2.4)
      const s = this.spot, k = this.hop, f = this.from
      b.x = f[0] + (s.x - f[0]) * k; b.z = f[2] + (s.z - f[2]) * k
      b.y = f[1] + (s.y - f[1]) * k + Math.sin(k * Math.PI) * (s.y > 0.2 ? 0.45 : 0.12)
      p.py = s.yaw; p.fl |= 1
      if (k >= 1) { b.y = s.y; p.fl = 2; this.mode = 'hidden'; this.next = range(26, 80) }
    } else if (this.mode === 'hidden') {
      p.fl = 2
      if (g.phase !== 'hunt') return
      this.next -= dt
      this.look -= dt
      if (this.look > 0) return
      this.look = 0.3
      let near = 99, seen = false
      for (const h of g.list) if (h.role === 'hunter') {
        const d = gap(h, b)
        if (d < near) near = d
        if (d < 13 && g.map.world.sees(h.x, h.y + 1.3, h.z, b.x, b.y + 0.3, b.z)) seen = true
      }
      if ((g.mode !== 'classic' || g.bombs.length) && this.errand(g, near, seen)) return
      const panic = near < 2.4 && seen && R() < 0.035
      if (panic || (this.next <= 0 && !seen && near > 8)) {
        const s = this.chooseSpot(g, panic ? 9 : 4)
        if (panic && p.ch[1] && near < 6 && R() < 0.7) g.smoke(p)
        if (p.ch[0] && R() < (panic ? 0.5 : 0.75)) g.decoy(p, [b.x, b.y, b.z, p.py, p.form])
        const q = s && g.map.nav.near(b.x, b.z, 1.6, g.map.base(b.y))
        if (q) { b.x = q[0]; b.z = q[1]; b.y = q[2]; this.spot = s; if (this.go(g, s.nx, s.nz, s.ny)) { this.mode = 'walk'; p.fl = 0 } }
        this.next = range(26, 70)
      }
      if (R() < 0.002 && near > 10) g.taunt(p)
    }
  }

  // ---- săn ----
  hunt(dt, g) {
    const p = this.p, b = this.b, eye = [b.x, b.y + 1.32, b.z]
    this.look -= dt
    if (this.look <= 0) { this.look = 0.22; this.scan(g, eye) }
    if (this.interest && (this.interest.until -= dt) <= 0) this.interest = null
    if (this.aim) { this.shootAt(dt, g, eye); return }
    if (this.heat && (this.heat.t -= dt) <= 0) this.heat = null
    if (g.set.skill && p.rdc <= 0 && !this.interest && R() < dt * 0.6) g.radar(p)
    const hot = this.heat && this.heat.c > 0 ? this.heat : null
    const it = this.interest
    if (it) {
      if (!this.path && gap(it, b) > 3) { if (!this.go(g, it.x, it.z, g.map.base(it.y))) { this.interest = null; return } }
      if (gap(it, b) < 3.4 || this.walk(g, dt, RULES.speed.hunter * 0.86)) {
        this.path = null
        const c = this.seen.filter(o => !this.done.has(o.key) && gap(o, it) < it.r)
        if (c.length && it.tries < 2) { it.tries++; this.target(pick(c)) }
        else if ((this.wait -= dt) <= 0) { this.wait = 0.9; p.want = p.yaw + range(1.2, 2.4); if (it.tries >= 2 || R() < 0.35) this.interest = null }
        if (p.want != null) p.yaw += clamp(wrapPi(p.want - p.yaw), -3 * dt, 3 * dt)
      }
      return
    }
    if (!this.path) {
      if ((this.wait -= dt) > 0) { p.yaw += dt * 1.4 * (this.turn || 1); return }
      const c = this.seen.filter(o => !this.done.has(o.key) && o.d < 6)
      if (c.length && R() < (hot ? 0.45 + 0.25 * this.skill : 0.32)) { this.target(pick(c)); this.wait = 0.4; return }
      const cold = this.heat && !this.heat.c ? g.map.zones.filter(z => gap(z, this.heat) > 9) : [], z = pick(cold.length ? cold : g.map.zones), k = hot && R() < 0.85 ? g.map.nav.near(hot.x + range(-8, 8), hot.z + range(-8, 8), 3, g.map.base(hot.y)) : null
      if (k) this.go(g, ...k); else this.go(g, z.x + range(-0.4, 0.4) * z.w, z.z + range(-0.4, 0.4) * z.d, z.y)
      this.turn = R() < 0.5 ? 1 : -1
      this.wait = range(0.5, 1.6)
      return
    }
    if (this.walk(g, dt, RULES.speed.hunter * 0.8)) this.path = null
    p.pitch += clamp(-0.18 - p.pitch, -dt, dt)
  }
  // Ghi nhớ mọi món đồ trong tầm mắt. Món nào đang di chuyển hoặc mới xuất hiện ở chỗ đã xem thì đáng ngờ.
  scan(g, eye) {
    const p = this.p, w = g.map.world, out = [], now = g.now, far = g.dk > 0 ? 8 : 13, cone = g.dk > 0 ? 0.45 : 0.85 // mất điện: chỉ thấy trong luồng đèn pin
    const view = (x, y, z, h) => {
      const dx = x - eye[0], dz = z - eye[2], d = Math.hypot(dx, dz)
      if (d > far || (d > 1.2 && Math.abs(wrapPi(Math.atan2(dx, dz) - p.yaw)) > cone)) return -1
      return w.sees(eye[0], eye[1], eye[2], x, y + h * 0.6, z) ? d : -1
    }
    const note = (x, y, z, t, c, d, moving, human) => {
      const key = Math.round(x * 2) + ',' + Math.round(z * 2) + ',' + Math.round(y * 2) + ',' + t
      const o = { x, y, z, t, d, key, h: human ? HUMAN.h : PROPS[t].h }
      out.push(o)
      const area = Math.round(x / 2) + ':' + Math.round(z / 2) + ':' + Math.round(y / 3)
      const been = this.mem.get(area)
      let sus = 0
      if (human) sus = 1
      else if (moving) sus = 0.45
      else if (!this.mem.has(key) && been && now - been > 4) sus = 0.16 * this.skill
      this.mem.set(key, now)
      if (!been) this.mem.set(area, now)
      if (sus && !this.done.has(key) && R() < sus && !this.aim) this.target(o)
    }
    for (const o of g.map.props) { const d = view(o.x, o.y, o.z, PROPS[o.t].h); if (d >= 0) note(o.x, o.y, o.z, o.t, o.c, d, false) }
    for (const q of g.list) if (q.role === 'hider') {
      const human = q.form < 0, t = human ? -1 : formType(q.form), d = view(q.x, q.y, q.z, human ? 1.4 : PROPS[t].h)
      if (d >= 0) note(q.x, q.y, q.z, t, 0, d, !!(q.fl & 1), human)
    }
    for (const q of g.decoys) { const t = formType(q[5]), d = view(q[1], q[2], q[3], PROPS[t].h); if (d >= 0) note(q[1], q[2], q[3], t, 0, d, false) }
    this.seen = out
  }
  target(o) { this.aim = o; this.aimT = range(0.7, 1.4) * (1.5 - this.skill * 0.6) }
  shootAt(dt, g, eye) {
    const p = this.p, o = this.aim
    // bám theo mục tiêu đang chạy nếu còn nhìn thấy
    for (const q of this.seen) if (q.t === o.t && q.key !== o.key && gap(q, o) < 1.1) { o.x = q.x; o.y = q.y; o.z = q.z; break }
    const dx = o.x - eye[0], dz = o.z - eye[2], dy = o.y + o.h * 0.5 - eye[1], L = Math.hypot(dx, dz)
    p.yaw += clamp(wrapPi(Math.atan2(dx, dz) - p.yaw), -5 * dt, 5 * dt)
    p.pitch += clamp(Math.atan2(dy, L) - p.pitch, -4 * dt, 4 * dt)
    if ((this.aimT -= dt) > 0 || p.cd > 0 || (g.set.ammo && (p.am < 1 || p.rl > 0))) return
    this.aim = null
    this.done.add(o.key)
    const e = 0.03 * (1.4 - this.skill), yaw = Math.atan2(dx, dz) + range(-e, e), pi = Math.atan2(dy, L) + range(-e, e)
    const d = [Math.sin(yaw) * Math.cos(pi), Math.sin(pi), Math.cos(yaw) * Math.cos(pi)]
    g.shoot(p, castShot(g.map.world, eye, d, g.list.filter(q => q.role === 'hider'), g.decoys))
    this.wait = range(0.2, 0.7)
  }
}

// Tia bắn dùng chung cho người và bot. Ưu tiên người trốn khi họ lồng vào đồ thật.
export function castShot(world, o, d, hiders, decoys = []) {
  const far = world.castStatic(o, d, RULES.reach)
  const pr = world.castProps(o, d, far)
  let t = pr.t, hit = pr.i >= 0 ? 'o' + pr.i : null, bt = Math.min(far, pr.t + 0.35), who = null
  for (const q of hiders) {
    const s = q.form < 0 ? HUMAN : PROPS[formType(q.form)], pad = q.form < 0 ? 0 : 0.05
    const k = rayObb(o, d, q.x, q.y, q.z, q.form < 0 ? q.yaw : q.py, s.w + pad, s.h + pad, s.d + pad)
    if (k >= 0 && k <= bt) { bt = k; who = q }
  }
  for (const q of decoys) {
    const s = PROPS[formType(q[5])], k = rayObb(o, d, q[1], q[2], q[3], q[4], s.w + 0.05, s.h + 0.05, s.d + 0.05)
    if (k >= 0 && k <= bt) { bt = k; who = null; t = k; hit = 'd' + q[0] }
  }
  if (who) { t = bt; hit = 'p' + who.n }
  return { a: 'shoot', end: [0, 1, 2].map(i => +(o[i] + d[i] * t).toFixed(2)), hit }
}
