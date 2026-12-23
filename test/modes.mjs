// Chế độ chơi: giải cứu, nhặt sao, ngẫu nhiên và luật đạn có hạn
import { Game, RULES, MODES, swapGap } from '../src/core/game.js'
let bad = 0; const ok = (n, c, x = '') => { if (!c) bad++; console.log(c ? 'ĐẠT ' : 'HỎNG', n, x) }
// ván có 3 người thật trốn, 1 người thật săn, không có bot để kết quả không phụ thuộc may rủi
function room(set) {
  const ev = [], g = new Game(e => ev.push(e)); for (const n of 'ABCD') g.add(n, n)
  Object.assign(g.set, { fill: 4, event: false, swap: 0 }, set); g.start()
  const [a, b, c, d] = [...'ABCD'].map(n => g.players.get(n)); for (const p of g.list) { p.role = p === d ? 'hunter' : 'hider'; p.first = p === d }
  const run = t => { for (let i = 0; i < t / 0.05; i++) g.tick(0.05) }, spot = (p, x, z, y = 0) => { p.x = x; p.z = z; p.y = y }
  run(RULES.hide + 0.1); const far = g.map.spots.filter(s => s.ny < 1).sort((p, q) => Math.hypot(q.nx - d.x, q.nz - d.z) - Math.hypot(p.nx - d.x, p.nz - d.z))
  spot(a, far[0].nx, far[0].nz); const two = far.filter(s => Math.hypot(s.nx - a.x, s.nz - a.z) > 6); spot(b, two[0].nx, two[0].nz); spot(c, two[1].nx, two[1].nz)
  return { g, ev, a, b, c, d, run, spot, hit: p => { d.cd = d.stun = 0; g.shoot(d, { end: [p.x, p.y, p.z], hit: 'p' + p.n }) } }
}
{
  const { g, ev, a, b, c, d, run, spot, hit } = room({ mode: 'rescue' })
  a.form = 8; hit(a); ok('giải cứu: bị bắn thì đóng băng, chưa thành thợ săn', a.role === 'ice' && a.form === -1 && g.count('hunter') === 1 && g.phase === 'hunt')
  const x = a.x; g.input('A', [x + 5, 0, a.z, 1, 0, 3, 0, 0, g.round, 0]); ok('đóng băng thì không đi, không biến hình được', a.x === x && a.form === -1)
  const at = [[1, 0], [-1, 0], [0, 1], [0, -1], [0.7, 0.7], [-0.7, 0.7], [0.7, -0.7], [-0.7, -0.7]].find(q => g.map.world.sees(a.x + q[0] * 0.8, 0.6, a.z + q[1] * 0.8, a.x, 1, a.z)) || [1, 0]; spot(b, a.x + at[0] * 0.8, a.z + at[1] * 0.8); run(1); const f = JSON.parse(JSON.stringify(g.full())), h = Game.restore(f, new Map(), () => {}); ok('đổi chủ phòng giữa lúc cứu: giữ chế độ và người đóng băng', h.mode === 'rescue' && h.players.get('A').role === 'ice' && h.players.get('A').rp > 0.4)
  b.ch = [0, 0]; b.nt = 1; const s0 = b.score; run(1.2); ok('đồng đội đứng cạnh 2 giây thì được cứu', a.role === 'hider' && b.s[5] === 1 && ev.some(e => e.e === 'thaw'))
  ok('người cứu: có điểm, hồi đủ kỹ năng, chạy nhanh, nín kêu', b.score - s0 >= RULES.saved && b.ch.join() === '1,1' && b.ft > 0 && b.nt > 10); ok('người được cứu: hồi đủ kỹ năng, chạy nhanh', a.ch.join() === '1,1' && a.ft > 0)
  hit(a); ok('vừa được cứu thì có 3 giây an toàn', a.role === 'hider'); run(3.1); hit(a); ok('bị bắt lần hai thì thành thợ săn', a.role === 'hunter')
  spot(b, c.x + 9, c.z); hit(b); spot(c, b.x + 30, b.z); run(RULES.ice + 0.5); ok('không ai cứu thì tan băng thành thợ săn', b.role === 'hunter' && g.phase === 'hunt')
  hit(c); ok('không còn ai tự do thì thợ săn thắng', g.phase !== 'hunt' && g.result.win === 'hunter')
}
{
  const { g, a, run, spot, hit, b, c } = room({ mode: 'star' })
  run(0.1); ok('nhặt sao: đầu giờ săn có sao trên map', g.stars.length >= 3 && g.goal >= 4, g.goal + ' sao'); const n = g.stars.length
  g.stars[0][3] = 0.01; const id = g.stars[0][0]; run(0.1); ok('lâu không ai nhặt thì sao dời đi', !g.stars.some(s => s[0] === id))
  const s = g.stars[0], sc = a.score; a.ch = [1, 0]; a.nt = 1; spot(a, s[1], s[2], s[4] + 3); run(0.05); ok('đứng khác tầng thì không nhặt được', g.got === 0); a.nt = 1; spot(a, s[1], s[2], s[4]); run(0.05); ok('chạy qua thì nhặt được', g.got === 1 && a.score >= sc + RULES.star)
  ok('nhặt sao được hồi kỹ năng, chạy nhanh, nín kêu', a.ch.join() === '1,1' && a.ft > 0 && a.nt > 10)
  { const r = room({ mode: 'star' }); r.run(0.1); r.g.got = Math.ceil(r.g.goal / 3) - 1; const q = r.g.stars[0]; r.spot(r.a, q[1], q[2], q[4]); r.run(0.05); ok('đủ một phần ba thì cả đội soi được thợ săn', r.g.ey > 5 && r.g.full().ey > 5) }
  const h = Game.restore(JSON.parse(JSON.stringify(g.full())), new Map(), () => {}); ok('đổi chủ phòng: giữ số sao', h.mode === 'star' && h.got === 1 && h.goal === g.goal && h.stars.length === g.stars.length)
  g.got = g.goal - 1; for (let i = 0; i < 400 && !g.stars.length; i++) g.tick(0.05); spot(a, g.stars[0][1], g.stars[0][2], g.stars[0][4]); run(0.05); ok('đủ sao thì người trốn thắng ngay', g.phase !== 'hunt' && g.result.win === 'hider')
  const r = room({ mode: 'star' }); r.g.t = 0.01; r.run(0.1); ok('hết giờ chưa đủ sao thì thợ săn thắng', r.g.result.win === 'hunter')
}
{
  const { g, a, b, d, ev, run, spot } = room({ ammo: true }), miss = () => { d.cd = d.stun = 0; const a = d.am; g.shoot(d, { end: [0, 0, 0], hit: null }); return d.am < a }
  spot(a, d.x + 3, d.z, d.y); spot(b, d.x + 3, d.z, d.y + 4); a.nt = b.nt = 99
  let n = 0; while (miss() && n < 99) n++; ok('đạn có hạn: bắn đủ số viên thì hết', n === RULES.ammo, n + ' viên'); const cry = q => ev.filter(e => e.e === 'taunt' && e.n === q.n).length
  ok('hết băng thì người trốn gần đó, cùng tầng, kêu lên', cry(a) === 1 && cry(b) === 0); run(RULES.reload - 0.3); ok('đang thay băng thì chưa bắn được', !miss()); run(0.5); ok('thay xong có đủ băng mới', d.am === RULES.ammo && miss())
  while (miss()); ok('bắn bừa liên tục thì không bắt người ta kêu mãi được', cry(a) === 1)
  ok('có luật đạn thì hạn đổi đồ ngắn hơn', swapGap({ ammo: true, swap: 45 }) < 45 && swapGap({ swap: 45 }) === 45)
  const o = room({}); for (let i = 0; i < 20; i++) { o.d.cd = 0; o.g.shoot(o.d, { end: [0, 0, 0], hit: null }) } ok('tắt luật thì không tốn đạn', o.d.am === RULES.ammo)
}
{
  // hết giờ trốn thì chủ phòng không nhận hình tự chọn
  const { g, a, b, d, run } = room({ swap: 45 }), put = (p, f) => g.input(p.id, [p.x, p.y, p.z, 0, 0, f, 0, 0, g.round, 0])
  a.form = 8; run(3.2); put(a, 16); ok('hết giờ trốn: không tự đổi hình được', a.form === 8)
  a.sw = 0.5; put(a, 16); ok('tới hạn đổi đồ thì vẫn đổi được', a.form === 16); put(a, 24); ok('đổi xong thì lại khóa', a.form === 16)
  b.form = -1; put(b, 8); ok('chưa có hình (vừa được cứu) thì biến được một lần', b.form === 8); put(b, 16); ok('biến rồi thì khóa', b.form === 8)
  g.phase = 'hide'; put(b, 16); ok('trong giờ trốn thì đổi thoải mái', b.form === 16)
  const o = room({ swap: 0 }); o.a.form = 8; o.run(3.2); o.g.input('A', [o.a.x, o.a.y, o.a.z, 0, 0, 16, 0, 0, o.g.round, 0]); ok('tắt luật đổi đồ: vẫn không tự đổi hình được', o.a.form === 8)
}
{
  const g = new Game(() => {}); g.set.fill = 6; g.set.mode = 'mix'; g.set.rounds = 10; g.start(); const l = [g.mode]; for (let i = 0; i < 9; i++) { g.nextRound(); l.push(g.mode) }
  ok('ngẫu nhiên: không lặp chế độ hai ván liền', l.every((m, i) => MODES[m] && m !== l[i - 1]), l.join(' '))
  const h = Game.restore({ ...g.full(), md: undefined, sr: undefined, sc: undefined }, new Map(), () => {}); ok('gói thiếu chế độ thì coi là luật cũ', h.mode === 'classic')
}
console.log(bad ? bad + ' mục hỏng' : 'tất cả đạt'); process.exit(bad ? 1 : 0)
