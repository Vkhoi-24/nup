// Khung dựng map. Mỗi ván sinh ra từ một seed và một chủ đề: đảo khu vực, lật gương, đổi nội thất và đồ vật.
import { rng, clamp } from './rng.js'
import { PROPS, VARIANTS, pickTag, HUMAN } from './props.js'
import { FURN } from './furn.js'
import { placer, foot, WALLED, SOFT } from './place.js'
import { World } from './world.js'
import { loft } from './loft.js'
import { Nav } from './nav.js'
import { THEMES } from './themes/index.js'

const DIR = { s: [0, 1], e: [1, 0], n: [0, -1], w: [-1, 0] }
const OPP = { s: 'n', n: 's', e: 'w', w: 'e' }
export const themeOf = id => THEMES[id] || THEMES.office

class Gen {
  constructor(seed, th) {
    this.R = rng(seed); this.th = th
    this.furn = []; this.slots = []; this.walls = []; this.doors = []; this.zones = []; this.decos = []; this.slant = []; this.moved = []; this.hold = []
  }
  use(cell) {
    this.near = this.walls.filter(w => w.x1 > cell.x0 - 0.5 && w.x0 < cell.x1 + 0.5 && w.z1 > cell.z0 - 0.5 && w.z0 < cell.z1 + 0.5) // chỉ xét tường quanh khu này
    this.c = cell; this.moved = []; this.hw = cell.w / 2; this.hd = cell.d / 2
    this.fx = this.R.chance(0.5) ? 1 : -1
    this.fz = this.R.chance(0.5) ? 1 : -1
  }
  at(u, v) { return [this.c.x + this.fx * u, this.c.z + this.fz * v] }
  yaw(dir) { const [a, b] = DIR[dir]; return Math.atan2(this.fx * a, this.fz * b) }
  // nội thất; opt: tag (nhãn cho các chỗ đặt '*'), p (nhân xác suất), v (kiểu)
  f(type, u, v, dir = 's', opt = {}) {
    const R = this.R, yaw = this.yaw(dir) + (opt.turn || 0), q = Math.abs(Math.sin(yaw)) > 0.5, F = FURN[type], a = (q ? F.d : F.w) / 2, b = (q ? F.w : F.d) / 2, c = this.c
    let [x, z] = this.at(u, v)
    if (c.w > a * 2) x = clamp(x, c.x0 + a, c.x1 - a) // phòng hẹp hơn thiết kế thì kéo đồ vào trong tường
    if (c.d > b * 2) z = clamp(z, c.z0 + b, c.z1 - b)
    let p = { x, z, yaw }
    const wall = !this.sky() && !opt.free && (WALLED.has(type) || opt.wall)
    if (wall) p = this.spot(F.w, F.d, F.h, x, z, yaw, { ...opt, type })
    else if (!this.sky()) p = this.loose(type, x, z, yaw, SOFT.has(type) && !opt.rigid)
    const o = p ? this.push(type, p.x, p.z, p.yaw, { ...opt, wall }) : { type, gone: true }
    this.note(x, z, yaw, F.w, F.d, o)
    return o
  }
  push(type, x, z, yaw, opt = {}) {
    const R = this.R, o = { type, x, y: this.c.y || 0, z, yaw, v: opt.v ?? R.int(3) }; if (opt.wall) o.wall = true
    this.furn.push(o)
    for (const [a, b, y, tag, p, turn] of FURN[type].slots) {
      const g = tag === '*' ? (Array.isArray(opt.tag) ? R.pick(opt.tag) : opt.tag) : tag
      if (g && this.th.tags[g]) this.top(o, g, a + R.range(-0.04, 0.04), b, y, p * (opt.p || 1), turn)
    }
    return o
  }
  // vị trí sàn
  s(tag, u, v, dir = 's', p = 0.8, j = 0.05, alone) {
    const R = this.R; let [x, z] = this.at(u + R.range(-j, j), v + R.range(-j, j)), yaw = this.yaw(dir)
    if (!alone && !this.sky()) { const q = this.follow(x, z, yaw); if (!q) return; [x, z, yaw] = q }
    this.slot(tag, x, z, yaw, p)
  }
  slot(tag, x, z, yaw, p) {
    const R = this.R, c = this.c
    x = clamp(x, c.x0 + 0.3, c.x1 - 0.3); z = clamp(z, c.z0 + 0.3, c.z1 - 0.3)
    const seat = tag === 'chair' || tag === 'seat'
    this.slots.push({ tag, x, y: c.y || 0, f: c.y || 0, z, yaw: yaw + (seat ? R.range(-0.45, 0.45) : R.range(-0.08, 0.08)), p })
  }
  // vị trí trên mặt một món nội thất: a (ngang), b (sâu) theo trục riêng
  top(o, tag, a, b, y, p = 0.7, turn = 0) {
    if (o.gone) return
    const c = Math.cos(o.yaw), s = Math.sin(o.yaw)
    this.slots.push({ tag, on: o, x: o.x + a * c + b * s, y: y + o.y, f: o.y, z: o.z - a * s + b * c, yaw: o.yaw + turn + this.R.range(-0.12, 0.12), p, up: y > 0.01 })
  }
  // trang trí không va chạm. dir theo hướng khu vực, y là độ cao
  d(type, u, v, y = 0, dir = 's', v2) {
    let [x, z] = this.at(u, v), yaw = this.yaw(dir)
    if (!this.sky() && !/rug|lane|courtline|paintsplat|acunit|projector|highbay|aislesign/.test(type)) { const q = this.follow(x, z, yaw, 0.5); if (!q) return; [x, z, yaw] = q }
    this.deco(type, x, z, y, yaw, v2)
  }
  // đèn thả và biển treo giữ độ cao cũ (dây dài ra), đồ gắn trần thì lên theo trần mới
  deco(type, x, z, y, yaw, v2) {
    const c = this.c, Y = c.y || 0, H = c.y ? this.up.H2 - this.up.y : this.th.H, H0 = this.th.H0
    if (y >= H0 - 0.1) y = /pendant|highbay/.test(type) ? H0 + (H - H0) * 0.45 : H + Math.min(0, y - H0)
    this.decos.push({ type, x, y: y + Y, z, yaw, v: v2 ?? this.R.int(3) })
  }
  // rải đồ sát mép khu vực, quay mặt vào trong
  rim(tag, n, p = 0.8, m = 0.5) {
    const R = this.R; n = Math.round(n * (this.th.dense || 1))
    for (let i = 0; i < n; i++) {
      const k = R.int(4), a = this.hw - m, b = this.hd - m
      if (k < 2) this.s(tag, R.range(-a, a), k ? b : -b, k ? 'n' : 's', p, 0.05, true)
      else this.s(tag, k === 2 ? -a : a, R.range(-b, b), k === 2 ? 'e' : 'w', p, 0.05, true)
    }
  }
  corners(tag, p = 0.7, m = 0.6) { for (const a of [-1, 1]) for (const b of [-1, 1]) this.s(Array.isArray(tag) ? this.R.pick(tag) : tag, a * (this.hw - m), b * (this.hd - m), b > 0 ? 'n' : 's', p, 0.05, true) }
  // đồ lặt vặt giữa khu: ngoài trời thì rải đều, trong nhà thì để cạnh món nội thất nào đó
  mid(tag, n, p = 0.7, m = 1.2) {
    const R = this.R, near = this.sky() ? [] : this.furn.filter(o => o.y === (this.c.y || 0) && Math.abs(o.x - this.c.x) < this.hw && Math.abs(o.z - this.c.z) < this.hd); n = Math.round(n * (this.th.dense || 1))
    for (let i = 0; i < n; i++) {
      const t = Array.isArray(tag) ? R.pick(tag) : tag
      if (near.length) { const o = R.pick(near), F = FURN[o.type], e = R.pick([-1, 1]); this.sby(o, t, e * (F.w / 2 + 0.32), R.range(-F.d / 2 + 0.2, F.d / 2), 0, p); continue }
      this.s(t, R.range(m - this.hw, this.hw - m), R.range(m - this.hd, this.hd - m), R.pick(['s', 'n', 'e', 'w']), p, 0.05, true)
    }
  }
  // ghế quanh một bàn đặt tại (u, v): ds = [[ngang, sâu, hướng], ...]
  around(tag, u, v, a, b, p = 0.8, sides = 'nsew') {
    const at = { e: [a, 0], w: [-a, 0], s: [0, b], n: [0, -b] }
    for (const k of sides) { const [x, z] = at[k]; this.s(tag, u + x, v + z, OPP[k], p, 0.08) }
  }
}

