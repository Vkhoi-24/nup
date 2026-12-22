// Bot. Bot thợ săn chỉ dựa vào thứ nó nhìn thấy, nghe thấy và nhớ được, không đọc danh sách người trốn.
import { PROPS, bodyDims, formOf, formType, VARIANTS, HUMAN } from './props.js'
import { rayObb } from './world.js'
import { RULES } from './game.js'
import { wrapPi, clamp } from './rng.js'

const R = Math.random, pick = a => a[(R() * a.length) | 0], range = (a, b) => a + R() * (b - a)

export class BotBrain {
  constructor(p) { this.p = p; this.skill = range(0.55, 1); this.reset() }
  reset(g, keep) {
    const p = this.p
    Object.assign(this, { path: null, pi: 0, wait: range(0.2, 1.2), spot: null, mode: 'idle', mem: new Map(), look: 0, aim: null, aimT: 0, interest: null, tries: 0, next: 0, done: new Set(), hop: 0, stuck: 0 })
    const d = bodyDims(p.form == null ? -1 : p.form)
    this.b = { x: p.x || 0, y: p.y || 0, z: p.z || 0, vy: 0, r: d.r, h: d.h, ground: true }
    if (keep && p.role === 'hider' && p.form >= 0) { this.mode = 'hidden'; this.next = range(10, 30) }
  }
  sync() { const p = this.p, b = this.b; p.x = b.x; p.y = b.y; p.z = b.z }
  hear(ev) {
    const d = Math.hypot(ev.x - this.b.x, ev.z - this.b.z)
    if (d > 17 || R() < 0.25 || (this.interest && this.interest.d < d)) return
    const e = 1.5 + d * 0.17 * (1.5 - this.skill * 0.6)
    this.interest = { x: ev.x + range(-e, e), z: ev.z + range(-e, e), r: e + 0.9, d, until: 11, tries: 0 }
    this.path = null
  }
  go(g, x, z) { this.path = g.map.nav.path(this.b.x, this.b.z, x, z); this.pi = 0; this.stuck = 0; return !!this.path }
  // đi theo đường, trả về true khi tới nơi
  walk(g, dt, speed) {
    const b = this.b, p = this.p, w = g.map.world
    if (!this.path || this.pi >= this.path.length) return true
    const [tx, tz] = this.path[this.pi], dx = tx - b.x, dz = tz - b.z, L = Math.hypot(dx, dz)
    if (L < 0.16) { this.pi++; return this.pi >= this.path.length }
    const s = Math.min(speed * dt, L), ox = b.x, oz = b.z
    b.vy -= RULES.gravity * dt
    w.move(b, (dx / L) * s, b.vy * dt, (dz / L) * s)
    const want = Math.atan2(dx, dz)
    p.yaw += clamp(wrapPi(want - p.yaw), -7 * dt, 7 * dt)
    if (p.form >= 0) p.py = p.yaw
    p.fl |= 1
    if (Math.hypot(b.x - ox, b.z - oz) < s * 0.25) { this.stuck += dt; if (this.stuck > 0.5) { this.pi++; this.stuck = 0; if (R() < 0.4) { const q = g.map.nav.near(b.x, b.z, 2); if (q) { b.x = q[0]; b.z = q[1]; b.y = 0 } } } } else this.stuck = 0
    return false
  }
  setForm(f) { const d = bodyDims(f); this.p.form = f; this.b.r = d.r; this.b.h = d.h }
  tick(dt, g) {
    const p = this.p
    p.fl &= ~1
    if (p.role === 'hider') this.hide(dt, g)
    else if (g.phase === 'hunt' && p.stun <= 0) this.hunt(dt, g)
    this.sync()
  }

