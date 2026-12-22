// Map văn phòng: 9 ô (3x3). Mỗi ván đảo khu vực, lật gương, đổi bàn ghế và đồ vật theo seed.
import { rng } from './rng.js'
import { PROPS, T, VARIANTS, pickTag, TAGS, HUMAN } from './props.js'
import { World } from './world.js'
import { Nav } from './nav.js'

export const CW = 14, CD = 10, COLS = 3, ROWS = 3
export const W = CW * COLS, D = CD * ROWS
export const WALL_H = 3.2

// Nội thất cố định: hộp va chạm theo tọa độ riêng [x0,y0,z0,x1,y1,z1], mặt trước hướng +z
const slab = (w, d, y0, y1) => [-w / 2, y0, -d / 2, w / 2, y1, d / 2]
const desk = (w, d, h) => [slab(w, d, h - 0.07, h), [-w / 2, 0, -d / 2, -w / 2 + 0.07, h, d / 2], [w / 2 - 0.07, 0, -d / 2, w / 2, h, d / 2]]
const shelf = (w, d, ys, H) => [
  [-w / 2, 0, -d / 2, -w / 2 + 0.06, H, d / 2], [w / 2 - 0.06, 0, -d / 2, w / 2, H, d / 2],
  [-w / 2, 0, -d / 2, w / 2, H, -d / 2 + 0.04], ...ys.map(y => slab(w, d, y - 0.05, y))]
export const FURN = {
  desk: { w: 1.6, d: 0.8, h: 0.74, boxes: desk(1.6, 0.8, 0.74) },
  bossdesk: { w: 2.3, d: 1.0, h: 0.78, boxes: desk(2.3, 1.0, 0.78) },
  meeting: { w: 4.4, d: 1.5, h: 0.74, boxes: [slab(4.4, 1.5, 0.66, 0.74), [-1.5, 0, -0.35, -1.1, 0.66, 0.35], [1.1, 0, -0.35, 1.5, 0.66, 0.35]] },
  round: { w: 1.1, d: 1.1, h: 0.74, boxes: [slab(1.0, 1.0, 0.68, 0.74), [-0.09, 0, -0.09, 0.09, 0.68, 0.09]] },
  partition: { w: 1.6, d: 0.08, h: 1.2, boxes: [slab(1.6, 0.08, 0, 1.2)] },
  shelf: { w: 2.0, d: 0.56, h: 2.06, boxes: shelf(2.0, 0.56, [0.12, 0.76, 1.4, 2.06], 2.06) },
  cabinet: { w: 1.0, d: 0.5, h: 1.95, boxes: [slab(1.0, 0.5, 0, 1.95)] },
  lowcab: { w: 1.6, d: 0.46, h: 0.82, boxes: [slab(1.6, 0.46, 0, 0.82)] },
  sofa: { w: 2.1, d: 0.9, h: 0.82, boxes: [slab(2.1, 0.9, 0, 0.44), [-1.05, 0.44, -0.45, 1.05, 0.82, -0.2], [-1.05, 0.44, -0.45, -0.85, 0.62, 0.45], [0.85, 0.44, -0.45, 1.05, 0.62, 0.45]] },
  armchair: { w: 0.95, d: 0.9, h: 0.82, boxes: [slab(0.95, 0.9, 0, 0.44), [-0.475, 0.44, -0.45, 0.475, 0.82, -0.2]] },
  coffee: { w: 1.1, d: 0.6, h: 0.42, boxes: [slab(1.1, 0.6, 0.35, 0.42), [-0.45, 0, -0.22, -0.38, 0.35, 0.22], [0.38, 0, -0.22, 0.45, 0.35, 0.22]] },
  counter: { w: 3.0, d: 0.66, h: 0.92, boxes: [slab(3.0, 0.66, 0, 0.92)] },
  island: { w: 2.4, d: 0.9, h: 0.92, boxes: [slab(2.4, 0.9, 0.85, 0.92), [-1.0, 0, -0.3, 1.0, 0.85, 0.3]] },
  fridge: { w: 0.8, d: 0.75, h: 1.85, boxes: [slab(0.8, 0.75, 0, 1.85)] },
  vending: { w: 1.0, d: 0.8, h: 1.95, boxes: [slab(1.0, 0.8, 0, 1.95)] },
  rack: { w: 0.7, d: 0.85, h: 2.0, boxes: [slab(0.7, 0.85, 0, 2.0)] },
  copier: { w: 1.15, d: 0.7, h: 1.1, boxes: [slab(1.15, 0.7, 0, 1.1)] },
  reception: { w: 3.0, d: 0.85, h: 1.02, boxes: [slab(3.0, 0.85, 0.95, 1.02), [-1.5, 0, 0.3, 1.5, 0.95, 0.42], [-1.5, 0, -0.42, -1.42, 0.95, 0.42], [1.42, 0, -0.42, 1.5, 0.95, 0.42]] },
  board: { w: 1.9, d: 0.5, h: 1.85, boxes: [slab(1.9, 0.12, 0.75, 1.85), [-0.9, 0, -0.06, -0.84, 0.75, 0.06], [0.84, 0, -0.06, 0.9, 0.75, 0.06]] },
  pillar: { w: 0.6, d: 0.6, h: WALL_H, boxes: [slab(0.6, 0.6, 0, WALL_H)] }
}
const DIR = { s: [0, 1], e: [1, 0], n: [0, -1], w: [-1, 0] }
export const ZONES = {
  work: { name: 'Khu làm việc' }, meeting: { name: 'Phòng họp', wall: 'glass' }, boss: { name: 'Phòng giám đốc', wall: 'wall' },
  pantry: { name: 'Pantry' }, storage: { name: 'Kho hồ sơ', wall: 'wall' }, lounge: { name: 'Lễ tân' },
  print: { name: 'Góc in ấn' }, training: { name: 'Phòng đào tạo', wall: 'glass' }
}