Object.assign(Gen.prototype, placer)

// thử vài cách xếp phòng, lấy cách hợp lý nhất: các phòng liên quan nằm cạnh nhau
function arrange(th, R) {
  if (!th.pairs) return th.plan(R)
  let best = null, bs = -99
  for (let n = 0; n < 12; n++) {
    const p = th.plan(R); let s = R() * 1.5
    p.forEach((row, i) => row.forEach((a, j) => { for (const b of [row[j + 1], p[i + 1] && p[i + 1][j]]) if (b) for (const [x, y, w] of th.pairs) if ((a === x && b === y) || (a === y && b === x)) s += w; if (row[j + 1] === a && !th.pairs.some(q => q[0] === a && q[1] === a) && th.shape !== 'hall') s -= 1 }))
    if (s > bs) { bs = s; best = p }
  }
  return best
}
// Chia map thành các ô chữ nhật. Mỗi nửa map có một hẻm ngang ở độ sâu khác nhau, hẻm dọc ở giữa nối hai nhánh.
// shape 'z': ba hàng phòng; 'hall': hàng giữa đã là hành lang nên chỉ kéo lệch; 't': hai hàng phòng, hẻm chữ T.
function layout(th, R) {
  const { cols, rows } = th, plan = arrange(th, R), Z = th.zones, n = cols.length, A = 3, S = 3.6, sum = a => a.reduce((p, q) => p + q, 0), out = []
  const add = (kind, x0, x1, z0, z1) => { const c = { kind, x0, x1, z0, z1 }; out.push(c); return c }
  const sky = (...ks) => ks.every(k => Z[k].sky), lane = (...ks) => (sky(...ks) ? 'lane' : 'alley'), flip = R.chance(0.5)
  const W = sum(cols) + A
  if (th.shape === 't') { // hẻm ngang chạy tới hẻm dọc, phía bên kia là hai phòng lệch hàng
    const D = sum(rows) + A, cut = rows[0] + A * 0.5, X = flip ? x => W - x : x => x, put = (k, a, b, c, d) => add(k, Math.min(X(a), X(b)), Math.max(X(a), X(b)), c, d)
    let x = 0
    for (let i = 0; i < n - 1; i++) { put(plan[0][i], x, x + cols[i], 0, rows[0]); put(plan[1][i], x, x + cols[i], rows[0] + A, D); x += cols[i] }
    put(lane(plan[0][0], plan[1][0]), 0, x, rows[0], rows[0] + A); put(lane(plan[0][n - 1], plan[1][n - 1]), x, x + A, 0, D)
    put(plan[0][n - 1], x + A, W, 0, cut); put(plan[1][n - 1], x + A, W, cut, D)
    return { cells: out, W, D }
  }
  const half = Math.ceil(n / 2), hall = th.shape === 'hall', D = sum(rows) + (hall ? S : A), [a, b, c] = rows, mid = sum(cols.slice(0, half))
  let x = 0
  for (let i = 0; i < n; i++) {
    const left = i < half, up = left !== flip, x0 = x + (left ? 0 : A), x1 = x0 + cols[i], edge = i === half - 1 || i === half
    // khoảng trống phía trên và dưới hẻm dọc nhường cho phòng kế bên, nên phòng đó rộng hơn một chút
    const wide = (cell, on) => { if (edge && on) left ? (cell.x1 += A) : (cell.x0 -= A) }
    if (hall) {
      wide(add(plan[0][i], x0, x1, 0, up ? a : a + S), up); add(plan[1][i], x0, x1, up ? a : a + S, up ? a + b : a + S + b); wide(add(plan[2][i], x0, x1, up ? a + b : a + S + b, D), !up)
    } else {
      wide(add(plan[0][i], x0, x1, 0, a), up); add(plan[1][i], x0, x1, up ? a + A : a, up ? a + A + b : a + b); wide(add(plan[2][i], x0, x1, a + A + b, D), !up)
    }
    x += cols[i]
  }
  if (!hall) for (const left of [true, false]) { const up = left !== flip, k = left ? [0, half] : [half, n], p = plan[up ? 0 : 1].slice(...k), q = plan[up ? 1 : 2].slice(...k); add(lane(...p, ...q), left ? 0 : mid + A, left ? mid : W, up ? a : a + b, up ? a + A : a + b + A) }
  add(lane(...plan[1].slice(half - 1, half + 1)), mid, mid + A, a, hall ? a + S + b : a + A + b)
  return { cells: out, W, D }
}

