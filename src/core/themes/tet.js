// Chợ Tết: ngoài trời lúc chập tối, sạp hàng, đường hoa, sân khấu múa lân
import { tagList } from '../props.js'
const stalls = (g, R, tag, floor) => {
  for (const [u, v, d] of [[-2.6, -3.1, 's'], [2.0, -3.2, 's'], [-2.2, 3.1, 'n'], [2.4, 3.0, 'n']]) if (!R.chance(0.1)) { g.f('stall', u + R.range(-0.4, 0.4), v, d, { tag }); const k = v < 0 ? 1 : -1; if (R.chance(0.75)) g.s(floor, u - 1.9, v + k * 0.5, d, 0.85); if (R.chance(0.6)) g.s('seat', u + R.range(-0.8, 0.8), v - k * 1.05, d, 0.7) }
  g.mid(floor, 2, 0.5); g.corners(floor, 0.6)
}
export const tet = {
  id: 'tet', edge: 'facade', name: 'Chợ Tết', H: 4.5, cols: [10, 10, 10, 10, 10], rows: [10, 9, 10], start: 'gate', fill: 0.82, max: 185,
  plan: R => { const k = R.shuffle(['flower', 'flower', 'food', 'food', 'gifts', 'gifts', 'stage', 'gate', 'games', 'altar', 'park', 'fruit', 'games', 'fruit', R.pick(['flower', 'food', 'gifts'])]); return [k.slice(0, 5), k.slice(5, 10), k.slice(10)] },
  zones: {
    flower: { name: 'Đường hoa', sky: true, gen(g, R) {
      for (const u of [-3.0, 0.2, 3.2]) if (!R.chance(0.12)) g.f('steps', u, -2.6, 's', { tag: 'pots' })
      for (let i = 0; i < 6; i++) { g.s('trees', -3.8 + i * 1.5, 1.4, 's', 0.8, 0.15); g.s('trees', -3.8 + i * 1.5, 3.6, 'n', 0.75, 0.15) }
      g.d('garland', 0, 0, 3.4, 's'); for (let i = 0; i < 9; i++) g.d('petals', R.range(-4.4, 4.4), R.range(-4, 4), 0, 's')
    } },
    food: { name: 'Góc ẩm thực', sky: true, gen(g, R) {
      g.f('stall', -2.4, -3.4, 's', { tag: 'food' }); g.f('stall', 1.6, -3.4, 's', { tag: 'food' }); g.s('cook', 3.7, -3.4, 's', 0.95); g.s('cook', 3.8, -2.4, 's', 0.6)
      for (const [u, v] of [[-3, -0.6], [-0.4, -0.4], [2.4, -0.3], [-2.6, 2.4], [0.4, 2.6], [3.2, 2.4]]) if (!R.chance(0.1)) { g.f('lowt', u, v, 's', { tag: 'food' }); g.around('seat', u, v, 0.72, 0.72, 0.78) }
      g.d('garland', 0, 1, 3.3, 's'); g.corners('goods', 0.6)
    } },
    gifts: { name: 'Gian quà Tết', sky: true, gen(g, R) { stalls(g, R, 'gift', 'goods'); g.d('garland', 0, 0, 3.4, R.pick(['s', 'e'])) } },
    fruit: { name: 'Sạp trái cây', sky: true, gen(g, R) { stalls(g, R, 'fruit', 'goods'); g.f('cyclo', 0.2, 0, 'e', { tag: 'fruit' }); g.d('garland', 0, 0, 3.4, 's') } },
    stage: { name: 'Sân khấu múa lân', sky: true, gen(g, R) {
      g.f('stage', 0, -2.4, 's', { tag: 'show' }); g.d('backdrop', 0, -4.2, 0.4, 's')
      for (let i = 0; i < 6; i++) { g.s('seat', -3 + i * 1.2, 1.2, 'n', 0.75, 0.1); g.s('seat', -2.6 + i * 1.2, 2.2, 'n', 0.7, 0.1); g.s('seat', -3 + i * 1.2, 3.2, 'n', 0.5, 0.1) }
      for (const u of [-3.4, 3.4]) { g.s('show', u, -0.6, 's', 0.9); g.s('trees', u, -3.6, 's', 0.9) } g.corners('goods', 0.5)
    } },
    gate: { name: 'Cổng chào', sky: true, gen(g, R) {
      g.f('gate', 0, 0.4, 's'); for (const u of [-3.4, 3.4]) { g.s('trees', u, 0.4, 's', 0.95); g.s('trees', u * 1.2, -1.2, 's', 0.8); g.s('trees', u * 1.2, 1.9, 's', 0.8) }
      g.f('steps', -2.9, -3.8, 's', { tag: 'pots' }); g.f('steps', 2.9, -3.8, 's', { tag: 'pots' }); g.mid('show', 3, 0.6); g.corners('goods', 0.6); g.d('redcarpet', 0, 0.4, 0, 's')
    } },
    games: { name: 'Trò chơi dân gian', sky: true, gen(g, R) {
      g.f('stall', -2.8, -3.2, 's', { tag: 'gift' }); g.f('stall', 2.6, 3.0, 'n', { tag: 'gift' })
      for (const [u, v] of [[-1, 0.6], [2.2, -0.8], [-3, 2]]) { g.f('lowt', u, v, 's', { tag: 'food' }); g.around('seat', u, v, 0.72, 0.72, 0.7) }
      g.mid('show', 4, 0.7); g.corners('show', 0.6); g.d('garland', 0, 0, 3.4, 'e')
    } },
    altar: { name: 'Góc thờ cúng', sky: true, gen(g, R) {
      g.f('altar', -1.2, -3.8, 's', { tag: 'altar' }); g.f('altar', 1.2, -3.8, 's', { tag: 'altar' }); g.f('tree', 3.4, 1.8, 's', { v: 1 }); g.f('bench', -3.8, 1.6, 'e', { tag: 'gift' })
      for (const u of [-3.2, 3.2]) g.s('trees', u, -3.6, 's', 0.95); for (const [u, v] of [[-1.6, 0.2], [1.6, 0], [0, 2.4]]) g.s('altarf', u, v, 's', 0.8)
      g.d('redcarpet', 0, -1.6, 0, 's'); g.mid('goods', 3, 0.6); g.corners('trees', 0.6); g.d('garland', 0, -0.6, 3.4, 's')
    } },
    park: { name: 'Bãi xe', sky: true, gen(g, R) {
      for (let i = 0; i < 7; i++) if (!R.chance(0.12)) g.f('bike', -3.8 + i * 1.15, -2.9, 's')
      for (let i = 0; i < 5; i++) if (!R.chance(0.2)) g.f('bike', -3.4 + i * 1.2, 0.6, R.pick(['s', 'n']))
      g.f('cyclo', 3.6, 1.6, 's', { tag: 'fruit' }); g.f('cyclo', 1.4, 3.6, 'e', { tag: 'gift' }); g.rim('goods', 6, 0.8); g.mid('goods', 3, 0.6)
    } }
  },
  tags: tagList({
    trees: 'mai6 quat5 cuc3', pots: 'cuc6 nonla2 vase3 redl2 jar1', food: 'chung5 fruit3 jar4 teapot3 mug2 noodle2', gift: 'jar4 redl4 piggy4 gift3 nonla3 chung2 cat2', fruit: 'melon6 fruit4 pine4 coco3 banana4', altar: 'incense5 fruit4 chung2 vase3 redl2', altarf: 'incense3 cuc4 drum1 thung1',
    seat: 'pstool7 stool2', goods: 'thung5 crate3 box2 rice3 basket2 cuc3 bcook1', under: 'thung3 box4 crate4 rice2', cook: 'bcook5 gas3 barrel1', show: 'drum5 lion5 gift3 speaker3 cuc2'
  })
}
