// Mô hình 3D dựng bằng mã, màu nằm sẵn trong đỉnh nên cả map chỉ cần một vật liệu.
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { PROPS, VARIANTS } from '../core/props.js'

export const C = {
  ink: '#27323f', char: '#3b4652', grey: '#8b97a3', light: '#cfd6dc', white: '#f3f1ec', paper: '#fbf7ee', cream: '#efe3cd',
  teal: '#2c9c92', coral: '#ee6a58', mustard: '#f2b134', sky: '#5b9bd5', navy: '#2f5178', leaf: '#4f9d5d', leaf2: '#74b868', wood: '#c8976a', wood2: '#a87850', dark: '#7a553b',
  red: '#d83a34', pink: '#f0a6a0', card: '#c79a63', card2: '#b38650', screen: '#7fd0ea', brown: '#5b3a28', lilac: '#8d7cc3'
}
const col = new THREE.Color()
class Kit {
  constructor() { this.g = [] }
  add(geo, color, p = [0, 0, 0], r, s) {
    let g = geo.index ? geo.toNonIndexed() : geo.clone()
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k)
    const m = new THREE.Matrix4().compose(new THREE.Vector3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...(r || [0, 0, 0]))), new THREE.Vector3(...(s || [1, 1, 1])))
    g.applyMatrix4(m)
    col.set(color)
    const n = g.attributes.position.count, a = new Float32Array(n * 3)
    for (let i = 0; i < n; i++) { a[i * 3] = col.r; a[i * 3 + 1] = col.g; a[i * 3 + 2] = col.b }
    g.setAttribute('color', new THREE.BufferAttribute(a, 3))
    this.g.push(g)
    return this
  }
  box(w, h, d, c, p, r, rad = 0.02) { const m = Math.min(w, h, d) / 2; return this.add(new RoundedBoxGeometry(w, h, d, 1, Math.min(rad, m * 0.95)), c, p, r) }
  flat(w, h, d, c, p, r) { return this.add(new THREE.BoxGeometry(w, h, d), c, p, r) }
  cyl(a, b, h, c, p, r, n = 14) { return this.add(new THREE.CylinderGeometry(a, b, h, n), c, p, r) }
  sph(a, c, p, s, n = 10) { return this.add(new THREE.SphereGeometry(a, n + 2, n), c, p, null, s) }
  tor(a, b, c, p, r, arc = Math.PI * 2) { return this.add(new THREE.TorusGeometry(a, b, 6, 14, arc), c, p, r) }
  lathe(pts, c, p, n = 16) { return this.add(new THREE.LatheGeometry(pts.map(q => new THREE.Vector2(...q)), n), c, p) }
  cone(a, h, c, p, r, n = 8) { return this.add(new THREE.ConeGeometry(a, h, n), c, p, r) }
  // tối dần về chân để vật bám sàn hơn
  done(shade = 0.2) {
    const g = mergeVertices(mergeGeometries(this.g), 1e-4)
    g.computeBoundingBox()
    const p = g.attributes.position, c = g.attributes.color, H = Math.max(0.3, Math.min(1.1, g.boundingBox.max.y))
    for (let i = 0; i < p.count; i++) {
      const k = 1 - shade * Math.pow(1 - Math.min(1, Math.max(0, p.getY(i) / H)), 1.6)
      c.setXYZ(i, c.getX(i) * k, c.getY(i) * k, c.getZ(i) * k)
    }
    g.computeBoundingSphere()
    return g
  }
}
const PI = Math.PI
const V = (v, ...a) => a[v % a.length]