class Gen {
  constructor(seed) {
    this.R = rng(seed)
    this.furn = []; this.slots = []; this.walls = []; this.doors = []; this.zones = []
  }
  use(cell) {
    this.c = cell
    this.fx = this.R.chance(0.5) ? 1 : -1
    this.fz = this.R.chance(0.5) ? 1 : -1
  }
  at(u, v) { return [this.c.x + this.fx * u, this.c.z + this.fz * v] }
  yaw(dir) { const [a, b] = DIR[dir]; return Math.atan2(this.fx * a, this.fz * b) }
  f(type, u, v, dir = 's', extra) {
    const [x, z] = this.at(u, v)
    const o = { type, x, z, yaw: this.yaw(dir), v: this.R.int(3), ...extra }
    this.furn.push(o)
    return o
  }
  // vị trí sàn
  s(tag, u, v, dir = 's', p = 0.8, j = 0.05) {
    const R = this.R, [x, z] = this.at(u + R.range(-j, j), v + R.range(-j, j))
    this.slots.push({ tag, x, y: 0, z, yaw: this.yaw(dir) + (tag === 'chair' ? R.range(-0.5, 0.5) : R.range(-0.08, 0.08)), p })
  }
  // vị trí trên mặt một món nội thất: a (ngang), b (sâu) theo trục riêng
  top(o, tag, a, b, y, p = 0.7, turn = 0) {
    const c = Math.cos(o.yaw), s = Math.sin(o.yaw)
    this.slots.push({ tag, x: o.x + a * c + b * s, y, z: o.z - a * s + b * c, yaw: o.yaw + turn + this.R.range(-0.12, 0.12), p, up: true })
  }
  station(u, v, dir) { // bàn làm việc kèm ghế
    const R = this.R, o = this.f('desk', u, v, dir)
    this.top(o, 'screen', R.range(-0.12, 0.12), -0.12, 0.74, 0.88)
    this.top(o, 'desk', -0.58, R.range(-0.1, 0.2), 0.74, 0.62)
    this.top(o, 'desk', 0.58, R.range(-0.1, 0.2), 0.74, 0.62)
    const [a, b] = DIR[dir]
    this.s('chair', u + a * 0.78, v + b * 0.78, dir === 's' ? 'n' : dir === 'n' ? 's' : dir === 'e' ? 'w' : 'e', 0.85, 0.12)
    if (R.chance(0.42)) this.s('side', u + (a ? 0 : 0.45), v + (b ? 0 : 0.45), dir, 0.8, 0.02) // chui dưới gầm bàn
  }
  shelfUnit(u, v, dir, p = 0.62) {
    const o = this.f('shelf', u, v, dir)
    for (const y of [0.12, 0.76, 1.4]) for (const a of [-0.6, 0, 0.6]) this.top(o, 'shelf', a, 0.02, y, p)
    return o
  }
  lowcab(u, v, dir) {
    const o = this.f('lowcab', u, v, dir)
    for (const a of [-0.5, 0, 0.5]) this.top(o, 'desk', a, 0, 0.82, 0.55)
  }
}

