// Bộ dựng khối: mỗi đỉnh mang màu và loại vật liệu (gỗ, vải, kim loại...) nên cả map chỉ cần một vật liệu duy nhất.
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

export const C = {
  ink: '#27323f', char: '#3b4652', grey: '#8b97a3', light: '#cfd6dc', white: '#f3f1ec', paper: '#fbf7ee', cream: '#efe3cd',
  teal: '#2c9c92', coral: '#ee6a58', mustard: '#f2b134', sky: '#5b9bd5', navy: '#2f5178', leaf: '#4f9d5d', leaf2: '#74b868', wood: '#c8976a', wood2: '#a87850', dark: '#7a553b',
  red: '#d83a34', pink: '#f0a6a0', card: '#c79a63', card2: '#b38650', screen: '#7fd0ea', brown: '#5b3a28', lilac: '#8d7cc3',
  steel: '#aab4bd', iron: '#5a6570', gold: '#e0ac3a', copper: '#c47a4a', bamboo: '#d2ae6d', bamboo2: '#b18a4c', straw: '#dcc07a', sand: '#e6cf9e', leaf3: '#2f7a48', tetred: '#c8262b', glow: '#ffe2a0', tile: '#e8e3d8'
}
export const CL = { plain: 0, wood: 1, cloth: 2, metal: 3, gloss: 4, glow: 5, leaf: 6, paper: 7 }
const AUTO = new Map()
const auto = (cls, ...keys) => keys.forEach(k => AUTO.set(C[k], CL[cls]))
auto('wood', 'wood', 'wood2', 'dark', 'brown', 'bamboo', 'bamboo2'); auto('paper', 'card', 'card2', 'paper', 'cream', 'straw', 'sand'); auto('leaf', 'leaf', 'leaf2', 'leaf3')
auto('metal', 'steel', 'iron', 'gold', 'copper', 'grey'); auto('glow', 'screen', 'glow')
for (const c of ['#d9b48a', '#b98b5d', '#8a5a3a', '#6b4630']) AUTO.set(c, CL.wood)

