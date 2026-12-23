// Nhà phố có vườn: phòng ngủ, phòng tắm, bếp, phòng khách, gara và sân sau
import { tagList } from '../props.js'
import { shelfUnit, lowcab } from './office.js'
const yard = (g, R) => {
  g.f('tree', -4.2, -2.6, 's'); if (R.chance(0.7)) g.f('swing', 3.8, -3.2, 's', { tag: 'soft' }); g.f('bbq', -0.4, -3.8, 's'); g.f('parasol', 1.2, 1.2, 's', { tag: 'dine' }); g.around('seat', 1.2, 1.2, 0.95, 0.95, 0.8)
  g.f('planter', -4.4, 2.6, 'e'); g.f('planter', -4.4, 4.4, 'e'); g.f('bench', 4.9, 1.8, 'w', { tag: 'soft' })
  for (let i = 0; i < 20; i++) g.d(R.pick(['grass', 'grass', 'flowers', 'pebble']), R.range(-6, 6), R.range(-5, 5))
  g.rim('garden', 8, 0.85); g.mid('garden', 4, 0.6); g.d('stringlight', 1, 0, 2.7, 'e')
}
export const home = {
  id: 'home', name: 'Nhà phố', H: 3.1, cols: [13, 14, 13, 13], rows: [9.5, 10, 11], start: 'living', shell: 'wall', fill: 1.05, dense: 1.9, max: 176,
  plan: R => { const a = [R.shuffle(['bed', 'bath', 'kid', R.pick(['bed', 'kid'])]), R.shuffle(['kitchen', 'living', 'study', R.pick(['living', 'study', 'kitchen'])]), R.shuffle(['yard', 'patio', 'garage', R.pick(['yard', 'patio'])])]; return R.chance(0.5) ? a : a.reverse() },
  zones: {
    bed: { name: 'Phòng ngủ', wall: 'wall', gen(g, R) {
      g.f('bed', -1.6, -3.5, 's'); for (const u of [-3.1, -0.1]) { g.f('sqt', u, -4.1, 's', { tag: 'night' }) } g.f('wardrobe', 3.6, -4.2, 's'); g.f('wardrobe', 5.3, -4.2, 's'); g.d('rug', -1.6, -0.8, 0, 's', 0); g.d('pendant', -1.6, -1, 3.1, 's', 2)
      lowcab(g, -3, 4.2, 'n', 'night'); g.f('armchair', 4.4, 2.2, 'w'); g.s('soft2', 1.4, -2.6, 's', 0.8); g.rim('bedf', 6, 0.85); g.mid('bedf', 3, 0.6); g.corners('corner', 0.7)
    } },
    kid: { name: 'Phòng trẻ em', wall: 'wall', gen(g, R) {
      g.f('bed', -4.2, -2.9, 'e', { v: 1 }); g.f('desk', 2.4, -4.1, 's'); const o = g.furn[g.furn.length - 1]; for (const a of [-0.55, 0, 0.55]) g.top(o, 'toys', a, 0, 0.74, 0.85); g.s('seat', 2.4, -3.2, 'n', 0.9)
      g.f('bookcase', 4.8, -4.4, 's', { tag: 'toys' }); g.f('bookcase', 5.9, 0.6, 'w', { tag: 'toys' }); g.d('rug', 0.8, 1, 0, 's', 2); g.d('pendant', 0.6, 0.6, 3.1, 's', 2)
      for (const [u, v] of [[-0.6, 0.4], [1.4, 1.6], [2.8, 0.2], [0.2, 2.6]]) g.s('toysf', u, v, 's', 0.85, 0.3); g.rim('toysf', 6, 0.8); g.corners('corner', 0.6)
    } },
    bath: { name: 'Phòng tắm', wall: 'wall', gen(g, R) {
      g.f('tub', -4.2, -4.0, 's', { tag: 'bath' }); g.f('tub', -1.4, -4.0, 's', { tag: 'bath' }); for (const u of [1.2, 2.5]) { g.f('sinkcab', u, -4.3, 's', { tag: 'bath' }); g.d('mirror', u, -g.hd + 0.12, 1.6, 's') }
      g.f('toilet', 5.6, -2.4, 'w'); g.f('toilet', 5.6, -0.8, 'w'); g.f('partition', 5.4, -1.6, 's'); for (const u of [-4.6, -3.8, -3.0]) g.f('washer', u, 4.2, 'n', { tag: 'bath' }); g.f('bench', 2.4, 4.0, 'n', { tag: 'bath' })
      const i = g.f('island', 0.2, 0.4, 's'); for (const a of [-0.8, 0, 0.8]) g.top(i, 'bath', a, 0, 0.92, 0.75); g.rim('bathf', 7, 0.85); g.mid('bathf', 4, 0.6); g.d('rug', -2.8, -2.4, 0, 's', 0)
    } },
    kitchen: { name: 'Nhà bếp', gen(g, R) {
      for (const u of [-4.2, -1.1]) { const o = g.f('counter', u, -4.6, 's'); for (const a of [-1.1, -0.4, 0.4, 1.1]) g.top(o, 'cook', a, 0, 0.92, 0.78) } g.f('fridge', 1.0, -4.5, 's'); g.d('hood', -1.1, -4.7, 2.0, 's')
      const i = g.f('island', -2.6, -1.6, 's'); for (const a of [-0.8, 0, 0.8]) g.top(i, 'cook', a, 0, 0.92, 0.75); for (const u of [-3.4, -2.6, -1.8]) { g.s('stool', u, -0.8, 'n', 0.7); g.d('pendant', u, -1.6, 3.1, 's', 0) }
      g.f('dtable', 3.4, 1.6, 's', { tag: 'dine' }); for (const a of [-0.55, 0.55]) { g.s('seat', 3.4 + a, 0.8, 's', 0.85); g.s('seat', 3.4 + a, 2.4, 'n', 0.85) } g.d('pendant', 3.4, 1.6, 3.1, 's', 2); lowcab(g, -3, 4.5, 'n', 'dine')
      g.rim('kitf', 6, 0.85); g.corners('corner', 0.7); g.mid('kitf', 2, 0.6)
    } },
    living: { name: 'Phòng khách', gen(g, R) {
      g.f('tvstand', 0, -4.6, 's', { tag: 'deco' }); g.f('sofa', 0, -0.9, 'n', { v: 0 }); g.f('armchair', -2.2, -2.4, 'e'); const c = g.f('coffee', 0, -2.5, 's'); g.top(c, 'dine', -0.28, 0, 0.42, 0.8); g.top(c, 'deco', 0.28, 0, 0.42, 0.7); g.d('rug', 0, -2.3, 0, 's', 1)
      g.f('bookcase', 6.6, -2.4, 'w', { tag: 'deco' }); g.f('bookcase', 6.6, -0.6, 'w', { tag: 'deco' }); lowcab(g, -4, 4.6, 'n', 'deco'); g.f('piano', 3.6, 4.5, 'n', { tag: 'deco' }); g.s('stool', 3.6, 3.6, 's', 0.9)
      g.f('round', -3.8, 1.8, 's'); const t = g.furn[g.furn.length - 1]; g.top(t, 'dine', 0.15, 0.1, 0.74, 0.9); g.around('seat', -3.8, 1.8, 0.95, 0.95, 0.75); g.d('pendant', -3.8, 1.8, 3.1, 's', 2)
      g.rim('livf', 6, 0.85); g.corners('corner', 0.8); g.mid('livf', 3, 0.6)
    } },
    study: { name: 'Phòng làm việc', wall: 'glass', gen(g, R) {
      const o = g.f('bossdesk', -2, -2.6, 's'); g.top(o, 'screen', -0.3, 0.05, 0.78, 0.95, Math.PI); for (const a of [-0.9, 0.4, 0.9]) g.top(o, 'deco', a, 0.1, 0.78, 0.75); g.s('ochair', -2, -3.6, 's', 1); g.s('ochair', -2.6, -1.5, 'n', 0.7)
      for (const u of [1.6, 3.4, 5.2]) g.f('bookcase', u, -4.7, 's', { tag: 'deco' }); g.f('sofa', 4.6, 1.2, 'w', { v: 2 }); shelfUnit(g, -5.8, 3.0, 'e', 0.55, 'deco'); g.d('rug', 1.6, 0.6, 0, 's', 1)
      const d = g.f('desk', 0, 4.3, 'n'); g.top(d, 'screen', 0, 0, 0.74, 0.9); g.top(d, 'deco', 0.55, 0, 0.74, 0.7); g.s('ochair', 0, 3.4, 's', 0.8); g.rim('livf', 5, 0.8); g.corners('corner', 0.7); g.mid('livf', 2, 0.6)
    } },
    garage: { name: 'Gara', wall: 'wall', gen(g, R) {
      g.f('van', -3.0, 0, 's', { v: 1 }); g.f('bike', 0.2, 2.6, 's'); g.f('bike', 1.3, 2.6, 's'); for (const u of [1.0, 3.2]) g.f('workbench', u, -5.0, 's', { tag: 'bench' }); shelfUnit(g, 5.9, -1.4, 'w', 0.6, 'garshelf'); shelfUnit(g, 5.9, 1.2, 'w', 0.6, 'garshelf')
      g.rim('gar', 8, 0.85); g.mid('gar', 4, 0.6); g.corners('gar', 0.7)
    } },
    yard: { name: 'Vườn sau', sky: true, gen: yard },
    patio: { name: 'Sân trước', sky: true, gen(g, R) {
      g.f('fountain', 0, 0, 's'); for (const [u, v] of [[-4, -3], [4, -3], [-4, 3.2], [4, 3.2]]) { if (R.chance(0.5)) g.f('tree', u, v, 's'); else { g.f('planter', u, v, 's') } } g.f('bench', -4.6, 0, 'e', { tag: 'soft' }); g.f('bench', 4.6, 0, 'w', { tag: 'soft' })
      for (let i = 0; i < 14; i++) g.d(R.pick(['grass', 'flowers', 'pebble']), R.range(-6.4, 6.4), R.pick([-1, 1]) * R.range(3.4, 5)); g.rim('garden', 8, 0.85); g.mid('garden', 4, 0.6)
    } }
  },
  hang: { '*': [['frame', 1.75], ['frame', 1.75], ['clockw', 2.2], ['shelfdeco', 1.8]], bath: [['frame', 1.8]], garage: [['notice', 1.7], ['hose', 1.4]], kitchen: [['shelfdeco', 1.8], ['clockw', 2.2]] },
  // [nội thất, nhãn đồ đặt lên, true nếu kê giữa phòng]
  area: 24, more: {
    living: [['bookcase', 'deco'], ['armchair'], ['sqt', 'deco'], ['bench', 'soft'], ['dtable', 'dine', true], ['tvstand', 'deco'], ['coffee', '', true]], bed: [['tvstand', 'night'], ['bookcase', 'deco'], ['bench', 'soft'], ['sqt', 'night'], ['wardrobe'], ['armchair']],
    kid: [['bookcase', 'toys'], ['sdesk', 'toys'], ['bench', 'soft'], ['lowt', 'toys', true], ['lowt', 'toys', true]], bath: [['washer', 'bath'], ['sinkcab', 'bath'], ['bench', 'bath'], ['bookcase', 'bath']], kitchen: [['bookcase', 'cook'], ['dtable', 'dine', true], ['sqt', 'cook'], ['bench', 'dine']],
    study: [['bookcase', 'deco'], ['armchair'], ['sqt', 'deco'], ['dtable', 'deco', true]], garage: [['workbench', 'bench'], ['pallet', 'gar', true], ['bigcrate', 'gar'], ['bookcase', 'garshelf']]
  },
  tags: tagList({
    bed: 'pillow7 teddy2 books1', night: 'lamp4 clock4 books3 vase2 radio2', bedf: 'laundry4 puff3 bag3 teddy2 fan2 bin1', soft: 'pillow4 books2 duck1', soft2: 'puff2 laundry2', toys: 'books3 piggy3 globe3 duck3 clock2 abacus3 radio2', toysf: 'teddy6 ball4 puff2 bag3 drum2 bball2',
    bath: 'shamp6 duck5 tp4 towel4 soap3 tissue1', bathf: 'laundry5 mop3 bin3 stool2 pail2', cook: 'ricec4 pot5 toast3 kettle3 microwave2 bread2 juice1', dine: 'teapot3 fruit2 mug4 vase3 cake1 pot2 tissue2', stool: 'stool1', seat: 'wchair6 stool1', kitf: 'bin3 rice3 water3 gas3 basket2 crate2 stool1', deco: 'books4 vase4 radio3 bowl4 cat3 piggy2 lamp2 cactus2', livf: 'puff4 vac3 guitar3 umbrella2 bag2 speaker2 teddy1',
    screen: 'monitor3 laptop3', ochair: 'chair1', corner: 'plant6 fan3 umbrella2 bin1', garden: 'gnome5 can4 plant3 cuc3 pail1 ball2', bench: 'tool5 drill4 paint2 radio2 helmet2', garshelf: 'paint4 tool3 box4 jerry3 helmet2', gar: 'tires4 jerry3 paint3 box3 dolly2 gas2 ball2 cone1'
  })
}