const Z = {
  work(g) {
    const R = g.R, n = R.pick([2, 3, 3])
    for (const v of [-2.3, 2.3]) {
      const off = R.range(-1.6, 1.6), m = n - (R.chance(0.3) ? 1 : 0)
      for (let i = 0; i < m; i++) {
        const u = off + (i - (m - 1) / 2) * 1.66
        g.station(u, v - 0.46, 'n')
        g.station(u, v + 0.46, 's')
        if (R.chance(0.75)) g.f('partition', u, v, 's')
      }
      const e = off + (m / 2) * 1.66 + 0.55
      if (e < 6) g.s(R.pick(['side', 'corner', 'print']), e, v + R.range(-0.4, 0.4), 'e', 0.85)
      const w = off - (m / 2) * 1.66 - 0.55
      if (w > -6) g.s(R.pick(['side', 'corner']), w, v + R.range(-0.4, 0.4), 'w', 0.85)
    }
    if (R.chance(0.7)) g.lowcab(R.range(-4, 4), 0, R.pick(['s', 'n']))
    for (const [u, v] of [[-6.4, -4.3], [6.4, -4.3], [-6.4, 4.3], [6.4, 4.3]]) g.s('corner', u, v, 's', 0.6)
  },
  meeting(g) {
    const R = g.R, o = g.f('meeting', 0, 0, 's')
    for (const u of [-1.6, -0.55, 0.55, 1.6]) {
      g.s('chair', u, 1.2, 'n', 0.85, 0.1); g.s('chair', u, -1.2, 's', 0.85, 0.1)
      g.top(o, R.pick(['screen', 'desk', 'desk']), u, 0.4, 0.74, 0.55); g.top(o, 'desk', u, -0.4, 0.74, 0.5, Math.PI)
    }
    g.f('board', R.range(-2, 2), -4.2, 's')
    g.lowcab(R.range(-3, 3), 4.55, 'n')
    g.f('cabinet', 5.6, -4.5, 's')
    for (const [u, v] of [[-6.3, -4.3], [6.3, 4.3], [-6.3, 4.3], [4.6, -4.4]]) g.s('corner', u, v, 's', 0.75)
    g.s('stock', -5.6, R.range(-2, 2), 'e', 0.7); g.s('seat', 5.8, R.range(-2, 2), 'w', 0.7); g.s('side', -4.2, 4.4, 'n', 0.6)
  },
  boss(g) {
    const R = g.R, o = g.f('bossdesk', 2.6, -1.8, 's')
    g.top(o, 'screen', -0.3, 0.1, 0.78, 0.95, Math.PI); g.top(o, 'desk', -0.95, 0.1, 0.78, 0.8); g.top(o, 'desk', 0.45, 0.2, 0.78, 0.7); g.top(o, 'desk', 0.95, -0.1, 0.78, 0.8)
    g.s('chair', 2.6, -2.9, 's', 1); g.s('chair', 2.0, -0.7, 'n', 0.8); g.s('chair', 3.2, -0.7, 'n', 0.8)
    g.f('sofa', -4.4, 0.4, 'e'); const c = g.f('coffee', -2.9, 0.4, 'e')
    g.top(c, 'desk', -0.3, 0, 0.42, 0.7); g.top(c, 'desk', 0.3, 0, 0.42, 0.7)
    g.f('armchair', -2.9, 2.6, 'n')
    g.shelfUnit(1.4, -4.6, 's', 0.55); g.shelfUnit(3.6, -4.6, 's', 0.55)
    g.lowcab(3.4, 4.5, 'n')
    g.s('side', 4.3, -1.8, 's', 0.9)
    for (const [u, v] of [[-6.3, -4.3], [6.3, -4.3], [-6.3, 4.3], [6.3, 4.3], [-3.2, -4.4]]) g.s('corner', u, v, 's', 0.75)
    g.s('stock', 0.2, 4.3, 'n', 0.7); g.s('stock', -0.6, 4.4, 'n', 0.5)
  },
  pantry(g) {
    const R = g.R
    for (const u of [-3.6, -0.55]) {
      const o = g.f('counter', u, -4.55, 's')
      for (const a of [-1.1, -0.4, 0.4, 1.1]) g.top(o, 'pantry', a, 0, 0.92, 0.7)
    }
    g.f('fridge', 1.5, -4.5, 's'); g.f('vending', 2.6, -4.5, 's')
    const i = g.f('island', R.range(-2.5, -0.5), -1.6, 's')
    for (const a of [-0.8, 0, 0.8]) g.top(i, 'pantry', a, 0, 0.92, 0.65)
    for (const [u, v] of [[-3.6, 2.2], [0.2, 2.7], [4.0, 1.6]]) {
      const t = g.f('round', u + R.range(-0.5, 0.5), v + R.range(-0.5, 0.5), 's')
      g.top(t, 'pantry', R.range(-0.2, 0.2), R.range(-0.2, 0.2), 0.74, 0.8)
      const [x, z] = [g.fx * (t.x - g.c.x), g.fz * (t.z - g.c.z)]
      for (const [a, b, dir] of [[0.95, 0, 'w'], [-0.95, 0, 'e'], [0, 0.95, 'n'], [0, -0.95, 's']]) g.s('seat', x + a, z + b, dir, 0.7, 0.08)
    }
    g.s('corner', 3.8, -4.4, 's', 0.9); g.s('stock', 5.0, -4.4, 's', 0.8); g.s('stock', 6.0, -4.3, 's', 0.7)
    for (const [u, v] of [[-6.3, 4.3], [6.3, 4.3], [-6.4, -2.5], [6.4, -1.2]]) g.s('corner', u, v, 's', 0.75)
    g.s('stock', 5.8, 3.4, 'w', 0.6)
  },
  storage(g) {
    const R = g.R
    for (const u of [-4.2, -1.4, 1.4, 4.2]) for (const v of [-2.0, 2.0]) {
      if (R.chance(0.12)) { g.s('stock', u, v, 's', 1); g.s('stock', u + 0.7, v + 0.2, 's', 0.9); g.s('stock', u, v + 0.7, 's', 0.8); continue }
      g.shelfUnit(u, v, R.pick(['e', 'w']), 0.6)
    }
    for (const u of [-5.4, -2.8, 0, 2.8, 5.4]) { if (R.chance(0.7)) g.s('stock', u, R.pick([-4.3, 4.3]), 's', 0.9) }
    for (const u of [-2.8, 0, 2.8]) if (R.chance(0.6)) g.s('stock', u + R.pick([-0.75, 0.75]) * 0.6, R.range(-1, 1), 's', 0.7)
    g.s('stock', 0, 0, 's', 0.6); g.s('side', -6.2, 1.8, 'e', 0.8); g.s('print', 6.2, -1.8, 'w', 0.8)
    for (const [u, v] of [[-6.3, -4.3], [6.3, 4.3], [-6.3, 4.3], [6.3, -4.3]]) g.s('corner', u, v, 's', 0.6)
  },
  lounge(g) {
    const R = g.R, o = g.f('reception', -3.4, -2.2, 's')
    g.top(o, 'screen', -0.7, 0, 1.02, 0.85, Math.PI); for (const a of [0.1, 0.7, 1.15]) g.top(o, 'desk', a, 0, 1.02, 0.65)
    g.s('chair', -3.8, -3.2, 's', 0.9); g.s('chair', -2.7, -3.2, 's', 0.6); g.s('side', -5.3, -3.0, 'e', 0.8)
    g.f('sofa', 3.6, -1.6, 's'); g.f('sofa', 3.6, 2.4, 'n'); g.f('armchair', 1.5, 0.4, 'e')
    const c = g.f('coffee', 3.6, 0.4, 's'); g.top(c, 'desk', -0.3, 0, 0.42, 0.7); g.top(c, 'pantry', 0.3, 0, 0.42, 0.7)
    g.s('corner', 2.2, -1.7, 's', 0.8); g.s('corner', 5.1, -1.7, 's', 0.8); g.s('corner', 5.1, 2.5, 's', 0.8); g.s('stock', 2.1, 2.5, 'n', 0.7)
    g.lowcab(R.range(-5, -2), 4.4, 'n')
    g.s('side', 1.2, 3.8, 'n', 0.6); g.s('seat', -5.6, 1.4, 'e', 0.7); g.s('seat', -4.6, 1.6, 'e', 0.6)
    for (const [u, v] of [[-6.3, -4.3], [6.3, -4.3], [6.3, 4.3], [-6.3, 4.3], [0, -4.3]]) g.s('corner', u, v, 's', 0.7)
  },
  print(g) {
    const R = g.R
    g.f('copier', -4.2, -4.3, 's'); if (R.chance(0.7)) g.f('copier', -2.6, -4.3, 's')
    for (const u of [-1.2, -0.2, 0.8]) g.s('print', u, -4.3, 's', 0.8)
    g.lowcab(2.8, -4.5, 's'); g.f('cabinet', 4.5, -4.5, 's'); g.f('cabinet', 5.6, -4.5, 's')
    g.f('rack', 6.3, 0.4, 'w'); g.f('rack', 6.3, 1.2, 'w')
    for (const v of [-0.6, 2.8]) {
      const o = g.f('meeting', R.range(-1.6, 0.4), v, 's')
      for (const u of [-1.7, -0.9, 0, 0.9, 1.7]) g.top(o, R.pick(['desk', 'desk', 'screen']), u, R.range(-0.4, 0.4), 0.74, 0.55, R.pick([0, Math.PI]))
      const x = g.fx * (o.x - g.c.x)
      g.s('seat', x - 1.2, v + 1.05, 'n', 0.6); g.s('seat', x + 1.2, v + 1.05, 'n', 0.6); g.s('print', x + 2.7, v, 'w', 0.8); g.s('stock', x - 2.7, v + 0.2, 'e', 0.8); g.s('side', x, v + 0.55, 's', 0.5, 0.02)
    }
    g.s('print', 5.2, 2.9, 'w', 0.8); g.s('print', 5.2, 3.9, 'w', 0.6)
    for (const [u, v] of [[-6.3, -4.3], [6.3, 4.3], [-6.3, 4.3], [-6.3, 0]]) g.s('corner', u, v, 's', 0.7)
  },
  training(g) {
    const R = g.R
    g.f('board', -5.6, R.range(-1, 1), 'e'); g.f('cabinet', -6.4, 3.4, 'e')
    for (const u of [-3.2, -1.0, 1.2, 3.4]) for (const v of [-2.6, -0.9, 0.9, 2.6]) {
      if (R.chance(0.1)) continue
      g.s('seat', u, v, 'w', 0.82, 0.1)
      if (R.chance(0.22)) g.s('side', u + 0.15, v + 0.68, 'w', 0.8)
    }
    g.lowcab(1, 4.5, 'n'); g.lowcab(3.6, 4.5, 'n')
    const o = g.f('desk', 6.1, 0, 'w'); g.top(o, 'screen', 0, 0, 0.74, 0.9); g.top(o, 'desk', 0.55, 0, 0.74, 0.7); g.top(o, 'desk', -0.55, 0, 0.74, 0.7)
    g.s('stock', 5.9, 2.4, 'w', 0.8); g.s('stock', 5.9, -2.4, 'w', 0.8); g.s('print', 2, -4.3, 's', 0.7); g.s('corner', -1, -4.3, 's', 0.7)
    for (const [u, v] of [[-6.3, -4.3], [6.3, 4.3], [6.3, -4.3]]) g.s('corner', u, v, 's', 0.7)
  }
}

