import { scr } from './screen.js'
// Bản đồ nhỏ góc trái: phòng, hẻm, tường, cửa. Chỉ vẽ những gì người chơi được phép biết:
// chính mình, thợ săn khác (nếu là thợ săn), vùng vừa dò. Không bao giờ vẽ người trốn hay tiếng kêu.
export class MiniMap {
  constructor(root) { this.root = root; this.cv = root.querySelector('canvas'); this.g = this.cv.getContext('2d'); this.label = root.querySelector('span'); this.big = false; this.lay = {} }
  set(map) { this.map = map; this.lay = {}; this.seen = new Set(); this.at = -1; this.rad = null; this.toggle(false) }
  toggle(v = !this.big) { this.big = v; this.root.classList.toggle('big', v) }
  size() {
    const m = this.map, touch = document.body.classList.contains('touch'), w = this.big ? Math.min(scr.w * 0.82, scr.h * 0.62 * (m.W / m.D), 980) : touch ? (scr.w < 560 ? 132 : 150) : Math.min(232, scr.w * 0.2)
    const r = Math.min(2, devicePixelRatio || 1); return { w: Math.round(w), h: Math.round((w * m.D) / m.W), r }
  }
  layer(s) { // phần tĩnh, vẽ một lần cho mỗi cỡ
    const key = s.w + '|' + s.r + '|' + this.big; if (this.lay.key === key) return this.lay.cv
    const m = this.map, c = document.createElement('canvas'), k = s.w / m.W, g = c.getContext('2d'); c.width = s.w * s.r; c.height = s.h * s.r; g.scale(s.r, s.r)
    const X = x => (x + m.W / 2) * k, Z = z => (z + m.D / 2) * k
    for (const z of m.zones) { g.fillStyle = z.lane ? 'rgba(242,177,52,.34)' : z.sky ? 'rgba(126,196,128,.24)' : 'rgba(255,255,255,.12)'; g.fillRect(X(z.x - z.w / 2), Z(z.z - z.d / 2), z.w * k, z.d * k) }
    for (const w of m.walls) { const low = w.kind !== 'outer' && w.kind !== 'edge' && w.h < 1.6; g.fillStyle = low ? 'rgba(251,247,238,.42)' : 'rgba(251,247,238,.95)'; const a = X(Math.max(-m.W / 2, w.x0)), b = Z(Math.max(-m.D / 2, w.z0)), q = X(Math.min(m.W / 2, w.x1)), e = Z(Math.min(m.D / 2, w.z1)), t = this.big ? 3 : 1.7; g.fillRect(Math.min(a, s.w - t), Math.min(b, s.h - t), Math.max(t, q - a), Math.max(t, e - b)) }
    if (this.big) { g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fbf7ee'; const done = new Set(); for (const z of m.zones) { if (z.lane && done.has(z.name)) continue; done.add(z.name); const fs = Math.min(15, (z.w * k) / (z.name.length * 0.66)); if (z.w < 4 || fs < 8) continue; g.font = `700 ${fs}px "Be Vietnam Pro",sans-serif`; g.fillText(z.name, X(z.x), Z(z.z)) } }
    this.lay = { key, cv: c }; return c
  }
  room(x, z) { const l = this.map.zones; for (let i = 0; i < l.length; i++) if (Math.abs(x - l[i].x) <= l[i].w / 2 && Math.abs(z - l[i].z) <= l[i].d / 2) return i; return -1 }
  ping(x, z, r) { this.rad = { x, z, r, t: performance.now() } }
  draw(me, hunter, mates) {
    if (!this.map) return
    const s = this.size(), m = this.map, k = s.w / m.W, g = this.g, X = x => (x + m.W / 2) * k, Z = z => (z + m.D / 2) * k, i = this.room(me.x, me.z), z = m.zones[i]
    if (this.cv.width !== s.w * s.r || this.cv.height !== s.h * s.r) { this.cv.width = s.w * s.r; this.cv.height = s.h * s.r; this.cv.style.width = s.w + 'px'; this.cv.style.height = s.h + 'px' }
    if (i !== this.at) { this.at = i; if (z) this.label.textContent = z.name }
    if (i >= 0) this.seen.add(i)
    g.setTransform(s.r, 0, 0, s.r, 0, 0); g.clearRect(0, 0, s.w, s.h)
    // thợ săn: phòng đã ghé thì tối đi, để biết còn sót chỗ nào
    if (hunter) { g.fillStyle = 'rgba(12,16,22,.5)'; for (const q of this.seen) { const o = m.zones[q]; g.fillRect(X(o.x - o.w / 2), Z(o.z - o.d / 2), o.w * k, o.d * k) } }
    if (z) { g.fillStyle = hunter ? 'rgba(216,58,52,.6)' : 'rgba(44,156,146,.7)'; g.fillRect(X(z.x - z.w / 2), Z(z.z - z.d / 2), z.w * k, z.d * k) }
    g.drawImage(this.layer(s), 0, 0, s.w, s.h)
    if (this.rad) { const q = (performance.now() - this.rad.t) / 2600; if (q > 1) this.rad = null; else { g.globalAlpha = 1 - q; g.strokeStyle = '#ff8f80'; g.lineWidth = 2; g.beginPath(); g.arc(X(this.rad.x), Z(this.rad.z), this.rad.r * k * Math.min(1, q * 5), 0, 7); g.stroke(); g.globalAlpha = 1 } }
    const R = this.big ? 7 : 4.2
    for (const p of mates) { g.fillStyle = '#ff8f80'; g.strokeStyle = '#27323f'; g.lineWidth = 1.5; g.beginPath(); g.arc(X(p.x), Z(p.z), R * 0.8, 0, 7); g.fill(); g.stroke() }
    g.save(); g.translate(X(me.x), Z(me.z)); g.rotate(Math.PI - me.yaw); g.beginPath(); g.moveTo(0, -R * 1.7); g.lineTo(R * 1.15, R * 1.15); g.lineTo(0, R * 0.5); g.lineTo(-R * 1.15, R * 1.15); g.closePath(); g.fillStyle = '#f2b134'; g.strokeStyle = '#27323f'; g.lineWidth = 1.6; g.lineJoin = 'round'; g.fill(); g.stroke(); g.restore()
  }
}
