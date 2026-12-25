// Hẻm nối giữa các khu. Mỗi map có hai nhánh ngang lệch nhau và một nhánh dọc nối ở giữa (hẻm gãy khúc),
// nên không đứng một chỗ mà nhìn suốt map được. alley: trong nhà, lane: ngoài trời.
const gen = (tags, deco) => (g, R) => {
  const long = g.hw > g.hd, L = long ? g.hw : g.hd, W = long ? g.hd : g.hw
  for (let p = -L + 1; p < L - 0.8; p += R.range(1.7, 2.9)) {
    const s = R.pick([-1, 1]), o = s * (W - 0.42), t = R.pick(tags)
    if (long) g.s(t, p, o, s > 0 ? 'n' : 's', 0.75); else g.s(t, o, p, s > 0 ? 'w' : 'e', 0.75)
  }
  if (deco) for (let p = -L + 3; p < L - 1; p += 5.5) long ? g.d(deco[0], p, 0, deco[1], 'e') : g.d(deco[0], 0, p, deco[1], 's')
}
const D = { // tên, loại tường hẻm, nhãn đồ, nội thất kê dọc tường, trang trí, loại vách ngăn ở ranh giới mở
  office: ['Hành lang', 'wall', ['corner', 'stock', 'side', 'print'], [['lowcab'], ['cabinet'], ['planter'], ['bookcase', 'shelf'], ['sqt', 'side']], null, ['glass', 'wall']],
  mart: ['Lối kho', 'wall', ['stack', 'stock', 'corner', 'carts'], [['bookcase', 'dry'], ['bookcase', 'house'], ['pallet', 'stack'], ['vending'], ['atm']], null, ['wall']],
  cafe: ['Lối đi trong', 'wall', ['corner', 'sack', 'corner'], [['planter'], ['bookcase', 'book'], ['armchair'], ['sqt', 'table'], ['bench', 'soft']], null, ['glass', 'wall'], ['hedge']],
  depot: ['Lối xe nâng', 'wall', ['stock', 'floor', 'corner', 'barrels'], [['bookcase', 'stock'], ['workbench', 'bench'], ['pallet', 'pallet']], null, ['wall']],
  tet: ['Hẻm lồng đèn', 'bamboo', ['goods', 'trees', 'show', 'seat'], [['bench', 'gift'], ['steps', 'pots'], ['lowt', 'food']], ['garland', 3.2], ['bamboo'], ['bamboo']],
  school: ['Hành lang', 'wall', ['hall', 'corner'], [['lockers'], ['lbench'], ['bookcase', 'book']], null, ['wall']],
  home: ['Hành lang', 'wall', ['corner', 'bedf', 'toysf'], [['sqt', 'deco'], ['bookcase', 'deco'], ['planter'], ['bench', 'soft']], null, ['wall'], ['fence']],
  beach: ['Đường dạo', 'bamboo', ['party', 'cocos', 'bags', 'pooly'], [['bench', 'bed'], ['planter'], ['lounger', 'bed']], null, ['bamboo'], ['bamboo']]
}
export function addLanes(th) {
  const [name, wall, tags, furn, deco, inS, outS] = D[th.id]
  th.H0 = th.H; th.H = +(th.H * 1.25).toFixed(2) // trần cao thêm 25%
  th.zones.alley = { name, wall, lane: true, merge: true, gen: gen(tags, deco) }
  th.zones.lane = { name, wall: outS ? outS[0] : wall, sky: true, lane: true, merge: true, gen: gen(tags, deco) }
  th.more = { ...(th.more || {}), alley: furn, lane: furn }
  th.screen = { in: inS, out: outS || inS }
  return th
}