function build(seed) {
  const g = new Gen(seed), R = g.R
  const kinds = R.shuffle(['work', 'work', R.pick(['work', 'training']), 'meeting', 'boss', 'pantry', 'storage', 'lounge', 'print'])
  const cells = []
  for (let k = 0; k < ROWS; k++) for (let i = 0; i < COLS; i++)
    cells.push({ i, k, x: (i - 1) * CW, z: (k - 1) * CD, kind: kinds[k * COLS + i] })
  const cell = (i, k) => cells[k * COLS + i]
  // tường ngoài
  const t = 0.1
  const hx = W / 2, hz = D / 2
  g.walls.push({ x0: -hx - 0.3, x1: hx + 0.3, z0: -hz - 0.3, z1: -hz, kind: 'outer' }, { x0: -hx - 0.3, x1: hx + 0.3, z0: hz, z1: hz + 0.3, kind: 'outer' },
    { x0: -hx - 0.3, x1: -hx, z0: -hz, z1: hz, kind: 'outer' }, { x0: hx, x1: hx + 0.3, z0: -hz, z1: hz, kind: 'outer' })
  // tường giữa các ô, chừa cửa
  const edge = (a, b, vert) => {
    const ka = ZONES[a.kind].wall, kb = ZONES[b.kind].wall
    if (!ka && !kb) return
    const kind = ka === 'wall' || kb === 'wall' ? 'wall' : 'glass'
    const L = vert ? CD : CW, G = 1.9
    const gaps = L > 12 && R.chance(0.45) ? [R.range(-5, -2.2), R.range(2.2, 5)] : [R.range(-L / 2 + 2, L / 2 - 2)]
    let from = -L / 2
    const c = vert ? a.x + CW / 2 : a.z + CD / 2
    const o = vert ? a.z : a.x
    const put = (p, q) => {
      if (q - p < 0.05) return
      g.walls.push(vert ? { x0: c - t, x1: c + t, z0: o + p, z1: o + q, kind } : { x0: o + p, x1: o + q, z0: c - t, z1: c + t, kind })
    }
    for (const m of gaps) {
      put(from, m - G / 2)
      from = m + G / 2
      g.doors.push(vert ? { x: c, z: o + m, vert, w: G, kind } : { x: o + m, z: c, vert, w: G, kind })
    }
    put(from, L / 2)
  }
  for (const c of cells) {
    if (c.i < COLS - 1) edge(c, cell(c.i + 1, c.k), true)
    if (c.k < ROWS - 1) edge(c, cell(c.i, c.k + 1), false)
  }
  for (const c of cells) {
    g.use(c)
    Z[c.kind](g)
    g.zones.push({ kind: c.kind, x: c.x, z: c.z, w: CW, d: CD, tint: R.int(3), fx: g.fx, fz: g.fz })
  }
  for (const x of [-CW / 2, CW / 2]) for (const z of [-CD / 2, CD / 2]) g.furn.push({ type: 'pillar', x, z, yaw: 0, v: 0 })

  // bỏ những gì chắn cửa
  const blocks = (x, z, w, d) => g.doors.some(q => {
    const hw = q.vert ? 1.3 : q.w / 2 + 0.1, hd = q.vert ? q.w / 2 + 0.1 : 1.3
    return Math.abs(x - q.x) < hw + w / 2 && Math.abs(z - q.z) < hd + d / 2
  })
  const dead = new Set()
  g.furn = g.furn.filter(o => {
    const s = FURN[o.type], q = Math.abs(Math.sin(o.yaw)) > 0.5
    const w = q ? s.d : s.w, d = q ? s.w : s.d
    if (o.type !== 'pillar' && blocks(o.x, o.z, w, d)) { dead.add(o); return false }
    return true
  })
  g.slots = g.slots.filter(s => s.up ? ![...dead].some(o => Math.hypot(o.x - s.x, o.z - s.z) < 2.3 && overTop(o, s)) : !blocks(s.x, s.z, 0.5, 0.5))

  // hộp va chạm
  const boxes = g.walls.map(w => ({ x0: w.x0, x1: w.x1, z0: w.z0, z1: w.z1, y0: 0, y1: WALL_H, glass: w.kind === 'glass' }))
  for (const q of g.doors) { const a = q.vert ? 0.1 : q.w / 2, b = q.vert ? q.w / 2 : 0.1; boxes.push({ x0: q.x - a, x1: q.x + a, z0: q.z - b, z1: q.z + b, y0: 2.36, y1: WALL_H }) }
  for (const o of g.furn) for (const b of FURN[o.type].boxes) boxes.push({ ...turn(b, o), furn: true })
  const world = new World(boxes, [], PROPS)

  // đặt đồ vật
  const props = [], empty = []
  const fits = (t, s) => {
    const p = PROPS[t], q = extent(p, s.yaw)
    if (s.up && p.surf === 'floor' && s.tag !== 'shelf') return false
    return !world.query(s.x - q.x, s.z - q.z, s.x + q.x, s.z + q.z, b =>
      b.x0 < s.x + q.x - 0.02 && b.x1 > s.x - q.x + 0.02 && b.z0 < s.z + q.z - 0.02 && b.z1 > s.z - q.z + 0.02 && b.y0 < s.y + p.h - 0.01 && b.y1 > s.y + 0.03)
  }
  const place = (s, allow) => {
    for (let n = 0; n < 4; n++) {
      const t = pickTag(R, s.tag, allow)
      if (t < 0 || !fits(t, s)) continue
      const p = { t, c: R.int(VARIANTS), x: s.x, y: s.y, z: s.z, yaw: s.yaw, tag: s.tag }
      p.box = propBox(p, props.length)
      props.push(p); world.add(p.box)
      return true
    }
    return false
  }
  for (const s of R.shuffle(g.slots)) if (!R.chance(s.p * 0.86) || !place(s)) empty.push(s)

  // mỗi loại đồ có ít nhất 3 món, món lẻ sẽ bị đổi loại
  const count = new Array(PROPS.length).fill(0)
  for (const p of props) count[p.t]++
  let kept = props
  for (let t = 0; t < PROPS.length; t++) if (count[t] && count[t] < 3)
    for (const p of props) if (p.t === t) {
      const q = TAGS[p.tag].map(e => T[e[0]]).filter(k => count[k] >= 3 && PROPS[k].h <= PROPS[t].h + 0.01 && PROPS[k].w <= PROPS[t].w + 0.05 && PROPS[k].d <= PROPS[t].d + 0.05)
      count[t]--
      if (q.length) { p.t = R.pick(q); count[p.t]++ } else p.gone = true
    }
  kept = props.filter(p => !p.gone)
  kept.forEach((p, i) => { p.box = propBox(p, i) })
  const w2 = new World(boxes, kept, PROPS)
  const nav = new Nav(w2)

  // chỗ trốn còn trống cho bot
  const types = new Set(kept.map(p => p.t))
  const spots = []
  for (const s of empty) {
    const list = TAGS[s.tag].map(e => T[e[0]]).filter(k => types.has(k) && !(s.up && PROPS[k].surf === 'floor' && s.tag !== 'shelf') &&
      w2.free(s.x, s.y + 0.01, s.z, Math.min(PROPS[k].w, PROPS[k].d) / 2, PROPS[k].h - 0.02))
    const n = list.length && nav.near(s.x, s.z, 1.5)
    if (n) spots.push({ x: s.x, y: s.y, z: s.z, yaw: s.yaw, list, nx: n[0], nz: n[1] })
  }
  return { seed, walls: g.walls, doors: g.doors, furn: g.furn, zones: g.zones, props: kept, spots, world: w2, nav, types: [...types] }
}

