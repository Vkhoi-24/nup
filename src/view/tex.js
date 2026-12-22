import * as THREE from 'three'
import { rng } from '../core/rng.js'
export const FONT = '"Be Vietnam Pro",system-ui,sans-serif'
export function canvasTex(w, h, draw, repeat) {
  const c = document.createElement('canvas'); c.width = w; c.height = h
  draw(c.getContext('2d'), w, h)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping }
  return t
}
const memo = new Map()
const once = (k, f) => { if (!memo.has(k)) memo.set(k, f()); return memo.get(k) }

export const floorTex = kind => once('fl' + kind, () => {
  const R = rng(77)
  if (kind === 'wood') return canvasTex(512, 512, (g, w, h) => {
    const cs = ['#c79b6d', '#bf9263', '#cda377', '#b98b5d', '#c4976a']
    for (let r = 0; r < 8; r++) { let x = -R.int(120); while (x < w) { const L = 130 + R.int(110); g.fillStyle = R.pick(cs); g.fillRect(x, r * 64, L, 64); g.fillStyle = 'rgba(70,40,15,.35)'; g.fillRect(x, r * 64, 2, 64); for (let i = 0; i < 5; i++) { g.fillStyle = 'rgba(90,55,25,.07)'; g.fillRect(x + 4, r * 64 + R.int(60), L - 8, 1 + R.int(3)) } x += L } g.fillStyle = 'rgba(70,40,15,.35)'; g.fillRect(0, r * 64, w, 2) }
  }, true)
  if (kind === 'tile') return canvasTex(256, 256, (g, w) => {
    for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) { g.fillStyle = (i + j) % 2 ? '#e9e2d3' : '#a9c9c4'; g.fillRect(i * 128, j * 128, 128, 128) }
    g.strokeStyle = 'rgba(90,100,100,.35)'; g.lineWidth = 3; g.strokeRect(0, 0, 128, 128); g.strokeRect(128, 128, 128, 128); g.strokeRect(0, 0, w, w)
  }, true)
  if (kind === 'concrete') return canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#b9b7b0'; g.fillRect(0, 0, w, h)
    for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(${R.chance(0.5) ? '255,255,255' : '60,60,60'},.05)`; g.beginPath(); g.arc(R() * w, R() * h, 1 + R() * 7, 0, 7); g.fill() }
    g.strokeStyle = 'rgba(70,70,70,.3)'; g.lineWidth = 2; g.strokeRect(0, 0, w, h)
  }, true)
  const base = { carpetA: ['#7f93a6', '#768a9e'], carpetB: ['#8ea394', '#84998a'], carpetC: ['#a69488', '#9c8a7e'], rug: ['#d7b27c', '#cfa76e'] }[kind] || ['#7f93a6', '#768a9e']
  return canvasTex(256, 256, (g, w, h) => {
    for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) { g.fillStyle = base[(i + j) % 2]; g.fillRect(i * 128, j * 128, 128, 128) }
    for (let i = 0; i < 5200; i++) { g.fillStyle = `rgba(${R.chance(0.5) ? '255,255,255' : '0,0,0'},.055)`; g.fillRect(R() * w, R() * h, 2, 2) }
  }, true)
})
export const ceilTex = () => once('ceil', () => canvasTex(256, 256, (g, w, h) => {
  g.fillStyle = '#efece5'; g.fillRect(0, 0, w, h)
  g.strokeStyle = '#d9d5cb'; g.lineWidth = 3
  for (let i = 0; i <= 4; i++) { g.beginPath(); g.moveTo(i * 64, 0); g.lineTo(i * 64, h); g.moveTo(0, i * 64); g.lineTo(w, i * 64); g.stroke() }
}, true))
export const windowTex = () => once('win', () => canvasTex(1024, 512, (g, w, h) => {
  const s = g.createLinearGradient(0, 0, 0, h); s.addColorStop(0, '#8fc9ee'); s.addColorStop(0.7, '#d8eefa'); s.addColorStop(1, '#fdf3dc'); g.fillStyle = s; g.fillRect(0, 0, w, h)
  const R = rng(9)
  g.fillStyle = 'rgba(255,255,255,.8)'; for (const [x, y, r] of [[180, 110, 34], [225, 100, 46], [275, 114, 32], [690, 160, 28], [730, 150, 38], [775, 163, 27]]) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill() }
  for (const [c, hh, n] of [['#b8cfdf', 190, 15], ['#93b2c9', 130, 13], ['#7396b1', 80, 12]]) for (let i = 0; i < n; i++) { const bw = 50 + R() * 60, bh = hh + R() * 110, x = (i / n) * w + R() * 20; g.fillStyle = c; g.fillRect(x, h - bh, bw, bh); g.fillStyle = 'rgba(255,248,220,.5)'; for (let a = 8; a < bw - 8; a += 14) for (let b = 10; b < bh; b += 18) if (R() < 0.45) g.fillRect(x + a, h - bh + b, 6, 8) }
}, false))
export const blobTex = () => once('blob', () => canvasTex(64, 64, g => { const r = g.createRadialGradient(32, 32, 2, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.45, 'rgba(255,255,255,.75)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64) }))

export const labelTex = (text, o = {}) => once('lb' + text + JSON.stringify(o), () => {
  const fs = o.size || 44, pad = o.pad == null ? 22 : o.pad
  const m = document.createElement('canvas').getContext('2d'); m.font = `${o.weight || 700} ${fs}px ${FONT}`
  const w = Math.ceil(m.measureText(text).width) + pad * 2, h = fs + pad * 1.3
  const t = canvasTex(w, h, g => {
    if (o.bg) { g.fillStyle = o.bg; g.beginPath(); g.roundRect(1, 1, w - 2, h - 2, o.round == null ? 12 : o.round); g.fill() }
    if (o.line) { g.strokeStyle = o.line; g.lineWidth = 5; g.beginPath(); g.roundRect(4, 4, w - 8, h - 8, 10); g.stroke() }
    g.font = `${o.weight || 700} ${fs}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'
    if (o.stroke) { g.lineWidth = fs * 0.22; g.lineJoin = 'round'; g.strokeStyle = o.stroke; g.strokeText(text, w / 2, h / 2 + fs * 0.04) }
    g.fillStyle = o.color || '#27323f'; g.fillText(text, w / 2, h / 2 + fs * 0.04)
  })
  t.userData = { ar: w / h }
  return t
})
export const posterTex = i => once('po' + i, () => canvasTex(384, 512, (g, w, h) => {
  const P = [
    ['#ee6a58', '#fff6e6', ['TÀI SẢN', 'NÀO', 'BIẾT ĐI?'], 'Báo ngay phòng Kiểm kê'],
    ['#2c9c92', '#fff6e6', ['HỌP', '15 PHÚT', '= 2 TIẾNG'], 'Phòng Hành chính'],
    ['#f2b134', '#27323f', ['CỐC AI', 'NẤY', 'RỬA'], 'Pantry không có tiên ốc'],
    ['#2f5178', '#fff6e6', ['KPI:', 'ĐỪNG', 'BỊ BẮT'], 'Mục tiêu quý IV']
  ][i % 4]
  g.fillStyle = '#fbf7ee'; g.fillRect(0, 0, w, h); g.fillStyle = P[0]; g.fillRect(18, 18, w - 36, h - 36)
  g.fillStyle = P[1]; g.textAlign = 'center'; g.textBaseline = 'middle'
  P[2].forEach((s, k) => { let f = 84; g.font = `900 ${f}px ${FONT}`; while (g.measureText(s).width > w - 80) g.font = `900 ${(f -= 3)}px ${FONT}`; g.fillText(s, w / 2, 130 + k * 98) })
  g.font = `500 24px ${FONT}`; g.fillText(P[3], w / 2, h - 66)
}))
