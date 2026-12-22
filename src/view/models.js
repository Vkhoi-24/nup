// Gom mọi mô hình: đồ vật (P), nội thất (F), trang trí (D) và nhân vật
import * as THREE from 'three'
import { PROPS, VARIANTS } from '../core/props.js'
import { Kit, C, V, PI, mix, detail } from './kit.js'
import * as office from './models/office.js'
import * as mart from './models/mart.js'
import * as cafe from './models/cafe.js'
import * as depot from './models/depot.js'
import * as tet from './models/tet.js'
import * as school from './models/school.js'
import * as home from './models/home.js'
import * as beach from './models/beach.js'
import { D } from './models/deco.js'

const packs = [office, mart, cafe, depot, tet, school, home, beach]
export const MODEL = Object.assign({}, ...packs.map(m => m.P)), FMODEL = Object.assign({}, ...packs.map(m => m.F)), DMODEL = D

const cache = new Map()
// lo = true: bản ít đa giác hơn, dùng cho vật ở xa
const make = (key, fn, v, shade, lo) => {
  if (lo) key += '~'
  if (!cache.has(key)) { const q = detail.q; if (lo) { detail.q *= 0.45; detail.lo = true } const k = new Kit(); fn(k, v); cache.set(key, k.done(shade)); detail.q = q; detail.lo = false }
  return cache.get(key)
}
export const propGeo = (t, v, lo) => make('p' + t + '_' + v, MODEL[PROPS[t].id], v, undefined, lo)
export const furnGeo = (type, v, lo) => make('f' + type + '_' + (v % 3), FMODEL[type], v % 3, 0.25, lo)
export const decoGeo = (type, v, lo) => make('d' + type + '_' + (v % 3), D[type], v % 3, 0, lo)
// giải phóng mô hình của map cũ, giữ lại những gì map mới còn dùng
export function trim(keep) { for (const k of cache.keys()) if ('pfd'.includes(k[0]) && !keep.has(k)) { cache.get(k).dispose(); cache.delete(k) } }
export { VARIANTS, Kit, C }

