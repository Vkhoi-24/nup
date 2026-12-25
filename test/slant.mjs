// Hình dạng map và tường chéo: map không còn là chữ nhật, không lọt ra ngoài hay vào trong tường, đi chéo vào tường thì trượt chứ không dính
import { makeMap, THEMES } from '../src/core/map.js'
import { HUMAN } from '../src/core/props.js'
import { rng } from '../src/core/rng.js'
let bad = 0; const only = process.argv[2]
for (const id of Object.keys(THEMES)) if (!only || only === id) {
  let fill = [], cuts = 0, slabs = 0, leak = 0, stuck = 0, slide = 0, ray = 0, dead = 0, gen = 0
  for (let s = 1; s <= 8; s++) {
    const t = performance.now(), m = makeMap(s * 977, id), R = rng(s), W = m.world, g0 = m.zones.filter(z => !z.y); gen = Math.max(gen, performance.now() - t)
    fill.push(g0.reduce((a, z) => a + z.w * z.d, 0) / (m.W * m.D)); cuts += m.slant.filter(o => o.fix).length; slabs += m.slant.filter(o => o.slab).length
    const inside = (x, z, e = 0) => g0.some(q => Math.abs(x - q.x) <= q.w / 2 + e && Math.abs(z - q.z) <= q.d / 2 + e), deep = (b, o) => b.y < o.h - 0.05 && b.x > o.x0 && b.x < o.x1 && b.z > o.z0 && b.z < o.z1 && o.cut.every(([p, q, k]) => p * b.x + q * b.z < k - 0.02)
    // mỗi khu có ít nhất hai lối ra vào (cửa hoặc ranh giới mở)
    for (const z of g0) { let n = 0; for (let i = 0; i < 160; i++) { const a = i / 160 * 4, k = a | 0, f = (a - k) * 2 - 1, x = z.x + (k < 2 ? f * (z.w / 2 - 0.4) : (k === 2 ? -1 : 1) * z.w / 2), y = z.z + (k < 2 ? (k ? 1 : -1) * z.d / 2 : f * (z.d / 2 - 0.4)), d = k < 2 ? [0, k ? 0.4 : -0.4] : [k === 2 ? -0.4 : 0.4, 0]; if (inside(x + d[0], y + d[1]) && W.free(x, 0.01, y, 0.27, 1.5)) n++ } if (n < 3) dead++ }
    // chạy loạn: người và đồ nhỏ, nhảy liên tục
    for (let i = 0; i < 30; i++) {
      const z = R.pick(g0), q = m.nav.near(z.x + R.range(-3, 3), z.z + R.range(-3, 3), 4); if (!q || q[2] > 0.1) continue
      const small = i % 2, b = { x: q[0], y: 0, z: q[1], r: small ? 0.14 : HUMAN.r, h: small ? 0.25 : HUMAN.h, vy: 0 }; let a = R() * 6.28
      for (let k = 0; k < 500; k++) { if (k % 45 === 0) a += R.range(-1.5, 1.5); b.vy -= 13 / 30; if (b.ground && k % 25 === 0) b.vy = 4.6; W.move(b, Math.sin(a) * 6.5 / 30, b.vy / 30, Math.cos(a) * 6.5 / 30); if (!inside(b.x, b.z, 0.05) || m.slant.some(o => deep(b, o))) { leak++; if (leak < 4) console.log('  lọt', id, s, b.x.toFixed(2), b.y.toFixed(2), b.z.toFixed(2)); break } }
    }
    for (const o of m.slant) if (o.fix) {
      const mx = (o.a[0] + o.b[0]) / 2 + o.n[0] * 0.6, mz = (o.a[1] + o.b[1]) / 2 + o.n[1] * 0.6
      // tia bắn thẳng vào mặt tường phải dừng đúng mặt tường
      if (Math.abs(W.castStatic([mx, 1.8, mz], [-o.n[0], 0, -o.n[1]], 5) - 0.6) > 0.02) { const f = W.free(mx, 1.75, mz, 0.05, 0.1); if (f && !m.furn.some(q => !q.y && Math.hypot(q.x - mx, q.z - mz) < 1.6)) ray++ }
      if (!W.free(mx, 0.01, mz, HUMAN.r, HUMAN.h)) continue
      const b = { x: mx, y: 0, z: mz, r: HUMAN.r, h: HUMAN.h, vy: 0 }, x0 = b.x, z0 = b.z; for (let k = 0; k < 12; k++) W.move(b, -Math.sign(o.n[0]) * 4 / 60, -0.01, 0)
      Math.abs(b.z - z0) > 0.04 || Math.hypot(b.x - x0, b.z - z0) > 0.5 ? slide++ : stuck++
    }
  }
  const f = fill.reduce((a, b) => a + b) / fill.length, ok = Math.max(...fill) < 0.93 && f < 0.85 && !leak && !ray && !dead && stuck <= slide * 0.15; if (!ok) bad++
  console.log(ok ? 'ĐẠT ' : 'HỎNG', id.padEnd(7), 'lấp khung', (f * 100).toFixed() + '%', `(cao nhất ${(Math.max(...fill) * 100).toFixed()}%)`, 'góc vát', cuts, 'vách xiên', slabs, 'lọt', leak, 'tia sai', ray, 'trượt', slide, 'dính', stuck, 'khu ngõ cụt', dead, 'dựng lâu nhất', gen.toFixed() + 'ms')
}
process.exit(bad ? 1 : 0)