  // ---- trốn ----
  chooseSpot(g, minD) {
    const b = this.b, hs = g.list.filter(q => q.role === 'hunter'), taken = g.list.filter(q => q !== this.p && q.role === 'hider').map(q => (q.brain && q.brain.spot) || q)
    let best = null, bs = -1e9
    for (let i = 0; i < 24; i++) {
      const s = pick(g.map.spots), d = Math.hypot(s.nx - b.x, s.nz - b.z)
      if (d < minD || taken.some(q => Math.hypot(q.x - s.x, q.z - s.z) < 1.2)) continue
      let v = R() * 9 - (g.phase === 'hunt' ? d * 0.15 : Math.max(0, d - 26))
      if (g.phase === 'hunt') for (const h of hs) v += Math.min(12, Math.hypot(h.x - s.x, h.z - s.z)) * 0.8
      if (v > bs) { bs = v; best = s }
    }
    return best
  }
  hide(dt, g) {
    const p = this.p, b = this.b
    if (this.mode === 'idle') {
      if ((this.wait -= dt) > 0) return
      this.spot = this.chooseSpot(g, 3) || pick(g.map.spots)
      this.mode = this.go(g, this.spot.nx, this.spot.nz) ? 'walk' : 'idle'
      this.wait = 0.5
    } else if (this.mode === 'walk') {
      if (p.form < 0 && g.phase === 'hide' && this.pi > 0 && R() < dt * 0.25) this.setForm(formOf(pick(this.spot.list), (R() * VARIANTS) | 0))
      if (this.walk(g, dt, p.form < 0 ? RULES.speed.human : RULES.speed.prop)) {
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
        const d = Math.hypot(h.x - b.x, h.z - b.z)
        if (d < near) near = d
        if (d < 13 && g.map.world.sees(h.x, h.y + 1.3, h.z, b.x, b.y + 0.3, b.z)) seen = true
      }
      const panic = near < 2.4 && seen && R() < 0.035
      if (panic || (this.next <= 0 && !seen && near > 8)) {
        const s = this.chooseSpot(g, panic ? 9 : 4)
        const q = s && g.map.nav.near(b.x, b.z, 1.6)
        if (q) { b.x = q[0]; b.z = q[1]; b.y = 0; this.spot = s; if (this.go(g, s.nx, s.nz)) { this.mode = 'walk'; p.fl = 0 } }
        this.next = range(26, 70)
      }
      if (R() < 0.002 && near > 10) g.taunt(p, true)
    }
  }