const MODEL = {
  chair(k, v) {
    const c = V(v, C.teal, C.coral, C.navy)
    for (let i = 0; i < 5; i++) { const a = (i / 5) * PI * 2; k.box(0.05, 0.04, 0.27, C.char, [Math.sin(a) * 0.14, 0.09, Math.cos(a) * 0.14], [0, a, 0]); k.sph(0.035, C.ink, [Math.sin(a) * 0.265, 0.035, Math.cos(a) * 0.265], null, 6) }
    k.cyl(0.03, 0.035, 0.34, C.grey, [0, 0.27, 0]).box(0.5, 0.1, 0.48, c, [0, 0.49, 0.02], null, 0.05)
    k.box(0.06, 0.34, 0.03, C.char, [0, 0.62, -0.26]).box(0.46, 0.42, 0.08, c, [0, 0.8, -0.24], [-0.1, 0, 0], 0.04)
    for (const s of [-1, 1]) k.box(0.05, 0.035, 0.26, C.char, [s * 0.28, 0.67, 0.02]).box(0.035, 0.2, 0.05, C.char, [s * 0.28, 0.57, -0.06])
  },
  stool(k, v) {
    k.cyl(0.2, 0.2, 0.08, V(v, C.mustard, C.sky, C.coral), [0, 0.48, 0], null, 18).cyl(0.18, 0.18, 0.03, C.wood2, [0, 0.43, 0], null, 18)
    for (let i = 0; i < 4; i++) { const a = PI / 4 + (i * PI) / 2; k.cyl(0.02, 0.025, 0.44, C.wood, [Math.sin(a) * 0.155, 0.21, Math.cos(a) * 0.155], [Math.cos(a) * 0.12, 0, -Math.sin(a) * 0.12], 8) }
    k.tor(0.135, 0.012, C.wood2, [0, 0.18, 0], [PI / 2, 0, 0])
  },
  bin(k, v) {
    const c = V(v, C.sky, C.grey, C.leaf)
    k.lathe([[0, 0], [0.14, 0], [0.145, 0.01], [0.185, 0.46], [0.19, 0.47], [0.175, 0.47], [0.13, 0.03], [0, 0.03]], c)
    k.tor(0.183, 0.014, C.white, [0, 0.47, 0], [PI / 2, 0, 0]).sph(0.075, C.paper, [0.04, 0.44, 0.03], null, 5).sph(0.065, C.white, [-0.07, 0.43, -0.03], null, 5).sph(0.06, V(v, C.mustard, C.pink, C.paper), [0, 0.42, -0.09], null, 5)
  },
  box(k, v) {
    k.box(0.54, 0.38, 0.44, C.card, [0, 0.19, 0], null, 0.012).flat(0.545, 0.012, 0.09, C.cream, [0, 0.381, 0]).flat(0.09, 0.12, 0.004, C.cream, [0, 0.33, 0.221])
    k.box(0.27, 0.02, 0.2, C.card2, [0.13, 0.395, 0.12], [0.12, 0, 0.1], 0.005).box(0.27, 0.02, 0.2, C.card2, [-0.13, 0.392, -0.12], [-0.08, 0, -0.1], 0.005)
    k.flat(0.16, 0.1, 0.004, V(v, C.coral, C.teal, C.paper), [0.13, 0.12, 0.221])
  },
  plant(k, v) {
    k.lathe([[0, 0], [0.15, 0], [0.2, 0.3], [0.215, 0.32], [0.185, 0.32], [0.17, 0.27], [0, 0.27]], V(v, C.white, C.coral, C.ink)).cyl(0.17, 0.17, 0.02, C.brown, [0, 0.275, 0])
    const n = 9
    for (let i = 0; i < n; i++) {
      const a = (i / n) * PI * 2 * 1.618, t = 0.35 + (i % 3) * 0.24, y = 0.42 + i * 0.062
      k.cyl(0.008, 0.012, t * 0.6, C.leaf, [Math.sin(a) * 0.05, y, Math.cos(a) * 0.05], [Math.cos(a) * 0.35, 0, -Math.sin(a) * 0.35], 5)
      k.sph(0.13, i % 2 ? C.leaf : C.leaf2, [Math.sin(a) * 0.15, y + 0.17, Math.cos(a) * 0.15], [0.75, 1.15, 0.3 + (i % 3) * 0.12], 7)
    }
    k.sph(0.13, C.leaf2, [0, 1.06, 0], [0.7, 1.05, 0.5], 7)
  },
  cooler(k, v) {
    k.box(0.36, 0.78, 0.36, C.white, [0, 0.39, 0], null, 0.03).box(0.26, 0.2, 0.05, C.char, [0, 0.58, 0.165], null, 0.015).box(0.28, 0.03, 0.09, C.grey, [0, 0.46, 0.18])
    k.box(0.04, 0.05, 0.06, C.red, [-0.06, 0.62, 0.2]).box(0.04, 0.05, 0.06, C.sky, [0.06, 0.62, 0.2]).cyl(0.07, 0.09, 0.05, C.light, [0, 0.8, 0])
    k.lathe([[0.06, 0], [0.15, 0.06], [0.16, 0.1], [0.155, 0.17], [0.16, 0.2], [0.16, 0.32], [0.13, 0.375], [0, 0.38]], V(v, '#8ecbf0', '#a6d8f2', '#7fbce6'), [0, 0.81, 0])
  },
  drawer(k, v) {
    const c = V(v, C.light, C.char, C.teal)
    k.box(0.44, 0.54, 0.48, c, [0, 0.31, 0], null, 0.02)
    for (let i = 0; i < 3; i++) k.box(0.39, 0.15, 0.02, v === 1 ? C.grey : C.white, [0, 0.14 + i * 0.17, 0.242], null, 0.01).box(0.13, 0.022, 0.025, C.ink, [0, 0.17 + i * 0.17, 0.258])
    for (const x of [-0.17, 0.17]) for (const z of [-0.18, 0.18]) k.sph(0.028, C.ink, [x, 0.028, z], null, 6)
  },
  ext(k, v) {
    k.lathe([[0, 0], [0.105, 0], [0.11, 0.02], [0.11, 0.42], [0.08, 0.49], [0.035, 0.51], [0.035, 0.54], [0, 0.54]], V(v, C.red, '#c7302b', '#e5483f'))
    k.box(0.05, 0.04, 0.16, C.ink, [0, 0.56, 0.02]).box(0.03, 0.025, 0.15, C.ink, [0, 0.61, 0.03], [-0.25, 0, 0]).tor(0.1, 0.014, C.ink, [0.07, 0.42, 0.02], [0, 0.4, 0], PI).cyl(0.014, 0.03, 0.12, C.ink, [0.165, 0.36, -0.02], null, 8)
    k.box(0.12, 0.16, 0.01, C.paper, [0, 0.25, 0.108]).box(0.09, 0.04, 0.012, C.mustard, [0, 0.29, 0.109])
  },
  bag(k, v) {
    const c = V(v, C.navy, C.mustard, C.coral), d = V(v, C.ink, '#c98f1f', '#c44e3e')
    k.box(0.36, 0.46, 0.2, c, [0, 0.24, -0.02], null, 0.09).box(0.28, 0.22, 0.1, d, [0, 0.17, 0.1], null, 0.04).box(0.12, 0.02, 0.02, C.light, [0, 0.24, 0.152]).tor(0.05, 0.014, d, [0, 0.47, -0.04], null, PI)
    for (const s of [-1, 1]) k.tor(0.13, 0.02, d, [s * 0.1, 0.25, -0.11], [0, PI / 2, PI / 2], PI)
    k.box(0.3, 0.015, 0.02, C.light, [0, 0.36, 0.078])
  },
  fan(k, v) {
    const c = V(v, C.sky, C.leaf, C.coral)
    k.cyl(0.2, 0.22, 0.05, C.white, [0, 0.025, 0], null, 18).cyl(0.02, 0.026, 0.86, C.light, [0, 0.48, 0], null, 10).box(0.11, 0.16, 0.08, C.white, [0, 0.72, 0.02]).sph(0.075, C.white, [0, 1.02, -0.08], [1, 1, 1.3], 8)
    for (let i = 0; i < 3; i++) { const a = (i / 3) * PI * 2 + 0.3; k.sph(0.1, c, [Math.sin(a) * 0.105, 1.02 + Math.cos(a) * 0.105, 0.05], [0.9, 0.9, 0.12], 7) }
    k.tor(0.235, 0.012, C.white, [0, 1.02, 0.02]).tor(0.235, 0.012, C.white, [0, 1.02, 0.09]).tor(0.12, 0.006, C.white, [0, 1.02, 0.11]).sph(0.04, C.ink, [0, 1.02, 0.1], null, 7)
    for (let i = 0; i < 6; i++) k.cyl(0.005, 0.005, 0.47, C.white, [0, 1.02, 0.105], [0, 0, (i / 6) * PI], 4)
  },
  shredder(k, v) {
    k.box(0.38, 0.42, 0.3, C.char, [0, 0.23, 0], null, 0.03).box(0.28, 0.3, 0.01, '#5d6a77', [0, 0.22, 0.152]).box(0.43, 0.18, 0.35, V(v, C.ink, C.white, C.teal), [0, 0.53, 0], null, 0.03).box(0.28, 0.012, 0.03, C.grey, [0, 0.622, 0])
    for (let i = 0; i < 6; i++) k.box(0.03, 0.12, 0.006, i % 2 ? C.paper : C.cream, [-0.1 + i * 0.04, 0.2 + (i % 3) * 0.03, 0.156], [0, 0, (i - 3) * 0.12])
    k.sph(0.018, C.leaf2, [0.16, 0.57, 0.175], null, 6).box(0.2, 0.09, 0.006, C.paper, [0, 0.655, 0], [0.12, 0, 0])
  },
  reams(k, v) {
    const w = V(v, C.sky, C.coral, C.leaf)
    for (let i = 0; i < 4; i++) { const r = (i % 2 ? 1 : -1) * 0.05 * (i + 1) * 0.6; k.box(0.37, 0.1, 0.28, C.paper, [0, 0.055 + i * 0.108, 0], [0, r, 0], 0.012).box(0.374, 0.07, 0.1, w, [0, 0.055 + i * 0.108, 0], [0, r, 0], 0.006) }
  },
  printer(k, v) {
    k.box(0.62, 0.42, 0.5, V(v, C.wood, C.light, C.char), [0, 0.24, 0], null, 0.02).box(0.26, 0.34, 0.015, C.white, [-0.145, 0.24, 0.252]).box(0.26, 0.34, 0.015, C.white, [0.145, 0.24, 0.252]).sph(0.018, C.ink, [-0.04, 0.26, 0.265], null, 5).sph(0.018, C.ink, [0.04, 0.26, 0.265], null, 5)
    k.box(0.6, 0.32, 0.5, C.white, [0, 0.62, -0.01], null, 0.05).box(0.62, 0.1, 0.52, C.char, [0, 0.79, -0.01], null, 0.04).box(0.4, 0.05, 0.16, C.ink, [0, 0.6, 0.22]).box(0.32, 0.01, 0.2, C.paper, [0, 0.6, 0.27], [0.15, 0, 0]).box(0.16, 0.06, 0.01, C.screen, [0.18, 0.72, 0.245], [-0.2, 0, 0]).box(0.36, 0.14, 0.02, C.paper, [0, 0.88, -0.18], [-0.3, 0, 0])
  },
  umbrella(k, v) {
    k.lathe([[0, 0], [0.13, 0], [0.155, 0.4], [0.145, 0.4], [0.12, 0.02], [0, 0.02]], V(v, C.char, C.wood2, C.white))
    const cs = [C.coral, C.mustard, C.sky, C.leaf, C.lilac]
    for (let i = 0; i < 3; i++) { const a = i * 2.1 + v, x = Math.sin(a) * 0.055, z = Math.cos(a) * 0.055; k.cone(0.045, 0.56, cs[(i * 2 + v) % 5], [x, 0.36, z], [z * 1.2 + PI, 0, -x * 1.2], 8).cyl(0.008, 0.008, 0.2, C.ink, [x * 1.5, 0.7, z * 1.5], null, 5).tor(0.028, 0.01, C.wood2, [x * 1.5 + 0.028, 0.8, z * 1.5], null, PI) }
  },
  gift(k, v) {
    const c = V(v, C.red, C.teal, C.mustard), r = V(v, C.mustard, C.white, C.coral)
    k.box(0.4, 0.32, 0.4, c, [0, 0.16, 0], null, 0.015).box(0.43, 0.08, 0.43, c, [0, 0.35, 0], null, 0.015).box(0.07, 0.4, 0.436, r, [0, 0.2, 0], null, 0.005).box(0.436, 0.4, 0.07, r, [0, 0.2, 0], null, 0.005)
    for (const s of [-1, 1]) k.tor(0.055, 0.02, r, [s * 0.055, 0.425, 0], [0.3, 0, 0])
    k.sph(0.032, r, [0, 0.41, 0], null, 6)
  },
  crate(k, v) {
    const c = V(v, C.red, C.mustard, C.leaf)
    k.box(0.5, 0.05, 0.36, c, [0, 0.025, 0], null, 0.01)
    for (const s of [-1, 1]) k.box(0.5, 0.16, 0.025, c, [0, 0.1, s * 0.17], null, 0.008).box(0.025, 0.16, 0.36, c, [s * 0.238, 0.1, 0], null, 0.008)
    for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) k.cyl(0.045, 0.045, 0.2, V(v, '#7a2f22', '#d98f2b', '#3f7f4c'), [-0.165 + i * 0.11, 0.14, -0.108 + j * 0.108], null, 8).cyl(0.018, 0.03, 0.05, C.white, [-0.165 + i * 0.11, 0.265, -0.108 + j * 0.108], null, 6)
  },
  monitor(k, v) {
    k.box(0.26, 0.02, 0.2, C.char, [0, 0.01, 0]).box(0.05, 0.16, 0.03, C.grey, [0, 0.09, -0.04]).box(0.62, 0.38, 0.035, C.ink, [0, 0.335, 0], null, 0.015).flat(0.575, 0.33, 0.004, V(v, '#dff1ea', '#d9ecf7', '#fff3d6'), [0, 0.342, 0.019])
    const a = V(v, C.leaf, C.sky, C.coral)
    k.flat(0.575, 0.03, 0.004, a, [0, 0.49, 0.021])
    for (let i = 0; i < 5; i++) k.flat(0.05, 0.05 + ((i * 7 + v * 3) % 5) * 0.032, 0.004, i % 2 ? a : C.mustard, [-0.2 + i * 0.07, 0.21 + ((i * 7 + v * 3) % 5) * 0.016, 0.022])
    for (let i = 0; i < 5; i++) k.flat(0.13 - (i % 3) * 0.025, 0.012, 0.004, C.grey, [0.2 - (i % 3) * 0.012, 0.42 - i * 0.045, 0.022])
  },
  laptop(k, v) {
    k.box(0.44, 0.022, 0.3, V(v, C.light, C.char, C.pink), [0, 0.012, 0.04], null, 0.01).flat(0.36, 0.004, 0.13, C.ink, [0, 0.025, 0.01]).flat(0.12, 0.003, 0.07, C.grey, [0, 0.025, 0.13])
    k.box(0.44, 0.29, 0.018, V(v, C.light, C.char, C.pink), [0, 0.165, -0.145], [-0.2, 0, 0], 0.01).flat(0.4, 0.245, 0.003, V(v, '#d9ecf7', '#fff3d6', '#dff1ea'), [0, 0.167, -0.133], [-0.2, 0, 0]).flat(0.22, 0.012, 0.003, C.sky, [-0.05, 0.22, -0.141], [-0.2, 0, 0]).flat(0.3, 0.012, 0.003, C.grey, [-0.01, 0.18, -0.133], [-0.2, 0, 0]).flat(0.26, 0.012, 0.003, C.grey, [-0.03, 0.145, -0.126], [-0.2, 0, 0])
  },
  mug(k, v) {
    k.lathe([[0, 0], [0.075, 0], [0.085, 0.015], [0.085, 0.19], [0.078, 0.2], [0.07, 0.19], [0.07, 0.03], [0, 0.03]], V(v, C.coral, C.white, C.teal)).cyl(0.071, 0.071, 0.01, C.brown, [0, 0.165, 0]).tor(0.045, 0.014, V(v, C.coral, C.white, C.teal), [0.09, 0.1, 0], [0, 0, -PI / 2], PI)
    k.box(0.06, 0.06, 0.006, V(v, C.white, C.coral, C.mustard), [0, 0.1, 0.084])
  },
  lamp(k, v) {
    const c = V(v, C.mustard, C.ink, C.coral)
    k.cyl(0.1, 0.11, 0.025, c, [0, 0.013, -0.03]).cyl(0.011, 0.011, 0.26, C.grey, [0, 0.14, -0.06], [-0.28, 0, 0], 6).cyl(0.011, 0.011, 0.26, C.grey, [0, 0.36, -0.03], [0.6, 0, 0], 6).sph(0.02, c, [0, 0.262, -0.095], null, 6)
    k.lathe([[0.03, 0.12], [0.045, 0.1], [0.105, 0], [0.095, 0], [0.035, 0.09]], c, [0, 0.37, 0.05], 12).sph(0.045, '#fff2b8', [0, 0.395, 0.05], null, 6)
  },
  cactus(k, v) {
    k.lathe([[0, 0], [0.065, 0], [0.09, 0.11], [0.095, 0.12], [0.08, 0.12], [0.07, 0.1], [0, 0.1]], V(v, C.coral, C.white, C.mustard)).sph(0.066, C.leaf, [0, 0.2, 0], [1, 1.65, 1], 9)
    k.sph(0.034, C.leaf2, [0.075, 0.21, 0], [1, 1.4, 1], 6).sph(0.03, C.leaf2, [-0.072, 0.17, 0.01], [1, 1.3, 1], 6).sph(0.024, V(v, C.mustard, C.pink, C.coral), [0, 0.315, 0], null, 6)
    for (let i = 0; i < 8; i++) k.cone(0.006, 0.025, C.paper, [Math.sin(i * 0.8) * 0.066, 0.15 + (i % 4) * 0.035, Math.cos(i * 0.8) * 0.066], [PI / 2, 0, 0], 4)
  },
  phone(k, v) {
    k.box(0.28, 0.07, 0.24, V(v, C.ink, C.white, C.navy), [0, 0.045, 0], [0.2, 0, 0], 0.025).box(0.075, 0.05, 0.25, V(v, C.char, C.light, C.ink), [-0.09, 0.115, 0], [0.2, 0, 0], 0.024).box(0.1, 0.012, 0.05, C.screen, [0.055, 0.105, -0.06], [0.2, 0, 0])
    for (let i = 0; i < 9; i++) k.box(0.026, 0.014, 0.02, v === 1 ? C.grey : C.white, [0.02 + (i % 3) * 0.036, 0.09 - Math.floor(i / 3) * 0.006, 0.005 + Math.floor(i / 3) * 0.03], [0.2, 0, 0], 0.004)
  },
  tray(k, v) {
    const c = V(v, C.char, C.teal, C.wood)
    for (let i = 0; i < 3; i++) { const y = 0.015 + i * 0.09; k.box(0.37, 0.014, 0.29, c, [0, y, 0], null, 0.005).box(0.37, 0.04, 0.012, c, [0, y + 0.02, -0.14], null, 0.004); k.box(0.31, 0.018 + (i % 2) * 0.012, 0.24, i === 1 ? C.cream : C.paper, [0.005, y + 0.02, 0.01], [0, 0.04 * (i - 1), 0], 0.004) }
    for (const s of [-1, 1]) for (const z of [-0.13, 0.13]) k.cyl(0.008, 0.008, 0.21, c, [s * 0.178, 0.11, z], null, 5)
  },
  binders(k, v) {
    const cs = [[C.coral, C.navy, C.mustard, C.teal], [C.leaf, C.coral, C.sky, C.ink], [C.navy, C.mustard, C.lilac, C.red]][v]
    cs.forEach((c, i) => { const t = i === 3 ? -0.16 : 0; k.box(0.074, 0.34, 0.26, c, [-0.128 + i * 0.083 + (t ? 0.018 : 0), 0.17, 0], [0, 0, -t], 0.012).box(0.05, 0.12, 0.005, C.paper, [-0.128 + i * 0.083 + (t ? 0.03 : 0), 0.23, 0.131], [0, 0, -t], 0.002).cyl(0.012, 0.012, 0.006, C.ink, [-0.128 + i * 0.083 + (t ? 0.004 : 0), 0.08, 0.131], [PI / 2, 0, 0], 8) })
  },
  tissue(k, v) {
    k.box(0.3, 0.11, 0.17, V(v, C.sky, C.pink, C.leaf2), [0, 0.055, 0], null, 0.012).box(0.12, 0.004, 0.05, C.white, [0, 0.111, 0]).cone(0.05, 0.09, C.paper, [0, 0.15, 0], [0, 0.4, 0.15], 5).cone(0.035, 0.07, C.white, [0.02, 0.145, 0.01], [0.2, 0, -0.3], 5).flat(0.2, 0.03, 0.002, C.white, [0, 0.055, 0.086])
  },
  noodle(k, v) {
    const c = V(v, C.red, C.mustard, C.leaf)
    k.cyl(0.1, 0.075, 0.2, C.paper, [0, 0.1, 0], null, 16).cyl(0.0975, 0.082, 0.12, c, [0, 0.115, 0], null, 16).cyl(0.105, 0.105, 0.012, C.white, [0, 0.205, 0], null, 16).box(0.07, 0.05, 0.02, C.paper, [0, 0.12, 0.085], null, 0.006)
    k.box(0.09, 0.006, 0.07, C.cream, [0.04, 0.222, 0.05], [0.5, 0, 0], 0.002)
  },
  kettle(k, v) {
    const c = V(v, C.light, C.coral, C.ink)
    k.cyl(0.11, 0.115, 0.03, C.ink, [0, 0.015, 0]).lathe([[0, 0], [0.105, 0], [0.1, 0.12], [0.075, 0.22], [0.06, 0.24], [0, 0.245]], c, [0, 0.035, 0]).sph(0.02, C.ink, [0, 0.295, 0], null, 6).cone(0.035, 0.09, c, [-0.1, 0.2, 0], [0, 0, 0.7], 7).tor(0.075, 0.015, C.ink, [0.085, 0.17, 0], [0, 0, -PI / 2], PI)
  },
  microwave(k, v) {
    k.box(0.54, 0.31, 0.38, V(v, C.white, C.char, C.pink), [0, 0.17, 0], null, 0.02).box(0.36, 0.23, 0.012, C.ink, [-0.065, 0.17, 0.19], null, 0.01).box(0.28, 0.16, 0.008, '#54636f', [-0.07, 0.17, 0.197]).box(0.09, 0.05, 0.01, C.screen, [0.19, 0.26, 0.192]).box(0.016, 0.2, 0.025, C.grey, [0.105, 0.17, 0.205])
    for (let i = 0; i < 6; i++) k.box(0.028, 0.02, 0.01, C.light, [0.17 + (i % 2) * 0.04, 0.2 - Math.floor(i / 2) * 0.04, 0.192], null, 0.004)
    k.cyl(0.025, 0.025, 0.02, C.grey, [0.19, 0.07, 0.195], [PI / 2, 0, 0])
  }
}

