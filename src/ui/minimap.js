import { scr } from './screen.js'
// Bản đồ nhỏ góc trái: phòng, hẻm, tường, cửa. Chỉ vẽ những gì người chơi được phép biết:
// chính mình, vùng vừa dò, sao, bom khói và danh sách người do main.js lọc sẵn (xem seen()). Lớp này không tự lấy vị trí của ai.
export class MiniMap {
  constructor(root) { this.root = root; this.cv = root.querySelector('canvas'); this.g = this.cv.getContext('2d'); this.label = root.querySelector('span'); this.big = false; this.lay = {} }
  set(map) { this.map = map; this.lay = {}; this.seen = new Set(); this.at = -1; this.rad = null; this.toggle(false) }
  toggle(v = !this.big) { this.big = v; this.root.classList.toggle('big', v) }
  size() {
    const m = this.map, touch = document.body.classList.contains('touch'); let w = this.big ? Math.min(scr.w * 0.82, scr.h * 0.62 * (m.W / m.D), 980) : touch ? (scr.h <= 500 ? 112 : scr.w < 560 ? 132 : 150) : Math.min(302, scr.w * 0.26)
    const r = Math.min(2, devicePixelRatio || 1); w = Math.min(w, (this.big ? 1e4 : touch ? (scr.h <= 500 ? 68 : 96) : Math.min(221, scr.h * 0.312)) * (m.W / m.D)); return { w: Math.round(w), h: Math.round((w * m.D) / m.W), r }
  }
  layer(s, Y) { // phần tĩnh, vẽ một lần cho mỗi cỡ và mỗi tầng
    const wide = this.big || !document.body.classList.contains('touch'), key = s.w + '|' + s.r + '|' + this.big + '|' + Y; if (this.lay.key === key) return this.lay.cv
    const m = this.map, c = document.createElement('canvas'), k = s.w / m.W, g = c.getContext('2d'); c.width = s.w * s.r; c.height = s.h * s.r; g.scale(s.r, s.r)
    const X = x => (x + m.W / 2) * k, Z = z => (z + m.D / 2) * k
    const U = m.up; if (Y) { g.fillStyle = 'rgba(12,16,22,.5)'; g.fillRect(0, 0, s.w, s.h) } // đang trên lầu thì tầng dưới tối đi
    for (const z of m.zones) if (z.y === Y) { g.fillStyle = z.lane ? 'rgba(242,177,52,.4)' : z.sky ? 'rgba(126,196,128,.32)' : 'rgba(255,255,255,.17)'; g.fillRect(X(z.x - z.w / 2), Z(z.z - z.d / 2), z.w * k, z.d * k) }
    if (U) { g.fillStyle = 'rgba(255,210,62,.85)'; for (const t of U.stairs) { const n = 6, h = ((t.z1 - t.z0) * k) / n; for (let i = 0; i < n; i++) g.fillRect(X(t.x0), Z(t.z0) + i * h + h * 0.2, (t.x1 - t.x0) * k, h * 0.55) } } // cầu thang
    if (U && !Y) { g.strokeStyle = 'rgba(255,210,62,.6)'; g.setLineDash([4, 3]); g.lineWidth = 1.2; for (const b of U.floors) g.strokeRect(X(b.x0), Z(b.z0), (b.x1 - b.x0) * k, (b.z1 - b.z0) * k); g.setLineDash([]) }
    for (const w of [...m.walls, ...(Y ? U.rails : [])]) if ((w.y0 || 0) === Y) { const low = w.kind !== 'outer' && w.kind !== 'edge' && w.h < 1.6; g.fillStyle = low ? 'rgba(251,247,238,.42)' : 'rgba(251,247,238,.95)'; const a = X(Math.max(-m.W / 2, w.x0)), b = Z(Math.max(-m.D / 2, w.z0)), q = X(Math.min(m.W / 2, w.x1)), e = Z(Math.min(m.D / 2, w.z1)), t = this.big ? 3 : wide ? 2.2 : 1.7; g.fillRect(Math.min(a, s.w - t), Math.min(b, s.h - t), Math.max(t, q - a), Math.max(t, e - b)) }
    if (!Y) for (const o of m.slant || []) { const p = () => { g.beginPath(); for (const [x, z] of o.poly) g.lineTo(X(x), Z(z)); g.closePath() }; if (o.fix) { p(); g.fillStyle = 'rgba(22,28,36,.92)'; g.fill() } g.strokeStyle = o.low ? 'rgba(251,247,238,.5)' : 'rgba(251,247,238,.95)'; g.lineWidth = this.big ? 3 : wide ? 2.2 : 1.7; g.beginPath(); g.moveTo(X(o.a[0]), Z(o.a[1])); g.lineTo(X(o.b[0]), Z(o.b[1])); g.stroke() }
    if (wide) { g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fbf7ee'; g.strokeStyle = 'rgba(28,36,46,.85)'; g.lineWidth = 3; g.lineJoin = 'round'; const done = new Set(); for (const z of m.zones) { if (z.y !== Y || (z.lane && done.has(z.name))) continue; done.add(z.name); const fs = Math.min(this.big ? 15 : 10.5, (z.w * k) / (z.name.length * 0.62)); if (z.w < 4 || fs < 8) continue; g.font = `700 ${fs}px "Be Vietnam Pro",sans-serif`; g.strokeText(z.name, X(z.x), Z(z.z)); g.fillText(z.name, X(z.x), Z(z.z)) } }
    this.lay = { key, cv: c }; return c
  }
  room(x, z, y = 0) { const l = this.map.zones, Y = this.map.base(y); for (let i = 0; i < l.length; i++) if (l[i].y === Y && Math.abs(x - l[i].x) <= l[i].w / 2 && Math.abs(z - l[i].z) <= l[i].d / 2) return i; return -1 }
  ping(x, z, r) { this.rad = { x, z, r, t: performance.now() } }
  // một người: ảnh đại diện trong khung tròn. Viền trắng là đồng đội, đỏ là người vừa lộ bóng, xanh là đang đóng băng
  face(g, x, y, R, p) {
    const now = performance.now(), foe = p.k === 'foe', r = foe ? R * (1.12 + Math.sin(now * 0.012) * 0.12) : p.k === 'ice' ? R * (1 + Math.sin(now * 0.008) * 0.12) : R
    g.beginPath(); g.arc(x, y, r + 1.6, 0, 7); g.fillStyle = 'rgba(28,36,46,.9)'; g.fill()
    g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = p.c; g.fill()
    if (p.img) { g.save(); g.clip(); g.drawImage(p.img, x - r, y - r, r * 2, r * 2); g.restore() }
    else { const emo = /\p{Extended_Pictographic}/u.test(p.txt); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.font = `800 ${r * (emo ? 1.35 : 1.15)}px "Be Vietnam Pro",sans-serif`; g.fillText(p.txt, x, y + r * 0.08) }
    if (p.k === 'ice') { g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = 'rgba(143,220,255,.42)'; g.fill() }
    g.beginPath(); g.arc(x, y, r, 0, 7); g.strokeStyle = foe ? '#ff4b3e' : p.k === 'ice' ? '#8fdcff' : p.k === 'me' ? '#ffd23e' : '#fff'; g.lineWidth = Math.max(1.4, R * (foe ? 0.3 : 0.2)); g.stroke()
  }
  draw(me, { ppl = [], stars = [], bombs = [], hunter, self }) {
    if (!this.map) return
    const s = this.size(), m = this.map, k = s.w / m.W, g = this.g, X = x => (x + m.W / 2) * k, Z = z => (z + m.D / 2) * k, Y0 = m.base(me.y || 0), i = this.room(me.x, me.z, me.y), z = m.zones[i]
    if (this.cv.width !== s.w * s.r || this.cv.height !== s.h * s.r) { this.cv.width = s.w * s.r; this.cv.height = s.h * s.r; this.cv.style.width = s.w + 'px'; this.cv.style.height = s.h + 'px' }
    if (i !== this.at) { this.at = i; if (z) this.label.textContent = z.name }
    if (i >= 0) this.seen.add(i)
    g.setTransform(s.r, 0, 0, s.r, 0, 0); g.clearRect(0, 0, s.w, s.h)
    // thợ săn: phòng đã ghé thì tối đi, để biết còn sót chỗ nào
    if (hunter) { g.fillStyle = 'rgba(12,16,22,.5)'; for (const q of this.seen) { const o = m.zones[q]; if (o.y === Y0) g.fillRect(X(o.x - o.w / 2), Z(o.z - o.d / 2), o.w * k, o.d * k) } }
    if (z) { g.fillStyle = hunter ? 'rgba(216,58,52,.6)' : 'rgba(44,156,146,.7)'; g.fillRect(X(z.x - z.w / 2), Z(z.z - z.d / 2), z.w * k, z.d * k) }
    g.drawImage(this.layer(s, Y0), 0, 0, s.w, s.h)
    if (this.rad) { const q = (performance.now() - this.rad.t) / 2600; if (q > 1) this.rad = null; else { g.globalAlpha = 1 - q; g.strokeStyle = '#ff8f80'; g.lineWidth = 2; g.beginPath(); g.arc(X(this.rad.x), Z(this.rad.z), this.rad.r * k * Math.min(1, q * 5), 0, 7); g.stroke(); g.globalAlpha = 1 } }
    const touch = document.body.classList.contains('touch'), R = this.big ? 7 : touch ? 4.2 : 5, F = this.big ? 14 : touch ? 6 : 9.5, ix = x => Math.min(s.w - F - 2, Math.max(F + 2, X(x))), iz = z => Math.min(s.h - F - 2, Math.max(F + 2, Z(z))), other = (x, z, y) => { if (m.base(y || 0) === Y0) return; const a = X(x) + R * 1.5, b = Z(z), u = m.base(y || 0) > Y0 ? -1 : 1; g.fillStyle = '#fff'; g.beginPath(); g.moveTo(a - R * 0.7, b - u * R * 0.5); g.lineTo(a + R * 0.7, b - u * R * 0.5); g.lineTo(a, b + u * R * 0.7); g.fill() } // mũi tên: ở tầng trên hay tầng dưới
    g.strokeStyle = '#27323f'; g.lineWidth = 1.2
    for (const q of stars) { const a = X(q[1]), b = Z(q[2]); g.beginPath(); for (let j = 0; j < 10; j++) { const u = j * 0.6283 - 1.5708, e = R * (j % 2 ? 0.6 : 1.35); g.lineTo(a + Math.cos(u) * e, b + Math.sin(u) * e) } g.closePath(); g.fillStyle = '#ffd23e'; g.fill(); g.stroke(); other(q[1], q[2], q[4]) }
    for (const q of bombs) { const a = X(q[1]), b = Z(q[2]); g.fillStyle = '#dfe9e6'; g.strokeStyle = '#27323f'; g.lineWidth = 1.2; for (const w of [1, 0]) { g.beginPath(); for (const [u, v, e] of [[-0.6, 0.2, 0.62], [0.6, 0.2, 0.62], [0, -0.35, 0.8]]) { g.moveTo(a + u * R + e * R, b + v * R); g.arc(a + u * R, b + v * R, e * R, 0, 7) } if (w) g.stroke(); else g.fill() } other(q[1], q[2], q[3]) } // bom khói: một cụm mây nhỏ
    for (const p of ppl) { this.face(g, ix(p.x), iz(p.z), F, p); const d = m.base(p.y || 0); if (d !== Y0) other(p.x + (F - R) / k, p.z, p.y) }
    // mình: ảnh có mũi nhọn chỉ hướng đang nhìn
    g.save(); g.translate(ix(me.x), iz(me.z)); g.rotate(Math.PI - me.yaw); g.beginPath(); g.moveTo(0, -F * 2.05); g.lineTo(F * 0.95, -F * 0.55); g.lineTo(-F * 0.95, -F * 0.55); g.closePath(); g.fillStyle = '#ffd23e'; g.strokeStyle = '#27323f'; g.lineWidth = 1.6; g.lineJoin = 'round'; g.stroke(); g.fill(); g.restore()
    this.face(g, ix(me.x), iz(me.z), F, { ...self, k: 'me' })
  }
}
