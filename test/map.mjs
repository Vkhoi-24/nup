// Kiểm tra mọi map: đi được khắp nơi, đủ đồ, mỗi loại đồ có từ 3 món
import { makeMap, THEMES } from '../src/core/map.js'
import { PROPS } from '../src/core/props.js'
const only = process.argv[2], N = +(process.argv[3] || 25)
let bad = 0
for (const id of Object.keys(THEMES)) {
  if (only && only !== id) continue
  const t0 = performance.now(), S = []
  for (let s = 1; s <= N; s++) {
    const m = makeMap(s * 977, id), c = {}
    m.props.forEach(p => (c[p.t] = (c[p.t] || 0) + 1))
    let reach = 0
    for (const z of m.zones) { const q = m.nav.near(z.x, z.z, 5); if (q && m.nav.path(m.hiderSpawn[0][0], m.hiderSpawn[0][1], q[0], q[1])) reach++ }
    S.push([m.props.length, m.spots.length, Object.keys(c).length, reach / m.zones.length, m.furn.length, m.decos.length, Math.min(...Object.values(c))])
  }
  const avg = i => (S.reduce((a, s) => a + s[i], 0) / N).toFixed(i === 3 ? 2 : 0), min = i => Math.min(...S.map(s => s[i]))
  const ok = min(3) === 1 && min(6) >= 3 && min(0) >= 125 && min(1) >= 24 && min(2) >= 14
  if (!ok) bad++
  const m = makeMap(977, id)
  console.log((ok ? 'ĐẠT ' : 'HỎNG'), id.padEnd(7), `${m.W}x${m.D}m`, 'đồ', avg(0), `(${min(0)}+)`, 'loại', avg(2), `(${min(2)}+)`, 'chỗ trốn', avg(1), `(${min(1)}+)`, 'nội thất', avg(4), 'trang trí', avg(5), 'tới được', min(3), 'ít nhất/loại', min(6), 'ms', ((performance.now() - t0) / N).toFixed(0))
  if (only) { const n = m.nav; for (let k = 0; k < n.nz; k += 2) { let l = ''; for (let i = 0; i < n.nx; i++) l += n.ok[k * n.nx + i] ? '.' : '#'; console.log(l) } }
}
if (bad) process.exit(1)