const col = new THREE.Color(), e3 = new THREE.Euler(), q4 = new THREE.Quaternion(), p3 = new THREE.Vector3(), s3 = new THREE.Vector3(), m4 = new THREE.Matrix4()
const shared = new Map()
const base = (key, make) => { let g = shared.get(key); if (!g) { g = make(); if (!g.index) g = weld(g); for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k); shared.set(key, g); if (shared.size > 900) shared.clear() } return g }
export function weld(g) { // gộp đỉnh trùng để nhẹ hơn
  const p = g.attributes.position, n = g.attributes.normal, map = new Map(), idx = new Uint32Array(p.count), P = [], N = []
  for (let i = 0; i < p.count; i++) {
    const k = Math.round(p.getX(i) * 5e3) + ',' + Math.round(p.getY(i) * 5e3) + ',' + Math.round(p.getZ(i) * 5e3) + ',' + Math.round(n.getX(i) * 60) + ',' + Math.round(n.getY(i) * 60) + ',' + Math.round(n.getZ(i) * 60)
    let j = map.get(k)
    if (j === undefined) { j = P.length / 3; map.set(k, j); P.push(p.getX(i), p.getY(i), p.getZ(i)); N.push(n.getX(i), n.getY(i), n.getZ(i)) }
    idx[i] = j
  }
  const o = new THREE.BufferGeometry()
  o.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); o.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(N), 3)); o.setIndex(new THREE.BufferAttribute(idx, 1))
  return o
}
// mức chi tiết: máy yếu dùng ít cạnh hơn
export const detail = { q: 1, lo: false }
const seg = (n, min) => Math.max(min, Math.round(n * detail.q))
export class Kit {
  constructor() { this.g = []; this.cls = null }
  m(name) { this.cls = name == null ? null : CL[name]; return this }
  add(geo, color, p = [0, 0, 0], r, s, cls) {
    const g = geo.clone()
    if (!g.index) g.setIndex([...Array(g.attributes.position.count).keys()])
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k)
    g.applyMatrix4(m4.compose(p3.set(...p), q4.setFromEuler(e3.set(...(r || [0, 0, 0]))), s3.set(...(s || [1, 1, 1]))))
    const k = cls != null ? cls : this.cls != null ? this.cls : typeof color === 'string' ? AUTO.get(color) || 0 : 0
    col.set(color)
    const n = g.attributes.position.count, a = new Uint16Array(n * 4), R = col.r * 65535, G = col.g * 65535, B = col.b * 65535, W = ((k + 0.5) / 8) * 65535
    for (let i = 0; i < n; i++) { a[i * 4] = R; a[i * 4 + 1] = G; a[i * 4 + 2] = B; a[i * 4 + 3] = W }
    g.setAttribute('color', new THREE.BufferAttribute(a, 4, true))
    this.g.push(g)
    return this
  }
  box(w, h, d, c, p, r, rad = 0.02) { const m = Math.min(w, h, d) / 2; if (detail.lo || rad <= 0.006 || m < 0.011 || Math.max(w, h, d) < 0.05) return this.flat(w, h, d, c, p, r); const q = Math.min(rad, m * 0.95); return this.add(base(`b${w}_${h}_${d}_${q}`, () => new RoundedBoxGeometry(w, h, d, 1, q)), c, p, r) }
  flat(w, h, d, c, p, r) { return this.add(new THREE.BoxGeometry(w, h, d), c, p, r) }
  cyl(a, b, h, c, p, r, n = 16) { if (n > 7) n = seg(n, 7); return this.add(base(`c${a}_${b}_${h}_${n}`, () => new THREE.CylinderGeometry(a, b, h, n)), c, p, r) }
  sph(a, c, p, s, n = 10, r) { n = seg(a < 0.03 ? Math.min(n, 6) : n, 4); return this.add(base(`s${n}`, () => new THREE.SphereGeometry(1, Math.max(5, Math.round(n * 1.3)), n)), c, p, r, s ? [a * s[0], a * s[1], a * s[2]] : [a, a, a]) }
  dome(a, c, p, s, n = 14) { n = seg(n, 8); return this.add(base(`dm${n}`, () => new THREE.SphereGeometry(1, n + 4, Math.ceil(n / 2), 0, Math.PI * 2, 0, Math.PI / 2)), c, p, null, s ? [a * s[0], a * s[1], a * s[2]] : [a, a, a]) }
  tor(a, b, c, p, r, arc = Math.PI * 2, n = 18) { n = seg(n, 8); const t = b < 0.014 ? 4 : b < 0.03 ? 5 : seg(8, 6); return this.add(base(`t${a}_${b}_${arc}_${n}_${t}`, () => new THREE.TorusGeometry(a, b, t, n, arc)), c, p, r) }
  lathe(pts, c, p, n = 20) { n = seg(n, 10); return this.add(new THREE.LatheGeometry(pts.map(q => new THREE.Vector2(...q)), n), c, p) }
  cone(a, h, c, p, r, n = 10) { return this.add(base(`k${a}_${h}_${n}`, () => new THREE.ConeGeometry(a, h, n)), c, p, r) }
  // lá dẹt cong: dài L, rộng w, gập xuống theo bend
  blade(L, w, c, p, r, bend = 0.5, n = 4) {
    return this.add(base(`l${L}_${w}_${bend}_${n}`, () => {
      const P = [], I = []
      for (let i = 0; i <= n; i++) { const t = i / n, a = t * bend, x = Math.sin(Math.PI * Math.min(1, t * 0.92 + 0.08)) * w / 2, z = Math.sin(a) / Math.max(bend, 1e-3) * L * (bend > 1e-3 ? 1 : t), y = -(1 - Math.cos(a)) / Math.max(bend, 1e-3) * L; P.push(-x, y - x * 0.25, z, 0, y, z, x, y - x * 0.25, z) }
      for (let i = 0; i < n; i++) { const a = i * 3; for (const k of [0, 1]) { const q = a + k; I.push(q, q + 3, q + 1, q + 1, q + 3, q + 4, q + 1, q + 3, q, q + 4, q + 3, q + 1) } }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I)
      const f = g.toNonIndexed(); f.computeVertexNormals(); for (let i = 0, a = f.attributes.normal; i < a.count; i++) { const s = a.getY(i) < 0 ? 0.35 : 1; a.setXYZ(i, a.getX(i) * 0.5, Math.abs(a.getY(i)) * s + 0.4, a.getZ(i) * 0.5) } f.normalizeNormals(); return f
    }), c, p, r)
  }
  // chữ nhật có hoa văn sọc
  strips(w, h, d, cs, p, n, r) { for (let i = 0; i < n; i++) this.flat(w / n, h, d, cs[i % cs.length], [p[0] - w / 2 + (i + 0.5) * (w / n), p[1], p[2]], r); return this }
  // tối dần về chân để vật bám sàn hơn
  done(shade = 0.2) {
    const g = mergeGeometries(this.g)
    g.computeBoundingBox()
    const p = g.attributes.position, c = g.attributes.color, H = Math.max(0.3, Math.min(1.1, g.boundingBox.max.y))
    if (shade) for (let i = 0; i < p.count; i++) {
      const k = 1 - shade * Math.pow(1 - Math.min(1, Math.max(0, p.getY(i) / H)), 1.6)
      const a = c.array; a[i * 4] *= k; a[i * 4 + 1] *= k; a[i * 4 + 2] *= k
    }
    g.computeBoundingSphere()
    return g
  }
}
export const V = (v, ...a) => a[v % a.length]
export const mix = (a, b, t) => '#' + new THREE.Color(a).lerp(new THREE.Color(b), t).getHexString()
export const PI = Math.PI
