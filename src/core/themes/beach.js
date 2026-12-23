// Khu nghỉ dưỡng ven biển: bãi cát, bến thuyền, hồ bơi, quầy tre
import { tagList } from '../props.js'
export const beach = {
  id: 'beach', name: 'Bãi biển', H: 4.5, cols: [14, 14, 14, 14], rows: [10, 10, 10], start: 'lobby', fill: 1.1, dense: 2, aid: -0.4, max: 170,
  plan: R => [R.shuffle(['sand', 'boats', 'sand', R.pick(['sand', 'boats'])]), R.shuffle(['tiki', 'pool', 'lounge', R.pick(['lounge', 'tiki', 'pool'])]), R.shuffle(['cabana', 'lobby', 'palms', R.pick(['cabana', 'palms'])])],
  zones: {
    sand: { name: 'Bãi tắm', sky: true, gen(g, R) {
      for (const [u, v] of [[-4.6, -1.6], [-0.6, -2.2], [3.8, -1.4], [-2.8, 2.2], [1.6, 2.4], [5.2, 2.6]]) if (!R.chance(0.1)) { const a = u + R.range(-0.5, 0.5), b = v + R.range(-0.4, 0.4); g.f('umb', a, b, 's'); for (const s of [-0.85, 0.85]) if (R.chance(0.7)) g.f('lounger', a + s, b, g.fz > 0 ? 'n' : 's', { tag: 'sandt' }); else g.s('sandf', a + s, b, 's', 0.9) }
      if (R.chance(0.6)) g.f('tower', R.range(-3, 3), -3.8, 's'); g.mid('sandf', 9, 0.8); g.rim('sandf', 4, 0.8); for (let i = 0; i < 9; i++) g.d(R.pick(['starfish', 'pebble', 'footprint']), R.range(-6, 6), R.range(-4, 4))
    } },
    boats: { name: 'Bến thuyền', sky: true, gen(g, R) {
      for (const [u, v, d] of [[-4.6, -1.6, 's'], [-1.8, -1.8, 's'], [4.6, 2.2, 'e']]) g.f('boat', u, v, d, { tag: 'fish' }); for (const [u, v] of [[1.4, -2.4], [3.6, -1.4], [-3.4, 2.8], [0.4, 1.4]]) g.f('thungchai', u, v, 's', { tag: 'fish' })
      for (const [u, v] of [[-6, 3.6], [6, -3.4]]) g.f('rock', u, v, 's'); g.f('bigcrate', 2.4, 3.6, 's', { tag: 'fish' }); g.mid('fishf', 7, 0.75); g.rim('fishf', 6, 0.85); g.d('netting', -0.6, 3.2, 0, 's')
    } },
    tiki: { name: 'Quầy tre', sky: true, gen(g, R) {
      g.f('tikibar', -2.6, -2.4, 's', { tag: 'drinkb' }); for (const u of [-4, -3.2, -2.4, -1.6, -0.8]) g.s('seat', u, -1.1, 'n', 0.8); for (const [u, v] of [[2.8, -2.4], [4.8, 1.6], [0.6, 2.4], [-4.2, 2.6]]) { g.f('parasol', u, v, 's', { tag: 'drinkb' }); g.around('seat', u, v, 0.95, 0.95, 0.72) }
      g.rim('party', 7, 0.85); g.mid('party', 3, 0.6); g.d('stringlight', -2, 1, 2.8, 'e'); g.d('stringlight', 2.6, 0, 2.8, 'e')
    } },
    pool: { name: 'Hồ bơi', sky: true, gen(g, R) {
      g.d('pool', 0, 0, 0, 's', 0); g.c.pool = true; for (const [u, v] of [[-1.8, -0.6], [1.4, 0.9], [0.2, -1.2], [2.6, -0.8], [-2.8, 1.0]]) g.s('swim', u, v, R.pick(['s', 'e', 'w']), 0.85, 0.3)
      for (const u of [-5, -3.6, -2.2, 2.2, 3.6, 5]) { g.f('lounger', u, u < 0 ? -3.8 : 3.8, u < 0 ? 's' : 'n', { tag: 'sandt' }) } for (const u of [-4.3, 4.3]) g.f('umb', u, u < 0 ? -3.8 : 3.8, 's'); g.rim('pooly', 8, 0.85)
    } },
    lounge: { name: 'Sân nắng', sky: true, gen(g, R) {
      for (const [u, v] of [[-3.8, -2], [3.6, 2.2]]) { g.f('sofa', u, v, v < 0 ? 's' : 'n', { v: 0 }); const c = g.f('coffee', u, v + (v < 0 ? 1.4 : -1.4), 's'); g.top(c, 'drinkb', -0.25, 0, 0.42, 0.85); g.top(c, 'drinkb', 0.28, 0, 0.42, 0.7) }
      g.f('swing', 3.4, -3, 's', { tag: 'bed' }); g.f('swing', -4.2, 3.2, 'n', { tag: 'bed' }); for (const [u, v] of [[0, 0], [-1.4, 2.6], [1.2, -2.6]]) g.s('lazy', u, v, 's', 0.9, 0.3); g.f('palm', -6, -4, 's'); g.f('palm', 6, 4, 's'); g.rim('party', 7, 0.85); g.mid('party', 4, 0.6)
    } },
    cabana: { name: 'Chòi nghỉ', sky: true, gen(g, R) {
      for (const [u, v] of [[-4, -2.4], [0.4, -2.6], [4.6, -2.2], [-2.2, 2.6], [2.6, 2.4]]) if (!R.chance(0.08)) { g.f('cabana', u, v, v < 0 ? 's' : 'n', { tag: 'drinkb' }); if (R.chance(0.7)) g.s('party', u + 1.75, v, 's', 0.8) } g.rim('sandf', 5, 0.8); g.rim('party', 4, 0.8); g.mid('sandf', 3, 0.5)
    } },
    lobby: { name: 'Sảnh đón', sky: true, gen(g, R) {
      g.f('tikibar', 0, -3.0, 's', { tag: 'desk' }); g.f('fountain', 0, 1.6, 's'); for (const u of [-4.2, 4.2]) { g.f('bench', u, -0.6, u < 0 ? 'e' : 'w', { tag: 'bed' }); g.f('planter', u, 3.6, 'n'); g.f('palm', u * 1.4, -3.8, 's') }
      for (const u of [-2.6, 2.6]) g.s('bags', u, -1.6, 's', 0.9); g.mid('bags', 4, 0.6); g.rim('party', 6, 0.85)
    } },
    palms: { name: 'Rặng dừa', sky: true, gen(g, R) {
      for (const [u, v] of [[-5, -2.8], [-1.6, -3], [2.4, -2.4], [5.2, -3.2], [-3.4, 1.4], [0.6, 2.6], [4.2, 1.8]]) if (!R.chance(0.08)) { g.f('palm', u + R.range(-0.5, 0.5), v + R.range(-0.5, 0.5), 's'); if (R.chance(0.75)) g.s('cocos', u + 0.7, v + 0.4, 's', 0.9, 0.2) }
      g.f('swing', 1.2, 0.2, 'e', { tag: 'bed' }); g.f('rock', -5.6, 3.6, 's'); g.f('rock', 2.8, -4.1, 's'); g.mid('cocos', 4, 0.6); g.rim('party', 6, 0.8); for (let i = 0; i < 12; i++) g.d(R.pick(['grass', 'pebble', 'flowers']), R.range(-6.4, 6.4), R.range(-4.4, 4.4))
    } }
  },
  tags: tagList({
    sandf: 'castle4 pail4 bball4 float3 turtle3 icebox3 surf2 bag1', sandt: 'towel5 shell2 coco2 books1', fish: 'shell4 coco2 pail0 towel1 jar2'.replace(' pail0', ''), fishf: 'thung4 crate3 barrel2 turtle3 icebox3 pail3 surf3', drinkb: 'juice5 coco5 fruit2 pine3 towel1 vase2', seat: 'stool4 pstool3 wchair3',
    under: 'crate3 icebox3 box1', party: 'torch4 speaker3 plant3 icebox3 surf3 bin1', swim: 'float5 flam5 bball4', pooly: 'float3 bball2 flam2 icebox2 plant3 torch2 pail1 bin1', bed: 'pillow5 towel3', lazy: 'bean4 puff2', desk: 'phone3 vase3 shell2 coco2 cat1', bags: 'bag5 surf2 umbrella2 box1', cocos: 'crate2 thung3 turtle3 pail2 bball2 torch2'
  })
}