// Phá khung chữ nhật: mép ngoài thò thụt theo từng khu, một hai khu ở góc được dời ra nhô khỏi mép khác.
// Khu nhô ra luôn áp vào hai khu liền nhau nên có hai lối vào, vừa là chỗ thủ vừa có đường thoát.
const SIDES = [['z0', 'x0', 'x1', -1], ['z1', 'x0', 'x1', 1], ['x0', 'z0', 'z1', -1], ['x1', 'z0', 'z1', 1]], tiny = 0.02
function reshape({ cells, W, D }, th, R) {
  const Z = th.zones, on = (c, k) => Math.abs(c[k] - { x0: 0, z0: 0, x1: W, z1: D }[k]) < tiny, rim = Object.fromEntries(SIDES.map(([k]) => [k, cells.filter(c => on(c, k))])), used = new Set()
  const corners = R.shuffle(cells.filter(c => !Z[c.kind].lane && c.x1 - c.x0 < 17 && ['z0', 'z1'].some(k => on(c, k)) && ['x0', 'x1'].some(k => on(c, k))))
  // chọn chỗ nhô ra: ranh giới giữa hai khu liền nhau trên cùng một mép
  const picks = [], sites = R.shuffle(SIDES.flatMap(([k, a, b, s]) => rim[k].flatMap(p => rim[k].filter(q => Math.abs(p[b] - q[a]) < tiny).map(q => ({ k, a, b, s, p, q, at: p[b] })))))
  const max = corners.length > 3 && R.chance(0.6) ? 2 : 1
  for (const c of corners) {
    if (picks.length >= max) break
    if (picks.length && Math.abs(c.x0 + c.x1 - picks[0].x) < W * 0.8) continue // hai góc cùng một bên mà dời hết thì hành lang thành ngõ cụt
    const o = sites.find(o => o.p !== c && o.q !== c && !picks.some(e => e.c === o.p || e.c === o.q || e.o.k === o.k) && !used.has(o.p) && !used.has(o.q) && (o.k[0] === 'z' || (W < 57 && !picks.some(e => e.o.k[0] === 'x'))) && Math.min(o.p[o.b] - o.p[o.a], 7) + Math.min(o.q[o.b] - o.q[o.a], 7) > 9)
    if (!o || [...used].includes(c)) continue
    used.add(o.p); used.add(o.q); used.add(c); picks.push({ c, o, x: c.x0 + c.x1 })
  }
  // mép ngoài thò thụt
  for (const [k, , , s] of SIDES) for (const c of rim[k]) if (!Z[c.kind].lane) c[k] += s * R.pick(k[0] === 'z' ? [-1.2, 0, 1.6, 3, 4] : [-1, 0, 1.2, 2.2])
  const hall = c => !Z[c.kind].merge && !Z[c.kind].lane
  for (const { c, o: { k, a, b, s, p, q, at } } of picks) {
    const line = Z[p.kind].lane ? p[k] : Z[q.kind].lane ? q[k] : s > 0 ? Math.max(p[k], q[k]) : Math.min(p[k], q[k]); p[k] = q[k] = line
    const len = R.range(11, 13.5), dep = k[0] === 'z' ? R.range(8.6, 9.8) : R.range(9.5, 11), l = Math.min(len * R.range(0.36, 0.64), p[b] - p[a]), h = Math.min(len - l, q[b] - q[a]), out = k[0]
    Object.assign(c, { [a]: at - l, [b]: at + h, [out + 0]: s < 0 ? line - dep : line, [out + 1]: s < 0 ? line : line + dep, jut: true })
  }
  const x = Math.min(...cells.map(c => c.x0)), z = Math.min(...cells.map(c => c.z0))
  for (const c of cells) { c.x0 -= x; c.x1 -= x; c.z0 -= z; c.z1 -= z }
  return { cells, W: Math.max(...cells.map(c => c.x1)), D: Math.max(...cells.map(c => c.z1)) }
}
// Tường chéo: vát góc phòng, và vách chéo đứng rời giữa khu trống. Mặt chéo đi qua a và b, n là pháp tuyến hướng vào phòng
const plane = (nx, nz, x, z) => { const l = Math.hypot(nx, nz); return [nx / l, nz / l, (nx * x + nz * z) / l] }
function chamfer(g, R, th, cells, up) {
  const Z = th.zones, H = th.H || 3.2, solid = (x, z) => g.walls.some(w => !w.y0 && w.kind !== 'glass' && (w.h > 1.9 || w.kind === 'edge') && x > w.x0 - 0.05 && x < w.x1 + 0.05 && z > w.z0 - 0.05 && z < w.z1 + 0.05)
  for (const c of cells) for (const sx of [1, -1]) for (const sz of [1, -1]) {
    const q = Z[c.kind]; if (q.lane || q.merge || !R.chance(c.jut ? 0.95 : 0.6)) continue
    const x = sx > 0 ? c.x0 : c.x1, z = sz > 0 ? c.z0 : c.z1, edge = th.edge === 'facade' && q.sky
    let a = edge ? 2.9 : R.range(1.9, Math.min(4, c.w * 0.32)), b = edge ? 2.9 : R.range(1.9, Math.min(4, c.d * 0.32))
    // cả hai cạnh góc phải là tường đặc và không có cửa
    let ok = true; for (let t = 0.3; t <= 1 && ok; t += 0.175) ok = solid(x + sx * a * t, z - sz * 0.08) && solid(x - sx * 0.08, z + sz * b * t)
    const X0 = Math.min(x, x + sx * a), X1 = Math.max(x, x + sx * a), Z0 = Math.min(z, z + sz * b), Z1 = Math.max(z, z + sz * b)
    if (!ok || g.doors.some(d => !d.y && d.x > X0 - (d.vert ? 1.2 : d.w / 2 + 0.3) && d.x < X1 + (d.vert ? 1.2 : d.w / 2 + 0.3) && d.z > Z0 - (d.vert ? d.w / 2 + 0.3 : 1.2) && d.z < Z1 + (d.vert ? d.w / 2 + 0.3 : 1.2))) continue
    if (up && X1 > up.rect.x0 - 0.3 && X0 < up.rect.x1 + 0.3 && Z1 > up.rect.z0 - 0.3 && Z0 < up.rect.z1 + 0.3) continue
    const n = plane(sx * b, sz * a, x + sx * a, z)
    g.slant.push({ x0: X0, x1: X1, z0: Z0, z1: Z1, a: [x + sx * a, z], b: [x, z + sz * b], n, cut: [n], poly: [[x, z], [x + sx * a, z], [x, z + sz * b]], h: H, fix: true, sky: !!q.sky, zone: c.kind })
  }
}
function slabs(g, R, th, cells, up, busy) {
  const Z = th.zones, H = th.H || 3.2
  for (const c of cells) {
    const q = Z[c.kind]; if (q.lane || q.wall || (!q.sky && !q.slab) || !R.chance(0.75)) continue // trong nhà ở không ai xây vách xiên giữa phòng
    for (let i = 0; i < 40; i++) {
      const L = R.range(2.4, 3.6), t = 0.11, a = R.pick([-1, 1]) * R.pick([0.5236, 0.7854, 0.7854, 1.0472]), ux = Math.cos(a), uz = Math.sin(a), ex = (Math.abs(ux) * L) / 2 + Math.abs(uz) * t, ez = (Math.abs(uz) * L) / 2 + Math.abs(ux) * t
      const x = R.range(c.x0 + ex + 1.1, c.x1 - ex - 1.1), z = R.range(c.z0 + ez + 1.1, c.z1 - ez - 1.1)
      if (busy(x, z, ex * 2 + 0.6, ez * 2 + 0.6)) continue
      const n = [-uz, ux], k = n[0] * x + n[1] * z, e = ux * x + uz * z, low = R.chance(0.45)
      g.slant.push({ x0: x - ex, x1: x + ex, z0: z - ez, z1: z + ez, a: [x - (ux * L) / 2, z - (uz * L) / 2], b: [x + (ux * L) / 2, z + (uz * L) / 2], n, cut: [[n[0], n[1], k + t], [-n[0], -n[1], t - k], [ux, uz, e + L / 2], [-ux, -uz, L / 2 - e]], poly: [[1, 1], [1, -1], [-1, -1], [-1, 1]].map(([p, q]) => [x + (p * ux * L) / 2 + q * n[0] * t, z + (p * uz * L) / 2 + q * n[1] * t]), h: low ? 1.2 : q.sky ? 2.05 : Math.min(H, 2.5), low, sky: !!q.sky, slab: true, zone: c.kind }); break
    }
  }
}