const overTop = (o, s) => {
  const f = FURN[o.type], c = Math.cos(o.yaw), n = Math.sin(o.yaw), dx = s.x - o.x, dz = s.z - o.z
  return Math.abs(dx * c - dz * n) < f.w / 2 + 0.05 && Math.abs(dx * n + dz * c) < f.d / 2 + 0.05
}
const extent = (p, yaw) => {
  const c = Math.abs(Math.cos(yaw)), s = Math.abs(Math.sin(yaw))
  return { x: (p.w * c + p.d * s) / 2, z: (p.w * s + p.d * c) / 2 }
}
const propBox = (p, i) => {
  const s = PROPS[p.t], q = extent(s, p.yaw), k = 0.94
  return { x0: p.x - q.x * k, x1: p.x + q.x * k, z0: p.z - q.z * k, z1: p.z + q.z * k, y0: p.y, y1: p.y + s.h, prop: true, i }
}
function turn(b, o) {
  const c = Math.cos(o.yaw), s = Math.sin(o.yaw)
  const X = [], Zz = []
  for (const x of [b[0], b[3]]) for (const z of [b[2], b[5]]) { X.push(o.x + x * c + z * s); Zz.push(o.z - x * s + z * c) }
  return { x0: Math.min(...X), x1: Math.max(...X), z0: Math.min(...Zz), z1: Math.max(...Zz), y0: b[1], y1: b[4] }
}

