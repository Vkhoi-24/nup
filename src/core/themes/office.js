// Văn phòng: 9 khu trên lưới 3x3
import { tagList } from '../props.js'

const station = (g, u, v, dir) => { // bàn làm việc kèm ghế
  const R = g.R, o = g.f('desk', u, v, dir)
  g.top(o, 'screen', R.range(-0.12, 0.12), -0.12, 0.74, 0.88)
  g.top(o, 'desk', -0.58, R.range(-0.1, 0.2), 0.74, 0.62)
  g.top(o, 'desk', 0.58, R.range(-0.1, 0.2), 0.74, 0.62)
  const b = dir === 's' ? 1 : -1
  g.s('chair', u, v + b * 0.78, dir === 's' ? 'n' : 's', 0.85, 0.12)
  if (R.chance(0.42)) g.s('side', u + 0.45, v, dir, 0.8, 0.02) // chui dưới gầm bàn
}
export const fillShelf = (g, o, p = 0.62, tag = 'shelf') => { for (const y of [0.12, 0.76, 1.4]) for (const a of [-0.6, 0, 0.6]) g.top(o, tag, a, 0.02, y, p); return o }
export const shelfUnit = (g, u, v, dir, p, tag, opt) => fillShelf(g, g.f('shelf', u, v, dir, opt), p, tag)
export const onCounter = (g, o, tag, p = 0.75) => { for (const a of [-1.1, -0.4, 0.4, 1.1]) g.top(o, tag, a, 0, 0.92, p) }
export const lowcab = (g, u, v, dir, tag = 'desk') => { const o = g.f('lowcab', u, v, dir); for (const a of [-0.5, 0, 0.5]) g.top(o, tag, a, 0, 0.82, 0.55); return o }

