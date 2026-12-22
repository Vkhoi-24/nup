import { makeMap, W, D } from '../src/core/map.js'
import { PROPS } from '../src/core/props.js'
let t0 = performance.now(), bad = 0, stats = []
for (let s = 1; s <= 60; s++) {
  const m = makeMap(s * 977)
  const c = {}
  m.props.forEach(p => (c[p.t] = (c[p.t] || 0) + 1))
  const min = Math.min(...Object.values(c))
  if (min < 3) bad++
  let reach = 0; for (const z of m.zones) { const p = m.nav.path(m.hiderSpawn[0][0], m.hiderSpawn[0][1], z.x + 3, z.z + 3.4); if (p) reach++ }
  stats.push([m.props.length, m.spots.length, Object.keys(c).length, reach, m.furn.length])
}
const avg = i => (stats.reduce((a, s) => a + s[i], 0) / stats.length).toFixed(1)
console.log('ms/map', ((performance.now() - t0) / 60).toFixed(0), 'props', avg(0), 'spots', avg(1), 'types', avg(2), 'reach', avg(3), 'furn', avg(4), 'bad', bad, 'min props', Math.min(...stats.map(s => s[0])), 'min spots', Math.min(...stats.map(s => s[1])))
const a = JSON.stringify(makeMap(5).props.map(p => [p.t, p.x, p.z])); console.log('len', a.length, W, D)
const m = makeMap(977); const o = []; for (let k = 0; k < 60; k += 2) { let l = ''; for (let i = 0; i < 84; i++) l += m.nav.ok[k * 84 + i] ? '.' : '#'; o.push(l) } console.log(o.join('\n'))
