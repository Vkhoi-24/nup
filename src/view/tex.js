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
    for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(${R.chance(0.5) ? '255,255,255' : '60,60,60'},.035)`; g.beginPath(); g.arc(R() * w, R() * h, 1 + R() * 4, 0, 7); g.fill() }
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

// nắng qua cửa sổ: bốn ô kính, mờ dần khi ra xa
export const rayTex = () => once('ray', () => canvasTex(128, 128, (g, w, h) => {
  g.fillStyle = '#000'; g.fillRect(0, 0, w, h); g.shadowColor = '#fff'; g.shadowBlur = 5; g.fillStyle = '#fff'
  for (const x of [12, 68]) for (const [y, k] of [[10, 34], [50, 68]]) g.fillRect(x, y, 48, k)
  g.shadowBlur = 0; g.globalCompositeOperation = 'multiply'; const q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, '#fff'); q.addColorStop(1, '#222'); g.fillStyle = q; g.fillRect(0, 0, w, h)
}))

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

// ===== sàn thêm cho các map mới =====
const speck = (g, w, h, R, n, cs, r0, r1) => { for (let i = 0; i < n; i++) { g.fillStyle = R.pick(cs); g.beginPath(); g.ellipse(R() * w, R() * h, r0 + R() * r1, r0 + R() * r1, R() * 3, 0, 7); g.fill() } }
const tiles = (g, w, n, f, gap, gapC) => { const s = w / n; g.fillStyle = gapC; g.fillRect(0, 0, w, w); for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { g.fillStyle = f(i, j); g.fillRect(i * s + gap / 2, j * s + gap / 2, s - gap, s - gap) } }
const FX = {
  herring: (g, w, h, R) => { const a = 128, b = 32; g.fillStyle = '#a87447'; g.fillRect(0, 0, w, h); const cs = ['#b98a5a', '#c1946a', '#ad7f50', '#c79c70', '#b4844f']; for (let r = -5; r < 21; r++) for (let c = -1; c < 3; c++) { const x = r * b + c * 256 - 0, y = r * b; for (const [X, Y, W, H] of [[x, y, a, b], [x + a, y - 96, b, a]]) for (const oy of [-512, 0, 512]) { g.fillStyle = cs[(((r + 32) % 16) * 3 + ((c + 4) % 2) * 2 + (W > H ? 0 : 2)) % 5]; g.fillRect(X + 1, Y + oy + 1, W - 2, H - 2); g.fillStyle = 'rgba(80,45,18,.1)'; for (let q = 0; q < 3; q++) W > H ? g.fillRect(X + 3, Y + oy + 6 + q * 9, W - 6, 2) : g.fillRect(X + 6 + q * 9, Y + oy + 3, 2, H - 6) } } },
  terrazzo: (g, w, h, R) => { g.fillStyle = '#e9e2d6'; g.fillRect(0, 0, w, h); speck(g, w, h, R, 620, ['#c9b9a2', '#b0584a', '#6f8f92', '#d9a74a', '#8a8076', '#fffaf0'], 1.5, 5); g.strokeStyle = 'rgba(120,110,95,.35)'; g.lineWidth = 3; g.strokeRect(0, 0, w, h) },
  martA: (g, w, h, R) => { tiles(g, w, 4, (i, j) => ['#eceae4', '#e6e4dd', '#f0eee9'][(i * 3 + j) % 3], 3, '#cbc8bf'); speck(g, w, h, R, 260, ['rgba(120,115,105,.12)', 'rgba(255,255,255,.3)'], 1, 3) },
  martB: (g, w, h, R) => { tiles(g, w, 4, (i, j) => (i + j) % 2 ? '#dfe9ec' : '#cfdde2', 3, '#b4c4ca'); speck(g, w, h, R, 200, ['rgba(80,110,120,.08)'], 1, 3) },
  checker: (g, w, h, R) => { tiles(g, w, 4, (i, j) => (i + j) % 2 ? '#f0e8d8' : '#46695f', 2, '#8f8a7c'); speck(g, w, h, R, 240, ['rgba(255,255,255,.06)', 'rgba(0,0,0,.06)'], 2, 9) },
  checker2: (g, w, h, R) => { tiles(g, w, 4, (i, j) => (i + j) % 2 ? '#f2e6c8' : '#c97a5e', 3, '#a8947c'); speck(g, w, h, R, 260, ['rgba(255,255,255,.07)', 'rgba(0,0,0,.06)'], 2, 9) },
  terracotta: (g, w, h, R) => { tiles(g, w, 4, () => R.pick(['#c98a66', '#c07f5b', '#d19672', '#b9764f']), 6, '#a99a86'); speck(g, w, h, R, 300, ['rgba(255,240,220,.08)', 'rgba(90,40,20,.08)'], 1, 6) },
  bath: (g, w, h, R) => { tiles(g, w, 8, (i, j) => (i % 2 && j % 2) ? '#4f8f98' : R.pick(['#eef3f2', '#e4ecea', '#f5f8f7']), 3, '#b9c9c8') },
  epoxy: (g, w, h, R) => { g.fillStyle = '#9fb0ae'; g.fillRect(0, 0, w, h); speck(g, w, h, R, 1400, ['rgba(255,255,255,.045)', 'rgba(40,60,60,.035)'], 1, 7); g.strokeStyle = 'rgba(60,80,80,.25)'; g.lineWidth = 2; g.strokeRect(0, 0, w, h) },
  asphalt: (g, w, h, R) => { g.fillStyle = '#73777a'; g.fillRect(0, 0, w, h); speck(g, w, h, R, 5000, ['rgba(255,255,255,.1)', 'rgba(20,20,25,.16)', 'rgba(190,180,160,.12)'], 0.6, 1.8); speck(g, w, h, R, 22, ['rgba(30,30,35,.07)'], 14, 50) },
  stone: (g, w, h, R) => { g.fillStyle = '#8d8577'; g.fillRect(0, 0, w, h); const H = w / 8; for (let r = 0; r < 8; r++) { let x = -R.int(40); const x0 = x; while (x < w + x0) { const L = 46 + R.int(58); g.fillStyle = R.pick(['#bcb09c', '#b0a48f', '#c6bba8', '#a89c88', '#c0b19a']); for (const o of [0, w]) { g.beginPath(); g.roundRect(x + o + 2, r * H + 2, Math.min(L, w + x0 - x) - 4, H - 4, 8); g.fill() } x += L } } speck(g, w, h, R, 900, ['rgba(255,255,255,.08)', 'rgba(60,50,40,.08)'], 1, 4) },
  stoneL: (g, w, h, R) => { tiles(g, w, 3, () => R.pick(['#ece3d0', '#e4dac5', '#f1e9d9']), 5, '#c9bda6'); speck(g, w, h, R, 700, ['rgba(255,255,255,.18)', 'rgba(150,130,100,.1)'], 1, 5) },
  brick: (g, w, h, R) => { g.fillStyle = '#8a7468'; g.fillRect(0, 0, w, h); const H = w / 12; for (let r = 0; r < 12; r++) for (let c = -1; c < 6; c++) { g.fillStyle = R.pick(['#b06a50', '#a55f47', '#bb775c', '#9c5941', '#c08468']); g.fillRect(c * (w / 6) + (r % 2 ? w / 12 : 0) + 2, r * H + 2, w / 6 - 4, H - 4) } speck(g, w, h, R, 500, ['rgba(255,230,210,.07)', 'rgba(40,10,0,.08)'], 1, 6) },
  grass: (g, w, h, R) => { g.fillStyle = '#7da556'; g.fillRect(0, 0, w, h); speck(g, w, h, R, 90, ['rgba(120,170,70,.35)', 'rgba(70,120,50,.28)'], 14, 34); for (let i = 0; i < 5200; i++) { g.strokeStyle = R.pick(['rgba(155,195,95,.5)', 'rgba(70,115,45,.45)', 'rgba(110,155,70,.5)']); g.lineWidth = 1.4; const x = R() * w, y = R() * h; g.beginPath(); g.moveTo(x, y); g.lineTo(x + R.range(-3, 3), y - 4 - R() * 6); g.stroke() } },
  grassS: (g, w, h, R) => { FX.sand(g, w, h, R); for (let i = 0; i < 30; i++) { const x = R() * w, y = R() * h, q = 40 + R() * 80; for (const [a, b] of [[0, 0], [w, 0], [-w, 0], [0, h], [0, -h]]) { const c = g.createRadialGradient(x + a, y + b, 0, x + a, y + b, q); c.addColorStop(0, 'rgba(128,160,82,.55)'); c.addColorStop(1, 'rgba(128,160,82,0)'); g.fillStyle = c; g.fillRect(x + a - q, y + b - q, q * 2, q * 2) } } for (let i = 0; i < 3600; i++) { g.strokeStyle = R.pick(['rgba(125,165,80,.6)', 'rgba(90,130,60,.5)']); g.lineWidth = 1.4; const x = R() * w, y = R() * h; g.beginPath(); g.moveTo(x, y); g.lineTo(x + R.range(-3, 3), y - 4 - R() * 6); g.stroke() } },
  sand: (g, w, h, R) => { g.fillStyle = '#ead3a0'; g.fillRect(0, 0, w, h); for (let r = 0; r < 20; r++) { g.strokeStyle = r % 2 ? 'rgba(255,245,215,.28)' : 'rgba(170,135,80,.14)'; g.lineWidth = 5; g.beginPath(); for (let x = 0; x <= w; x += 8) g.lineTo(x, r * (h / 20) + Math.sin((x / w) * Math.PI * 4 + r * 1.3) * 5); g.stroke() } speck(g, w, h, R, 4200, ['rgba(255,250,230,.35)', 'rgba(150,115,65,.22)'], 0.6, 1.3) },
  deck: (g, w, h, R) => { const n = 8, H = h / n; for (let r = 0; r < n; r++) { g.fillStyle = R.pick(['#b98f62', '#af8558', '#c39a6d', '#a97f53']); g.fillRect(0, r * H, w, H); for (let i = 0; i < 9; i++) { g.fillStyle = 'rgba(80,50,25,.1)'; g.fillRect(0, r * H + R() * H, w, 1 + R() * 2) } g.fillStyle = 'rgba(50,30,15,.6)'; g.fillRect(0, r * H, w, 4); const x = R.int(w); g.fillRect(x, r * H, 4, H); g.fillStyle = 'rgba(50,40,30,.5)'; for (const q of [x - 12, x + 14]) { g.beginPath(); g.arc(q, r * H + H / 2, 3, 0, 7); g.fill() } } },
  court: (g, w, h, R) => { const n = 12, H = h / n; for (let r = 0; r < n; r++) { let x = -R.int(150); while (x < w) { const L = 140 + R.int(140); g.fillStyle = R.pick(['#d9a566', '#d39d5d', '#deac70', '#cf9856']); g.fillRect(x, r * H, L, H); g.fillStyle = 'rgba(110,65,25,.3)'; g.fillRect(x, r * H, 1.5, H); x += L } g.fillStyle = 'rgba(110,65,25,.25)'; g.fillRect(0, r * H, w, 1.5) } },
  carpetD: (g, w, h, R) => { tiles(g, w, 2, (i, j) => (i + j) % 2 ? '#7a3f3a' : '#84463f', 0, '#7a3f3a'); for (let i = 0; i < 5200; i++) { g.fillStyle = `rgba(${R.chance(0.5) ? '255,230,200' : '0,0,0'},.06)`; g.fillRect(R() * w, R() * h, 2, 2) } for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { g.fillStyle = 'rgba(230,185,100,.4)'; g.save(); g.translate((i + 0.5) * (w / 4), (j + 0.5) * (h / 4)); g.rotate(0.785); g.fillRect(-7, -7, 14, 14); g.restore() } },
  carpetE: (g, w, h, R) => { g.fillStyle = '#8fc0c6'; g.fillRect(0, 0, w, h); for (let i = 0; i < 5000; i++) { g.fillStyle = `rgba(${R.chance(0.5) ? '255,255,255' : '0,0,0'},.05)`; g.fillRect(R() * w, R() * h, 2, 2) } speck(g, w, h, R, 34, ['rgba(255,255,255,.5)', 'rgba(246,201,110,.7)', 'rgba(238,125,105,.6)'], 7, 7) }
}
export const FLOOR = { // cỡ ô lặp (mét), độ nhám
  carpetA: [2, 0.95], carpetB: [2, 0.95], carpetC: [2, 0.95], carpetD: [2.4, 0.95], carpetE: [2.6, 0.95], wood: [3, 0.45], herring: [2.6, 0.42], tile: [1.4, 0.35], terrazzo: [2, 0.3], martA: [2.4, 0.26], martB: [2.4, 0.28], checker: [2.4, 0.34], checker2: [2.4, 0.38],
  terracotta: [2, 0.6], bath: [1.6, 0.25], concrete: [3, 0.8], epoxy: [5, 0.3], asphalt: [4, 0.95], stone: [3.2, 0.85], stoneL: [2.4, 0.6], brick: [2.2, 0.85], grass: [3.4, 1], grassS: [4, 1], sand: [4, 1], deck: [2.2, 0.7], court: [3.6, 0.32]
}
export const floorMap = k => (FX[k] ? once('fx' + k, () => canvasTex(512, 512, (g, w, h) => FX[k](g, w, h, rng(91)), true)) : floorTex(k))

// ===== bầu trời và cảnh ngoài cửa sổ =====
const cloud = (g, x, y, s, a, c = '255,255,255') => { for (const [dx, dy, r] of [[0, 0, 1], [-1.1, 0.2, 0.7], [1.15, 0.22, 0.75], [0.5, -0.35, 0.8], [-0.55, -0.25, 0.65], [2, 0.4, 0.45], [-1.9, 0.42, 0.42]]) { const R = r * s, q = g.createRadialGradient(x + dx * s, y + dy * s * 0.6, 0, x + dx * s, y + dy * s * 0.6, R); q.addColorStop(0, `rgba(${c},${a})`); q.addColorStop(0.55, `rgba(${c},${a * 0.6})`); q.addColorStop(1, `rgba(${c},0)`); g.fillStyle = q; g.fillRect(x + dx * s - R, y + dy * s * 0.6 - R, R * 2, R * 2) } }
const wrap = (g, w, x, ...a) => { for (const o of [-w, 0, w]) cloud(g, x + o, ...a) } // vẽ lặp hai mép để bầu trời không có vệt nối
export const skyTex = kind => once('sky' + kind, () => canvasTex(2048, 1024, (g, w, h) => {
  const R = rng(kind.length * 31 + 5), S = { day: [[0, '#6faac4'], [0.3, '#a5d0d6'], [0.46, '#dcece2'], [0.51, '#cddcc6'], [1, '#9db58a']], sea: [[0, '#5fa6c2'], [0.28, '#98cdd6'], [0.46, '#dceee6'], [0.5, '#d2e7e1'], [1, '#bfdcd6']], dusk: [[0, '#1f2354'], [0.2, '#3a3576'], [0.36, '#7a4a8c'], [0.45, '#d9766a'], [0.495, '#f7b56a'], [0.52, '#8a5a5a'], [1, '#4a3a44']] }[kind]
  const q = g.createLinearGradient(0, 0, 0, h); for (const [a, c] of S) q.addColorStop(a, c); g.fillStyle = q; g.fillRect(0, 0, w, h)
  if (kind === 'dusk') { for (let i = 0; i < 420; i++) { const y = R() * R() * h * 0.42; g.fillStyle = `rgba(255,250,230,${0.25 + R() * 0.65})`; g.beginPath(); g.arc(R() * w, y, 0.7 + R() * 1.3, 0, 7); g.fill() } const mx = 520, my = 210; let m = g.createRadialGradient(mx, my, 20, mx, my, 150); m.addColorStop(0, 'rgba(255,240,200,.55)'); m.addColorStop(1, 'rgba(255,240,200,0)'); g.fillStyle = m; g.fillRect(mx - 150, my - 150, 300, 300); g.fillStyle = '#fff4d4'; g.beginPath(); g.arc(mx, my, 34, 0, 7); g.fill(); for (let i = 0; i < 9; i++) wrap(g, w, R() * w, h * (0.36 + R() * 0.1), 40 + R() * 60, 0.32, '255,150,130') }
  else for (let i = 0; i < 15; i++) wrap(g, w, R() * w, h * (0.16 + R() * 0.27), 26 + R() * 62, 0.55)
}))
export const gardenTex = () => once('gwin', () => canvasTex(1024, 512, (g, w, h) => {
  const s = g.createLinearGradient(0, 0, 0, h); s.addColorStop(0, '#9cc8d2'); s.addColorStop(0.6, '#dfece4'); s.addColorStop(1, '#eef0da'); g.fillStyle = s; g.fillRect(0, 0, w, h)
  const R = rng(19); for (let i = 0; i < 5; i++) cloud(g, 90 + i * 210, 80 + R() * 60, 34, 0.7)
  for (const [c, y, r, n] of [['#b4cdb4', 0.68, 60, 18], ['#88ae8c', 0.8, 58, 18], ['#628f6e', 0.95, 60, 16]]) for (let i = 0; i < n; i++) { g.fillStyle = c; g.beginPath(); g.arc((i / n) * w + R() * 30, h * y + R() * 26, r * (0.7 + R() * 0.6), 0, 7); g.fill(); g.fillStyle = 'rgba(255,255,220,.1)'; g.beginPath(); g.arc((i / n) * w + R() * 30 - 12, h * y - 14, r * 0.4, 0, 7); g.fill() }
}))
export const waterTex = () => once('water', () => canvasTex(512, 512, (g, w, h) => {
  g.fillStyle = '#45a0a8'; g.fillRect(0, 0, w, h); const R = rng(3)
  for (let i = 0; i < 130; i++) { const x = R() * w, y = R() * h, L = 30 + R() * 90; g.strokeStyle = R.pick(['rgba(255,255,255,.22)', 'rgba(20,110,150,.22)', 'rgba(160,235,245,.25)']); g.lineWidth = 2 + R() * 3; for (const o of [-w, 0, w]) { g.beginPath(); g.moveTo(x + o, y); g.quadraticCurveTo(x + o + L / 2, y - 7 - R() * 6, x + o + L, y); g.stroke() } }
}, true))
export const foamTex = () => once('foam', () => canvasTex(1024, 128, (g, w, h) => { const R = rng(8); for (let k = 0; k < 2; k++) for (let x = 0; x < w; x += 5) { const y = h * (0.45 + k * 0.28) + Math.sin((x / w) * Math.PI * 8 + k) * 10 + Math.sin((x / w) * Math.PI * 22) * 5; for (let i = 0; i < 3; i++) { g.fillStyle = `rgba(255,255,255,${0.35 - k * 0.12})`; g.beginPath(); g.arc(x + R() * 7, y + R() * 11, 3 + R() * 6, 0, 7); g.fill() } } }, true))

// bóng đổ mềm dưới chân tường và nội thất, vẽ một lần cho cả map
// Bóng mềm dưới chân đồ đạc và chân tường. b0: vùng cần vẽ, y0: cao độ sàn
export function aoTex(map, px, b0 = { x0: -map.W / 2, x1: map.W / 2, z0: -map.D / 2, z1: map.D / 2 }, y0 = 0) {
  const w = Math.round((b0.x1 - b0.x0) * px), h = Math.round((b0.z1 - b0.z0) * px), OFF = 9000
  return canvasTex(w, h, g => {
    const R = rng(map.seed ^ 5), X = x => (x - b0.x0) * px, Zt = z => (z - b0.z0) * px
    g.fillStyle = '#000'
    const cast = (b, blur, a, grow = 0) => { g.shadowColor = `rgba(24,16,10,${a})`; g.shadowBlur = blur * px; g.shadowOffsetX = OFF; if (b.poly) { g.beginPath(); for (const [x, z] of b.poly) g.lineTo(X(x) - OFF, Zt(z)); g.fill() } else g.fillRect(X(b.x0 - grow) - OFF, Zt(b.z0 - grow), (b.x1 - b.x0 + grow * 2) * px, (b.z1 - b.z0 + grow * 2) * px) }
    for (const q of map.world.boxes) {
      if (q.y1 < y0 + 0.05 || (q.stair && y0)) continue
      const b = { ...q, y0: q.y0 - y0 }; if (b.y0 < -0.2) continue
      if (b.furn) { if (b.y0 < 0.35) { cast(b, 0.5, 0.42, 0.05); cast(b, 0.14, 0.5) } else if (b.y0 < 1.2) cast(b, 0.45, 0.34, -0.04) }
      else if (b.y0 < 0.5) { cast(b, 1.3, 0.34, 0.12); cast(b, 0.28, 0.42) }
    }
    g.shadowColor = 'transparent'; g.shadowOffsetX = 0
    for (let i = 0; i < 26; i++) { const x = R() * w, y = R() * h, r = (1.5 + R() * 3) * px, q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, 'rgba(50,35,20,.07)'); q.addColorStop(1, 'rgba(50,35,20,0)'); g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2) }
  })
}

// cụm khói mềm: nhiều đốm mờ chồng lên nhau
export const puffTex = () => {
  const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = c.height = 128
  for (let i = 0; i < 46; i++) { const a = i * 2.4, r = Math.sqrt(i / 46) * 40, x = 64 + Math.cos(a) * r, y = 64 + Math.sin(a) * r, q = 12 + ((i * 7) % 5) * 2.6, h = g.createRadialGradient(x, y, 0, x, y, q); h.addColorStop(0, 'rgba(255,255,255,.34)'); h.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = h; g.fillRect(0, 0, 128, 128) }
  return new THREE.CanvasTexture(c)
}
