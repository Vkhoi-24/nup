// Siêu thị mini: trần cao, kệ hàng hai mặt ở giữa, quầy lạnh và kho phía sau, thu ngân phía trước
import { tagList } from '../props.js'
import { shelfUnit, onCounter } from './office.js'

const aisle = tag => (g, R) => {
  const three = R.chance(0.5), us = three ? [-4.6, 0, 4.6] : [-5.2, -1.75, 1.75, 5.2]
  for (const u of us) {
    for (const v of [-2.35, 2.35]) if (!R.chance(0.08)) g.f('gondola', u, v, 'e', { tag })
    for (const s of [-1, 1]) if (R.chance(0.7)) g.s('stack', u, s * 4.35, s > 0 ? 's' : 'n', 0.9)
    if (R.chance(0.5)) g.s('floor', u + R.pick([-0.9, 0.9]), R.range(-0.6, 0.6), 'e', 0.8)
  }
  for (const u of [-3.4, 0, 3.4]) g.d('aislesign', u + (three ? -1 : 0), 0, 3.0, 's', { dry: 0, snack: 1, drink: 2 }[tag])
  g.mid('floor', 3, 0.6); g.rim('floor', 2, 0.5)
}
export const mart = {
  id: 'mart', name: 'Siêu thị mini', H: 3.8, cols: [14, 14, 14, 14], rows: [9, 12, 9], start: 'check', fill: 0.62, aid: 0.22, max: 206,
  pairs: [['stock', 'cold', 2], ['fresh', 'check', 2], ['cold', 'drink', 2], ['snack', 'dry', 1], ['bake', 'snack', 1]],
  plan: R => [R.shuffle(['stock', 'cold', 'bake', R.pick(['stock', 'cold'])]), R.shuffle(['dry', 'snack', 'drink', R.pick(['dry', 'snack', 'drink'])]), R.shuffle(['check', 'fresh', 'house', R.pick(['fresh', 'house'])])],
  zones: {
    dry: { name: 'Đồ khô', gen: aisle('dry') }, snack: { name: 'Bánh kẹo', gen: aisle('snack') }, drink: { name: 'Nước uống', gen: aisle('drink') },
    stock: { name: 'Kho sau', wall: 'wall', gen(g, R) {
      for (const u of [-4.4, 0, 4.4]) for (const v of [-2.9, 1.2]) if (!R.chance(0.15)) g.f('pallet', u + R.range(-0.4, 0.4), v, R.pick(['s', 'e']), { tag: 'stock' })
      for (const u of [-4.6, -2.3, 2.3, 4.6]) if (R.chance(0.75)) shelfUnit(g, u, -3.95, 's', 0.55, 'stock')
      g.rim('stock', 5, 0.8); g.rim('tools', 3, 0.8); g.mid('stock', 4, 0.6); g.corners('tools', 0.6)
    } },
    cold: { name: 'Quầy đông lạnh', gen(g, R) {
      for (const u of [-5.2, -2.7, 0.2, 2.7, 5.2]) if (!R.chance(0.1)) g.f('coldwall', u, -4.05, 's', { tag: 'cold' })
      for (const u of [-3.4, 0, 3.4]) { g.f('freezer', u, 0.1, 's', { tag: 'fruit' }); g.f('freezer', u, 1.1, 'n', { tag: 'snack' }) }
      g.d('hangsign', 0, 0.6, 2.9, 's', 0); g.rim('floor', 4, 0.7); g.mid('floor', 3, 0.6); g.s('floor', -5.8, 1, 'e', 0.8)
    } },
    bake: { name: 'Quầy bánh', gen(g, R) {
      const c = g.row(['counter', 'roaster'], -1.4, -4.2, 's', { v: 2, room: [2.4, 3] }); onCounter(g, c[0], 'bakery', 0.8); for (const a of [-0.4, 1.9]) g.by(c[0], 'showcase', a, 2.3, 0, { tag: 'bakery' }) // quầy bán đứng trước lò
      g.d('hangsign', -2, -1.5, 2.9, 's', 1)
      for (const [u, v] of [[3.4, -1.6], [5.4, 1.6], [2.6, 2.2]]) { g.f('sqt', u, v, 's', { tag: 'bakery' }); g.around('seat', u, v, 0.85, 0.85, 0.65) }
      for (const u of [-4.8, -1.6]) g.f('produce', u, 2.2, 's', { tag: 'bakery' })
      g.rim('floor', 4, 0.7); g.corners('corner', 0.7)
    } },
    check: { name: 'Quầy thu ngân', gen(g, R) {
      for (const u of [-4.2, -1.4, 1.4, 4.2]) { if (R.chance(0.08)) continue; g.f('checkout', u, -0.8, 'e', { tag: 'small' }); g.s('stool', u - 0.8, -0.8, 'e', 0.7); if (R.chance(0.6)) g.s('floor', u + 0.8, -2.9, 'e', 0.7) }
      for (let i = 0; i < 6; i++) g.s('carts', -5 + i * 0.75, 3.4, 's', 0.85, 0.03)
      g.row(['vending', 'atm'], 5.2, 3.8, 'n', { gap: 0.12 }); g.d('hangsign', 0, -0.8, 3.0, 's', 2)
      g.rim('floor', 4, 0.7); g.s('corner', 3.4, 3.7, 'n', 0.9); g.s('corner', -6.2, -3.8, 's', 0.8)
    } },
    fresh: { name: 'Rau củ quả', gen(g, R) {
      for (const u of [-4.4, -1.5, 1.5, 4.4]) for (const v of [-1.6, 1.5]) if (!R.chance(0.1)) { const o = g.f('produce', u, v, v < 0 ? 's' : 'n', { tag: 'fruit' }); if (R.chance(0.4)) g.top(o, 'weigh', 0, -0.3, 0.92, 0.9) }
      g.d('hangsign', 0, 0, 2.9, 's', 0); g.rim('stack', 4, 0.8); g.rim('floor', 4, 0.7); g.mid('floor', 3, 0.5); g.corners('corner', 0.6)
    } },
    house: { name: 'Đồ gia dụng', gen(g, R) {
      for (const u of [-4.6, -1.2, 2.2]) for (const v of [-1.9, 1.9]) if (!R.chance(0.1)) g.f('gondola', u, v, 's', { tag: 'house' })
      for (const v of [-2.4, 0, 2.4]) g.s('tools', 5.6, v, 'w', 0.9)
      g.rim('tools', 5, 0.8); g.mid('floor', 3, 0.7); g.corners('corner', 0.7)
    } }
  },
  groups: { stock: [['books', 'stock'], ['stack', 'stock'], ['books', 'stock']] },
  hang: { '*': [['promo', 1.9], ['promo', 1.9], ['clockw', 2.5]], stock: [['notice', 1.6]] },
  // [nội thất, nhãn đồ đặt lên, true nếu kê giữa phòng]
  area: 26, more: {
    dry: [['gondola', 'dry', true], ['pallet', 'stack', true], ['bookcase', 'dry']], snack: [['gondola', 'snack', true], ['pallet', 'stack', true], ['bookcase', 'snack']], drink: [['gondola', 'drink', true], ['pallet', 'stack', true], ['freezer', 'cold', true]], stock: [['bigcrate', 'stock', true], ['pallet', 'stock', true], ['bookcase', 'stock']],
    cold: [['freezer', 'cold', true], ['coldwall', 'cold']], bake: [['showcase', 'bakery', true], ['dtable', 'bakery', true], ['bookcase', 'bakery']], check: [['produce', 'fruit', true], ['pallet', 'stack', true], ['atm'], ['vending']], fresh: [['produce', 'fruit', true], ['pallet', 'stack', true]], house: [['gondola', 'house', true], ['pallet', 'stack', true], ['bookcase', 'house']]
  },
  tags: tagList({
    dry: 'cereal6 cans5 noodle6 milk3 chips2 jar3', snack: 'chips7 cereal4 cans2 bread2 gift1 milk2', drink: 'milk6 water3 cans4 juice3 boba2 jar1', house: 'soap6 tp5 tissue4 shamp5 pot2 kettle2', cold: 'milk6 juice4 noodle2 cans3 jar3 boba3',
    fruit: 'melon5 pine5 banana5 coco3', weigh: 'scale1', bakery: 'bread6 cake4 crois5 cans1', small: 'tissue3 chips3 cans2 milk2', till: 'till1',
    floor: 'cart5 basket5 wet3 bin2 box2 crate2', carts: 'cart8 basket2', stack: 'water5 rice4 crate4 box3', stock: 'box6 crate4 water4 rice4 tp2', tools: 'mop4 cone2 dolly3 bin3 ext3 fan2 laundry2', corner: 'plant4 ext4 bin3 wet2', seat: 'stool3 wchair4', stool: 'stool1'
  })
}