const Z = {
  work(g) {
    g.d('rug', 0, 0, 0, 's'); if (g.R.chance(0.6)) g.d('acunit', 0, 0, 3.2)
    const R = g.R, n = R.pick([2, 3, 3])
    for (const v of [-2.3, 2.3]) {
      const off = R.range(-1.6, 1.6), m = n - (R.chance(0.3) ? 1 : 0)
      for (let i = 0; i < m; i++) {
        const u = off + (i - (m - 1) / 2) * 1.66
        station(g, u, v - 0.46, 'n')
        station(g, u, v + 0.46, 's')
        if (R.chance(0.75)) g.f('partition', u, v, 's')
      }
      const e = off + (m / 2) * 1.66 + 0.55
      if (e < 6) g.s(R.pick(['side', 'corner', 'print']), e, v + R.range(-0.4, 0.4), 'e', 0.85)
      const w = off - (m / 2) * 1.66 - 0.55
      if (w > -6) g.s(R.pick(['side', 'corner']), w, v + R.range(-0.4, 0.4), 'w', 0.85)
    }
    if (R.chance(0.7)) lowcab(g, R.range(-4, 4), 0, R.pick(['s', 'n']))
    for (const [u, v] of [[-6.4, -4.3], [6.4, -4.3], [-6.4, 4.3], [6.4, 4.3]]) g.s('corner', u, v, 's', 0.6)
  },
  meeting(g) {
    for (const u of [-1.4, 0, 1.4]) g.d('pendant', u, 0, 3.2)
    const R = g.R, o = g.f('meeting', 0, 0, 's')
    for (const u of [-1.6, -0.55, 0.55, 1.6]) {
      g.s('chair', u, 1.2, 'n', 0.85, 0.1); g.s('chair', u, -1.2, 's', 0.85, 0.1)
      g.top(o, R.pick(['screen', 'desk', 'desk']), u, 0.4, 0.74, 0.55); g.top(o, 'desk', u, -0.4, 0.74, 0.5, Math.PI)
    }
    g.f('board', R.range(-2, 2), -4.6, 's', { room: [1, 1.2] })
    lowcab(g, R.range(-3, 3), 4.55, 'n')
    g.f('cabinet', 5.6, -4.5, 's')
    for (const [u, v] of [[-6.3, -4.3], [6.3, 4.3], [-6.3, 4.3], [4.6, -4.4]]) g.s('corner', u, v, 's', 0.75)
    g.s('stock', -5.6, R.range(-2, 2), 'e', 0.7); g.s('seat', 5.8, R.range(-2, 2), 'w', 0.7); g.s('side', -4.2, 4.4, 'n', 0.6)
  },
  boss(g) {
    const R = g.R, o = g.f('bossdesk', 2.6, -1.8, 's')
    g.top(o, 'screen', -0.3, 0.1, 0.78, 0.95, Math.PI); g.top(o, 'desk', -0.95, 0.1, 0.78, 0.8); g.top(o, 'desk', 0.45, 0.2, 0.78, 0.7); g.top(o, 'desk', 0.95, -0.1, 0.78, 0.8)
    g.s('chair', 2.6, -2.9, 's', 1); g.s('chair', 2.0, -0.7, 'n', 0.8); g.s('chair', 3.2, -0.7, 'n', 0.8)
    const sofa = g.f('sofa', -5.6, 0.4, 'e', { wall: true, room: [1.6, 2.4], pad: 0.3 }), c = g.by(sofa, 'coffee', 0, 1.25)
    g.dby(sofa, 'rug', 0, 1.3, 0, 0, 1)
    g.top(c, 'desk', -0.3, 0, 0.42, 0.7); g.top(c, 'desk', 0.3, 0, 0.42, 0.7)
    g.by(sofa, 'armchair', 1.75, 1.3, -Math.PI / 2)
    for (const s of g.row(['shelf', 'shelf'], 2.6, -4.6, 's')) fillShelf(g, s, 0.55)
    lowcab(g, 3.4, 4.5, 'n')
    g.s('side', 4.3, -1.8, 's', 0.9)
    for (const [u, v] of [[-6.3, -4.3], [6.3, -4.3], [-6.3, 4.3], [6.3, 4.3], [-3.2, -4.4]]) g.s('corner', u, v, 's', 0.75)
    g.s('stock', 0.2, 4.3, 'n', 0.7); g.s('stock', -0.6, 4.4, 'n', 0.5)
  },
  pantry(g) {
    const R = g.R
    const [k1, k2] = g.row(['counter', 'counter', 'fridge', 'vending'], -1, -4.6, 's', { room: [4, 3] })
    onCounter(g, k1, 'pantry', 0.7); onCounter(g, k2, 'pantry', 0.7)
    let i = g.by(k1, 'island', 1.5, 2.3); if (i.gone) i = g.f('island', -1.5, -1.6, 's')
    for (const a of [-0.9, 0, 0.9]) g.dby(i, 'pendant', a, 0, 3.2)
    for (const a of [-0.8, 0, 0.8]) g.top(i, 'pantry', a, 0, 0.92, 0.65)
    for (const [u, v] of [[-3.6, 2.2], [0.2, 2.7], [4.0, 1.6]]) {
      const a = u + R.range(-0.5, 0.5), b = v + R.range(-0.5, 0.5), t = g.f('round', a, b, 's')
      g.top(t, 'pantry', R.range(-0.2, 0.2), R.range(-0.2, 0.2), 0.74, 0.8)
      g.around('seat', a, b, 0.95, 0.95, 0.7)
    }
    g.s('corner', 3.8, -4.4, 's', 0.9); g.s('stock', 5.0, -4.4, 's', 0.8); g.s('stock', 6.0, -4.3, 's', 0.7)
    for (const [u, v] of [[-6.3, 4.3], [6.3, 4.3], [-6.4, -2.5], [6.4, -1.2]]) g.s('corner', u, v, 's', 0.75)
    g.s('stock', 5.8, 3.4, 'w', 0.6)
  },
  storage(g) {
    const R = g.R, way = R.pick(['e', 'w'])
    for (const u of [-4.2, -1.4, 1.4, 4.2]) for (const v of [-2.0, 2.0]) {
      if (R.chance(0.12)) { g.s('stock', u, v, 's', 1); g.s('stock', u + 0.7, v + 0.2, 's', 0.9); g.s('stock', u, v + 0.7, 's', 0.8); continue }
      shelfUnit(g, u, v, way, 0.6, 'shelf', { free: true })
    }
    for (const u of [-5.4, -2.8, 0, 2.8, 5.4]) { if (R.chance(0.7)) g.s('stock', u, R.pick([-4.3, 4.3]), 's', 0.9) }
    for (const u of [-2.8, 0, 2.8]) if (R.chance(0.6)) g.s('stock', u + R.pick([-0.75, 0.75]) * 0.6, R.range(-1, 1), 's', 0.7)
    g.s('stock', 0, 0, 's', 0.6); g.s('side', -6.2, 1.8, 'e', 0.8); g.s('print', 6.2, -1.8, 'w', 0.8)
    for (const [u, v] of [[-6.3, -4.3], [6.3, 4.3], [-6.3, 4.3], [6.3, -4.3]]) g.s('corner', u, v, 's', 0.6)
  },
  lounge(g) {
    g.d('pendant', -3.4, -2.2, 3.2); g.d('pendant', -4.4, -2.2, 3.2); g.d('pendant', -2.4, -2.2, 3.2)
    const R = g.R, o = g.f('reception', -3.4, -2.2, 's')
    g.top(o, 'screen', -0.7, 0, 1.02, 0.85, Math.PI); for (const a of [0.1, 0.7, 1.15]) g.top(o, 'desk', a, 0, 1.02, 0.65)
    g.s('chair', -3.8, -3.2, 's', 0.9); g.s('chair', -2.7, -3.2, 's', 0.6); g.s('side', -5.3, -3.0, 'e', 0.8)
    g.cluster('lounge', 'desk', 'seat', 3.4, 0.4)
    g.s('corner', 2.2, -1.7, 's', 0.8); g.s('corner', 5.1, -1.7, 's', 0.8); g.s('corner', 5.1, 2.5, 's', 0.8); g.s('stock', 2.1, 2.5, 'n', 0.7)
    lowcab(g, R.range(-5, -2), 4.4, 'n')
    g.s('side', 1.2, 3.8, 'n', 0.6); g.s('seat', -5.6, 1.4, 'e', 0.7); g.s('seat', -4.6, 1.6, 'e', 0.6)
    for (const [u, v] of [[-6.3, -4.3], [6.3, -4.3], [6.3, 4.3], [-6.3, 4.3], [0, -4.3]]) g.s('corner', u, v, 's', 0.7)
  },
  print(g) {
    const R = g.R
    g.row(R.chance(0.7) ? ['copier', 'copier'] : ['copier'], -3.4, -4.3, 's', { gap: 0.4 })
    for (const u of [-1.2, -0.2, 0.8]) g.s('print', u, -4.3, 's', 0.8)
    lowcab(g, 2.8, -4.5, 's'); g.row(['cabinet', 'cabinet'], 5, -4.5, 's')
    g.row(['rack', 'rack'], 6.3, 0.8, 'w')
    for (const v of [-0.6, 2.8]) {
      const x = R.range(-1.6, 0.4), o = g.f('meeting', x, v, 's')
      for (const u of [-1.7, -0.9, 0, 0.9, 1.7]) g.top(o, R.pick(['desk', 'desk', 'screen']), u, R.range(-0.4, 0.4), 0.74, 0.55, R.pick([0, Math.PI]))
      g.s('seat', x - 1.2, v + 1.05, 'n', 0.6); g.s('seat', x + 1.2, v + 1.05, 'n', 0.6); g.s('print', x + 2.7, v, 'w', 0.8); g.s('stock', x - 2.7, v + 0.2, 'e', 0.8); g.s('side', x, v + 0.55, 's', 0.5, 0.02)
    }
    g.s('print', 5.2, 2.9, 'w', 0.8); g.s('print', 5.2, 3.9, 'w', 0.6)
    for (const [u, v] of [[-6.3, -4.3], [6.3, 4.3], [-6.3, 4.3], [-6.3, 0]]) g.s('corner', u, v, 's', 0.7)
  },
  training(g) {
    const R = g.R, b = g.f('board', -6.4, R.range(-0.6, 0.6), 'e', { room: [3, 6] }) // ghế xếp hàng quay lên bảng
    for (const y of [2.4, 4.1, 5.8, 7.5]) for (const a of [-2.7, -0.9, 0.9, 2.7]) {
      if (R.chance(0.1)) continue
      g.sby(b, 'seat', a, y, Math.PI, 0.82, 0.1)
      if (R.chance(0.22)) g.sby(b, 'side', a + 0.68, y - 0.15, Math.PI, 0.8)
    }
    g.dby(b, 'projector', 0, 3.4, 3.2); g.f('cabinet', -6.4, 3.4, 'e')
    lowcab(g, 1, 4.5, 'n'); lowcab(g, 3.6, 4.5, 'n')
    const o = g.f('desk', 6.1, 0, 'w', { wall: true }); g.top(o, 'screen', 0, 0, 0.74, 0.9); g.top(o, 'desk', 0.55, 0, 0.74, 0.7); g.top(o, 'desk', -0.55, 0, 0.74, 0.7)
    g.s('stock', 5.9, 2.4, 'w', 0.8); g.s('stock', 5.9, -2.4, 'w', 0.8); g.s('print', 2, -4.3, 's', 0.7); g.s('corner', -1, -4.3, 's', 0.7)
    for (const [u, v] of [[-6.3, -4.3], [6.3, 4.3], [6.3, -4.3]]) g.s('corner', u, v, 's', 0.7)
  }
}

