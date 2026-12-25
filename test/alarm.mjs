// Báo động cả phòng: mọi máy bị che, ván đứng yên, chơi tiếp đúng lúc
import { Game, RULES } from '../src/core/game.js'
let bad = 0; const ok = (n, c, x = '') => { if (!c) bad++; console.log(c ? 'ĐẠT ' : 'HỎNG', n, x) }
const ev = [], g = new Game(e => ev.push(e)), S = (p, cv) => g.input(p.id, [p.x, p.y, p.z, 0, 0, p.form, 0, 0, g.round, cv]), run = t => { for (let i = 0; i < t / 0.05; i++) g.tick(0.05) }
const [a, b, c] = ['A', 'B', 'C'].map(n => g.add(n, n)); g.set.fill = 6; g.set.event = false; g.tick(3); g.fillBots()
g.action('A', { a: 'alarm' }); ok('phòng chờ: báo động cho mọi máy, không tạm dừng', ev.some(e => e.e === 'alarm' && e.n === a.n) && !g.pz)
g.start(); run(RULES.hide + 1); ok('đã vào giờ săn', g.phase === 'hunt'); ev.length = 0
g.action('B', { a: 'alarm' }); const t = g.t, pos = () => g.list.map(p => [p.x, p.z, p.form, Math.round(p.score * 100), p.sw, p.stun, p.nt]).join(); const p0 = pos()
ok('báo động: ba máy đều phải che', a.cv && b.cv && c.cv && ev[0].e === 'alarm'); [a, b, c].forEach(p => S(p, 1)); run(60)
ok('60 giây sau: giờ, bot, điểm, hạn đổi đồ đều đứng yên', g.t === t && pos() === p0 && !!g.pz)
g.action('A', { a: 'taunt', k: 1 }); g.action('A', { a: 'decoy', s: [0, 0, 0, 0, 3] }); ok('đang dừng thì không dùng được kỹ năng', g.decoys.length === 0 && pos() === p0)
S(a, 0); run(RULES.wait + 9); ok('mới 1 trên 3 người quay lại thì vẫn chờ', !!g.pz)
S(b, 0); run(RULES.wait - 1); ok('quá nửa quay lại: chờ thêm người còn lại', !!g.pz && g.t === t); run(1.5 + RULES.count); ok('hết giờ chờ thì đếm ngược rồi chơi tiếp', !g.pz && g.t < t && ev.some(e => e.e === 'go'), (t - g.t).toFixed(2))
S(c, 0); run(3); g.action('C', { a: 'alarm' }); [a, b, c].forEach(p => S(p, 1)); run(2); [a, b, c].forEach(p => S(p, 0)); const t2 = g.t; run(RULES.count - 0.5); ok('mọi người đã tắt: đếm ngược 3 giây', !!g.pz && g.t === t2 && g.pz.c < 1)
S(b, 1); S(c, 1); run(1); ok('đang đếm ngược mà quá nửa che lại thì ngừng đếm', !!g.pz && g.pz.c === RULES.count); S(b, 0); S(c, 0); run(RULES.count + 0.2); ok('rồi chơi tiếp', !g.pz)
run(3); g.action('A', { a: 'alarm' }); [a, b, c].forEach(p => S(p, 1)); run(1); const f = g.full(), h = Game.restore(JSON.parse(JSON.stringify(f)), new Map(), () => {}); ok('đổi chủ phòng khi đang dừng: vẫn dừng', !!h.pz && h.al[0] === g.al[0] && h.players.get('B').cv === 1)
g.remove('A'); S(b, 0); S(c, 0); run(RULES.count + 1); ok('người báo động rời phòng thì ván không bị kẹt', !g.pz)
{ const k = g.al[0]; for (const p of [b, c]) { g.action(p.id, { a: 'alarm', i: 'x' }); g.action(p.id, { a: 'alarm', i: 'x' }) } ok('hai người bấm gần như cùng lúc: đều tính, gói gửi lại không tính thêm', g.al[0] === k + 2); g.action('B', { a: 'alarm', i: 'y' }); ok('bấm lại ngay vẫn báo', g.al[0] === k + 3 && !!g.pz) }
console.log(bad ? bad + ' mục hỏng' : 'tất cả đạt'); process.exit(bad ? 1 : 0)
