// Tầng lầu: một ô rộng được thông tầng, có hai cầu thang lên hành lang lầu, hai bên là phòng trên lầu nhìn xuống khoảng trống.
// Map trong nhà có tường và trần, map ngoài trời là sàn gỗ có lan can và mái che.
import { FURN } from './furn.js'
const U = { // ô thông tầng nên chọn, phòng trên lầu, sàn thay thế (map ngoài trời)
  office: { at: ['lounge', 'work', 'pantry'], in: ['meeting', 'boss', 'lounge', 'training', 'work'] },
  mart: { at: ['fresh', 'check', 'dry'], in: ['house', 'dry', 'bake'] },
  cafe: { at: ['hall', 'music', 'bar'], in: ['read', 'music', 'hall'] },
  depot: { at: ['pack', 'dock', 'racks'], in: ['tool', 'pack'] },
  tet: { at: ['food', 'games', 'fruit', 'gifts'], in: ['gifts', 'food', 'fruit'], sky: true, floor: 'deck' },
  school: { at: ['lib', 'food', 'art', 'klass'], in: ['art', 'klass', 'lab', 'lib'] },
  home: { at: ['living', 'kitchen', 'study'], in: ['bed', 'kid', 'study', 'bed'] },
  beach: { at: ['lounge', 'lobby', 'sand', 'tiki'], in: ['lounge', 'cabana', 'tiki'], sky: true, floor: 'deck' }
}
const T = 0.3, GAL = 2.7, SW = 1.5, eps = 0.03
export function loft(g, R, th, cells, hx, hz) {
  const u = U[th.id], Z = th.zones, H = th.H, y = Math.min(H, u.sky ? 3.4 : 4.25) + T, under = y - T, H2 = y + (u.sky ? 3.6 : 3.9)
  const run = Math.min(y * 1.24, 4.55) + 0.45
  const sky = c => !!Z[c.kind].sky, want = !!u.sky, G = th.id === 'depot' ? 3.2 : GAL
  // ---- chọn chỗ ----
  const reach = (c, s) => {
    // sàn lầu chỉ nằm trên phần map có thật ở tầng trệt, map không còn là một khối chữ nhật
    const from = s < 0 ? c.x0 : c.x1, full = l => { const a = s < 0 ? from - l : from, b = a + l; let v = 0; for (const q of cells) if (sky(q) === want) v += Math.max(0, Math.min(b, q.x1) - Math.max(a, q.x0)) * Math.max(0, Math.min(c.z1, q.z1) - Math.max(c.z0, q.z0)); return v > l * (c.z1 - c.z0) - 0.05 }
    const l = [12, ...cells.flatMap(q => [q.x0, q.x1]).map(x => (x - from) * s)].filter(l => l >= 6 && l < 13.5).sort((a, b) => b - a)
    return l.find(full) || 0
  }
  let best = null, bs = -1
  for (const c of cells) {
    const r = R() * 7, k = u.at.indexOf(c.kind)
    if (k < 0 || sky(c) !== want || c.w < 9.4 || c.d < G + run + 1.05) continue
    const a = reach(c, -1), b = reach(c, 1), v = a + b + r - k * 1.5
    if (a + b >= 8 && v > bs) { bs = v; best = [c, a, b] }
  }
  if (!best) return null
  const [c, l, r] = best, bare = (z0, z1) => !cells.some(q => q.x0 < c.x1 - eps && q.x1 > c.x0 + eps && q.z0 < z1 && q.z1 > z0), back = bare(c.z0 - 0.4, c.z0 - 0.2) ? -1 : bare(c.z1 + 0.2, c.z1 + 0.4) ? 1 : R.chance(0.5) ? -1 : 1
  const rect = { x0: c.x0 - l, x1: c.x1 + r, z0: c.z0, z1: c.z1 }, ge = back < 0 ? c.z0 + G : c.z1 - G // ge: mép hành lang lầu
  const hole = { x0: c.x0, x1: c.x1, z0: back < 0 ? ge : c.z0, z1: back < 0 ? c.z1 : ge }
  const strip = { z0: back < 0 ? c.z0 : ge, z1: back < 0 ? ge : c.z1 }
  // ---- phòng trên lầu ----
  const mk = (kind, x0, x1, z0, z1, name) => ({ kind, x0, x1, z0, z1, x: (x0 + x1) / 2, z: (z0 + z1) / 2, w: x1 - x0, d: z1 - z0, y, name })
  const kinds = R.shuffle(u.in.slice()), up = [], one = (k, a, b) => up.push(mk(k, a, b, c.z0, c.z1, Z[k].name + ' · lầu'))
  if (l) one(kinds[0], rect.x0, c.x0)
  if (r) one(kinds.find(k => k !== kinds[0]) || kinds[0], c.x1, rect.x1)
  up.push(mk(want ? 'lane' : 'alley', c.x0, c.x1, strip.z0, strip.z1, want ? 'Sàn lầu' : 'Hành lang lầu'))
  // ---- sàn ----
  const floors = up.map(q => ({ x0: q.x0, x1: q.x1, z0: q.z0, z1: q.z1 })), boxes = floors.map(b => ({ ...b, y0: under, y1: y }))
  const o = { cell: c, cells: up, floors, y, H2, H, under, rect, hole, back, ge, sky: want, floor: u.floor, stairs: [], rails: [], boxes, posts: [], area: floors.reduce((a, b) => a + (b.x1 - b.x0) * (b.z1 - b.z0), 0) }
  // ---- cầu thang ----
  const off = Math.min(1.45, (c.w - 2 * SW) / 6)
  for (const s of [-1, 1]) {
    const x0 = s < 0 ? c.x0 + off : c.x1 - off - SW, x1 = x0 + SW, st = { x0, x1, z0: back < 0 ? ge : ge - run, z1: back < 0 ? ge + run : ge, vert: true, top: ge, y, run, flat: 0.45, dir: back }
    o.stairs.push(st)
    const n = Math.round(y / 0.2), w = (run - 0.45) / n
    for (let i = 0; i < n; i++) { const a = i === n - 1 ? 0 : run - (i + 1) * w, b = run - i * w; boxes.push({ x0, x1, z0: ge - back * (back < 0 ? a : b), z1: ge - back * (back < 0 ? b : a), y0: ((i + 1) * y) / n > 0.95 ? ((i + 1) * y) / n - 0.3 : 0, y1: ((i + 1) * y) / n, stair: st }) } // bậc cao là bản mỏng, chui qua gầm được
  }
  // ---- lan can, tường lầu ----
  const rail = (x0, x1, z0, z1) => { if (Math.max(x1 - x0, z1 - z0) > 0.12) { o.rails.push({ x0, x1, z0, z1, y0: y, h: 1.0 }); boxes.push({ x0, x1, z0, z1, y0: y, y1: y + 1.0, rail: true }) } }
  { let x = c.x0; for (const s of o.stairs) { rail(x, s.x0 - 0.02, ge - 0.05, ge + 0.05); x = s.x1 + 0.02 } rail(x, c.x1, ge - 0.05, ge + 0.05) }
  const wall = (x0, x1, z0, z1, kind, side, w) => g.walls.push({ x0, x1, z0, z1, kind, side, y0: y, h: H2 - y, void: w }), hz0 = hole.z0, hz1 = hole.z1, mid = (strip.z0 + strip.z1) / 2
  for (const [on, x, s] of [[l, c.x0, 1], [r, c.x1, -1]]) {
    if (!on) { // không có phòng lầu phía này: vẫn cần tường bao hoặc lan can cho hành lang
      if (want) rail(x - 0.05, x + 0.05, strip.z0, strip.z1)
      else wall(x - (s < 0 ? 0.2 : 0), x + (s > 0 ? 0.2 : 0), c.z0, c.z1, 'outer', s > 0 ? 'w' : 'e', true)
      continue
    }
    if (want) { rail(x - 0.05, x + 0.05, hz0, hz1); continue }
    // cửa từ hành lang vào phòng, rồi vách có một khoảng mở nhìn xuống
    const kind = R.pick(th.screen.in), D = 1.9, a = mid - D / 2, b = mid + D / 2, put = (p, q) => { if (q - p > 0.06) wall(x - 0.1, x + 0.1, p, q, kind) }
    put(strip.z0, a); put(b, strip.z1)
    g.doors.push({ x, z: mid, vert: true, w: D, kind, y, top: H2 })
    const L = hz1 - hz0, open = Math.min(3.6, L * 0.5), m = hz0 + open / 2 + 0.7 + R() * Math.max(0, L - open - 1.4)
    put(hz0, m - open / 2); put(m + open / 2, hz1); rail(x - 0.05, x + 0.05, m - open / 2, m + open / 2)
  }
  if (want) {
    rail(rect.x0, rect.x1, back < 0 ? rect.z0 : rect.z1 - 0.1, back < 0 ? rect.z0 + 0.1 : rect.z1)
    for (const [on, a, b] of [[l, rect.x0, c.x0], [r, c.x1, rect.x1]]) if (on) rail(a, b, back < 0 ? rect.z1 - 0.1 : rect.z0, back < 0 ? rect.z1 : rect.z0 + 0.1)
    if (l) rail(rect.x0, rect.x0 + 0.1, rect.z0, rect.z1)
    if (r) rail(rect.x1 - 0.1, rect.x1, rect.z0, rect.z1)
  } else {
    for (const [side, z0, z1] of [['n', rect.z0, rect.z0 + 0.2], ['s', rect.z1 - 0.2, rect.z1]]) {
      const v = (side === 'n') === back > 0 // phía này giữa nhà là khoảng thông tầng
      if (l) wall(rect.x0, c.x0, z0, z1, 'outer', side)
      wall(c.x0, c.x1, z0, z1, 'outer', side, v)
      if (r) wall(c.x1, rect.x1, z0, z1, 'outer', side)
    }
    if (l) wall(rect.x0, rect.x0 + 0.2, rect.z0, rect.z1, 'outer', 'w')
    if (r) wall(rect.x1 - 0.2, rect.x1, rect.z0, rect.z1, 'outer', 'e')
    // dầm viền quanh khoảng thông tầng
    const e = back < 0 ? hole.z1 : hole.z0; o.beam = { x0: c.x0, x1: c.x1, z0: back < 0 ? e - 0.2 : e, z1: back < 0 ? e : e + 0.2, y0: under, y1: y }; boxes.push(o.beam)
  }
  // ---- cột đỡ sàn và mái ngoài trời ----
  if (want) for (const q of up.slice(0, -1)) for (const [a, b] of [[0, 0], [0.5, 0], [1, 0], [0, 1], [0.5, 1], [1, 1]]) {
    const x = q.x0 + 0.17 + (q.w - 0.34) * a, z = q.z0 + 0.17 + (q.d - 0.34) * b, p = { x0: x - 0.09, x1: x + 0.09, z0: z - 0.09, z1: z + 0.09 }
    if (!g.doors.some(d => !d.y && Math.abs(d.x - x) < (d.vert ? 0.6 : d.w / 2 + 0.3) && Math.abs(d.z - z) < (d.vert ? d.w / 2 + 0.3 : 0.6))) { o.posts.push([x, z, 0, under]); boxes.push({ ...p, y0: 0, y1: under }) }
    if (a !== 0.5) { o.posts.push([x, z, y, H2 - 0.25]); boxes.push({ ...p, y0: y, y1: H2 - 0.25 }) }
  }
  // ---- tường tầng trệt cao quá sàn lầu thì cắt thấp xuống ----
  if (H > under + 0.01) {
    const q = 0.12, out = []
    for (const w of g.walls) {
      if (w.y0 || w.kind === 'edge' || w.kind === 'outer' || w.h <= under || w.x1 < rect.x0 + q || w.x0 > rect.x1 - q || w.z1 < rect.z0 + q || w.z0 > rect.z1 - q) { out.push(w); continue }
      const v = w.x1 - w.x0 < w.z1 - w.z0, p = v ? 'z' : 'x', a = Math.max(w[p + 0], rect[p + 0]), b = Math.min(w[p + 1], rect[p + 1])
      out.push({ ...w, [p + 0]: a, [p + 1]: b, h: under })
      if (a - w[p + 0] > eps) out.push({ ...w, [p + 1]: a })
      if (w[p + 1] - b > eps) out.push({ ...w, [p + 0]: b })
    }
    g.walls = out
    for (const d of g.doors) if (!d.y && d.x > rect.x0 + q && d.x < rect.x1 - q && d.z > rect.z0 + q && d.z < rect.z1 - q) d.top = under
  }
  // ---- chỗ phải chừa trống ----
  const keep = o.stairs.flatMap(s => [{ y: 0, x0: s.x0 - 0.3, x1: s.x1 + 0.3, z0: s.z0 - (back > 0 ? 1.4 : 0), z1: s.z1 + (back < 0 ? 1.4 : 0) }, { y, x0: s.x0 - 0.1, x1: s.x1 + 0.1, z0: strip.z0, z1: strip.z1 }])
  o.hits = (x, z, w, d, Y) => keep.some(k => k.y === Y && x + w / 2 > k.x0 && x - w / 2 < k.x1 && z + d / 2 > k.z0 && z - d / 2 < k.z1)
  const below = (x, z, a, b) => floors.some(f => x + a > f.x0 && x - a < f.x1 && z + b > f.z0 && z - b < f.z1), tree = t => /tree|palm|gate|stage|boat|pool/.test(t)
  o.fit = (type, x, z, a, b, Y) => (Y ? FURN[type].h < H2 - y - 0.2 && !(want && tree(type)) : !below(x, z, a, b) || (FURN[type].h < under - 0.05 && !tree(type)))
  // bỏ những món cao hơn sàn lầu, treo lại đèn ở khoảng thông tầng
  o.clear = g => {
    const dead = new Set()
    if (want) for (const q of up.slice(0, -1)) for (const e of [-1, 1]) g.decos.push({ type: th.id === 'tet' ? 'garland' : 'stringlight', x: q.x, y: H2 - 0.12, z: q.z + e * q.d * 0.24, yaw: 0, v: R.int(3), keep: true }) // dây đèn dưới mái
    g.furn = g.furn.filter(f => { const F = FURN[f.type], q = Math.max(F.w, F.d) / 2; if (o.fit(f.type, f.x, f.z, q, q, f.y)) return true; dead.add(f); return false })
    g.slots = g.slots.filter(s => !dead.has(s.on))
    g.decos = g.decos.filter(d => {
      if (d.y >= y - 0.05) return d.keep || !(want && /garland|stringlight|backdrop/.test(d.type))
      if (below(d.x, d.z, 0.6, 0.6)) return want ? d.y < 1.6 && !/backdrop|facade/.test(d.type) : d.y <= under + 0.01 || (d.y = under) > 0
      if (d.y >= H - 0.7 && d.x > hole.x0 && d.x < hole.x1 && d.z > hole.z0 && d.z < hole.z1) { if (o.stairs.some(s => d.x > s.x0 - 0.8 && d.x < s.x1 + 0.8)) return false; if (!want) d.y += H2 - H }
      return true
    })
  }
  return o
}