function build(seed, th) {
  const g = new Gen(seed, th), R = g.R, H = th.H || 3.2, { cells, W, D } = reshape(layout(th, R), th, R)
  const hx = W / 2, hz = D / 2, Z = th.zones, t = 0.1, e = 0.3, eps = 0.02, eaves = []
  for (const c of cells) { c.x0 -= hx; c.x1 -= hx; c.z0 -= hz; c.z1 -= hz; c.x = (c.x0 + c.x1) / 2; c.z = (c.z0 + c.z1) / 2; c.w = c.x1 - c.x0; c.d = c.z1 - c.z0 }
  // tường ngoài, theo từng ô để biết trong nhà hay ngoài trời
  const inside = (x, z) => cells.some(q => x > q.x0 && x < q.x1 && z > q.z0 && z < q.z1)
  for (const c of cells) for (const [k, a, b, s] of SIDES) {
    // phần cạnh không giáp khu nào khác là mép ngoài của map
    const kind = Z[c.kind].sky ? 'edge' : 'outer', ax = k[0], o = c[k], opp = ax + (s < 0 ? 1 : 0); let free = [[c[a], c[b]]]
    for (const q of cells) if (q !== c && Math.abs(q[opp] - o) < eps) free = free.flatMap(([p, r]) => [[p, Math.min(r, q[a])], [Math.max(p, q[b]), r]].filter(([p, r]) => r - p > eps))
    const at = (u, v) => (ax === 'z' ? inside(u, v) : inside(v, u))
    for (const [p, r] of free) {
      const P = at(p - e / 2, o - s * 0.1) || at(p - e / 2, o + s * 0.1) ? p : p - e, Q = at(r + e / 2, o - s * 0.1) || at(r + e / 2, o + s * 0.1) ? r : r + e // chỉ góc lồi mới kéo dài cho kín
      g.walls.push({ [a]: P, [b]: Q, [ax + 0]: s < 0 ? o - e : o, [ax + 1]: s < 0 ? o : o + e, kind, side: { z0: 'n', z1: 's', x0: 'w', x1: 'e' }[k], h: H })
    }
  }
  // tường giữa hai ô kề nhau trên đoạn lo..hi, chừa cửa. Ranh giới mở thì dựng vách lửng để tạo thêm góc ngoặt
  const out = k => k === 'hedge' || k === 'fence' || k === 'bamboo'
  const edge = (a, b, vert, c, lo, hi) => {
    const A = Z[a.kind], B = Z[b.kind], L = hi - lo, o = (lo + hi) / 2, lane = A.lane || B.lane, shell = !!A.sky !== !!B.sky
    if (shell) eaves.push({ vert, c, lo, hi, s: A.sky ? -1 : 1 })
    if ((a.kind === b.kind && A.merge) || (lane && (A.flow || B.flow))) return
    let ka = A.wall, kb = B.wall, open = false
    if (shell) { if (A.lane || A.sky) ka = null; if (B.lane || B.sky) kb = null; if (!ka && !kb) ka = th.shell || 'wall' }
    else if (!ka && !kb) { if (L < 6 || !R.chance(0.85)) return; open = true; ka = R.pick(A.sky ? th.screen.out : th.screen.in) }
    const kind = [ka, kb].includes('wall') ? 'wall' : [ka, kb].includes('glass') ? 'glass' : ka || kb, low = out(kind), G = open ? 3.1 : low ? 2.4 : 1.9
    const m = G / 2 + 0.55, span = L - 2 * m, two = L > 2 * G + 3 && R.chance(lane ? 0.3 : L > 12 ? 0.42 : 0.12)
    const gaps = span < 0 ? [] : two ? [R.range(-L / 2 + m, -L * 0.16 - 0.3), R.range(L * 0.16 + 0.3, L / 2 - m)] : [R.range(-L / 2 + m, L / 2 - m)]
    let from = -L / 2
    const h = low ? (lane || R.chance(0.55) ? 2.05 : 1.25) : H, w = low ? 0.2 : t
    const put = (p, q) => { if (q - p > 0.05) g.walls.push(vert ? { x0: c - w, x1: c + w, z0: o + p, z1: o + q, kind, h } : { x0: o + p, x1: o + q, z0: c - w, z1: c + w, kind, h }) }
    for (const k of gaps) {
      put(from, k - G / 2)
      from = k + G / 2
      g.doors.push(vert ? { x: c, z: o + k, vert, w: G, kind, low: low || open } : { x: o + k, z: c, vert, w: G, kind, low: low || open })
    }
    put(from, L / 2)
  }
  for (const a of cells) for (const b of cells) {
    if (Math.abs(a.x1 - b.x0) < eps) { const lo = Math.max(a.z0, b.z0), hi = Math.min(a.z1, b.z1); if (hi - lo > eps) edge(a, b, true, a.x1, lo, hi) }
    if (Math.abs(a.z1 - b.z0) < eps) { const lo = Math.max(a.x0, b.x0), hi = Math.min(a.x1, b.x1); if (hi - lo > eps) edge(a, b, false, a.z1, lo, hi) }
  }
  const up = (g.up = loft(g, R, th, cells, hx, hz)), rooms = up ? [...cells, ...up.cells] : cells
  chamfer(g, R, th, cells, up)
  for (const c of rooms) {
    g.use(c)
    Z[c.kind].gen(g, R, c)
    g.zones.push({ kind: c.kind, name: c.name || Z[c.kind].name, x: c.x, z: c.z, w: c.w, d: c.d, y: c.y || 0, tint: R.int(3), sky: !!Z[c.kind].sky, wall: Z[c.kind].wall, lane: !!Z[c.kind].lane })
  }
  if (up) up.clear(g)
  if (th.pillar) for (const c of cells) for (const z of [c.z0, c.z1]) if (!Z[c.kind].lane && c.x1 < hx - eps && Math.abs(z) < hz - eps && !(up && up.hits(c.x1, z, 0.6, 0.6, 0)) && !g.furn.some(o => o.type === 'pillar' && Math.hypot(o.x - c.x1, o.z - z) < 3.4) && !g.doors.some(q => Math.hypot(q.x - c.x1, q.z - z) < q.w / 2 + 0.6)) g.furn.push({ type: 'pillar', x: c.x1, y: 0, z, yaw: 0, v: 0 })

  // bỏ những gì chắn cửa
  const blocks = (x, z, w, d, y = 0) => g.blocks(x, z, w, d, y)
  const dead = new Set()
  g.furn = g.furn.filter(o => { const [w, d] = foot(o); if (o.type !== 'pillar' && blocks(o.x, o.z, w, d, o.y)) { dead.add(o); return false } if (g.slant.some(b => o.y === 0 && o.x + w / 2 > b.x0 && o.x - w / 2 < b.x1 && o.z + d / 2 > b.z0 && o.z - d / 2 < b.z1 && !b.cut.some(([p, q, k]) => p * o.x + q * o.z - (Math.abs(p) * w + Math.abs(q) * d) / 2 >= k))) { dead.add(o); return false } return true })
  g.slots = g.slots.filter(s => (s.on ? !dead.has(s.on) : !blocks(s.x, s.z, 0.5, 0.5, s.f)))

  slabs(g, R, th, cells, up, (x, z, w, d) => blocks(x, z, w + 0.6, d + 0.6) || g.slant.some(o => x + w / 2 > o.x0 - 0.8 && x - w / 2 < o.x1 + 0.8 && z + d / 2 > o.z0 - 0.8 && z - d / 2 < o.z1 + 0.8) || (up && x > up.rect.x0 - 1 && x < up.rect.x1 + 1 && z > up.rect.z0 - 1 && z < up.rect.z1 + 1) || g.furn.some(o => { const [a, b] = foot(o); return !o.y && Math.abs(o.x - x) < (a + w) / 2 && Math.abs(o.z - z) < (b + d) / 2 }))
  // phòng rộng thì bày thêm cụm đồ ở giữa cho ra dáng căn phòng
  if (th.groups) for (const c of rooms) {
    const l = th.groups[c.kind]; if (!l || Z[c.kind].sky) continue
    g.use(c); const q = R.shuffle(l), n = Math.round((c.w * c.d) / 42); for (let i = 0; i < n; i++) g.cluster(...q[i % q.length])
  }
  // kê thêm nội thất vào chỗ còn trống, chừa lối đi quanh món đồ
  if (th.more) for (const c of rooms) {
    const Y = c.y || 0
    const l = th.more[c.kind] || (Z[c.kind].sky ? null : th.more['*']); if (!l) continue
    g.use(c); g.fx = g.fz = 1
    let n = Math.round((c.w * c.d) / (Z[c.kind].lane ? 9 : c.y ? Math.min(24, th.area || 34) : th.area || 34))
    for (let i = 0; i < 40 && n > 0; i++) {
      const [type, tag, mid] = R.pick(l), q = FURN[type], dir = R.pick(['s', 'n', 'e', 'w']), side = dir === 'e' || dir === 'w', a = (side ? q.d : q.w) / 2, b = (side ? q.w : q.d) / 2
      if (!mid && !g.sky()) { const [x, z] = g.at(R.range(-g.hw, g.hw), R.range(-g.hd, g.hd)), F = q, p = g.spot(F.w, F.d, F.h, x, z, g.yaw(dir), { type, pad: 0.12, max: 5 }); if (p) { g.push(type, p.x, p.z, p.yaw, { tag, wall: true }); n-- } continue }
      let u = R.range(a + 0.35 - g.hw, g.hw - a - 0.35), v = R.range(b + 0.35 - g.hd, g.hd - b - 0.35)
      if (!mid) { if (dir === 's') v = 0.13 + b - g.hd; if (dir === 'n') v = g.hd - b - 0.13; if (dir === 'e') u = 0.13 + a - g.hw; if (dir === 'w') u = g.hw - a - 0.13 }
      const [x, z] = g.at(u, v), [dx, dz] = DIR[dir], m = mid ? 0.95 : 0.25, fw = mid ? 0 : Z[c.kind].lane ? 1.05 : 0.8
      if (!mid) { const bx = x - dx * (a + 0.2), bz = z - dz * (b + 0.2); if (![...g.walls, ...(up ? up.rails : [])].some(w => w.kind !== 'edge' && (w.y0 || 0) <= Y + 0.1 && (w.y0 || 0) + w.h > Y + 0.5 && w.x0 < bx && w.x1 > bx && w.z0 < bz && w.z1 > bz)) continue }
      const X0 = x - a - m + Math.min(0, dx * fw), X1 = x + a + m + Math.max(0, dx * fw), Z0 = z - b - m + Math.min(0, dz * fw), Z1 = z + b + m + Math.max(0, dz * fw)
      if (up && !up.fit(type, x, z, a, b, Y)) continue
      if (!Y && g.slant.some(o => x + a > o.x0 - 0.7 && x - a < o.x1 + 0.7 && z + b > o.z0 - 0.7 && z - b < o.z1 + 0.7)) continue
      if (blocks(x, z, a * 2 + 0.3, b * 2 + 0.3, Y) || g.furn.some(o => { const [w, d] = foot(o); return o.y === Y && o.x - w / 2 < X1 && o.x + w / 2 > X0 && o.z - d / 2 < Z1 && o.z + d / 2 > Z0 })) continue
      g.f(type, u, v, dir, { tag }); n--
    }
  }

  // hộp va chạm
  const boxes = g.walls.map(w => ({ x0: w.x0, x1: w.x1, z0: w.z0, z1: w.z1, y0: w.y0 || 0, y1: w.kind === 'edge' ? 9 : (w.y0 || 0) + w.h, glass: w.kind === 'glass' }))
  for (const q of g.doors) if (!q.low) { const a = q.vert ? 0.1 : q.w / 2, b = q.vert ? q.w / 2 : 0.1; boxes.push({ x0: q.x - a, x1: q.x + a, z0: q.z - b, z1: q.z + b, y0: (q.y || 0) + 2.36, y1: q.top || H }) }
  for (const o of g.furn) for (const b of FURN[o.type].boxes) boxes.push({ ...turn(b, o), furn: true, base: o.y })
  if (up) boxes.push(...up.boxes)
  for (const o of g.slant) boxes.push({ x0: o.x0, x1: o.x1, z0: o.z0, z1: o.z1, y0: 0, y1: o.fix && o.sky ? 9 : o.h, cut: o.cut, poly: o.poly, fix: o.fix })
  const world = new World(boxes, [], PROPS)

  // đặt đồ vật
  const props = [], empty = []
  const fits = (t, s) => {
    const p = PROPS[t], q = extent(p, s.yaw)
    return !world.query(s.x - q.x, s.z - q.z, s.x + q.x, s.z + q.z, b =>
      b.x0 < s.x + q.x - 0.02 && b.x1 > s.x - q.x + 0.02 && b.z0 < s.z + q.z - 0.02 && b.z1 > s.z - q.z + 0.02 && b.y0 < s.y + p.h - 0.01 && b.y1 > s.y + 0.03)
  }
  const place = s => {
    for (let n = 0; n < 5; n++) {
      const t = pickTag(R, th.tags[s.tag])
      if (!fits(t, s)) continue
      const p = { t, c: R.int(VARIANTS), x: s.x, y: +s.y.toFixed(3), z: s.z, yaw: s.yaw, tag: s.tag }
      p.box = propBox(p, props.length)
      props.push(p); world.add(p.box)
      return true
    }
    return false
  }
  const cap = Math.round((th.max || 230) * (cells.every(c => Z[c.kind].sky) ? 1.05 : 1.2) * (up ? 1 + (up.area / (W * D)) * 0.85 : 1))
  const seats = /seat|chair|stool|lazy/, key = new Map(g.slots.map(s => [s, R() * (seats.test(s.tag) ? 0.5 : 1)])) // ghế quanh bàn được ưu tiên, bàn trơ trọi nhìn rất giả
  for (const s of g.slots.sort((a, b) => key.get(a) - key.get(b))) if (props.length >= cap || !R.chance(s.p * (th.fill || 0.86)) || !place(s)) empty.push(s)

  // mỗi loại đồ có ít nhất 3 món, món lẻ sẽ bị đổi loại
  const count = new Array(PROPS.length).fill(0)
  for (const p of props) count[p.t]++
  for (let t = 0; t < PROPS.length; t++) if (count[t] && count[t] < 3)
    for (const p of props) if (p.t === t) {
      const q = th.tags[p.tag].map(e => e[0]).filter(k => count[k] >= 3 && PROPS[k].h <= PROPS[t].h + 0.01 && PROPS[k].w <= PROPS[t].w + 0.05 && PROPS[k].d <= PROPS[t].d + 0.05)
      count[t]--
      if (q.length) { p.t = R.pick(q); count[p.t]++ } else p.gone = true
    }
  const kept = props.filter(p => !p.gone)
  kept.forEach((p, i) => { p.box = propBox(p, i) })
  const w2 = new World(boxes, kept, PROPS)
  const nav = new Nav(w2, W, D, up)

  // chỗ trốn còn trống cho bot
  const types = new Set(kept.map(p => p.t))
  const spots = []
  for (const s of empty) {
    const list = th.tags[s.tag].map(e => e[0]).filter(k => types.has(k) && w2.free(s.x, s.y + 0.01, s.z, Math.min(PROPS[k].w, PROPS[k].d) / 2, PROPS[k].h - 0.02))
    const n = list.length && nav.near(s.x, s.z, 1.7, s.f)
    if (n && Math.abs(n[2] - s.f) < 0.3) spots.push({ x: s.x, y: s.y, z: s.z, yaw: s.yaw, list, nx: n[0], nz: n[1], ny: n[2] })
  }
  if (th.hang) hang(g, R, th, H)
  g.decos = g.decos.filter(d => cells.some(c => d.x > c.x0 - 0.5 && d.x < c.x1 + 0.5 && d.z > c.z0 - 0.5 && d.z < c.z1 + 0.5)).filter(d => d.y > H - 0.8 || !g.slant.some(b => { const q = d.wall ? 0.9 : 0.2; return d.x > b.x0 - q && d.x < b.x1 + q && d.z > b.z0 - q && d.z < b.z1 + q })) // tranh, thảm không chồng lên tường chéo
  const inR = (b, x, z) => x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1
  // sàn đang đứng, và trần ngay trên đầu
  const base = y => (up && y > up.y - 0.4 ? up.y : 0), roof = (x, z, y) => (up && inR(up.rect, x, z) ? (y > up.y - 0.5 || inR(up.hole, x, z) ? up.H2 : up.y - 0.3) : H)
  return { up, base, roof, seed, th: th.id, W, D, H, sky: cells.every(c => Z[c.kind].sky), eaves, slant: g.slant, walls: g.walls, doors: g.doors, furn: g.furn, decos: g.decos, zones: g.zones, props: kept, spots, world: w2, nav, types: [...types] }
}
// treo đồ trang trí lên các mảng tường trống
function hang(g, R, th, H) {
  const zone = (x, z, y) => g.zones.find(q => q.y === y && Math.abs(x - q.x) <= q.w / 2 && Math.abs(z - q.z) <= q.d / 2)
  for (const w of g.walls) if (w.kind === 'wall' || w.kind === 'outer') {
    const vert = w.x1 - w.x0 < w.z1 - w.z0, L = vert ? w.z1 - w.z0 : w.x1 - w.x0, cx = (w.x0 + w.x1) / 2, cz = (w.z0 + w.z1) / 2, Y = w.y0 || 0
    if (w.void) continue
    for (const s of [-1, 1]) {
      if (w.kind === 'outer' && !((w.side === 'n' && s > 0) || (w.side === 's' && s < 0) || (w.side === 'w' && s > 0) || (w.side === 'e' && s < 0))) continue
      const x = vert ? (s > 0 ? w.x1 : w.x0) : cx, z = vert ? cz : s > 0 ? w.z1 : w.z0, q = zone(x + (vert ? s * 0.4 : 0), z + (vert ? 0 : s * 0.4), Y)
      const l = q && ((th.hang[q.kind] || th.hang['*'])), n = Math.floor(L / (w.kind === 'outer' ? 5.2 : 2.6))
      if (!l || q.sky) continue
      for (let i = 0; i < n; i++) if (R.chance(0.72)) {
        const o = (i + 0.5) * (L / n) - L / 2 + R.range(-0.3, 0.3), [type, y] = R.pick(l)
        const px = x + (vert ? 0 : o), pz = z + (vert ? o : 0)
        if (g.hold.some(f => f.y === Y && Math.hypot(f.x - px, f.z - pz) < 2.4)) continue
        if (g.furn.some(f => f.y === Y && FURN[f.type].h > y - 0.35 && Math.hypot(f.x - px, f.z - pz) < 1.3)) continue
        g.decos.push({ type, x: px + (vert ? s * 0.01 : 0), y: y + Y, z: pz + (vert ? 0 : s * 0.01), yaw: vert ? (s * Math.PI) / 2 : s > 0 ? 0 : Math.PI, v: R.int(3), wall: true })
      }
    }
  }
}

