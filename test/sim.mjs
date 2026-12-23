import { Game, RULES } from '../src/core/game.js'
const N = +(process.argv[2] || 6), ROUNDS = +(process.argv[3] || 40), TH = process.argv[4], OPT = JSON.parse(process.argv[5] || '{}')
let saves = 0, stars = 0, decoy = 0, smoke = 0, radar = 0
let caught = 0, hiders = 0, wins = 0, wrong = 0, shots = 0, first = 0, moves = 0, t0 = performance.now(), len = 0, un = 0
const curve = new Array(6).fill(0)
for (let r = 0; r < ROUNDS; r++) {
  let hunt = 0
  const g = new Game(e => { if (e.e === 'shot') { shots++; if (e.res === 'wrong') wrong++; if (e.res === 'decoy') decoy++ } if (e.e === 'thaw') saves++; if (e.e === 'star') stars++; if (e.e === 'smoke') smoke++; if (e.e === 'radar') radar++; if (e.e === 'caught') { caught++; curve[Math.min(5, Math.floor(hunt / 25))]++ } })
  g.set.fill = N; g.set.rounds = 1; if (TH && TH !== '-') g.set.maps = [TH]; Object.assign(g.set, OPT); g.fillBots(); g.start()
  hiders += g.count('hider')
  while (g.phase === 'hide' || g.phase === 'hunt') { g.tick(0.05); if (g.phase === 'hunt') hunt += 0.05; if (g.phase === 'hunt' && hunt < 0.06) un += g.list.filter(p => p.role === 'hider' && p.brain.mode !== 'hidden').length }
  len += hunt
  if (g.result.win === 'hider') wins++
}
console.log(`n=${N} ${TH || ''} ${OPT.mode || 'classic'}${OPT.ammo ? ' đạn có hạn' : ''} ${saves ? `cứu/ván ${(saves / ROUNDS).toFixed(1)} ` : ''}${stars ? `sao/ván ${(stars / ROUNDS).toFixed(1)} ` : ''}bị bắt ${(caught / hiders * 100).toFixed(0)}% | người trốn thắng ${(wins / ROUNDS * 100).toFixed(0)}% | bắn/ván ${(shots / ROUNDS).toFixed(1)} nhầm ${(wrong / ROUNDS).toFixed(1)} mồi ${(decoy / ROUNDS).toFixed(1)} khói ${(smoke / ROUNDS).toFixed(1)} dò ${(radar / ROUNDS).toFixed(1)} | săn ${(len / ROUNDS).toFixed(0)}s | chưa trốn xong ${un} | theo thời gian ${curve.map(c => (c / ROUNDS).toFixed(1))} | ms/tick ${((performance.now() - t0) / ROUNDS / ((25 + len / ROUNDS) * 20)).toFixed(3)}`)