  // ---- săn ----
  hunt(dt, g) {
    const p = this.p, b = this.b, eye = [b.x, b.y + 1.32, b.z]
    this.look -= dt
    if (this.look <= 0) { this.look = 0.22; this.scan(g, eye) }
    if (this.interest && (this.interest.until -= dt) <= 0) this.interest = null
    if (this.aim) { this.shootAt(dt, g, eye); return }
    const it = this.interest
    if (it) {
      if (!this.path && Math.hypot(it.x - b.x, it.z - b.z) > 3) { if (!this.go(g, it.x, it.z)) { this.interest = null; return } }
      if (Math.hypot(it.x - b.x, it.z - b.z) < 3.4 || this.walk(g, dt, RULES.speed.hunter * 0.86)) {
        this.path = null
        const c = this.seen.filter(o => !this.done.has(o.key) && Math.hypot(o.x - it.x, o.z - it.z) < it.r)
        if (c.length && it.tries < 2) { it.tries++; this.target(pick(c)) }
        else if ((this.wait -= dt) <= 0) { this.wait = 0.9; p.want = p.yaw + range(1.2, 2.4); if (it.tries >= 2 || R() < 0.35) this.interest = null }
        if (p.want != null) p.yaw += clamp(wrapPi(p.want - p.yaw), -3 * dt, 3 * dt)
      }
      return
    }
    if (!this.path) {
      if ((this.wait -= dt) > 0) { p.yaw += dt * 1.4 * (this.turn || 1); return }
      const c = this.seen.filter(o => !this.done.has(o.key) && o.d < 6)
      if (c.length && R() < 0.36) { this.target(pick(c)); this.wait = 0.4; return }
      const z = pick(g.map.zones)
      this.go(g, z.x + range(-5, 5), z.z + range(-3.5, 3.5))
      this.turn = R() < 0.5 ? 1 : -1
      this.wait = range(0.5, 1.6)
      return
    }
    if (this.walk(g, dt, RULES.speed.hunter * 0.8)) this.path = null
    p.pitch += clamp(-0.18 - p.pitch, -dt, dt)
  }
  // Ghi nhớ mọi món đồ trong tầm mắt. Món nào đang di chuyển hoặc mới xuất hiện ở chỗ đã xem thì đáng ngờ.
  scan(g, eye) {
    const p = this.p, w = g.map.world, out = [], now = g.now
    const view = (x, y, z, h) => {
      const dx = x - eye[0], dz = z - eye[2], d = Math.hypot(dx, dz)
      if (d > 13 || (d > 1.2 && Math.abs(wrapPi(Math.atan2(dx, dz) - p.yaw)) > 0.85)) return -1
      return w.sees(eye[0], eye[1], eye[2], x, y + h * 0.6, z) ? d : -1
    }
    const note = (x, y, z, t, c, d, moving, human) => {
      const key = Math.round(x * 2) + ',' + Math.round(z * 2) + ',' + Math.round(y * 2) + ',' + t
      const o = { x, y, z, t, d, key, h: human ? HUMAN.h : PROPS[t].h }
      out.push(o)
      const area = Math.round(x / 2) + ':' + Math.round(z / 2)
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
    this.seen = out
  }
  target(o) { this.aim = o; this.aimT = range(0.7, 1.4) * (1.5 - this.skill * 0.6) }
  shootAt(dt, g, eye) {
    const p = this.p, o = this.aim
    // bám theo mục tiêu đang chạy nếu còn nhìn thấy
    for (const q of this.seen) if (q.t === o.t && q.key !== o.key && Math.hypot(q.x - o.x, q.z - o.z) < 1.1) { o.x = q.x; o.y = q.y; o.z = q.z; break }
    const dx = o.x - eye[0], dz = o.z - eye[2], dy = o.y + o.h * 0.5 - eye[1], L = Math.hypot(dx, dz)
    p.yaw += clamp(wrapPi(Math.atan2(dx, dz) - p.yaw), -5 * dt, 5 * dt)
    p.pitch += clamp(Math.atan2(dy, L) - p.pitch, -4 * dt, 4 * dt)
    if ((this.aimT -= dt) > 0 || p.cd > 0) return
    this.aim = null
    this.done.add(o.key)
    const e = 0.03 * (1.4 - this.skill), yaw = Math.atan2(dx, dz) + range(-e, e), pi = Math.atan2(dy, L) + range(-e, e)
    const d = [Math.sin(yaw) * Math.cos(pi), Math.sin(pi), Math.cos(yaw) * Math.cos(pi)]
    g.shoot(p, castShot(g.map.world, eye, d, g.list.filter(q => q.role === 'hider')))
    this.wait = range(0.2, 0.7)
  }
}

// Tia bắn dùng chung cho người và bot. Ưu tiên người trốn khi họ lồng vào đồ thật.
export function castShot(world, o, d, hiders) {
  const far = world.castStatic(o, d, RULES.reach)
  const pr = world.castProps(o, d, far)
  let t = pr.t, hit = pr.i >= 0 ? 'o' + pr.i : null, bt = Math.min(far, pr.t + 0.35), who = null
  for (const q of hiders) {
    const s = q.form < 0 ? HUMAN : PROPS[formType(q.form)], pad = q.form < 0 ? 0 : 0.05
    const k = rayObb(o, d, q.x, q.y, q.z, q.form < 0 ? q.yaw : q.py, s.w + pad, s.h + pad, s.d + pad)
    if (k >= 0 && k <= bt) { bt = k; who = q }
  }
  if (who) { t = bt; hit = 'p' + who.n }
  return { a: 'shoot', end: [0, 1, 2].map(i => +(o[i] + d[i] * t).toFixed(2)), hit }
}