const extent = (p, yaw) => {
  const c = Math.abs(Math.cos(yaw)), s = Math.abs(Math.sin(yaw))
  return { x: (p.w * c + p.d * s) / 2, z: (p.w * s + p.d * c) / 2 }
}
export const propBox = (p, i) => {
  const s = PROPS[p.t], q = extent(s, p.yaw), k = 0.94
  return { x0: p.x - q.x * k, x1: p.x + q.x * k, z0: p.z - q.z * k, z1: p.z + q.z * k, y0: p.y, y1: p.y + s.h, prop: true, i }
}
function turn(b, o) {
  const c = Math.cos(o.yaw), s = Math.sin(o.yaw)
  const X = [], Zz = []
  for (const x of [b[0], b[3]]) for (const z of [b[2], b[5]]) { X.push(o.x + x * c + z * s); Zz.push(o.z - x * s + z * c) }
  return { x0: Math.min(...X), x1: Math.max(...X), z0: Math.min(...Zz), z1: Math.max(...Zz), y0: b[1] + (o.y || 0), y1: b[4] + (o.y || 0) }
}

const cache = new Map()
export function makeMap(seed, id = 'office') {
  const key = id + seed
  if (cache.has(key)) return cache.get(key)
  const th = themeOf(id)
  let m
  for (let i = 0; i < 40; i++) {
    m = build((seed + i * 7919) >>> 0, th)
    if (m.nav.connected(m.zones) && m.props.length > 110 && m.props.length > th.max * 0.9 && (m.up || i > 25) && m.spots.length > 14 && new Set(m.props.map(q => q.t)).size >= 14) break // đủ loại đồ thì ngụy trang mới có đất diễn
  }
  m.seed = seed; m.name = th.name
  // điểm xuất phát: thợ săn ở cửa chính, người trốn ở khu thoáng gần giữa map
  const R = rng(seed ^ 0x5bd1e995), home = m.zones.find(z => z.kind === th.start) || m.zones[0]
  const open = (cx, cz, n, rad) => {
    const out = []
    for (let i = 0; i < 900 && out.length < n; i++) {
      const x = cx + R.range(-rad, rad), z = cz + R.range(-rad, rad)
      if (m.nav.open(x, z) && m.world.free(x, 0.01, z, HUMAN.r + 0.1, HUMAN.h) && !out.some(o => Math.hypot(o[0] - x, o[1] - z) < 0.8)) out.push([+x.toFixed(2), +z.toFixed(2)])
    }
    while (out.length < n) out.push(m.nav.near(cx, cz, 9) || [0, 0])
    return out
  }
  m.hunterSpawn = open(home.x, home.z, 4, 4.5)
  const away = m.zones.filter(z => !z.y && z !== home && !z.lane && !['wall', 'glass'].includes(z.wall)).sort((a, b) => Math.hypot(a.x, a.z) - Math.hypot(b.x, b.z))[0] || m.zones[4]
  m.hiderSpawn = open(away.x, away.z, 10, 4.5)
  if (cache.size > 5) cache.delete(cache.keys().next().value)
  cache.set(key, m)
  return m
}
export const zoneAt = (m, x, z, y = 0) => m.zones.find(q => q.y === m.base(y) && Math.abs(x - q.x) <= q.w / 2 && Math.abs(z - q.z) <= q.d / 2)
export { THEMES, FURN }