export const PLAYER_COLORS = ['#e8573f', '#2f8fd6', '#f0b02c', '#38a169', '#8a63d2', '#e66aa7', '#1fa7a3', '#8c5a3c', '#5e6f82', '#a4c639']
const SKIN = ['#f3c9a5', '#e8b48a', '#d79c70'], HAIR = ['#2a211d', '#4a2f22', '#6b4a2f', '#1d2430']
// style: kiểu tóc và phụ kiện, theo số thứ tự người chơi
export function humanParts(color, n, hunter) {
  return make(`h${color}_${n % 12}_${hunter ? 1 : 0}`, k => {
    const sk = SKIN[n % 3], hr = HAIR[n % 4], st = n % 6, d = mix(color, '#000000', 0.18)
    k.m('cloth').add(new THREE.CapsuleGeometry(0.2, 0.24, 6, 18), color, [0, 0.62, 0], null, [1.05, 1, 0.82])
    k.tor(0.13, 0.03, mix(color, '#ffffff', 0.35), [0, 0.875, 0.01], [PI / 2 - 0.15, 0, 0]).box(0.13, 0.1, 0.02, d, [-0.09, 0.71, 0.158], [0.04, -0.3, 0], 0.01).tor(0.195, 0.018, d, [0, 0.46, 0], [PI / 2, 0, 0])
    k.m().box(0.05, 0.2, 0.018, hunter ? C.ink : C.white, [0.02, 0.73, 0.172], [0.06, 0, 0]).box(0.09, 0.065, 0.012, C.white, [0.02, 0.63, 0.182]).box(0.05, 0.012, 0.014, hunter ? C.red : C.teal, [0.02, 0.64, 0.183])
    k.m('plain').sph(0.27, sk, [0, 1.17, 0], [1, 0.98, 0.95], 18)
    k.m('cloth').sph(0.287, hr, [0, 1.225, -0.04], [1, 0.95, 0.95], 16).m('plain').sph(0.263, sk, [0, 1.13, 0.047], [0.97, 0.86, 0.9], 16)
    for (const s of [-1, 1]) {
      k.m('gloss').sph(0.036, C.ink, [s * 0.09, 1.155, 0.264], [0.9, 1.25, 0.5], 10).m('glow').sph(0.011, '#ffffff', [s * 0.09 + 0.012, 1.176, 0.28], null, 6)
      k.m('plain').sph(0.036, C.pink, [s * 0.15, 1.07, 0.235], [1, 0.6, 0.4], 8).sph(0.05, sk, [s * 0.265, 1.13, 0], [0.5, 1, 0.8], 8).m('cloth').box(0.07, 0.016, 0.016, hr, [s * 0.09, 1.222, 0.256], [0.1, s * 0.3, s * (hunter ? -0.3 : 0.12)], 0.007)
    }
    k.m('plain').sph(0.018, mix(sk, '#c06a4a', 0.25), [0, 1.112, 0.284], [1.1, 0.8, 0.7], 7).tor(0.035, 0.007, '#9a4a3a', [0, 1.062, 0.268], [0.25, 0, PI + 0.35], PI - 0.7, 8)
    if (hunter) {
      k.m('cloth').sph(0.3, C.ink, [0, 1.27, -0.01], [1, 0.72, 1], 16).m('gloss').box(0.34, 0.03, 0.2, C.ink, [0, 1.28, 0.27], [0.15, 0, 0], 0.012).m('metal').box(0.14, 0.09, 0.02, C.gold, [0, 1.36, 0.255], [-0.3, 0, 0]).m('cloth').tor(0.285, 0.022, C.mustard, [0, 1.3, -0.01], [PI / 2, 0, 0], PI * 2, 24)
      k.box(0.44, 0.09, 0.37, C.char, [0, 0.52, 0], null, 0.04).m('metal').box(0.08, 0.07, 0.02, C.gold, [0, 0.52, 0.188]).m('gloss').box(0.06, 0.1, 0.05, C.ink, [0.17, 0.54, 0.12], [0, 0.6, 0])
    } else {
      k.m('cloth')
      if (st === 1) k.sph(0.1, hr, [0, 1.52, -0.05], null, 10).tor(0.055, 0.016, C.coral, [0, 1.46, -0.045], [PI / 2, 0, 0])
      else if (st === 2) k.box(0.36, 0.09, 0.14, hr, [0.03, 1.4, 0.12], [0.3, 0.2, 0], 0.04)
      else if (st === 3) for (const s of [-1, 1]) k.sph(0.095, hr, [s * 0.29, 1.12, -0.08], [0.8, 1.5, 0.8], 10).sph(0.035, C.mustard, [s * 0.275, 1.25, -0.06], null, 7)
      else if (st === 4) { k.m('metal'); for (const s of [-1, 1]) k.tor(0.058, 0.008, C.ink, [s * 0.09, 1.155, 0.282], [0, s * 0.18, 0], PI * 2, 18); k.box(0.05, 0.01, 0.01, C.ink, [0, 1.16, 0.295]) }
      else if (st === 5) k.m('gloss').tor(0.295, 0.02, C.char, [0, 1.2, 0], [0, 0, 0], PI, 22).cyl(0.075, 0.075, 0.06, color, [-0.285, 1.14, 0], [0, 0, PI / 2], 16).cyl(0.075, 0.075, 0.06, color, [0.285, 1.14, 0], [0, 0, PI / 2], 16)
      else for (let i = 0; i < 4; i++) k.cone(0.06, 0.13, hr, [-0.1 + i * 0.07, 1.5 - Math.abs(i - 1.5) * 0.02, 0.03], [0.4, 0, 0.3 - i * 0.2], 7)
    }
  }, 0, 0.06)
}
export const limbGeo = (kind, color) => make('l' + kind + color, k => {
  if (kind === 'arm') k.m('cloth').add(new THREE.CapsuleGeometry(0.062, 0.2, 5, 12), color, [0, -0.12, 0]).tor(0.052, 0.014, mix(color, '#000000', 0.18), [0, -0.205, 0], [PI / 2, 0, 0], PI * 2, 14).m('plain').sph(0.066, '#f0c29a', [0, -0.27, 0], null, 9)
  else k.m('cloth').add(new THREE.CapsuleGeometry(0.082, 0.16, 5, 12), C.ink, [0, -0.13, 0]).m('gloss').box(0.15, 0.08, 0.23, C.white, [0, -0.285, 0.03], null, 0.036).m().box(0.155, 0.025, 0.235, mix(color, '#ffffff', 0.1), [0, -0.325, 0.03], null, 0.01)
}, 0, 0)
export const gunGeo = () => make('gun', k => {
  k.m('gloss').box(0.1, 0.12, 0.3, C.mustard, [0, 0.06, 0.02], null, 0.035).m().box(0.07, 0.17, 0.08, C.ink, [0, -0.06, -0.06], [0.25, 0, 0], 0.025).box(0.12, 0.1, 0.05, C.ink, [0, 0.06, 0.18], null, 0.02).m('glow').box(0.08, 0.05, 0.02, '#ff5b4d', [0, 0.06, 0.21])
  k.box(0.085, 0.012, 0.13, C.screen, [0, 0.125, -0.03], [0.1, 0, 0]).m().box(0.018, 0.06, 0.02, C.red, [0, -0.01, 0.0]).m('metal').box(0.104, 0.015, 0.2, C.iron, [0, 0.025, 0.03])
}, 0, 0)