export const office = {
  id: 'office', name: 'Văn phòng', H: 3.2, cols: [14, 14, 14, 14], rows: [10, 10, 10], max: 171, pillar: true, start: 'lounge',
  // phòng giám đốc cạnh phòng họp, góc in và kho cạnh khu làm việc, pantry cạnh lễ tân
  pairs: [['boss', 'meeting', 3], ['print', 'work', 2], ['storage', 'print', 2], ['pantry', 'lounge', 3], ['training', 'meeting', 1], ['work', 'work', 1]],
  plan(R) { const k = R.shuffle(['work', 'work', 'work', 'training', 'meeting', 'boss', 'pantry', 'storage', 'lounge', 'print', R.pick(['meeting', 'training']), R.pick(['boss', 'storage', 'pantry'])]); return [k.slice(0, 4), k.slice(4, 8), k.slice(8)] },
  zones: {
    work: { name: 'Khu làm việc', slab: true, gen: Z.work }, meeting: { name: 'Phòng họp', wall: 'glass', gen: Z.meeting }, boss: { name: 'Phòng giám đốc', wall: 'wall', gen: Z.boss },
    pantry: { name: 'Pantry', gen: Z.pantry }, storage: { name: 'Kho hồ sơ', wall: 'wall', gen: Z.storage }, lounge: { name: 'Lễ tân', slab: true, gen: Z.lounge },
    print: { name: 'Góc in ấn', gen: Z.print }, training: { name: 'Phòng đào tạo', wall: 'glass', gen: Z.training }
  },
  hang: { '*': [['clockw', 2.2], ['frame', 1.75], ['frame', 1.75], ['acwall', 2.6]], boss: [['frame', 1.75], ['cert', 1.8]], storage: [['notice', 1.6]] },
  // [nội thất, nhãn đồ đặt lên, true nếu kê giữa phòng]
  groups: { work: [['talk', 'desk'], ['duo', 'desk', 'chair']], boss: [['round', 'desk', 'chair'], ['talk', 'desk']], lounge: [['lounge', 'desk'], ['talk', 'desk']], pantry: [['round', 'pantry', 'seat'], ['dining', 'pantry', 'seat']], print: [['low', 'desk'], ['books', 'shelf']], training: [['low', 'desk'], ['talk', 'desk']], meeting: [['talk', 'desk'], ['low', 'desk']], storage: [['low', 'desk']] },
  area: 46, more: { '*': [['bookcase', 'shelf'], ['cabinet'], ['planter'], ['armchair'], ['lowcab'], ['sqt', 'side', true]] },
  tags: tagList({
    screen: 'monitor6 laptop5', desk: 'mug5 lamp3 cactus3 phone3 tray3 binders3 tissue2 noodle2', pantry: 'kettle4 microwave3 mug4 noodle5 tissue2 cactus1',
    shelf: 'binders5 box4 tray2 reams4 crate3 gift2', chair: 'chair1', seat: 'stool4 chair2', side: 'drawer5 bin4 bag4 reams1 box2',
    corner: 'plant5 fan3 cooler3 umbrella3 ext4 bin2', stock: 'box6 crate4 reams4 gift3 stool1', print: 'printer4 shredder4 reams3 box2 bin2'
  })
}
