// Tầng lầu: đi bộ thật từ dưới lên lầu và ngược lại trên mọi map, không kẹt, không rơi, tia nhìn bị sàn chặn
import { makeMap, THEMES } from '../src/core/map.js'
import { BotBrain } from '../src/core/bot.js'
import { HUMAN } from '../src/core/props.js'
let bad = 0; const N = +(process.argv[2] || 4), only = process.argv[3]
for (const id of Object.keys(THEMES)) if (!only || only === id) {
  let up = 0, down = 0, tot = 0, see = 0, slow = 0, none = 0, spots = 0, early = 0
  for (let s = 1; s <= N; s++) {
    const m = makeMap(s * 977, id), g = { map: m, set: { lv: 1 }, phase: 'hunt', list: [], swapped() {} }; if (!m.up) { none++; continue }
    spots += m.spots.filter(q => q.ny > 1).length
    for (const z of m.zones.filter(z => z.y)) for (const way of [0, 1]) {
      const a = [m.hiderSpawn[0][0], m.hiderSpawn[0][1], 0], b = m.nav.near(z.x, z.z, 5, z.y), [A, B] = way ? [b, a] : [a, b]
      const p = { x: A[0], y: A[2], z: A[1], form: -1, fl: 0, yaw: 0, role: 'hunter' }, k = new BotBrain(p); tot++
      if (!k.go(g, B[0], B[1], B[2])) continue
      let t = 0; while (!k.walk(g, 0.05, 4.7) && t < 60) t += 0.05
      const flat = Math.abs(k.b.y - B[2]) < 0.45, ok = flat && Math.hypot(k.b.x - B[0], k.b.z - B[1]) < 0.6
      if (flat && !ok) early++; if (flat) way ? down++ : up++; else console.log('  kẹt', id, s, z.name, way ? 'xuống' : 'lên', [k.b.x, k.b.y, k.b.z].map(v => v.toFixed(1)).join(), 'đích', B.map(v => v.toFixed(1)).join()); if (t > 40) slow++
      // đứng ngay dưới phòng lầu thì không nhìn xuyên sàn
      if (m.world.sees(b[0], b[2] + 1, b[1], b[0], 1, b[1])) see++
    }
  }
  const ok = !none && up + down === tot && early <= Math.max(3, Math.ceil(tot * 0.04)) && !see; if (!ok) bad++
  console.log(ok ? 'ĐẠT ' : 'HỎNG', id.padEnd(7), 'lên', up, 'xuống', down, '/', tot, 'dừng sớm', early, 'nhìn xuyên sàn', see, 'đi quá 40 giây', slow, 'không có lầu', none, 'chỗ trốn trên lầu', Math.round(spots / N))
}
process.exit(bad ? 1 : 0)
