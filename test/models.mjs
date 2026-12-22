// Kiểm tra mọi mô hình dựng được và khớp kích thước va chạm
import { build } from 'esbuild'
const r = await build({ stdin: { contents: `export * from './src/view/models.js'; export { PROPS, T } from './src/core/props.js'; export { FURN } from './src/core/furn.js'; export { THEMES } from './src/core/themes/index.js'`, resolveDir: process.cwd() }, bundle: true, write: false, format: 'esm' })
const m = await import('data:text/javascript;base64,' + Buffer.from(r.outputFiles[0].text).toString('base64'))
let bad = 0, tri = 0, n = 0; const big = [], t0 = performance.now()
const S = g => { g.computeBoundingBox(); const b = g.boundingBox; return [b.max.x - b.min.x, b.max.z - b.min.z, b.max.y, b.min.y, Math.max(b.max.x, -b.min.x) * 2, Math.max(b.max.z, -b.min.z) * 2] }
const f2 = a => a.map(x => x.toFixed(2)).join(' ')
m.PROPS.forEach((p, t) => { for (let v = 0; v < 3; v++) { let g; try { g = m.propGeo(t, v) } catch (e) { console.log('LỖI', p.id, e.message); bad++; return } const s = S(g), k = g.index.count / 3; tri += k; n++; big.push([k, p.id]); const e = [s[4] - p.w, s[5] - p.d, s[2] - p.h]; if (e.some((x, i) => x > 0.05 || x < -Math.max(0.09, [p.w, p.d, p.h][i] * 0.22)) || s[3] < -0.03) { console.log('lệch', p.id, v, 'khai', f2([p.w, p.d, p.h]), 'thật', f2([s[4], s[5], s[2], s[3]])); bad++ } } })
for (const [id, q] of Object.entries(m.FURN)) for (let v = 0; v < 3; v++) { if (!m.FMODEL[id]) { console.log('thiếu mô hình', id); bad++; break } let g; try { g = m.furnGeo(id, v) } catch (e) { console.log('LỖI', id, e.message); bad++; break } big.push([g.index.count / 3, id]); const s = S(g); if (v === 0 && Math.max(s[0] / q.w, s[1] / q.d) < 0.85) console.log('nhỏ hơn va chạm', id, f2([q.w, q.d, q.h]), f2(s)) }
for (const id of Object.keys(m.DMODEL)) for (let v = 0; v < 3; v++) try { big.push([m.decoGeo(id, v).index.count / 3, id]) } catch (e) { console.log('LỖI', id, e.message); bad++; break }
for (const id of Object.keys(m.FMODEL)) if (!m.FURN[id]) console.log('thừa', id)
big.sort((a, b) => b[0] - a[0])
console.log('mô hình', big.length, 'lỗi', bad, 'tam giác TB/đồ', (tri / n).toFixed(0), 'nặng nhất', [...new Map(big.slice(0, 40).map(x => [x[1], x[0]]))].slice(0, 16).join(' '), 'ms', (performance.now() - t0).toFixed(0))