const legs = (k, w, d, h, c) => { for (const x of [-1, 1]) k.box(0.06, h, d, c, [x * (w / 2 - 0.035), h / 2, 0], null, 0.012) }
const FMODEL = {
  desk(k, v) { const t = V(v, C.wood, '#d9b48a', C.white); k.box(1.6, 0.06, 0.8, t, [0, 0.71, 0], null, 0.02); legs(k, 1.6, 0.74, 0.69, C.light); k.box(1.46, 0.3, 0.025, C.light, [0, 0.52, -0.34], null, 0.008) },
  bossdesk(k) { k.box(2.3, 0.08, 1.0, C.dark, [0, 0.74, 0], null, 0.025); legs(k, 2.3, 0.94, 0.72, C.brown); k.box(2.1, 0.5, 0.03, C.dark, [0, 0.45, 0.42], null, 0.01).box(1.7, 0.36, 0.01, C.wood2, [0, 0.45, 0.44], null, 0.01) },
  meeting(k, v) { k.box(4.4, 0.08, 1.5, V(v, C.wood, '#d9b48a', C.white), [0, 0.7, 0], null, 0.03); for (const x of [-1.3, 1.3]) k.box(0.4, 0.62, 0.7, C.char, [x, 0.33, 0], null, 0.04).box(0.7, 0.04, 1.0, C.char, [x, 0.02, 0]); k.box(1.2, 0.012, 0.18, C.ink, [0, 0.742, 0]) },
  round(k, v) { k.cyl(0.55, 0.55, 0.05, V(v, C.white, C.wood, C.cream), [0, 0.715, 0], null, 26).cyl(0.04, 0.05, 0.66, C.char, [0, 0.36, 0]).cyl(0.26, 0.29, 0.035, C.char, [0, 0.018, 0], null, 18) },
  partition(k, v) { k.box(1.6, 1.12, 0.06, V(v, '#7fa9a6', '#c98f84', '#8b9fc0'), [0, 0.62, 0], null, 0.02).box(1.62, 0.04, 0.075, C.light, [0, 1.18, 0]).box(0.2, 0.2, 0.012, C.mustard, [-0.45, 0.98, 0.034], [0, 0, 0.08]).box(0.17, 0.12, 0.012, C.paper, [-0.18, 1.0, 0.034], [0, 0, -0.05]).box(0.2, 0.15, 0.012, C.paper, [0.4, 0.98, -0.034], [0, 0, 0.05]) },
  shelf(k, v) { const c = V(v, C.grey, C.navy, C.wood2); for (const x of [-0.97, 0.97]) k.box(0.055, 2.06, 0.54, c, [x, 1.03, 0], null, 0.01); for (const y of [0.095, 0.735, 1.375, 2.035]) k.box(1.94, 0.045, 0.54, v === 2 ? C.wood : C.light, [0, y, 0], null, 0.01); k.box(1.94, 1.98, 0.02, c, [0, 1.05, -0.262], null, 0.005) },
  cabinet(k, v) { const c = V(v, C.light, '#9fb3c1', C.cream); k.box(1.0, 1.95, 0.48, c, [0, 0.975, 0], null, 0.02); for (const s of [-1, 1]) k.box(0.46, 1.8, 0.015, C.white, [s * 0.24, 0.98, 0.245], null, 0.01).box(0.02, 0.2, 0.03, C.ink, [s * 0.05, 1.0, 0.262]).box(0.16, 0.07, 0.008, C.mustard, [s * 0.24, 1.7, 0.255]) },
  lowcab(k, v) { k.box(1.6, 0.76, 0.44, V(v, C.white, C.wood, C.light), [0, 0.42, 0], null, 0.02).box(1.62, 0.04, 0.47, V(v, C.wood, C.dark, C.char), [0, 0.8, 0], null, 0.012); for (let i = 0; i < 3; i++) k.box(0.5, 0.64, 0.015, V(v, C.cream, '#d9b48a', C.white), [-0.52 + i * 0.52, 0.42, 0.224], null, 0.01).box(0.1, 0.02, 0.025, C.ink, [-0.52 + i * 0.52, 0.68, 0.238]) },
  sofa(k, v) { const c = V(v, C.teal, C.mustard, '#6f7fa8'); k.box(2.1, 0.3, 0.88, c, [0, 0.24, 0], null, 0.06).box(2.0, 0.5, 0.26, c, [0, 0.57, -0.31], null, 0.1); for (const s of [-1, 1]) k.box(0.22, 0.5, 0.88, c, [s * 0.94, 0.36, 0], null, 0.09).box(0.8, 0.13, 0.6, new THREE.Color(c).lerp(new THREE.Color('#fff'), 0.16), [s * 0.41, 0.4, 0.1], null, 0.05); k.box(0.36, 0.34, 0.12, V(v, C.coral, C.white, C.mustard), [-0.6, 0.6, -0.08], [-0.25, 0.2, 0.1], 0.05); for (const x of [-0.95, 0.95]) for (const z of [-0.35, 0.35]) k.cyl(0.03, 0.02, 0.1, C.dark, [x, 0.05, z], null, 6) },
  armchair(k, v) { const c = V(v, C.coral, C.navy, C.leaf); k.box(0.95, 0.3, 0.88, c, [0, 0.24, 0], null, 0.06).box(0.86, 0.5, 0.24, c, [0, 0.57, -0.31], null, 0.1).box(0.62, 0.13, 0.6, new THREE.Color(c).lerp(new THREE.Color('#fff'), 0.16), [0, 0.4, 0.1], null, 0.05); for (const s of [-1, 1]) { k.box(0.18, 0.44, 0.86, c, [s * 0.39, 0.34, 0], null, 0.08); for (const z of [-0.35, 0.35]) k.cyl(0.03, 0.02, 0.1, C.dark, [s * 0.4, 0.05, z], null, 6) } },
  coffee(k, v) { k.box(1.1, 0.06, 0.6, V(v, C.wood, C.white, C.dark), [0, 0.39, 0], null, 0.025); for (const x of [-0.42, 0.42]) k.box(0.05, 0.36, 0.44, C.ink, [x, 0.18, 0], null, 0.01); k.box(0.8, 0.03, 0.4, C.light, [0, 0.14, 0]) },
  counter(k, v) { k.box(3.0, 0.8, 0.6, V(v, C.teal, C.white, C.navy), [0, 0.45, -0.02], null, 0.02).box(3.02, 0.06, 0.66, C.cream, [0, 0.89, 0], null, 0.015).box(3.0, 0.08, 0.5, C.ink, [0, 0.04, -0.03]); for (let i = 0; i < 5; i++) k.box(0.55, 0.62, 0.015, V(v, '#3dada3', C.cream, '#3d6490'), [-1.18 + i * 0.59, 0.46, 0.285], null, 0.01).box(0.16, 0.018, 0.025, C.mustard, [-1.18 + i * 0.59, 0.72, 0.3]) },
  island(k, v) { k.box(2.0, 0.84, 0.6, V(v, C.navy, C.teal, C.coral), [0, 0.42, 0], null, 0.03).box(2.4, 0.07, 0.9, C.cream, [0, 0.885, 0], null, 0.02) },
  fridge(k, v) { const c = V(v, C.light, C.coral, C.white); k.box(0.8, 1.85, 0.72, c, [0, 0.925, 0], null, 0.05).box(0.76, 0.012, 0.01, C.grey, [0, 1.25, 0.362]).box(0.03, 0.34, 0.04, C.grey, [-0.32, 1.48, 0.38]).box(0.03, 0.5, 0.04, C.grey, [-0.32, 0.92, 0.38]).box(0.13, 0.17, 0.008, C.paper, [0.12, 1.55, 0.363], [0, 0, 0.08]).box(0.12, 0.12, 0.008, C.mustard, [0.2, 1.0, 0.363], [0, 0, -0.1]) },
  vending(k, v) {
    k.box(1.0, 1.95, 0.76, V(v, C.red, C.navy, C.teal), [0, 0.975, 0], null, 0.03).box(0.66, 1.3, 0.02, '#e9f6fb', [-0.1, 1.15, 0.38], null, 0.01).box(0.66, 0.2, 0.02, C.ink, [-0.1, 0.28, 0.38]).box(0.14, 0.4, 0.02, C.char, [0.36, 1.2, 0.38])
    const cs = [C.coral, C.mustard, C.leaf, C.sky, C.lilac]
    for (let r = 0; r < 4; r++) { k.box(0.64, 0.02, 0.03, C.grey, [-0.1, 0.62 + r * 0.31, 0.392]); for (let i = 0; i < 6; i++) k.cyl(0.036, 0.036, 0.18, cs[(r * 3 + i + v) % 5], [-0.36 + i * 0.104, 0.73 + r * 0.31, 0.385], null, 7) }
  },
  rack(k) { k.box(0.7, 2.0, 0.84, C.ink, [0, 1.0, 0], null, 0.02); for (let i = 0; i < 9; i++) { k.box(0.58, 0.15, 0.02, i % 3 ? C.char : '#566371', [0, 0.25 + i * 0.19, 0.42], null, 0.006); for (let j = 0; j < 4; j++) k.box(0.022, 0.022, 0.01, [C.leaf2, C.leaf2, C.mustard, C.screen][(i + j) % 4], [0.12 + j * 0.04, 0.25 + i * 0.19, 0.432], null, 0.003) } },
  copier(k, v) { k.box(1.0, 0.7, 0.66, C.white, [-0.05, 0.37, 0], null, 0.03); for (let i = 0; i < 3; i++) k.box(0.9, 0.17, 0.015, C.light, [-0.05, 0.15 + i * 0.2, 0.335], null, 0.008).box(0.24, 0.025, 0.02, C.char, [-0.05, 0.19 + i * 0.2, 0.346]); k.box(1.05, 0.16, 0.68, C.char, [-0.04, 0.83, 0], null, 0.03).box(0.96, 0.14, 0.62, V(v, C.white, C.light, C.sky), [-0.06, 0.98, -0.02], null, 0.04).box(0.26, 0.02, 0.18, C.screen, [0.4, 0.94, 0.27], [0.4, 0, 0]).box(0.2, 0.03, 0.4, C.light, [0.5, 0.6, 0]) },
  reception(k, v) { const c = V(v, C.wood, C.teal, C.navy); k.box(3.0, 0.07, 0.85, C.cream, [0, 0.985, 0], null, 0.02).box(2.96, 0.95, 0.1, c, [0, 0.475, 0.36], null, 0.02); for (const s of [-1, 1]) k.box(0.08, 0.95, 0.8, c, [s * 1.45, 0.475, 0], null, 0.02); for (let i = 0; i < 9; i++) k.box(0.05, 0.8, 0.02, new THREE.Color(c).lerp(new THREE.Color('#000'), 0.16), [-1.28 + i * 0.32, 0.47, 0.415], null, 0.006) },
  board(k, v) { k.box(1.9, 1.1, 0.05, C.light, [0, 1.3, 0], null, 0.02).flat(1.8, 1.0, 0.004, C.white, [0, 1.3, 0.027]); for (const s of [-1, 1]) k.box(0.05, 0.8, 0.05, C.grey, [s * 0.87, 0.4, 0]).box(0.05, 0.04, 0.5, C.grey, [s * 0.87, 0.02, 0]); const a = V(v, C.coral, C.sky, C.leaf); for (let i = 0; i < 6; i++) k.flat(0.09, 0.12 + i * 0.08, 0.004, i === 5 ? C.mustard : a, [-0.72 + i * 0.13, 1.02 + i * 0.04, 0.03]); for (let i = 0; i < 4; i++) k.flat(0.55 - (i % 2) * 0.16, 0.025, 0.004, C.ink, [0.42 - (i % 2) * 0.08, 1.62 - i * 0.14, 0.03]); k.box(0.24, 0.16, 0.006, C.mustard, [0.6, 1.02, 0.03], [0, 0, 0.1]) },
  pillar(k) { k.box(0.6, 3.2, 0.6, '#e4ddd0', [0, 1.6, 0], null, 0.03).box(0.64, 0.12, 0.64, C.grey, [0, 0.06, 0]).box(0.3, 0.42, 0.01, C.coral, [0, 1.6, 0.302]).box(0.24, 0.2, 0.012, C.paper, [0, 1.66, 0.304]).box(0.42, 0.3, 0.01, C.paper, [0, 1.6, -0.302]).box(0.36, 0.05, 0.012, C.teal, [0, 1.7, -0.304]) }
}

