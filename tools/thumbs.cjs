// Chụp ảnh nhỏ của từng map cho phòng chờ.
// Cách dùng: phục vụ thư mục docs ở cổng 8123 rồi chạy `node tools/thumbs.cjs` (cần playwright). Kết quả ghi vào src/ui/thumbs.js, sau đó build lại.
const { chromium } = require('playwright'), fs = require('fs'), path = require('path')
// [khu vực, hạt giống, x lệch, z lệch, góc nhìn]: để trống thì tự tìm góc thoáng nhất
const PICK = JSON.parse(process.argv[2] || 'null') || { office: 0, mart: 0, cafe: 3, depot: 2, tet: 1, school: 0, home: 1, beach: 2 }
const sheet = process.argv[3]
;(async () => {
  const b = await chromium.launch({ channel: 'chrome', args: ['--ignore-gpu-blocklist'] })
  const p = await (await b.newContext({ viewport: { width: 640, height: 400 } })).newPage(); await p.goto('http://localhost:8123/index.html'); await p.waitForFunction(() => window.__nup && __nup.view)
  await p.evaluate(() => { __nup.hold = true; __nup.view.setQuality('high'); document.querySelector('#menu').style.display = 'none' })
  const out = {}
  for (const [id, k] of Object.entries(PICK)) for (const n of sheet ? [0, 1, 2, 3] : [k]) {
    const u = await p.evaluate(async ([id, n]) => {
      const v = __nup.view, m = __nup.makeMap(500 + n * 37, id), c = v.cam; v.buildMap(m); v.players([], null, false, 0.016)
      let s = 7 + n * 13; const R = () => ((s = (s * 16807) % 2147483647) / 2147483647)
      let best = null, bs = -1e9
      for (let i = 0; i < 900; i++) {
        const x = (R() - 0.5) * (m.W - 4), z = (R() - 0.5) * (m.D - 4); if (!m.nav.open(x, z) || !m.world.free(x, 1.9, z, 0.4, 0.5)) continue
        const a = R() * 6.283, d = [Math.sin(a), Math.cos(a)]; let near = 9, far = 0
        for (const o of [-0.5, -0.25, 0, 0.25, 0.5]) { const t = m.world.castStatic([x, 1.7, z], [Math.sin(a + o), 0, Math.cos(a + o)], 26, true); near = Math.min(near, t); far += Math.min(18, t) }
        let q = 0; for (const o of m.props) { const X = o.x - x, Z = o.z - z, L = X * d[0] + Z * d[1], S = Math.abs(X * d[1] - Z * d[0]); if (L > 2 && L < 9 && S < L * 0.75) q += 1 }
        const w = near * 3 + far * 0.35 + Math.min(q, 26) * 0.9; if (w > bs) { bs = w; best = [x, z, a] }
      }
      const [x, z, a] = best, h = m.up && m.up.hole; c.fov = h ? 66 : 58; c.aspect = 1.6; c.updateProjectionMatrix(); c.position.set(x, 2.25, z); c.lookAt(x + Math.sin(a) * 6, 1.05, z + Math.cos(a) * 6)
      if (h) { const e = m.up.back < 0 ? h.z1 - 0.4 : h.z0 + 0.4; c.position.set(h.x0 + (h.x1 - h.x0) * 0.42, 1.9, e); c.lookAt(h.x0 + (h.x1 - h.x0) * 0.58, 2.35, m.up.ge) } // đứng giữa sảnh nhìn lên lầu
      v.fx(0.016); v.r.shadowMap.needsUpdate = true; for (let i = 0; i < 12; i++) { v.render(); await new Promise(r => setTimeout(r, 80)) } v.render()
      const q = document.createElement('canvas'); q.width = 288; q.height = 180; const g = q.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(v.r.domElement, 0, 0, 288, 180); return q.toDataURL('image/webp', 0.72)
    }, [id, n])
    if (sheet) fs.writeFileSync(path.join(sheet, `t_${id}${n}.webp`), Buffer.from(u.split(',')[1], 'base64')); else out[id] = u
  }
  if (!sheet) { fs.writeFileSync(path.join(__dirname, '../src/ui/thumbs.js'), '// Tạo bằng tools/thumbs.cjs\nexport const THUMBS = ' + JSON.stringify(out, null, 1) + '\n'); console.log(Object.values(out).map(x => Math.round(x.length / 1024) + 'KB').join(' ')) }
  await b.close()
})().catch(e => { console.log('LỖI', e.message.slice(0, 600)); process.exit(1) })
