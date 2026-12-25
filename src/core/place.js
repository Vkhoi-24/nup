// Kê đồ như ngoài đời: tủ, giường, bồn cầu, bếp... luôn áp sát một bức tường đặc, không chắn cửa, không cắt góc vát, có lối đứng phía trước.
// Chủ đề chỉ nêu chỗ muốn đặt, ở đây tìm mảng tường hợp lệ gần đó nhất. Ghế, đèn, đồ lặt vặt đặt quanh món nào thì đi theo món đó.
import { FURN } from './furn.js'
export const WALLED = new Set('bed wardrobe toilet tub sinkcab washer counter fridge vending bookcase shelf cabinet lowcab tvstand piano lockers atm board coldwall workbench copier rack booth bench planter lbench roaster hoop bleacher'.split(' '))
export const SOFT = new Set('round sqt dtable island meeting bossdesk armchair reception showcase pallet forklift van bigcrate conveyor container produce freezer longt vault'.split(' ')) // vướng thì xê dịch được
const FACE = [[0, 1], [1, 0], [0, -1], [-1, 0]], PI = Math.PI
export const foot = o => { const s = FURN[o.type], q = Math.abs(Math.sin(o.yaw)) > 0.5; return q ? [s.d, s.w] : [s.w, s.d] }

export const placer = {
  sky() { return !!this.th.zones[this.c.kind].sky },
  // chắn cửa hoặc chắn cầu thang
  blocks(x, z, w, d, y = 0) {
    return !!(this.up && this.up.hits(x, z, w, d, y)) || this.doors.some(q => {
      if ((q.y || 0) !== y) return false
      const hw = q.vert ? 1.3 : q.w / 2 + 0.1, hd = q.vert ? q.w / 2 + 0.1 : 1.3
      return Math.abs(x - q.x) < hw + w / 2 && Math.abs(z - q.z) < hd + d / 2
    })
  },
  cutBy(x, z, w, d, y = 0) { return !y && this.slant.some(b => x + w / 2 > b.x0 && x - w / 2 < b.x1 && z + d / 2 > b.z0 && z - d / 2 < b.z1 && !b.cut.some(([p, q, k]) => p * x + q * z - (Math.abs(p) * w + Math.abs(q) * d) / 2 >= k)) },
  hitsFurn(x, z, w, d, y = 0) { return this.hold.some(o => o.y === y && Math.abs(o.x - x) < (o.w + w) / 2 && Math.abs(o.z - z) < (o.d + d) / 2) || this.furn.some(o => { if (o.y !== y) return false; const [a, b] = foot(o); return Math.abs(o.x - x) < (a + w) / 2 - 0.015 && Math.abs(o.z - z) < (b + d) / 2 - 0.015 }) },
  // chỗ trống trước mặt các món kê tường đã có (đứng mở tủ, ngồi bồn cầu)
  hitsFront(x, z, w, d, y = 0) { return this.furn.some(o => { if (o.y !== y || !o.wall) return false; const [a, b] = foot(o), s = Math.sin(o.yaw), c = Math.cos(o.yaw), k = FURN[o.type].d / 2 + 0.3; return Math.abs(o.x + s * k - x) < ((Math.abs(s) > 0.5 ? 0.6 : a) + w) / 2 - 0.02 && Math.abs(o.z + c * k - z) < ((Math.abs(c) > 0.5 ? 0.6 : b) + d) / 2 - 0.02 }) },
  within(x, z, w, d) { const c = this.c, e = c.y ? 0.19 : 0.09; return x - w / 2 > c.x0 + e && x + w / 2 < c.x1 - e && z - d / 2 > c.z0 + e && z + d / 2 < c.z1 - e },
  // khoảng cách từ mép ô tới mặt tường sau lưng, null nếu sau lưng không kín tường suốt bề ngang
  backing(dx, dz, s, w, h) {
    const c = this.c, Y = c.y || 0, line = dz ? (dz > 0 ? c.z0 : c.z1) : dx > 0 ? c.x0 : c.x1, k = dx + dz, n = Math.max(2, Math.ceil(w / 0.3)); let inset = -1
    for (let i = 0; i <= n; i++) {
      const t = s - w / 2 + 0.03 + ((w - 0.06) * i) / n; let hit = null
      for (const q of this.near) {
        if (q.void && !Y) continue
        if (q.kind !== 'wall' && q.kind !== 'outer' && q.kind !== 'glass') continue
        const y0 = q.y0 || 0; if (y0 > Y + 0.1 || y0 + q.h < Y + Math.min(h, 1.2)) continue
        const [a0, a1, b0, b1] = dz ? [q.x0, q.x1, q.z0, q.z1] : [q.z0, q.z1, q.x0, q.x1]
        if (t < a0 || t > a1 || b0 > line + 0.05 || b1 < line - 0.05) continue
        const f = k > 0 ? b1 - line : line - b0; if (f > 0.35) continue
        hit = Math.max(hit ?? -1, f); if (q.kind === 'glass') this.glassy = true
      }
      if (hit === null) return null
      inset = Math.max(inset, hit)
    }
    return Math.max(0, inset)
  },
  // tìm mảng tường gần chỗ muốn đặt nhất cho món rộng w sâu d. room: [nửa bề ngang, chiều sâu] cần trống phía trước
  spot(w, d, h, x, z, yaw, o = {}) {
    const c = this.c, Y = c.y || 0, list = [], fx = Math.round(Math.sin(yaw)), fz = Math.round(Math.cos(yaw)), pad = o.pad || 0, W = w + pad * 2
    for (const [dx, dz] of FACE) {
      const [lo0, hi0, at] = dz ? [c.x0, c.x1, x] : [c.z0, c.z1, z], dot = dx * fx + dz * fz, cost0 = (dot > 0 ? 0 : dot < 0 ? 3 : 2.2) * (o.stay ? 3 : 1)
      const across = dz ? (dz > 0 ? c.z0 + d / 2 : c.z1 - d / 2) : dx > 0 ? c.x0 + d / 2 : c.x1 - d / 2, side = (k, s) => (dz ? this.backing(k, 0, across, d, h) : this.backing(0, k, across, d, h)) ?? 0.1
      const lo = lo0 + side(1) + 0.02 + W / 2, hi = hi0 - side(-1) - 0.02 - W / 2; if (hi < lo) continue
      const put = s => { const e = Math.min(s - lo, hi - s), off = Math.hypot(s - at, across - (dz ? z : x)); list.push([cost0 + (dot > 0 ? Math.abs(s - at) : off * 0.75) + (o.corner ? Math.min(4, e) * 0.9 : e > 0.02 && e < 0.5 ? 0.5 : 0), dx, dz, s]) }
      put(lo); put(hi); if (at > lo && at < hi) put(at); for (let s = lo + 0.15; s < hi; s += 0.2) put(s)
    }
    list.sort((a, b) => a[0] - b[0])
    for (const strict of o.room ? [true, false] : [false]) for (const [cost, dx, dz, s] of list) {
      if (o.max && cost > o.max) break
      const ew = dx ? d : W, ed = dx ? W : d, k = dx + dz
      const base = dz ? (dz > 0 ? c.z0 : c.z1) : dx > 0 ? c.x0 : c.x1, q0 = base + (k * d) / 2
      if (this.blocks(dz ? s : q0, dz ? q0 : s, ew, ed, Y)) continue
      this.glassy = false; const f = this.backing(dx, dz, s, W, h); if (f === null || (this.glassy && o.solid)) continue
      const q = base + k * (f + 0.012 + d / 2), X = dz ? s : q, Z = dz ? q : s
      if (this.cutBy(X, Z, ew + 0.04, ed + 0.04, Y) || this.hitsFurn(X, Z, ew, ed, Y) || this.hitsFront(X, Z, ew, ed, Y)) continue
      const g = d / 2 + 0.32; if (o.front !== 0 && this.hitsFurn(X + dx * g, Z + dz * g, dx ? 0.6 : w * 0.8, dx ? w * 0.8 : 0.6, Y)) continue
      if (this.up && o.type && !this.up.fit(o.type, X, Z, ew / 2, ed / 2, Y)) continue
      if (strict) { const [a, b] = o.room, e = d / 2 + b / 2, rx = X + dx * e, rz = Z + dz * e, rw = dx ? b : a * 2, rd = dx ? a * 2 : b; if (!this.within(rx, rz, rw - 0.3, rd - 0.3) || this.blocks(rx, rz, rw - 0.6, rd - 0.6, Y) || this.hitsFurn(rx, rz, rw, rd, Y) || this.cutBy(rx, rz, rw - 0.6, rd - 0.6, Y)) continue }
      return { x: X, z: Z, yaw: Math.atan2(dx, dz) }
    }
    return null
  },
  // món đứng tự do: giữ chỗ cũ nếu trống, vướng thì nhích dần ra xung quanh
  loose(type, x, z, yaw, soft) {
    const F = FURN[type], q = Math.abs(Math.sin(yaw)) > 0.5, w = q ? F.d : F.w, d = q ? F.w : F.d, Y = this.c.y || 0
    const ok = (x, z) => !this.blocks(x, z, w, d, Y) && !this.cutBy(x, z, w, d, Y) && !this.hitsFurn(x, z, w, d, Y) && !this.hitsFront(x, z, w, d, Y) && (!this.up || this.up.fit(type, x, z, w / 2, d / 2, Y))
    if (ok(x, z)) return { x, z, yaw }
    if (soft) for (let r = 0.35; r < 2.6; r += 0.35) for (let i = 0; i < 12; i++) { const a = (i * PI) / 6 + r, X = x + Math.cos(a) * r, Z = z + Math.sin(a) * r; if (this.within(X, Z, w, d) && ok(X, Z)) return { x: X, z: Z, yaw } }
    return null
  },
  // ghi lại món vừa đặt để đồ xung quanh đi theo
  note(x0, z0, yaw0, w, d, o) { this.moved.push({ x0, z0, yaw0, w: w / 2, d: d / 2, o }) },
  follow(x, z, yaw, r = 0.95) {
    let best = null, bd = r
    for (const m of this.moved) { const c = Math.cos(m.yaw0), s = Math.sin(m.yaw0), dx = x - m.x0, dz = z - m.z0, a = dx * c - dz * s, b = dx * s + dz * c, q = Math.hypot(Math.max(0, Math.abs(a) - m.w), Math.max(0, Math.abs(b) - m.d)); if (q < bd) { bd = q; best = [m, a, b] } }
    if (!best) return [x, z, yaw]
    const [m, a, b] = best; if (m.o.gone) return null
    const c = Math.cos(m.o.yaw), s = Math.sin(m.o.yaw); return [m.o.x + a * c + b * s, m.o.z - a * s + b * c, yaw + m.o.yaw - m.yaw0]
  },
  local(o, a, b) { const c = Math.cos(o.yaw), s = Math.sin(o.yaw); return [o.x + a * c + b * s, o.z - a * s + b * c] },
  // đặt theo hệ trục riêng của món o: a sang ngang, b ra phía trước
  by(o, type, a, b, turn = 0, opt = {}) {
    if (o.gone) return { gone: true }
    const [x, z] = this.local(o, a, b), yaw = o.yaw + turn, p = this.within(x, z, ...foot({ type, yaw })) && this.loose(type, x, z, yaw, false)
    const n = p ? this.push(type, p.x, p.z, p.yaw, opt) : { gone: true }; this.note(x, z, yaw, FURN[type].w, FURN[type].d, n); return n
  },
  sby(o, tag, a, b, turn = 0, p = 0.8, j = 0.06) { if (o.gone) return; const R = this.R, [x, z] = this.local(o, a + R.range(-j, j), b + R.range(-j, j)); if (this.within(x, z, 0.3, 0.3)) this.slot(tag, x, z, o.yaw + turn, p) },
  dby(o, type, a, b, y = 0, turn = 0, v) { if (o.gone) return; const [x, z] = this.local(o, a, b); this.deco(type, x, z, y, o.yaw + turn, v) },
  // một dãy nhiều món sát nhau dọc cùng một bức tường, hết chỗ thì bớt món cuối
  row(types, u, v, dir = 's', opt = {}) {
    const [x, z] = this.at(u, v), yaw = this.yaw(dir), gap = opt.gap ?? 0.03, out = []
    for (let n = types.length; n > 0; n--) {
      const l = types.slice(0, n).map(t => FURN[t]), w = l.reduce((a, f) => a + f.w, gap * (n - 1)), d = Math.max(...l.map(f => f.d)), h = Math.max(...l.map(f => f.h)), p = this.spot(w, d, h, x, z, yaw, { ...opt, type: types.slice(0, n).sort((a, b) => FURN[b].h - FURN[a].h)[0] }); if (!p) continue
      let a = -w / 2; for (let i = 0; i < n; i++) { const f = l[i], [X, Z] = this.local(p, a + f.w / 2, -(d - f.d) / 2); out.push(this.push(types[i], X, Z, p.yaw, { ...opt, tag: Array.isArray(opt.tag) ? opt.tag[i] : opt.tag, wall: true })); a += f.w + gap }
      break
    }
    while (out.length < types.length) out.push({ gone: true })
    return out
  },
  // chỗ tựa tường cho đồ treo (bảng, cửa cuốn) hoặc làm gốc bày cả phòng
  anchor(w, d, u, v, dir, opt = {}) { const [x, z] = this.at(u, v), p = this.spot(w, d, opt.h || 2.2, x, z, this.yaw(dir), { front: 0, ...opt }); if (!p) return { gone: true }
    const q = Math.abs(Math.sin(p.yaw)) > 0.5; this.hold.push({ x: p.x, z: p.z, w: q ? 0.9 : w, d: q ? w : 0.9, y: this.c.y || 0 }); return p // giữ chỗ, không kê tủ che mất
  },
  // cụm đồ giữa phòng: bộ sofa, bàn ăn, kệ quay lưng vào nhau... Chỉ bày khi còn lối đi quanh cụm
  cluster(name, tag, seat, u, v) {
    const R = this.R, [w, d] = GROUPS[name], turn = R.chance(0.5), W = turn ? d : w, D = turn ? w : d, Y = this.c.y || 0, m = 1.5, tries = u === undefined ? 40 : 60
    for (let i = 0; i < tries; i++) {
      const [x, z] = u === undefined || i > 20 ? [this.c.x + R.range(-1, 1) * Math.max(0, this.hw - W / 2 - 0.5), this.c.z + R.range(-1, 1) * Math.max(0, this.hd - D / 2 - 0.5)] : this.at(u + R.range(-1, 1) * i * 0.12, v + R.range(-1, 1) * i * 0.12)
      if (!this.within(x, z, W, D) || this.blocks(x, z, W, D, Y) || this.cutBy(x, z, W + 0.6, D + 0.6, Y) || this.hitsFurn(x, z, W + m, D + m, Y) || (this.up && !this.up.fit('sofa', x, z, W / 2, D / 2, Y))) continue
      GROUPS[name][2](this, { x, z, yaw: (turn ? PI / 2 : 0) + (R.chance(0.5) ? PI : 0) }, tag, seat, R); return true
    }
    return false
  }
}
const four = (g, t, a, b, seat, p = 0.85) => { g.sby(t, seat, a, 0, -PI / 2, p); g.sby(t, seat, -a, 0, PI / 2, p); g.sby(t, seat, 0, b, PI, p); g.sby(t, seat, 0, -b, 0, p) }
const GROUPS = { // bề ngang, bề sâu, cách bày
  lounge: [3.9, 3.2, (g, o, tag, seat, R) => { g.dby(o, 'rug', 0, 0.1, 0, 0, R.int(3)); g.by(o, 'sofa', 0, -1.1); const c = g.by(o, 'coffee', 0, 0.15); g.top(c, tag, -0.28, 0, 0.42, 0.8); g.top(c, tag, 0.28, 0, 0.42, 0.7); g.by(o, 'armchair', -1.45, 0.45, PI / 2); if (R.chance(0.7)) g.by(o, 'armchair', 1.45, 0.45, -PI / 2) }],
  talk: [3.0, 1.6, (g, o, tag, seat, R) => { g.dby(o, 'rug', 0, 0, 0, 0, R.int(3)); g.by(o, 'armchair', -1.05, 0, PI / 2); g.by(o, 'armchair', 1.05, 0, -PI / 2); g.by(o, 'sqt', 0, 0, 0, { tag }) }],
  dining: [2.5, 2.5, (g, o, tag, seat) => { const t = g.by(o, 'dtable', 0, 0, 0, { tag }); for (const e of [-0.5, 0.5]) { g.sby(t, seat, e, 0.85, PI, 0.9); g.sby(t, seat, e, -0.85, 0, 0.9) } g.dby(t, 'pendant', 0, 0, g.th.H0) }],
  round: [2.4, 2.4, (g, o, tag, seat) => { const t = g.by(o, 'round', 0, 0); g.top(t, tag, 0.2, 0.1, 0.74, 0.85); g.top(t, tag, -0.22, -0.12, 0.74, 0.6); four(g, t, 0.95, 0.95, seat) }],
  books: [3.3, 0.9, (g, o, tag) => { for (const e of [-0.81, 0.81]) for (const s of [0, PI]) g.by(o, 'bookcase', e, s ? -0.215 : 0.215, s, { tag }) }],
  low: [3.3, 1.0, (g, o, tag) => { for (const e of [-0.81, 0.81]) for (const s of [0, PI]) { const c = g.by(o, 'lowcab', e, s ? -0.235 : 0.235, s); for (const a of [-0.5, 0, 0.5]) g.top(c, tag, a, 0, 0.82, 0.5) } }],
  bench: [3.9, 3.2, (g, o, tag, seat) => { for (const e of [-0.95, 0.95]) for (const s of [0, PI]) { const w = g.by(o, 'workbench', e, s ? -0.37 : 0.37, s, { tag }); g.sby(w, seat, 0.2, 0.8, PI, 0.6) } }],
  stack: [2.9, 2.5, (g, o, tag, seat, R) => { g.by(o, 'bigcrate', -0.75, -0.6, 0, { tag }); g.by(o, 'pallet', 0.72, -0.65, 0, { tag }); g.by(o, 'pallet', -0.75, 0.68, 0, { tag }); if (R.chance(0.7)) g.by(o, 'bigcrate', 0.75, 0.62, 0, { tag }) }],
  play: [2.4, 2.2, (g, o, tag, seat) => { g.dby(o, 'rug', 0, 0, 0, 0, 2); const t = g.by(o, 'lowt', 0, 0, 0, { tag }); four(g, t, 0.75, 0.75, seat, 0.75) }],
  duo: [1.7, 3.2, (g, o, tag, seat, R) => { for (const s of [0, PI]) { const k = g.by(o, 'desk', 0, s ? -0.42 : 0.42, s); g.top(k, 'screen', R.range(-0.12, 0.12), -0.12, 0.74, 0.85); g.top(k, tag, 0.58, 0, 0.74, 0.65); g.top(k, tag, -0.58, 0.1, 0.74, 0.55); g.sby(k, seat, 0, 0.8, PI, 0.9) } }]
}