const cache = new Map()
const make = (key, fn, v, shade) => { if (!cache.has(key)) { const k = new Kit(); fn(k, v); cache.set(key, k.done(shade)) } return cache.get(key) }
export const propGeo = (t, v) => make('p' + t + '_' + v, MODEL[PROPS[t].id], v)
export const furnGeo = (type, v) => make('f' + type + '_' + (v % 3), FMODEL[type], v % 3, 0.25)
export const FURN_IDS = Object.keys(FMODEL)
export { VARIANTS, Kit }

export const PLAYER_COLORS = ['#e8573f', '#2f8fd6', '#f0b02c', '#38a169', '#8a63d2', '#e66aa7', '#1fa7a3', '#8c5a3c', '#5e6f82', '#a4c639']
const SKIN = ['#f3c9a5', '#e8b48a', '#d79c70'], HAIR = ['#2a211d', '#4a2f22', '#6b4a2f', '#1d2430']
export function humanParts(color, n, hunter) {
  return make(`h${color}_${n % 12}_${hunter ? 1 : 0}`, k => {
    const sk = SKIN[n % 3], hr = HAIR[n % 4]
    k.add(new THREE.CapsuleGeometry(0.2, 0.24, 4, 12), color, [0, 0.62, 0], null, [1.05, 1, 0.82])
    k.box(0.12, 0.05, 0.05, C.white, [0, 0.86, 0.14], [0.4, 0, 0]).box(0.055, 0.22, 0.02, hunter ? C.ink : C.white, [0, 0.72, 0.172], [0.06, 0, 0])
    k.sph(0.27, sk, [0, 1.17, 0], [1, 0.98, 0.95], 14)
    k.sph(0.285, hr, [0, 1.22, -0.035], [1, 0.95, 0.95], 12)
    k.sph(0.262, sk, [0, 1.13, 0.045], [0.97, 0.86, 0.9], 12)
    for (const s of [-1, 1]) k.sph(0.032, C.ink, [s * 0.09, 1.16, 0.268], [0.9, 1.25, 0.5], 7).sph(0.035, C.pink, [s * 0.15, 1.07, 0.235], [1, 0.6, 0.4], 6).sph(0.05, sk, [s * 0.265, 1.13, 0], [0.5, 1, 0.8], 6)
    if (hunter) {
      k.sph(0.3, C.ink, [0, 1.27, -0.01], [1, 0.72, 1], 12).box(0.34, 0.03, 0.2, C.ink, [0, 1.28, 0.27], [0.15, 0, 0], 0.012).box(0.14, 0.09, 0.02, C.mustard, [0, 1.36, 0.255], [-0.3, 0, 0])
      k.box(0.44, 0.09, 0.37, C.mustard, [0, 0.52, 0], null, 0.04).box(0.1, 0.13, 0.02, C.white, [0.11, 0.66, 0.172])
    } else if (n % 3 === 1) k.sph(0.09, hr, [0, 1.52, -0.05], null, 8)
    else if (n % 3 === 2) k.box(0.36, 0.09, 0.14, hr, [0.03, 1.4, 0.12], [0.3, 0.2, 0], 0.04)
  }, 0, 0.06)
}
export const limbGeo = (kind, color) => make('l' + kind + color, k => {
  if (kind === 'arm') k.add(new THREE.CapsuleGeometry(0.062, 0.2, 3, 8), color, [0, -0.12, 0]).sph(0.068, '#f0c29a', [0, -0.27, 0], null, 7)
  else k.add(new THREE.CapsuleGeometry(0.082, 0.16, 3, 8), C.ink, [0, -0.13, 0]).box(0.15, 0.09, 0.23, C.white, [0, -0.29, 0.03], null, 0.04)
}, 0, 0)
export const gunGeo = () => make('gun', k => {
  k.box(0.1, 0.12, 0.3, C.mustard, [0, 0.06, 0.02], null, 0.035).box(0.07, 0.17, 0.08, C.ink, [0, -0.06, -0.06], [0.25, 0, 0], 0.025).box(0.12, 0.1, 0.05, C.ink, [0, 0.06, 0.18], null, 0.02).box(0.08, 0.05, 0.02, '#ff5b4d', [0, 0.06, 0.21])
  k.box(0.085, 0.012, 0.13, C.screen, [0, 0.125, -0.03], [0.1, 0, 0]).box(0.018, 0.06, 0.02, C.red, [0, -0.01, 0.0])
}, 0, 0)
