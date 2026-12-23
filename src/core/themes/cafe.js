// Quán cà phê sân vườn: ba phòng trong nhà, sảnh giữa, vườn ngoài trời
import { tagList } from '../props.js'

const tables = (g, R, list, p = 0.75) => { for (const [u, v] of list) { const k = R.pick(['round', 'sqt']), a = u + R.range(-0.3, 0.3), b = v + R.range(-0.3, 0.3), o = g.f(k, a, b, 's', { tag: 'table' }); if (k === 'round') { g.top(o, 'table', 0.2, 0.1, 0.74, 0.8); g.top(o, 'table', -0.22, -0.12, 0.74, 0.6) } g.around('seat', a, b, 0.92, 0.92, p); if (R.chance(0.7)) g.d('pendant', a, b, 3.4, 's', 1) } }
const garden = (g, R) => {
  for (const [u, v] of [[-4.6, -2.6], [4.4, 2.4]]) g.f('tree', u + R.range(-0.6, 0.6), v + R.range(-0.6, 0.6), 's')
  for (const [u, v] of [[-1.4, -2.2], [2.6, -2.0], [-3.2, 2.0], [0.6, 2.4]]) if (!R.chance(0.12)) { const a = u + R.range(-0.4, 0.4), b = v + R.range(-0.3, 0.3); g.f('parasol', a, b, 's', { tag: 'table' }); g.around('seat', a, b, 0.95, 0.95, 0.72) }
  if (R.chance(0.6)) g.f('swing', 5.4, -3.2, 'w', { tag: 'soft' })
  g.f('bench', -5.8, 1.4, 'e', { tag: 'table' })
  for (let i = 0; i < 3; i++) g.d('stringlight', -4 + i * 4, 0, 2.7, 'e')
  for (let i = 0; i < 16; i++) g.d(R.pick(['grass', 'grass', 'flowers', 'pebble']), R.range(-6.4, 6.4), R.range(-4.4, 4.4))
  g.rim('garden', 9, 0.85); g.mid('garden', 3, 0.6)
}
export const cafe = {
  id: 'cafe', name: 'Cà phê sân vườn', H: 3.4, cols: [14, 14, 14, 14], rows: [10, 10, 10], start: 'terrace', shell: 'glass', fill: 0.8, aid: 0.15, max: 178,
  plan: R => { const a = [R.shuffle(['roast', 'bar', 'read', R.pick(['read', 'hall'])]), R.shuffle(['hall', 'music', 'hall', R.pick(['bar', 'read'])]), R.shuffle(['garden', 'terrace', 'garden', R.pick(['garden', 'terrace'])])]; return R.chance(0.5) ? a : a.reverse() },
  zones: {
    hall: { name: 'Phòng khách', gen(g, R) {
      tables(g, R, [[-4.2, -2.4], [0, -2.6], [4.2, -2.3], [-3.9, 2.4], [0.3, 2.3]])
      g.f('booth', 5.9, 1.4, 'w', { tag: 'soft' }); g.f('booth', 5.9, 3.1, 'w', { tag: 'soft' }); g.d('rug', 0, 0, 0, 's')
      g.rim('corner', 4, 0.8); g.corners('corner', 0.8)
    } },
    music: { name: 'Góc nhạc acoustic', gen(g, R) {
      g.f('piano', -4.6, -3.9, 's', { tag: 'table' }); g.d('rug', -2.2, -2.6, 0, 's', 2)
      for (const u of [-3.0, -1.8, -0.6]) g.s('music', u, -3.4 + R.range(-0.3, 0.3), 's', 0.95)
      for (const [u, v] of [[-3.6, 0.6], [-1.4, 1.2], [0.9, 0.2], [2.8, -1.8], [-2.6, 2.8], [1.2, 2.9]]) g.s('lazy', u, v, 'n', 0.85, 0.2)
      tables(g, R, [[4.6, 2.6], [4.8, -0.6]]); g.f('sofa', 2.2, -4.3, 's', { tag: 'soft' })
      g.rim('music', 2, 0.6); g.corners('corner', 0.8)
    } },
    bar: { name: 'Quầy pha chế', gen(g, R) {
      for (const u of [-3.6, 0]) g.f('bar', u, -1.4, 's', { tag: 'bar' })
      for (const u of [-4.4, -1.4]) { const o = g.f('counter', u, -4.6, 's'); for (const a of [-1.1, -0.4, 0.4, 1.1]) g.top(o, 'machine', a, 0, 0.92, 0.75) }
      g.f('showcase', 2.9, -1.4, 's', { tag: 'cake' }); g.f('fridge', 1.2, -4.5, 's'); for (const u of [-4.6, -3.4, -2.2, -1, 0.2, 1.2]) { g.s('seat', u, -0.4, 'n', 0.6); g.d('pendant', u, -1.4, 3.4, 's', 0) }
      tables(g, R, [[-3.8, 2.6], [0.2, 2.8], [4.4, 2.2]]); g.s('board', 4.6, -0.6, 's', 0.9); g.rim('corner', 3, 0.8); g.corners('corner', 0.7)
    } },
    read: { name: 'Góc đọc sách', wall: 'glass', gen(g, R) {
      for (const u of [-5.4, -3.7, -2.0]) g.f('bookcase', u, -4.7, 's', { tag: 'book' })
      for (const u of [1.6, 3.4]) for (const v of [-3.0, -0.4]) if (!R.chance(0.15)) g.f('bookcase', u, v, R.pick(['e', 'w']), { tag: 'book' })
      g.f('sofa', -4.6, 0.6, 'e', { tag: 'soft' }); const c = g.f('coffee', -3.1, 0.6, 'e'); g.top(c, 'table', -0.25, 0, 0.42, 0.8); g.top(c, 'table', 0.28, 0, 0.42, 0.7)
      for (const [u, v] of [[-1.6, 1.9], [-0.2, -1.8], [-2.6, 3.3], [5.4, 1.6], [2.6, 2.8]]) g.s('lazy', u, v, 'n', 0.85, 0.2)
      tables(g, R, [[4.6, 3.4]]); g.d('rug', -2.6, 0.8, 0, 's', 1); g.rim('corner', 4, 0.8); g.corners('corner', 0.7)
    } },
    roast: { name: 'Phòng rang', wall: 'wall', gen(g, R) {
      g.f('roaster', -3.6, -3.4, 's', { v: 0 }); g.f('roaster', -1.4, -3.4, 's', { v: 1 })
      for (const u of [2.4, 4.6]) { const o = g.f('shelf', u, -4.6, 's'); for (const y of [0.12, 0.76, 1.4]) for (const a of [-0.6, 0, 0.6]) g.top(o, 'machine', a, 0.02, y, 0.55) }
      for (const [u, v] of [[-4.4, 1.6], [-1.6, 1.8], [1.4, 1.4]]) g.f('pallet', u, v, R.pick(['s', 'e']), { tag: 'sack' })
      const i = g.f('island', 4.2, 0.6, 'e'); for (const a of [-0.8, 0, 0.8]) g.top(i, 'machine', a, 0, 0.92, 0.75)
      g.rim('sack', 6, 0.85); g.mid('sack', 3, 0.6); g.corners('corner', 0.7)
    } },
    garden: { name: 'Sân vườn', sky: true, gen: garden },
    terrace: { name: 'Hiên trước', sky: true, gen(g, R) {
      g.f('fountain', R.range(-1, 1), 0, 's')
      for (const [u, v] of [[-4.6, -2.4], [4.6, -2.4], [-4.4, 2.4], [4.4, 2.6]]) { g.f('parasol', u, v, 's', { tag: 'table' }); g.around('seat', u, v, 0.95, 0.95, 0.75) }
      for (const u of [-3.4, 3.4]) g.f('planter', u, 4.3, 'n')
      for (let i = 0; i < 10; i++) g.d(R.pick(['grass', 'flowers', 'pebble']), R.range(-6.4, 6.4), R.pick([-1, 1]) * R.range(3.4, 4.5))
      g.s('board', 2.4, -3.6, 's', 0.9); g.s('board', -2.4, 3.4, 's', 0.7); g.rim('garden', 7, 0.8)
    } }
  },
  hang: { '*': [['frame', 1.8], ['clockw', 2.3], ['shelfdeco', 1.9]], roast: [['notice', 1.7], ['frame', 1.8]] },
  // [nội thất, nhãn đồ đặt lên, true nếu kê giữa phòng]
  area: 28, more: { '*': [['sqt', 'table', true], ['sqt', 'table', true], ['booth', 'table'], ['bookcase', 'book'], ['planter'], ['armchair']] },
  tags: tagList({
    table: 'mug5 boba5 cake3 crois3 vase3 teapot3 books2 laptop3', bar: 'boba5 cake2 till2 vase2 cat3 mug4 tissue2', machine: 'espresso4 grinder4 mug3 kettle2 jar3', cake: 'cake6 crois4 cat2', book: 'books7 vase2 cactus3 cat2 gift1 lamp2',
    seat: 'wchair6 stool4', lazy: 'bean7 puff3', soft: 'pillow3 books2 cat1', music: 'guitar5 speaker3 stool2', sack: 'sack7 box2 dolly2 barrel1', board: 'menu1', corner: 'plant5 menu2 umbrella3 ext2 lampf0 bin2 fan2'.replace(' lampf0', ''), garden: 'plant5 can4 cuc3 gnome2 menu1 crate1'
  })
}
