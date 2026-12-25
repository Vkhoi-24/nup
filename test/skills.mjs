// Lộ bóng xuyên tường, bom khói rơi trên map, và bộ lọc ảnh đại diện
import { Game, RULES, tune } from '../src/core/game.js'
import { okFace, MAXPIC, FACES } from '../src/ui/avatar.js'
let bad = 0; const ok = (n, c, x = '') => { if (!c) bad++; console.log(c ? 'ĐẠT ' : 'HỎNG', n, x) }
const room = (set = {}) => {
  const ev = [], g = new Game(e => ev.push({ ...e, at: g.t })); for (const n of 'ABCD') g.add(n, n); Object.assign(g.set, { fill: 4, event: false, swap: 0 }, set); g.start()
  const l = [...'ABCD'].map(n => g.players.get(n)); for (const p of g.list) { p.role = p === l[3] ? 'hunter' : 'hider'; p.first = p === l[3] }
  const run = t => { for (let i = 0; i < t / 0.05; i++) g.tick(0.05) }; run(RULES.hide + 0.1); return { g, ev, l, run }
}
{
  const { g, ev, l, run } = room(); run(g.set.hunt - 1); const sh = ev.filter(e => e.e === 'show')
  ok('không còn tiếng kêu tự động, thay bằng lộ bóng', sh.length > 6 && !ev.some(e => e.e === 'taunt'), sh.length + ' lần')
  for (const p of l.slice(0, 3)) { const t = sh.filter(e => e.n === p.n).map(e => e.at), gap = t.slice(1).map((v, i) => t[i] - v); ok('người ' + p.name + ' lộ bóng cách nhau đủ lâu để kịp đi chỗ khác', t.length >= 3 && Math.min(...gap) > RULES.show * 2, gap.map(v => v.toFixed(0)).join()) }
  const a = sh.filter(e => e.n === l[0].n)[0].at, b = sh.filter(e => e.n === l[1].n)[0].at; ok('mỗi người lộ vào lúc khác nhau', Math.abs(a - b) > 0.1, (a - b).toFixed(1)); ok('thợ săn không bao giờ bị lộ', !sh.some(e => e.n === l[3].n))
  ok('lộ khoảng 2,5 giây, khói rộng 10,5 mét, kéo dài 5 giây', RULES.show === 2.5 && RULES.smokeR === 10.5 && RULES.smokeT === 5); ok('càng về cuối càng hay lộ', [0, 0.5, 1].every(q => tune(q).showEnd < tune(q).show))
  const d = ev.filter(e => e.e === 'drop'); ok('đúng hai quả bom khói, rơi vào hai lúc khác nhau', d.length === 2 && d[0].at - d[1].at > 3, d.map(e => e.at.toFixed(0)).join())
}
{
  const { g, ev, l, run } = room(); const [a, , , h] = l; g.bt = [g.t]; run(0.1); const b = g.bombs[0]; ok('bom nằm ở chỗ đi tới được', !!g.map.nav.near(b[1], b[2], 1, b[3])); ok('cả hai phe đều nhận được chỗ bom', JSON.parse(JSON.stringify(g.full())).bm.length === 1)
  Object.assign(h, { x: b[1], z: b[2], y: b[3] }); run(0.2); ok('thợ săn đi qua thì bom còn nguyên', g.bombs.length === 1)
  const n = a.ch[1]; Object.assign(a, { x: b[1], z: b[2], y: b[3] }); run(0.1); ok('người trốn nhặt được thêm một quả', a.ch[1] === n + 1 && !g.bombs.length && ev.some(e => e.e === 'bomb'))
  a.ch[1] = RULES.bombMax; g.bombs.push([9, a.x, a.z, a.y]); run(0.1); ok('mang tối đa ba quả', a.ch[1] === RULES.bombMax && g.bombs.length === 1)
}
{
  const pic = 'data:image/webp;base64,' + 'A'.repeat(400) + '=='
  ok('ảnh hợp lệ được nhận', okFace(pic) === pic && okFace('e0') === 'e0' && okFace('e' + (FACES.length - 1)) !== '')
  ok('dữ liệu lạ bị bỏ', ['e99', 'e-1', 'x', null, 5, {}, pic + '"onload=x', 'data:image/svg+xml;base64,AAAA', 'data:text/html;base64,AAAA', 'https://vi.du/a.png', 'data:image/webp;base64,' + 'A'.repeat(MAXPIC)].every(d => okFace(d) === ''))
}
console.log(bad ? bad + ' mục hỏng' : 'tất cả đạt'); process.exit(bad ? 1 : 0)
