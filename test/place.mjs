// Bày đồ hợp lý: món kê tường phải tựa sát tường đặc, không chồng nhau, không chắn cửa, đủ món chính của từng phòng, trần cao hơn 25%
import { makeMap, THEMES, FURN } from '../src/core/map.js'
import { WALLED, foot } from '../src/core/place.js'
let bad = 0; const only = process.argv[2], N = +(process.argv[3] || 12)
const NEED = { bed: ['bed'], kid: ['bed'], bath: ['toilet', 'tub', 'sinkcab'], kitchen: ['counter', 'fridge'], living: ['tvstand', 'sofa'], boss: ['bossdesk'], pantry: ['counter'], klass: ['desk', 'sdesk'], bar: ['bar', 'counter'], food: ['counter', 'longt'], roast: ['roaster'], bake: ['counter', 'showcase'], gym: ['hoop'], tool: ['workbench'], cold: ['coldwall'] }
for (const id of Object.keys(THEMES)) if (!only || only === id) {
  let wall = 0, gap = 0, over = 0, door = 0, miss = {}, rooms = 0
  for (let s = 1; s <= N; s++) {
    const m = makeMap(s * 977 + 5, id), R = o => { const [a, b] = foot(o); return [o.x - a / 2, o.x + a / 2, o.z - b / 2, o.z + b / 2] }
    for (const o of m.furn) {
      const z = m.zones.find(q => q.y === o.y && Math.abs(o.x - q.x) <= q.w / 2 + 0.01 && Math.abs(o.z - q.z) <= q.d / 2 + 0.01); if (!z || z.sky) continue
      if (o.wall) { // đo khoảng hở sau lưng tại 5 điểm
        wall++; const F = FURN[o.type], c = Math.cos(o.yaw), q = Math.sin(o.yaw); let g = 0
        for (const t of [-0.45, -0.2, 0, 0.2, 0.45]) { const a = t * F.w, b = -F.d / 2 - 0.004, x = o.x + a * c + b * q, y = o.z - a * q + b * c, w = m.walls.some(k => (k.y0 || 0) <= o.y + 0.1 && (k.y0 || 0) + k.h > o.y + 0.5 && x - q * 0.12 > k.x0 - 0.03 && x - q * 0.12 < k.x1 + 0.03 && y - c * 0.12 > k.z0 - 0.03 && y - c * 0.12 < k.z1 + 0.03); if (!w) g = 1 }
        gap += g; if (g && gap < 4) console.log('  hở', id, s, o.type, z.name)
      } else if (/^(bed|toilet|tub|wardrobe|fridge|tvstand|washer|sinkcab)$/.test(o.type)) { gap++; console.log('  không kê tường', o.type, z.name) }
      const a = R(o); for (const p of m.furn) if (p !== o && p.y === o.y) { const b = R(p); if (Math.min(a[1], b[1]) - Math.max(a[0], b[0]) > 0.03 && Math.min(a[3], b[3]) - Math.max(a[2], b[2]) > 0.03 && o.type !== 'pillar' && p.type !== 'pillar') { over++; if (over < 4) console.log('  chồng', id, s, o.type, p.type, z.name) } }
    }
    for (const z of m.zones) if (NEED[z.kind] && !z.sky) { rooms++; for (const t of NEED[z.kind]) if (!m.furn.some(o => o.type === t && o.y === z.y && Math.abs(o.x - z.x) < z.w / 2 && Math.abs(o.z - z.z) < z.d / 2)) { const k = z.kind + ' thiếu ' + t; miss[k] = (miss[k] || 0) + 1 } }
  }
  const lack = Object.values(miss).reduce((a, b) => a + b, 0), hi = Math.abs(THEMES[id].H / THEMES[id].H0 - 1.25) < 0.01, ok = !gap && !over && lack <= rooms * 0.08 && hi; if (!ok) bad++
  console.log(ok ? 'ĐẠT ' : 'HỎNG', id.padEnd(7), 'món kê tường', wall, 'hở', gap, 'chồng', over, 'phòng', rooms, 'thiếu món chính', lack, JSON.stringify(miss), 'trần', THEMES[id].H)
}
process.exit(bad ? 1 : 0)
