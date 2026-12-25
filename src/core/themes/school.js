// Trường học: hành lang dài ở giữa, hai dãy phòng hai bên
import { tagList } from '../props.js'
import { lowcab, onCounter } from './office.js'
const PI = Math.PI
const klass = (g, R) => {
  const b = g.anchor(3.7, 0.12, 0, -5, 's', { room: [4.4, 8], solid: true }), o = g.by(b, 'desk', 1, 1.75); g // cả lớp bày theo bức tường treo bảng.top(o, 'teacher', -0.5, 0, 0.74, 0.9); g.top(o, 'teacher', 0.1, 0.05, 0.74, 0.7); g.top(o, 'teacher', 0.6, 0, 0.74, 0.7); g.sby(o, 'sseat', 0, -0.7, 0, 0.8)
  g.dby(b, 'bboard', 0, -0.03, 1.75); g.dby(b, 'projector', 0, 4, 3.3)
  for (const u of [-3.4, -1.15, 1.15, 3.4]) for (const v of [3.7, 5.3, 6.9, 8.4]) { if (R.chance(0.08)) continue; const d = g.by(b, 'sdesk', u, v, PI, { tag: 'pupil' }); g.sby(d, 'sseat', 0, -0.62, 0, 0.85, 0.08); if (R.chance(0.35)) g.sby(d, 'bags', 0.4, -0.05, 0, 0.8, 0.02) }
  g.rim('corner', 3, 0.8); g.corners('corner', 0.7)
}
export const school = {
  id: 'school', aid: 0.3, name: 'Trường học', H: 3.4, cols: [10.5, 10.5, 10.5, 10.5, 10.5], rows: [11, 6, 11], start: 'hall', fill: 0.8, max: 189, shape: 'hall',
  plan: R => { const a = R.shuffle(['klass', 'klass', 'lab', 'art', R.pick(['klass', 'lib', 'art'])]), b = R.pick([['gym', 'gym', 'lib', 'food', 'klass'], ['lib', 'food', 'art', 'gym', 'gym'], ['gym', 'gym', 'food', 'lib', 'lab']]), h = ['hall', 'hall', 'hall', 'hall', 'hall']; return R.chance(0.5) ? [a, h, b] : [b, h, a] },
  zones: {
    hall: { name: 'Hành lang', flow: true, gen(g, R) {
      for (const u of [-3.2, 0, 3.2]) { if (R.chance(0.45)) { const s = R.pick([-1, 1]); g.f('lockers', u, s * 2.7, s < 0 ? 's' : 'n', { max: 4 }) } }
      if (R.chance(0.7)) g.f('bench', R.range(-3, 3), 2.6, 'n', { tag: 'pupil' })
      g.rim('hall', 5, 0.8, 0.45); g.mid('ballz', 1, 0.4)
    } },
    klass: { name: 'Lớp học', wall: 'wall', gen: klass },
    lab: { name: 'Phòng thí nghiệm', wall: 'wall', gen(g, R) {
      const b = g.anchor(3.7, 0.12, 0, -5, 's', { room: [4, 8], solid: true }); g.dby(b, 'bboard', 0, -0.03, 1.75)
      for (const u of [-2, 2]) for (const v of [2.6, 5.1, 7.6]) if (!R.chance(0.08)) { const t = g.by(b, 'labtable', u, v, 0, { tag: 'lab' }); g.sby(t, 'stool', -0.6, 0.8, PI, 0.75); g.sby(t, 'stool', 0.6, 0.8, PI, 0.75) }
      g.row(['bookcase', 'bookcase'], 4.9, -2, 'w', { tag: 'lab' }); g.s('bones', -4.4, -4.4, 's', 0.95); g.s('bones', 4.4, 3.6, 'w', 0.8); g.s('bones', 3.6, -4.6, 's', 0.7)
      g.rim('corner', 3, 0.8); lowcab(g, -2, 5.0, 'n', 'lab')
    } },
    art: { name: 'Phòng mỹ thuật', wall: 'wall', gen(g, R) {
      for (const [u, v] of [[-3, -2.4], [-0.8, -3], [1.6, -2.4], [3.4, -0.4], [-3.4, 0.6], [2.2, 2], [-0.4, 2.6], [-2.8, 3.2]]) { g.s('easel', u, v, R.pick(['s', 'e', 'w']), 0.85, 0.2); if (R.chance(0.7)) g.s('stool', u + 0.3, v + 0.95, 'n', 0.7) }
      g.f('longt', 0, 0, 's', { tag: 'art' }); g.row(['bookcase', 'bookcase'], -0.7, -5.2, 's', { tag: 'art' }); lowcab(g, 3, 5.0, 'n', 'art'); g.d('paintsplat', 0.6, 1, 0); g.d('paintsplat', -2, -1, 0)
      g.rim('paint', 4, 0.8); g.corners('corner', 0.7)
    } },
    lib: { name: 'Thư viện', wall: 'glass', gen(g, R) {
      const way = R.pick(['e', 'w']); for (const u of [-3.6, -1.8, 0, 1.8]) for (const v of [-3.4, -1.4]) if (!R.chance(0.1)) g.f('bookcase', u, v, way, { tag: 'book', free: true })
      for (const u of [-2.6, 1.6]) { g.f('longt', u, 2.2, 's', { tag: 'book' }); for (const a of [-0.7, 0.1, 0.8]) { g.s('sseat', u + a, 1.4, 's', 0.7); g.s('sseat', u + a, 3.0, 'n', 0.7) } }
      g.row(['bookcase', 'bookcase'], 4.8, 1, 'w', { tag: 'book' }); g.s('lazy', -4.2, 4.2, 'n', 0.8); g.s('lazy', 3.6, 4.2, 'n', 0.8); g.rim('corner', 3, 0.7)
    } },
    gym: { name: 'Nhà thể chất', wall: 'wall', merge: true, gen(g, R) {
      const h = g.f('hoop', 0, -4.6, 's', { room: [2.4, 4] }); g.dby(h, 'courtline', 0, 3, 0); g.row(['bleacher', 'bleacher'], 0, 4.6, 'n', { tag: 'sport' }); g.f('vault', R.range(-3, 3), 0.4, R.pick(['s', 'e']))
      for (const [u, v] of [[-3.6, -3], [3.4, -3.2], [-2, -1.4], [2.4, 1.8], [-3.4, 2.2], [0.6, -1]]) g.s('ballz', u, v, 's', 0.85, 0.3)
      g.rim('sport2', 6, 0.8)
    } },
    food: { name: 'Căng tin', wall: 'glass', gen(g, R) {
      for (const k of g.row(['counter', 'counter', 'fridge'], 0, -4.9, 's', { tag: 'x' }).slice(0, 2)) onCounter(g, k, 'canteen')
      for (const v of [-1.6, 0.9, 3.4]) for (const u of [-2.4, 1.6]) if (!R.chance(0.08)) { const t = g.f('longt', u, v, 's', { tag: 'canteen', rigid: true }); g.by(t, 'lbench', 0, -0.68); g.by(t, 'lbench', 0, 0.68) }
      g.f('vending', 4.7, -1, 'w'); g.rim('corner', 4, 0.8); g.corners('corner', 0.6)
    } }
  },
  hang: { '*': [['clockw', 2.3], ['frame', 1.75], ['pennants', 2.6], ['notice', 1.7]], gym: [['pennants', 2.7], ['clockw', 2.6]], art: [['frame', 1.75]], klass: [['notice', 1.7], ['frame', 1.75], ['pennants', 2.7]] },
  // [nội thất, nhãn đồ đặt lên, true nếu kê giữa phòng]
  groups: { art: [['low', 'art'], ['play', 'art', 'stool']], lib: [['books', 'book'], ['round', 'book', 'sseat'], ['talk', 'book']], lab: [['low', 'lab']] },
  area: 32, more: { hall: [['lockers'], ['lbench'], ['bookcase', 'book']], gym: [['vault', '', true], ['lbench'], ['bleacher', 'sport']], '*': [['lowcab'], ['bookcase', 'book'], ['sdesk', 'pupil'], ['lbench']] },
  tags: tagList({
    pupil: 'books5 pens5 lunch4 abacus3 globe1', teacher: 'globe4 books3 pens3 clock3 laptop2 mug2', lab: 'micro5 beaker6 globe2 books2 jar2', art: 'pens5 vase3 jar3 lamp2 books2', book: 'books8 globe2 cup2 cactus2 clock2', canteen: 'lunch5 noodle4 milk3 crois2 tray2 juice3', sport: 'cup4 lunch2 towel3 speaker0'.replace(' speaker0', ''),
    sseat: 'schair8 stool1', stool: 'stool1', bags: 'bag5 box1 bin1', bones: 'bones1', easel: 'easel1', lazy: 'bean3 puff2', ballz: 'ball6 cone4 bag2', sport2: 'ball5 cone4 bag3 speaker2 drum2 box2', paint: 'paint5 bin2 stool2 box2', hall: 'bag5 bin4 plant4 ext4 umbrella3 schair2 cooler2', corner: 'plant4 bin4 fan4 ext3 box2 bag2'
  })
}