const cache = new Map()
export function makeMap(seed) {
  if (cache.has(seed)) return cache.get(seed)
  let m
  for (let i = 0; i < 40; i++) {
    m = build((seed + i * 7919) >>> 0)
    if (m.nav.connected(m.zones) && m.props.length > 120 && m.spots.length > 14) break
  }
  m.seed = seed
  // điểm xuất phát: người trốn ở giữa map, thợ săn ở quầy lễ tân
  const R = rng(seed ^ 0x5bd1e995), lounge = m.zones.find(z => z.kind === 'lounge')
  const open = (cx, cz, n, rad) => {
    const out = []
    for (let i = 0; i < 900 && out.length < n; i++) {
      const x = cx + R.range(-rad, rad), z = cz + R.range(-rad, rad)
      if (m.nav.open(x, z) && m.world.free(x, 0.01, z, HUMAN.r + 0.1, HUMAN.h) && !out.some(o => Math.hypot(o[0] - x, o[1] - z) < 0.8)) out.push([+x.toFixed(2), +z.toFixed(2)])
    }
    while (out.length < n) out.push(m.nav.near(cx, cz, 9) || [0, 0])
    return out
  }
  m.hunterSpawn = open(lounge.x, lounge.z, 4, 4.5)
  const away = m.zones.filter(z => z !== lounge && !ZONES[z.kind].wall).sort((a, b) => Math.hypot(a.x, a.z) - Math.hypot(b.x, b.z))[0] || m.zones[4]
  m.hiderSpawn = open(away.x, away.z, 10, 4.5)
  if (cache.size > 6) cache.delete(cache.keys().next().value)
  cache.set(seed, m)
  return m
}
export const zoneAt = (m, x, z) => m.zones.find(q => Math.abs(x - q.x) <= CW / 2 && Math.abs(z - q.z) <= CD / 2)
