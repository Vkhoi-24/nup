import * as THREE from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { PROPS, VARIANTS, formType, formVar, HUMAN } from '../core/props.js'
import { W, D, CW, CD, WALL_H, ZONES, FURN } from '../core/map.js'
import { rng, clamp, lerp } from '../core/rng.js'
import { propGeo, furnGeo, FURN_IDS, humanParts, limbGeo, gunGeo, Kit, C, PLAYER_COLORS } from './models.js'
import { floorTex, ceilTex, windowTex, blobTex, labelTex, posterTex } from './tex.js'

const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P3 = new THREE.Vector3(), S1 = new THREE.Vector3(1, 1, 1), UP = new THREE.Vector3(0, 1, 0)
const FLOOR = { work: ['carpetA', 'carpetB', 'carpetC'], meeting: ['wood'], boss: ['wood'], pantry: ['tile'], storage: ['concrete'], lounge: ['rug'], print: ['concrete'], training: ['carpetB', 'carpetC'] }
const WALLC = { boss: '#b9cbbd', storage: '#d9cfb9', meeting: '#cfd9e2', training: '#e2d3c4' }

export class View {
  constructor(canvas) {
    const r = (this.r = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }))
    r.outputColorSpace = THREE.SRGBColorSpace
    r.toneMapping = THREE.NeutralToneMapping || THREE.ACESFilmicToneMapping
    r.toneMappingExposure = 1.02
    this.scene = new THREE.Scene()
    this.scene.background = new THREE.Color('#dfe9ee')
    this.cam = new THREE.PerspectiveCamera(70, 1, 0.05, 90)
    this.scene.add(this.cam)
    const pm = new THREE.PMREMGenerator(r)
    this.scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture
    this.scene.environmentIntensity = 0.42
    this.scene.add(new THREE.HemisphereLight('#fdf8ee', '#8a7f76', 1.35))
    const sun = (this.sun = new THREE.DirectionalLight('#fff1da', 1.9))
    sun.position.set(9, 26, 7); sun.target.position.set(0, 0, 0)
    Object.assign(sun.shadow.camera, { left: -23, right: 23, top: 17, bottom: -17, near: 5, far: 45 })
    sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.025; sun.shadow.radius = 3
    this.scene.add(sun, sun.target)
    r.shadowMap.type = THREE.PCFShadowMap
    this.mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.72, metalness: 0 })
    this.world = new THREE.Group(); this.scene.add(this.world)
    this.people = new Map()
    this.level = 3; this.slow = 0; this.ft = 16
    this.initBatch(); this.initFx(); this.initHand()
    this.quality(matchMedia('(pointer: coarse)').matches ? 1 : 3)
    this.shake = 0
  }
  quality(l) {
    this.level = l
    const dpr = window.devicePixelRatio || 1
    this.r.setPixelRatio([0.7, Math.min(dpr, 1.25), Math.min(dpr, 1.25), Math.min(dpr, 1.75)][l])
    const sh = l >= 2
    if (this.r.shadowMap.enabled !== sh) { this.r.shadowMap.enabled = sh; this.sun.castShadow = sh; this.mat.needsUpdate = true; this.scene.traverse(o => o.material && !Array.isArray(o.material) && (o.material.needsUpdate = true)) }
    this.sun.shadow.mapSize.set(2048, 2048)
    this.size()
  }
  size() {
    const w = this.r.domElement.clientWidth || innerWidth, h = this.r.domElement.clientHeight || innerHeight
    this.r.setSize(w, h, false)
    this.cam.aspect = w / h
    this.cam.updateProjectionMatrix()
  }
  // tự hạ chất lượng khi máy yếu
  adapt(ms) {
    this.ft = lerp(this.ft, Math.min(ms, 120), 0.04)
    if (this.ft > 30 && this.level > 0) { this.slow += ms; if (this.slow > 3500) { this.slow = 0; this.ft = 18; this.quality(this.level - 1) } } else this.slow = Math.max(0, this.slow - ms * 0.5)
  }

  initBatch() {
    const geos = []
    for (let t = 0; t < PROPS.length; t++) for (let v = 0; v < VARIANTS; v++) geos.push(['p' + t + '_' + v, propGeo(t, v)])
    for (const f of FURN_IDS) for (let v = 0; v < 3; v++) geos.push(['f' + f + '_' + v, furnGeo(f, v)])
    let nv = 0, ni = 0
    for (const [, g] of geos) { nv += g.attributes.position.count; ni += g.index.count }
    const b = (this.batch = new THREE.BatchedMesh(620, nv, ni, this.mat))
    b.castShadow = b.receiveShadow = true; b.frustumCulled = false; b.sortObjects = false
    this.gid = new Map(geos.map(([k, g]) => [k, b.addGeometry(g)]))
    this.scene.add(b)
    this.inst = []; this.ghosts = new Map()
    const bg = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2)
    this.blobs = new THREE.InstancedMesh(bg, new THREE.MeshBasicMaterial({ map: blobTex(), color: '#1c1712', transparent: true, opacity: 0.42, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), 660)
    this.blobs.frustumCulled = false; this.blobs.renderOrder = 1
    this.scene.add(this.blobs)
  }
  put(key, x, y, z, yaw) {
    const id = this.batch.addInstance(this.gid.get(key))
    this.batch.setMatrixAt(id, M.compose(P3.set(x, y, z), Q.setFromAxisAngle(UP, yaw), S1))
    return id
  }
  blob(i, x, y, z, w, d, yaw) { this.blobs.setMatrixAt(i, M.compose(P3.set(x, y + 0.006, z), Q.setFromAxisAngle(UP, yaw), new THREE.Vector3(w * 1.42, 1, d * 1.42))) }

  buildMap(map) {
    if (this.map === map) return
    this.map = map
    for (const i of this.inst) this.batch.deleteInstance(i)
    for (const g of this.ghosts.values()) this.batch.deleteInstance(g.id)
    this.ghosts.clear()
    this.inst = []; this.lens = null
    this.world.traverse(o => { if (o.geometry && !o.userData.keep) o.geometry.dispose() })
    this.world.clear()
    let bi = 0
    this.propInst = map.props.map(p => { const id = this.put('p' + p.t + '_' + p.c, p.x, p.y, p.z, p.yaw); this.inst.push(id); const s = PROPS[p.t]; this.blob(bi++, p.x, p.y, p.z, s.w, s.d, p.yaw); return id })
    for (const f of map.furn) { this.inst.push(this.put('f' + f.type + '_' + (f.v % 3), f.x, 0, f.z, f.yaw)); const s = FURN[f.type]; this.blob(bi++, f.x, 0, f.z, s.w * 0.95, s.d * 1.1, f.yaw) }
    this.blobBase = bi
    this.bumps = []

    const plane = (w, h, mat, x, y, z, rx, ry) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); m.position.set(x, y, z); m.rotation.set(rx, ry, 0, 'YXZ'); this.world.add(m); return m }
    const uv = (m, u, v) => { const a = m.geometry.attributes.uv; for (let i = 0; i < a.count; i++) a.setXY(i, a.getX(i) * u, a.getY(i) * v) }
    this.fm = this.fm || new Map()
    const fmat = k => { if (!this.fm.has(k)) this.fm.set(k, new THREE.MeshStandardMaterial({ map: floorTex(k), roughness: k === 'wood' || k === 'tile' ? 0.5 : 0.95 })); return this.fm.get(k) }
    for (const z of map.zones) {
      const k = FLOOR[z.kind], kind = k[z.tint % k.length], m = plane(CW, CD, fmat(kind), z.x, 0, z.z, -Math.PI / 2, 0)
      m.receiveShadow = true
      const s = kind === 'wood' ? 3 : kind === 'tile' ? 1.4 : 2; uv(m, CW / s, CD / s)
    }
    this.cm = this.cm || new THREE.MeshBasicMaterial({ map: ceilTex(), color: '#f6f3ec' })
    uv(plane(W, D, this.cm, 0, WALL_H, 0, Math.PI / 2, 0), W / 2.4, D / 2.4)
    const lm = (this.lm = this.lm || new THREE.MeshBasicMaterial({ color: '#fffdf4' })), lg = []
    for (let x = -18; x <= 18; x += 4) for (let z = -12.5; z <= 12.5; z += 5) lg.push(new THREE.BoxGeometry(1.7, 0.03, 0.5).translate(x, WALL_H - 0.012, z))
    this.world.add(new THREE.Mesh(mergeGeometries(lg), lm))

    // tường
    const k = new Kit(), gk = new Kit(), R = rng(map.seed ^ 77)
    const wallCol = w => { if (w.kind === 'outer') return '#e6e0d3'; const a = zone(w.x0 - 0.3, w.z0 - 0.3), b = zone(w.x1 + 0.3, w.z1 + 0.3); return WALLC[a && a.kind] || WALLC[b && b.kind] || '#d9cfb9' }
    const zone = (x, z) => map.zones.find(q => Math.abs(x - q.x) <= CW / 2 && Math.abs(z - q.z) <= CD / 2)
    for (const w of map.walls) {
      const sx = w.x1 - w.x0, sz = w.z1 - w.z0, cx = (w.x0 + w.x1) / 2, cz = (w.z0 + w.z1) / 2, vert = sz > sx
      if (w.kind === 'glass') {
        gk.flat(vert ? 0.03 : sx, 2.05, vert ? sz : 0.03, '#ffffff', [cx, 1.95, cz])
        k.flat(sx, 0.9, sz, '#cfd9e2', [cx, 0.45, cz]).flat(sx + 0.02, 0.06, sz + 0.02, C.char, [cx, 0.92, cz]).flat(sx + 0.02, 0.1, sz + 0.02, C.char, [cx, WALL_H - 0.05, cz]).flat(sx + 0.03, 0.1, sz + 0.03, C.grey, [cx, 0.05, cz])
        const L = vert ? sz : sx, n = Math.max(1, Math.round(L / 1.6))
        for (let i = 0; i <= n; i++) { const o = -L / 2 + (L * i) / n; k.flat(vert ? 0.09 : 0.05, 2.25, vert ? 0.05 : 0.09, C.char, [cx + (vert ? 0 : o), 2.05, cz + (vert ? o : 0)]) }
      } else {
        const c = wallCol(w)
        k.flat(sx, WALL_H, sz, c, [cx, WALL_H / 2, cz])
        if (w.kind !== 'outer') k.flat(sx + 0.03, 0.12, sz + 0.03, '#8f7a63', [cx, 0.06, cz])
      }
    }
    for (const [x, z, w, d] of [[0, -D / 2 + 0.015, W, 0.03], [0, D / 2 - 0.015, W, 0.03], [-W / 2 + 0.015, 0, 0.03, D], [W / 2 - 0.015, 0, 0.03, D]]) k.flat(w, 0.14, d, '#8f7a63', [x, 0.07, z]).flat(w, 0.86, d * 0.6, '#c9d3cf', [x, 0.5, z]).flat(w, 0.04, d * 1.5, '#8f7a63', [x, 0.94, z])
    for (const d of map.doors) {
      const c = d.kind === 'glass' ? C.char : '#8f7a63', g = d.w
      const w = (a, h, b, p, q, y) => k.flat(d.vert ? b : a, h, d.vert ? a : b, c, [d.x + (d.vert ? 0 : p), y, d.z + (d.vert ? p : 0)])
      w(0.08, 2.3, 0.26, -g / 2 + 0.02, 0, 1.15); w(0.08, 2.3, 0.26, g / 2 - 0.02, 0, 1.15); w(g + 0.08, 0.1, 0.26, 0, 0, 2.32)
      k.flat(d.vert ? 0.2 : g, WALL_H - 2.36, d.vert ? g : 0.2, d.kind === 'glass' ? '#cfd9e2' : '#d9cfb9', [d.x, (WALL_H + 2.36) / 2, d.z])
      for (const s of [-1, 1]) {
        const q = zone(d.x + (d.vert ? -s * 1 : 0), d.z + (d.vert ? 0 : -s * 1)), t = labelTex(ZONES[q.kind].name, { bg: '#27323f', color: '#fbf7ee', size: 40 })
        const h = 0.3, m = plane(h * t.userData.ar, h, this.sign(t), d.x + (d.vert ? s * 0.12 : 0), 2.72, d.z + (d.vert ? 0 : s * 0.12), 0, d.vert ? (s * Math.PI) / 2 : s > 0 ? 0 : Math.PI)
        m.renderOrder = 2
      }
    }
    const wm = new THREE.Mesh(mergeGeometries(k.g), this.mat); wm.castShadow = wm.receiveShadow = true; this.world.add(wm)
    if (gk.g.length) { this.gm = this.gm || new THREE.MeshStandardMaterial({ color: '#bfe0ea', transparent: true, opacity: 0.2, roughness: 0.08, metalness: 0, depthWrite: false }); const g = new THREE.Mesh(mergeGeometries(gk.g), this.gm); g.renderOrder = 3; this.world.add(g) }
    // cửa sổ và áp phích trên tường ngoài
    this.wm = this.wm || new THREE.MeshBasicMaterial({ map: windowTex(), color: '#f4f8fa' })
    const fr = new Kit(); let po = R.int(4)
    const win = (x, z, ry, along) => {
      const c = Math.cos(ry), s = Math.sin(ry)
      if (R.chance(0.2)) { const m = plane(0.9, 1.2, this.sign(posterTex(po++)), x + s * 0.02, 1.8, z + c * 0.02, 0, ry); m.renderOrder = 2; return }
      const m = plane(2.6, 1.55, this.wm, x + s * 0.012, 1.95, z + c * 0.012, 0, ry), a = m.geometry.attributes.uv, u0 = ((along * 0.09) % 0.72 + 0.72) % 0.72
      for (let i = 0; i < a.count; i++) a.setX(i, u0 + a.getX(i) * 0.28)
      const f = (w, h, ox, y) => fr.add(new THREE.BoxGeometry(w, h, 0.07), '#fbf7ee', [x + ox * c + s * 0.03, y, z - ox * s + c * 0.03], [0, ry, 0])
      f(2.74, 0.08, 0, 2.75); f(2.8, 0.1, 0, 1.14); f(0.08, 1.6, -1.32, 1.95); f(0.08, 1.6, 1.32, 1.95); f(0.05, 1.55, 0, 1.95)
    }
    for (let x = -18.5; x <= 18.6; x += 3.7) { win(x, -D / 2, 0, x); win(x, D / 2, Math.PI, x + 3) }
    for (let z = -12; z <= 12; z += 4) { win(-W / 2, z, Math.PI / 2, z + 9); win(W / 2, z, -Math.PI / 2, z + 5) }
    this.world.add(new THREE.Mesh(mergeGeometries(fr.g), this.mat))
    for (const z of map.zones) if (!ZONES[z.kind].wall) { // biển treo khu vực mở
      const t = labelTex(ZONES[z.kind].name, { bg: '#2c9c92', color: '#fff', size: 40 }), h = 0.34
      for (const s of [0, Math.PI]) plane(h * t.userData.ar, h, this.sign(t), z.x, 2.78, z.z + (s ? -0.01 : 0.01), 0, s).renderOrder = 2
    }
    this.blobs.count = bi
    this.blobs.instanceMatrix.needsUpdate = true
  }
  sign(t) { if (!t.userData.mat) t.userData.mat = new THREE.MeshBasicMaterial({ map: t, transparent: true, toneMapped: false }); return t.userData.mat }

  // ---- người chơi ----
  person(s) {
    let o = this.people.get(s.n)
    const hunter = s.role === 'hunter', key = s.color + '_' + hunter + s.name
    if (o && o.key === key) return o
    if (o) this.scene.remove(o.g)
    const c = PLAYER_COLORS[s.color % 10], g = new THREE.Group(), mk = (geo, p) => { const m = new THREE.Mesh(geo, this.mat); m.castShadow = true; if (p) m.position.set(...p); g.add(m); return m }
    o = { key, g, t: Math.random() * 9 }
    o.body = mk(humanParts(c, s.n, hunter))
    o.la = mk(limbGeo('arm', c), [-0.255, 0.79, 0]); o.ra = mk(limbGeo('arm', c), [0.255, 0.79, 0])
    o.ll = mk(limbGeo('leg', c), [-0.1, 0.37, 0]); o.rl = mk(limbGeo('leg', c), [0.1, 0.37, 0])
    if (hunter) { o.gun = new THREE.Mesh(gunGeo(), this.mat); o.gun.position.set(0, -0.3, 0.1); o.gun.rotation.x = Math.PI / 2; o.ra.add(o.gun) }
    const t = labelTex(s.name || ' ', { size: 38, bg: hunter ? '#d83a34' : 'rgba(39,50,63,.82)', color: '#fff', pad: 16 })
    o.tag = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthTest: true })); o.tag.scale.set(0.17 * t.userData.ar, 0.17, 1); o.tag.position.y = 1.78; g.add(o.tag)
    this.scene.add(g); this.people.set(s.n, o)
    return o
  }
  ghost(n) { let g = this.ghosts.get(n); if (!g) { g = { id: this.batch.addInstance(this.gid.get('p0_0')), form: 0 }; this.batch.setVisibleAt(g.id, false); this.ghosts.set(n, g) } return g }
  // states: trạng thái đã nội suy; me: người đang xem
  players(states, me, fpv, dt) {
    const live = new Set(); let bi = this.blobBase || 0
    for (const s of states) {
      live.add(s.n)
      const o = this.person(s), g = this.ghost(s.n), self = me && s.n === me.n, prop = s.form >= 0
      const show = !(self && fpv) && !s.hide
      o.g.visible = show && !prop
      const f = prop ? formType(s.form) * 8 + formVar(s.form) : -1
      if (prop) {
        if (g.form !== f) { g.form = f; this.batch.setGeometryIdAt(g.id, this.gid.get('p' + formType(f) + '_' + formVar(f))) }
        this.batch.setMatrixAt(g.id, M.compose(P3.set(s.x, s.y + (s.hopY || 0), s.z), Q.setFromAxisAngle(UP, s.py), S1))
        const d = PROPS[formType(s.form)]
        const fy = s.air ? this.floorAt(s) : s.y
        if (show) this.blob(bi++, s.x, fy, s.z, d.w, d.d, s.py)
      }
      this.batch.setVisibleAt(g.id, prop && show)
      // tên: đồng đội thấy nhau, thợ săn không thấy tên người trốn
      const mate = me && (me.role === 'hider' || s.role === 'hunter' || !me.role)
      o.tag.visible = !self && mate && !!s.name
      if (prop && mate && !self && show) { o.g.visible = true; for (const q of [o.body, o.la, o.ra, o.ll, o.rl]) q.visible = false; o.tag.position.y = PROPS[formType(s.form)].h + 0.32 } else { for (const q of [o.body, o.la, o.ra, o.ll, o.rl]) q.visible = true; o.tag.position.y = 1.78 }
      if (o.g.visible) {
        o.g.position.set(s.x, s.y, s.z); o.g.rotation.y = prop ? 0 : s.yaw
        if (!prop) {
          o.t += dt * (s.moving ? 11 : 2.2)
          const a = s.moving ? Math.sin(o.t) * 0.85 : 0, bob = s.moving ? Math.abs(Math.sin(o.t)) * 0.045 : Math.sin(o.t) * 0.008
          o.ll.rotation.x = a; o.rl.rotation.x = -a; o.la.rotation.x = -a * 0.8; o.la.rotation.z = -0.16
          o.ra.rotation.x = s.role === 'hunter' ? -1.45 - (s.pitch || 0) : a * 0.8; o.ra.rotation.z = s.role === 'hunter' ? 0 : 0.16
          o.body.position.y = bob; o.body.rotation.z = s.stun ? Math.sin(o.t * 7) * 0.12 : 0
          this.blob(bi++, s.x, s.air ? this.floorAt(s) : s.y, s.z, 0.46, 0.42, 0)
        }
      }
    }
    for (const [n, o] of this.people) if (!live.has(n)) { this.scene.remove(o.g); this.people.delete(n); const g = this.ghosts.get(n); if (g) { this.batch.deleteInstance(g.id); this.ghosts.delete(n) } }
    this.blobs.count = bi; this.blobs.instanceMatrix.needsUpdate = true
  }
  // ẩn món đồ đứng sát ống kính để không che mặt người chơi
  clearLens(on) {
    const c = this.cam.position, now = new Set()
    if (on) this.map.world.query(c.x - 0.7, c.z - 0.7, c.x + 0.7, c.z + 0.7, b => { if (b.prop) { const p = this.map.props[b.i], h = PROPS[p.t].h; if (Math.hypot(p.x - c.x, p.z - c.z) < 0.62 && c.y > p.y - 0.25 && c.y < p.y + h + 0.25) now.add(b.i) } })
    for (const i of this.lens || []) if (!now.has(i) && this.propInst[i] !== undefined) this.batch.setVisibleAt(this.propInst[i], true)
    for (const i of now) this.batch.setVisibleAt(this.propInst[i], false)
    this.lens = now
  }
  floorAt(s) { let top = 0; if (this.map) this.map.world.query(s.x - 0.1, s.z - 0.1, s.x + 0.1, s.z + 0.1, b => { if (b.x0 < s.x && b.x1 > s.x && b.z0 < s.z && b.z1 > s.z && b.y1 <= s.y + 0.03 && b.y1 > top) top = b.y1 }); return top }

  // ---- hiệu ứng ----
  initFx() {
    const g = new THREE.IcosahedronGeometry(0.1, 1)
    this.puffs = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ roughness: 1, color: '#fff' }), 90)
    this.puffs.frustumCulled = false; this.puffs.count = 0; this.pf = []
    this.puffs.setColorAt(0, new THREE.Color('#fff'))
    this.scene.add(this.puffs)
    this.beams = []; this.texts = []; this.bumps = []
    this.beamGeo = new THREE.CylinderGeometry(0.012, 0.012, 1, 6).translate(0, 0.5, 0).rotateX(Math.PI / 2)
    this.hl = new THREE.Mesh(propGeo(0, 0), new THREE.MeshBasicMaterial({ color: '#ffd23e', side: THREE.BackSide, toneMapped: false })); this.hl.visible = false
    this.scene.add(this.hl)
  }
  poof(x, y, z, color = '#ffffff', n = 14, size = 1) {
    for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, u = Math.random(); this.pf.push({ x, y: y + 0.15 + Math.random() * 0.4 * size, z, vx: Math.cos(a) * (0.5 + u) * size, vy: 0.5 + Math.random() * 1.3, vz: Math.sin(a) * (0.5 + u) * size, t: 0, L: 0.4 + Math.random() * 0.3, s: (0.7 + Math.random()) * size, c: new THREE.Color(color) }) }
    if (this.pf.length > 90) this.pf.splice(0, this.pf.length - 90)
  }
  beam(a, b, color) {
    const d = P3.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]), L = d.length(), m = new THREE.Mesh(this.beamGeo, new THREE.MeshBasicMaterial({ color, transparent: true, toneMapped: false }))
    m.position.set(...a); m.scale.set(1, 1, L); m.lookAt(b[0], b[1], b[2]); m.userData.t = 0
    this.scene.add(m); this.beams.push(m)
  }
  text(x, y, z, str, color, size = 0.34) {
    const t = labelTex(str, { size: 60, weight: 900, color, stroke: '#fffdf6', pad: 20 }), m = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthTest: false, toneMapped: false }))
    m.scale.set(size * t.userData.ar, size, 1); m.position.set(x, y, z); m.renderOrder = 9; m.userData = { t: 0, y, s: size, ar: t.userData.ar }
    this.scene.add(m); this.texts.push(m)
  }
  bump(i) { const p = this.map.props[i]; if (p) this.bumps.push({ i, p, t: 0 }) }
  highlight(p) {
    this.hl.visible = !!p
    if (!p) return
    const k = p.t + '_' + p.c
    if (this.hl.userData.k !== k) { this.hl.geometry = propGeo(p.t, p.c); this.hl.userData.k = k }
    const s = PROPS[p.t], e = 0.05
    this.hl.position.set(p.x, p.y - e / 2, p.z); this.hl.rotation.y = p.yaw; this.hl.scale.set(1 + e / s.w, 1 + e / s.h, 1 + e / s.d)
  }
  initHand() {
    const g = (this.hand = new THREE.Group()), m = new THREE.Mesh(gunGeo(), this.mat), a = new THREE.Mesh(limbGeo('arm', '#27323f'), this.mat)
    m.rotation.y = Math.PI; a.position.set(0.02, -0.12, 0.2); a.rotation.x = 1.2; g.add(m, a); g.position.set(0.2, -0.2, -0.42); g.scale.setScalar(0.62); g.visible = false
    this.cam.add(g); this.recoil = 0
  }
  fx(dt) {
    let n = 0
    this.pf = this.pf.filter(p => (p.t += dt) < p.L)
    for (const p of this.pf) { p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.vx *= 0.94; p.vz *= 0.94; const k = Math.sin((p.t / p.L) * Math.PI) * p.s; this.puffs.setMatrixAt(n, M.makeScale(k, k, k).setPosition(p.x, p.y, p.z)); this.puffs.setColorAt(n++, p.c) }
    this.puffs.count = n; this.puffs.instanceMatrix.needsUpdate = true; if (this.puffs.instanceColor) this.puffs.instanceColor.needsUpdate = true
    this.beams = this.beams.filter(m => { m.userData.t += dt; const k = 1 - m.userData.t / 0.22; if (k <= 0) { this.scene.remove(m); m.material.dispose(); return false } m.material.opacity = k; m.scale.x = m.scale.y = 0.4 + k; return true })
    this.texts = this.texts.filter(m => { const u = m.userData; u.t += dt; if (u.t > 1.3) { this.scene.remove(m); m.material.dispose(); return false } const k = Math.min(1, u.t * 7), b = 1 + Math.max(0, 0.35 - u.t) * 0.8; m.scale.set(u.s * u.ar * k * b, u.s * k * b, 1); m.position.y = u.y + u.t * 0.5; m.material.opacity = Math.min(1, (1.3 - u.t) * 3); return true })
    this.bumps = this.bumps.filter(b => { b.t += dt; const k = b.t / 0.5, e = k < 1 ? Math.sin(k * Math.PI * 3) * (1 - k) * 0.12 : 0; this.batch.setMatrixAt(this.propInst[b.i], M.compose(P3.set(b.p.x, b.p.y + Math.abs(e) * 0.5, b.p.z), Q.setFromEuler(new THREE.Euler(0, b.p.yaw, e)), S1)); return k < 1 })
    this.recoil = Math.max(0, this.recoil - dt * 6)
    this.shake = Math.max(0, this.shake - dt * 3)
  }
  handAnim(t, moving, stun) {
    const h = this.hand, r = this.recoil
    h.position.set(0.2 + (moving ? Math.sin(t * 9) * 0.008 : 0), -0.2 + (moving ? Math.abs(Math.cos(t * 9)) * 0.012 : Math.sin(t * 2) * 0.003) - (stun ? 0.16 : 0), -0.42 + r * 0.08)
    h.rotation.x = r * 0.35 - (stun ? 0.5 : 0)
  }
  render() { this.r.render(this.scene, this.cam) }
}
export { HUMAN, clamp }
