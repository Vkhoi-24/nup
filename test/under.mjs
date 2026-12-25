// Gầm cầu thang: người đi ngang qua được phần cao, đồ nhỏ không bị hất lên mặt thang, đi lên và xuống vẫn bình thường
import { makeMap, THEMES } from '../src/core/map.js'
import { HUMAN } from '../src/core/props.js'
import { rampAt } from '../src/core/world.js'
let bad = 0; const only = process.argv[2]
for (const id of Object.keys(THEMES)) if (!only || only === id) {
  let n = 0, pass = 0, pop = 0, up = 0, hit = 0
  for (let s = 1; s <= 6; s++) {
    const m = makeMap(s * 977, id); if (!m.up) continue
    for (const st of m.up.stairs) {
      const cx = (st.x0 + st.x1) / 2, at = e => st.top - st.dir * e, run = (b, dx, dz, t, jump) => { for (let i = 0; i < t * 60; i++) { b.vy = (b.vy || 0) - 13 / 60; if (jump && b.ground && i % 40 === 0) b.vy = 4.6; m.world.move(b, dx / 60, b.vy / 60, dz / 60) } }
      n++
      // đi ngang dưới gầm, cách đỉnh thang 0,9 m, chỉ xét thang hai bên trống
      const free = [-1, 1].every(e => m.world.free(cx + e * 1.4, 0.01, at(0.9), HUMAN.r, HUMAN.h))
      if (free) { const b = { x: cx - 1.4, y: 0, z: at(0.9), r: HUMAN.r, h: HUMAN.h }; run(b, 4, 0, 0.8); if (b.x > cx + 1 && b.y < 0.1) pass++; else console.log('  kẹt gầm', id, s, b.x - cx, b.y) } else hit++
      // món nhỏ chạy và nhảy loạn dưới gầm không được lọt lên mặt thang
      for (const [r, h] of [[0.12, 0.2], [0.25, 0.45], [HUMAN.r, HUMAN.h]]) for (const dz of [-3, 3]) { const b = { x: cx, y: 0, z: at(1), r, h }; if (!m.world.free(b.x, 0.01, b.z, r, h)) { pop++; continue } let was = 0; for (let i = 0; i < 240; i++) { b.vy = (b.vy || 0) - 13 / 60; if (b.ground && i % 30 === 0) b.vy = 4.6; m.world.move(b, 0, b.vy / 60, dz / 60); if (Math.abs(b.x - cx) < 0.7 && b.z > st.z0 && b.z < st.z1 && b.y > rampAt(st, b.x, b.z) - 0.1 && rampAt(st, b.x, b.z) > 0.5) was = 1 } if (was) { pop++; console.log('  lọt lên thang', id, s, r, dz, b.y) } }
      // leo từ chân thang
      { const b = { x: cx, y: 0, z: at(st.run + 0.6), r: HUMAN.r, h: HUMAN.h }; run(b, 0, st.dir * 4, 2.2); if (Math.abs(b.y - st.y) < 0.1) up++ }
    }
  }
  const ok = n && pass + hit === n && pass > 0 && !pop && up === n; if (!ok) bad++
  console.log(ok ? 'ĐẠT ' : 'HỎNG', id.padEnd(7), 'thang', n, 'chui gầm', pass, 'bị đồ chắn', hit, 'lọt', pop, 'leo', up)
}
process.exit(bad ? 1 : 0)
