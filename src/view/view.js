import * as THREE from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { PROPS, VARIANTS, formType, formVar, HUMAN } from '../core/props.js'
import { FURN } from '../core/furn.js'
import { rng, clamp, lerp } from '../core/rng.js'
import { propGeo, furnGeo, decoGeo, trim, humanParts, limbGeo, gunGeo, Kit, C, PLAYER_COLORS } from './models.js'
import { mix, detail } from './kit.js'
import { U, vcMat, setFine } from './mat.js'
import { LOOK } from './look.js'
import { FLOOR, floorMap, ceilTex, windowTex, gardenTex, blobTex, puffTex, labelTex, posterTex, skyTex, waterTex, foamTex, aoTex, rayTex } from './tex.js'
import { short } from '../ui/names.js'

const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P3 = new THREE.Vector3(), S1 = new THREE.Vector3(1, 1, 1), S3 = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), E3 = new THREE.Euler()
const fadeCone = (g, L) => { const p = g.attributes.position, c = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) c.fill(Math.pow(Math.max(0, 1 - Math.abs(p.getZ(i)) / L), 1.5), i * 3, i * 3 + 3); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g } // luồng đèn pin mờ dần về cuối
const PI = Math.PI, MOON = new THREE.Color('#8fa6e8'), MIST = new THREE.Color('#dcefe6'), MOSS = new THREE.Color('#5c8480')
// điểm phát sáng của đồ trang trí, để vẽ quầng sáng
const GLOW = { pendant: [[0, -0.97, 0, 0.9]], garland: Array.from({ length: 7 }, (_, i) => [-4.2 + i * 1.4, -Math.sin(((i + 0.5) / 7) * PI) * 0.45 - 0.18, 0, 1.5]), stringlight: Array.from({ length: 18 }, (_, i) => [-4.25 + i * 0.5, -0.2, 0, 0.42]), highbay: [[0, -1.05, 0, 1.6]], mirror: [[0, 0.46, 0.08, 0.7]], facade: [[-1, 1.1, 0.5, 2.6], [1, 1.1, 0.5, 2.6]] }

const MP_MIN = 0.7, MP_MAX = 4
const store = o => { try { localStorage.setItem('nup.mp', JSON.stringify(o)) } catch {} }
export class View {
  constructor(canvas) {
    const r = (this.r = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }))
    r.outputColorSpace = THREE.SRGBColorSpace
    r.toneMapping = THREE.NeutralToneMapping || THREE.ACESFilmicToneMapping
    this.phone = matchMedia('(pointer: coarse)').matches
    this.scene = new THREE.Scene()
    this.cam = new THREE.PerspectiveCamera(70, 1, 0.05, 190)
    this.scene.add(this.cam)
    this.pm = new THREE.PMREMGenerator(r)
    this.envs = { room: this.pm.fromScene(new RoomEnvironment(), 0.04).texture }
    this.hemi = new THREE.HemisphereLight('#fdf8ee', '#8a7f76', 1.35)
    const sun = (this.sun = new THREE.DirectionalLight('#fff1da', 1.9))
    Object.assign(sun.shadow.camera, { left: -25, right: 25, top: 20, bottom: -20, near: 2, far: 62 })
    sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.025; sun.shadow.radius = 3
    this.scene.add(this.hemi, sun, sun.target)
    this.mates = [0, 1].map(() => { const l = new THREE.SpotLight('#fff0cc', 0, 24, 0.44, 0.5, 1.1); l.visible = false; this.scene.add(l, l.target); return l }) // đèn pin của thợ săn khác
    this.torch = new THREE.SpotLight('#fff0cc', 0, 30, 0.43, 0.5, 1.05); this.torch.position.set(0.16, -0.12, -0.75); this.torch.target.position.set(0, -0.05, -6); // đặt trước nòng súng để súng không bị chính đèn làm lóa
    this.cam.add(this.torch, this.torch.target)
    r.shadowMap.type = THREE.PCFShadowMap; r.shadowMap.autoUpdate = false
    this.mat = vcMat(); this.wallMat = vcMat({ wall: true })
    this.world = new THREE.Group(); this.scene.add(this.world)
    this.people = new Map(); this.ghosts = new Map(); this.inst = []; this.bumps = []; this.keep = new Set()
    this.dark = 0; this.darkTo = 0; this.shake = 0; this.tick = 0
    this.ft = 16; this.slow = 0; this.gp = []; this.qs = []
    const gl = r.getContext(), info = gl.getExtension('WEBGL_debug_renderer_info'); this.gpu = String(info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)); this.timer = gl.getExtension('EXT_disjoint_timer_query_webgl2'); this.big = /nvidia|geforce|radeon rx|apple m\d/i.test(this.gpu)
    const bg = new THREE.PlaneGeometry(1, 1).rotateX(-PI / 2)
    this.blobs = new THREE.InstancedMesh(bg, new THREE.MeshBasicMaterial({ map: blobTex(), color: '#1c120a', transparent: true, opacity: 0.44, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), 460)
    this.blobs.frustumCulled = false; this.blobs.renderOrder = 1; this.blobs.count = 0
    this.scene.add(this.blobs)
    this.initFx(); this.initHand()
    this.setQuality('auto')
    // trình duyệt lấy lại card đồ họa (máy ngủ, quá tải) rồi trả về: dựng lại ánh sáng môi trường và ảnh, kẻo cảnh tối sầm
    canvas.addEventListener('webglcontextrestored', () => setTimeout(() => {
      this.qs = []; this.gp = []; this.timer = this.r.getContext().getExtension('EXT_disjoint_timer_query_webgl2')
      this.pm = new THREE.PMREMGenerator(r); this.envs = { room: this.pm.fromScene(new RoomEnvironment(), 0.04).texture }
      this.scene.traverse(o => { for (const m of [].concat(o.material || [])) { for (const k of ['map', 'bumpMap']) if (m[k]) m[k].needsUpdate = true; m.needsUpdate = true } }); U.uN.value.needsUpdate = true
      if (this.sun.shadow.map) { this.sun.shadow.map.dispose(); this.sun.shadow.map = null }
      const m = this.map; this.map = null; if (m) this.buildMap(m)
    }, 0))
  }
  // ---- chất lượng ----
  // mp: số triệu điểm ảnh được vẽ mỗi khung. Màn hình nét cao có tới 4-8 triệu điểm, card tích hợp không kham nổi, nên bắt đầu ở mức vừa sức rồi tự chỉnh.
  // Mức đã tìm được thì nhớ lại cho lần sau, để vào ván là mượt ngay
  setQuality(q) { this.pick = q; let s = 0; try { const o = JSON.parse(localStorage.getItem('nup.mp')); if (o && o.g === this.gpu && o.q === q) s = +o.v } catch {} this.mp = s >= MP_MIN && s <= MP_MAX ? s : this.phone ? 1.1 : this.big ? 3.2 : 1.35; this.gp = []; this.slow = 0; this.level({ low: 0, med: 2, high: 3 }[q] ?? (this.phone ? 1 : 3)) }
  level(l) {
    this.lv = l; this.spots(this.dark > 0 || this.darkTo > 0)
    detail.q = l >= 2 ? 1 : 0.7
    const sh = l >= 1, sz = l >= 3 ? 2048 : l === 2 ? 1536 : 1024
    setFine(this.mat, l >= 2); setFine(this.wallMat, l >= 2)
    if (this.sun.shadow.mapSize.x !== sz) { this.sun.shadow.mapSize.set(sz, sz); if (this.sun.shadow.map) { this.sun.shadow.map.dispose(); this.sun.shadow.map = null } }
    if (this.r.shadowMap.enabled !== sh) { this.r.shadowMap.enabled = sh; this.sun.castShadow = sh; this.scene.traverse(o => { for (const m of [].concat(o.material || [])) m.needsUpdate = true }) }
    this.r.shadowMap.needsUpdate = true
    this.size()
  }
  // ba đèn pin chỉ có mặt khi cúp điện: bình thường bỏ hẳn khỏi phép tính ánh sáng. Bản có đèn được biên dịch sẵn từ lúc dựng map nên cúp điện không khựng
  spots(on) { this.torch.visible = on; for (const m of this.mates) m.visible = on && this.lv >= 2 }
  size() {
    const w = this.r.domElement.clientWidth || innerWidth, h = this.r.domElement.clientHeight || innerHeight, dpr = window.devicePixelRatio || 1
    const top = [0.8, Math.min(dpr, 1.5), Math.min(dpr, 1.35), Math.min(dpr, 1.75)][this.lv]
    this.full = (w * h * top * top) / 1e6; this.r.setDrawingBufferSize(w, h, top * Math.min(1, Math.sqrt(this.mp / this.full))) // một lệnh, để vùng nhớ hình chỉ bị cấp lại một lần
    this.cam.aspect = w / h; this.cam.updateProjectionMatrix()
  }
  // Tự chỉnh độ nét theo tốc độ máy, nhắm 60 hình/giây. Đổi độ nét làm khựng một nhịp nên tính thẳng ra mức cần, không dò từng nấc.
  // when: 'play' đang chơi, 'calm' giữa hai ván, 'menu'. Chỉ tăng độ nét giữa hai ván, và dựa trên số đo lúc chơi: cảnh ở menu nhẹ hơn nên không dùng để đoán
  adapt(ms, when) {
    if (ms > 200 || this.wait) return
    this.ft = lerp(this.ft, Math.min(ms, 60), 0.06); if (this.hush > 0) { this.hush -= ms; return }
    const n = this.gp.length, g = n >= 12 ? [...this.gp].sort((p, q) => p - q)[Math.floor(n * 0.7)] : 0, now = Math.min(this.mp, this.full)
    // có đồng hồ của card đồ họa thì tin nó; không có thì nhìn nhịp khung hình
    const over = g ? g > 11.8 && this.ft > 12 : !this.timer && this.ft > 19.5
    if (over) { if ((this.slow += ms) > 700) { const k = g ? 9.8 / g : 15.5 / this.ft; if (now > MP_MIN * 1.05) this.budget(Math.max(MP_MIN, now * Math.max(0.45, k))); else if (this.lv > 0 && this.pick === 'auto') { this.level(this.lv - 1); this.rest() } } return }
    this.slow = Math.max(0, this.slow - ms * 0.5)
    if (when === 'play' && g) this.peak = Math.max(this.peak || 0, g)
    else if (when === 'calm' && this.peak) { const k = this.peak; this.peak = 0; if (k < 8 && this.mp < Math.min(this.full, MP_MAX) * 0.93) this.budget(Math.min(MP_MAX, this.full, this.mp * Math.min(1.7, 9.5 / k))) }
  }
  budget(v) { this.mp = v; this.size(); this.rest(); store({ g: this.gpu, q: this.pick, v: +v.toFixed(2) }) }
  rest() { this.peak = 0; this.gp = []; this.slow = 0; this.hush = 500; this.ft = 16 }
  // đo thời gian card đồ họa vẽ một khung, bốn khung đo một lần
  timed(draw) {
    const x = this.timer, gl = x && this.r.getContext(); if (!x || this.tick % 4 || this.qs.length > 5) return draw()
    const q = gl.createQuery(); gl.beginQuery(x.TIME_ELAPSED_EXT, q); draw(); gl.endQuery(x.TIME_ELAPSED_EXT); this.qs.push(q)
    const bad = gl.getParameter(x.GPU_DISJOINT_EXT)
    while (this.qs.length && gl.getQueryParameter(this.qs[0], gl.QUERY_RESULT_AVAILABLE)) { const p = this.qs.shift(); if (!bad && !(this.hush > 0)) { this.gp.push(gl.getQueryParameter(p, gl.QUERY_RESULT) / 1e6); if (this.gp.length > 24) this.gp.shift() } gl.deleteQuery(p) }
  }

  // ---- dựng map ----
  geos(map) { // danh sách mô hình map này cần
    const k = new Map(), set = (key, fn) => { if (!k.has(key)) { k.set(key, () => fn(false)); k.set(key + '~', () => fn(true)) } } // '~' là bản nhẹ cho vật ở xa
    for (const t of map.types) for (let v = 0; v < VARIANTS; v++) set('p' + t + '_' + v, lo => propGeo(t, v, lo))
    for (const f of map.furn) set('f' + f.type + '_' + (f.v % 3), lo => furnGeo(f.type, f.v, lo))
    for (const [type, , , , , v] of this.around(map)) set((type[0] === '*' ? 'f' + type.slice(1) : 'd' + type) + '_' + (v % 3), lo => (type[0] === '*' ? furnGeo(type.slice(1), v, lo) : decoGeo(type, v, lo)))
    for (const d of map.decos) set('d' + d.type + '_' + (d.v % 3), lo => decoGeo(d.type, d.v, lo))
    return k
  }
  // dựng trước mô hình của map kế tiếp, mỗi lần một ít để không khựng hình
  prepare(map, budget = 5) {
    if (this.prep !== map) { this.prep = map; this.todo = [...this.geos(map)] }
    const t = performance.now()
    while (this.todo.length && performance.now() - t < budget) { const [k, f] = this.todo.pop(); f(); this.keep.add(k) }
    return !this.todo.length
  }
  // cảnh bên ngoài hàng rào: [loại, x, y, z, yaw, v], loại có dấu * là nội thất dùng làm cảnh
  around(map) {
    if (map._out) return map._out // dùng lại giữa các lần dựng
    const L = LOOK[map.th], out = (map._out = []), R = rng(map.seed ^ 99), hx = map.W / 2, hz = map.D / 2
    const near = (x, z, m) => map.zones.some(q => !q.y && Math.abs(x - q.x) < q.w / 2 + m && Math.abs(z - q.z) < q.d / 2 + m), YAW = { n: 0, s: PI, w: PI / 2, e: -PI / 2 }
    // dọc theo mép ngoài thật của map; gap lớn thì cũng phải cách mọi khu khác, kẻo nhà với cây mọc vào trong map
    const sky = s => map.walls.filter(w => w.kind === 'edge' && w.side === s), put = []
    const ring = (s, gap, step, fn) => { for (const w of sky(s)) { const vert = s === 'e' || s === 'w', a = vert ? w.z0 : w.x0, b = vert ? w.z1 : w.x1, big = gap > 5; for (let p = a + Math.min(step, b - a) / 2; p < b; p += step) { const x = s === 'w' ? w.x1 - gap : s === 'e' ? w.x0 + gap : p, z = s === 'n' ? w.z1 - gap : s === 's' ? w.z0 + gap : p; if (near(x, z, big ? 4.6 : 1.1) || (big && put.some(q => Math.hypot(q[0] - x, q[1] - z) < 7))) continue; if (big) put.push([x, z]); fn(x, z, YAW[s]) } } }
    if (L.edge === 'facade') {
      let i = R.int(3); for (const s of 'nsew') for (const w of sky(s)) {
        const vert = s === 'e' || s === 'w', a = vert ? w.z0 : w.x0, b = vert ? w.z1 : w.x1, n = Math.max(1, Math.round((b - a) / 4)), o = 0.55
        for (let j = 0; j < n; j++) { const p = (a + b) / 2 + (j + 0.5 - n / 2) * Math.max(4, (b - a) / n), at = (q, o) => (vert ? [s === 'w' ? w.x1 - o : w.x0 + o, q] : [q, s === 'n' ? w.z1 - o : w.z0 + o]), [x, z] = at(p, o); if (![-1.8, 0, 1.8].some(q => near(...at(p + q, 0.5), 0.05))) out.push(['facade', x, 0, z, YAW[s], i++]) }
      }
      for (const o of map.slant) if (o.fix && o.sky) out.push(['facade', (o.a[0] + o.b[0]) / 2 - o.n[0] * 0.5, 0, (o.a[1] + o.b[1]) / 2 - o.n[1] * 0.5, Math.atan2(o.n[0], o.n[1]), i++])
    }
    if (L.edge === 'hedge' || L.edge === 'fence') for (const s of 'nsew') { ring(s, 2.2, 3.4, (x, z) => R.chance(0.75) && out.push(['*tree', x + R.range(-0.6, 0.6), 0, z + R.range(-0.4, 0.4), R() * 6, R.int(3)])); ring(s, 9, 8.5, (x, z, y) => out.push(['house', x, 0, z, y, R.int(3)])) }
    if (L.edge === 'beach') {
      for (const s of 'sew') { ring(s, 1.6, 3.1, (x, z) => R.chance(0.8) && out.push(['*palm', x + R.range(-0.7, 0.7), 0, z + R.range(-0.5, 0.5), R() * 6, R.int(3)])); ring(s, 7.5, 8.4, (x, z, y) => out.push(['bungalow', x, 0, z, y, R.int(3)])) }
      for (let i = 0; i < 6; i++) out.push(['*boat', -22 + i * 9 + R.range(-2, 2), -0.32, -hz - 9 - R() * 16, R() * 6, i]); for (let i = 0; i < 3; i++) out.push(['*rock', -hx - 3 + i * 25, -0.2, -hz - 4.5, R() * 6, i])
    }
    return out
  }
  buildMap(map) {
    if (this.map === map) return
    Object.assign(this.sun.shadow.camera, { left: -map.W / 2 - 3, right: map.W / 2 + 3, top: map.D / 2 + 5, bottom: -map.D / 2 - 5, far: 74 }); this.sun.shadow.camera.updateProjectionMatrix()
    this.map = map
    const L = (this.look = LOOK[map.th]), list = this.geos(map), geo = new Map()
    for (const [k, f] of list) geo.set(k, f())
    trim(new Set([...list.keys(), ...this.keep])); this.keep.clear(); this.prep = null
    for (const b of [this.batch, this.soft]) if (b) { this.scene.remove(b); b.dispose() }
    const hard = k => k[0] !== 'd' || /^d(facade|house|bungalow|backdrop|rolldoor)/.test(k)
    const mk = (sel, n, shadow) => {
      let nv = 0, ni = 0; const g = [...geo].filter(([k]) => sel(k)); for (const [, q] of g) { nv += q.attributes.position.count; ni += q.index.count }
      const b = new THREE.BatchedMesh(n, Math.max(nv, 3), Math.max(ni, 3), this.mat); b.castShadow = shadow; b.receiveShadow = true; b.frustumCulled = false; b.sortObjects = true; b.id2 = new Map(g.map(([k, q]) => [k, b.addGeometry(q)])); this.scene.add(b); return b
    }
    this.batch = mk(hard, map.props.length + map.furn.length + map.decos.length + this.around(map).length + 10, true); this.soft = mk(k => !hard(k), map.decos.length + this.around(map).length + 4, false)
    this.gid = this.batch.id2; this.lod = []; this.li = 0
    this.ghosts.clear(); this.lens = null; this.bumps = []; this.inst = []
    for (const o of this.people.values()) this.scene.remove(o.g); this.people.clear()
    this.world.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.userData.own) { o.material.map && o.material.map.dispose(); o.material.dispose() } })
    this.world.clear()
    let bi = 0
    this.propInst = map.props.map(p => { const s = PROPS[p.t]; this.blob(bi++, p.x, p.y, p.z, s.w, s.d, p.yaw); return this.put(this.batch, 'p' + p.t + '_' + p.c, p.x, p.y, p.z, p.yaw) })
    this.blobBase = bi
    for (const f of map.furn) this.put(this.batch, 'f' + f.type + '_' + (f.v % 3), f.x, f.y || 0, f.z, f.yaw)
    const glow = []
    const deco = (type, x, y, z, yaw, v) => { const k = (type[0] === '*' ? 'f' + type.slice(1) : 'd' + type) + '_' + (v % 3); this.put(hard(k) ? this.batch : this.soft, k, x, y, z, yaw); for (const [a, b, c, s] of GLOW[type] || []) { const q = Math.cos(yaw), n = Math.sin(yaw); glow.push([x + a * q + c * n, y + b, z - a * n + c * q, s]) } }
    for (const d of map.decos) deco(d.type, d.x, d.y, d.z, d.yaw, d.v)
    for (const o of this.around(map)) deco(...o)
    this.shell(map, L)
    this.lights(map, L, glow)
    this.blobs.count = bi; this.blobs.instanceMatrix.needsUpdate = true
    this.r.shadowMap.needsUpdate = true
    if (this.wait === 0) this.primer()
  }
  // Lần đầu một hiệu ứng xuất hiện, trình duyệt phải biên dịch nó và khựng 20-60 ms ngay giữa lúc bắn nhau. Nên vẽ thử tất cả ngay lúc dựng map, khung thử này không hiện lên màn hình.
  // Phải thử riêng lúc sáng đèn và lúc cúp điện vì mỗi số lượng đèn là một chương trình khác, và vật liệu không ăn ánh sáng thì không tự đổi chương trình.
  // Giữ lại vật liệu mẫu (this.kit): vật liệu cuối cùng cùng loại bị hủy thì chương trình cũng bị xóa, lần sau lại phải biên dịch từ đầu
  primer() {
    this.kit = this.kit || new Map(); const on = this.torch.visible, hv = this.hand.visible; this.hand.visible = true; this.cam.updateMatrixWorld()
    const p = this.cam.position.clone().addScaledVector(this.cam.getWorldDirection(new THREE.Vector3()), 4), { x, y, z } = p
    for (const k of [true, false]) {
      this.spots(k); this.ring(x, y, z, 1, '#ffffff'); this.beam([x, y, z], [x + 1, y, z], '#ffffff'); this.text(x, y, z, '+1', '#27323f'); this.poof(x, y, z)
      this.marks([[-1, x, z, 9, y]], [{ n: -1, x, y, z }], [[-1, x, z, y]]); this.shades([{ n: -1, form: -1, x, y, z, yaw: 0, k: 0.5 }], performance.now())
      const tag = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.texts[0].material.map, transparent: true, depthTest: true })), cone = this.coneM && new THREE.Mesh(this.coneG, this.coneM.clone()), line = new THREE.LineSegments(this.iceE, this.iceL.clone()), o = this.shadeO.get(-1), pre = this.shadeM[0].clone(); o.children[0].material = pre
      const halo = [this.haloM, this.bombH].map(m => new THREE.Mesh(this.haloG, m.clone())), add = [tag, line, ...halo, ...(cone ? [cone] : [])]; for (const m of add) { m.position.copy(p); this.scene.add(m) }
      this.fx(0.001); this.r.render(this.scene, this.cam)
      const all = [...this.rings, ...this.beams, ...this.texts, ...add, ...o.children], key = [k, this.lv, this.scene.environment && this.scene.environment.uuid].join(), had = this.kit.has(key)
      for (const m of all) { this.scene.remove(m); if (had) m.material.dispose() } this.scene.remove(o); if (!had) this.kit.set(key, all.map(m => m.material))
      this.shadeO.clear(); this.rings = []; this.beams = []; this.texts = []; this.pf = []; this.marks([], [])
    }
    this.spots(on); this.hand.visible = hv
  }
  // đổi qua lại giữa bản chi tiết và bản nhẹ theo khoảng cách tới máy quay, mỗi khung xét một phần
  lods(all) {
    const c = this.cam.position, L = this.lod, n = all ? L.length : Math.ceil(L.length / 10), R = [0, 6, 9, 13][this.lv]
    for (let i = 0; i < n; i++) { const o = L[this.li++ % L.length], d = Math.hypot(o.x - c.x, o.z - c.z) - o.r, near = d < (o.near ? R + 1 : R); if (near !== o.near) { o.near = near; o.b.setGeometryIdAt(o.id, near ? o.hi : o.lo) } }
  }
  put(b, key, x, y, z, yaw) { const hi = b.id2.get(key), lo = b.id2.get(key + '~'), id = b.addInstance(lo); this.lod.push({ b, id, hi, lo, x, z, near: false, r: key[0] === 'p' ? 0 : 1.2 }); b.setMatrixAt(id, M.compose(P3.set(x, y, z), Q.setFromAxisAngle(UP, yaw), S1)); return id }
  blob(i, x, y, z, w, d, yaw) { this.blobs.setMatrixAt(i, M.compose(P3.set(x, y + 0.007, z), Q.setFromAxisAngle(UP, yaw), S3.set(w * 1.45, 1, d * 1.45))) }

  shell(map, L) {
    const { W, D, H } = map, R = rng(map.seed ^ 77), add = m => { this.world.add(m); return m }
    const plane = (w, h, mat, x, y, z, rx, ry) => { const m = add(new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat)); m.position.set(x, y, z); m.rotation.set(rx, ry, 0, 'YXZ'); return m }
    const uvw = (m, s) => { const a = m.geometry.attributes.uv, p = m.geometry.attributes.position; for (let i = 0; i < a.count; i++) a.setXY(i, (p.getX(i) + m.position.x) / s, (p.getY(i) - m.position.z) / s) }
    const up = map.up, zone = (x, z, y = 0) => map.zones.find(q => q.y === y && Math.abs(x - q.x) <= q.w / 2 && Math.abs(z - q.z) <= q.d / 2)
    this.fm = this.fm || new Map()
    const fmat = k => { if (!this.fm.has(k)) { const t = floorMap(k); t.anisotropy = 8; this.fm.set(k, new THREE.MeshLambertMaterial({ map: t, color: '#e9e8e0', ...(this.phone ? {} : { bumpMap: t, bumpScale: FLOOR[k][1] > 0.7 ? 1.6 : 0.9 }) })) } return this.fm.get(k) }
    U.uH.value = H; U.uY.value = up ? up.y : 99; U.uH2.value = up ? up.H2 - up.y : H; U.uGlow.value = L.glow || 1
    // sàn từng khu, rồi một lớp bóng mềm phủ lên trên
    for (const z of map.zones) { const f = z.y && up.floor ? [up.floor] : L.z[z.kind].f, k = f[z.tint % f.length], m = plane(z.w, z.d, fmat(k), z.x, z.y ? z.y + 0.004 : 0, z.z, -PI / 2, 0); m.receiveShadow = true; m.renderOrder = 0.5; uvw(m, FLOOR[k][0]) } // sàn vẽ sau đồ đạc để khỏi tô phần bị che
    const ao = aoTex(map, this.phone ? 20 : 36), am = plane(W, D, new THREE.MeshBasicMaterial({ map: ao, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }), 0, 0.003, 0, -PI / 2, 0); am.userData.own = true
    if (up) for (const f of up.floors) { const m = plane(f.x1 - f.x0, f.z1 - f.z0, new THREE.MeshBasicMaterial({ map: aoTex(map, this.phone ? 20 : 36, f, up.y), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }), (f.x0 + f.x1) / 2, up.y + 0.008, (f.z0 + f.z1) / 2, -PI / 2, 0); m.userData.own = true }
    // trần
    const k = new Kit(), gk = new Kit(), wk = new Kit(), lg = []
    this.cm = this.cm || new THREE.MeshBasicMaterial({ map: ceilTex(), vertexColors: true }); this.cw = this.cw || new THREE.MeshBasicMaterial({ vertexColors: true })
    this.cm.color.set('#f6f3ec'); this.cw.color.set({ beam: '#efe6d6', truss: '#56616a', plain: '#f8f4ec' }[L.ceil] || '#f6f3ec')
    // từng mảng trần: chỗ có lầu thì trần thấp là mặt dưới sàn lầu, khoảng thông tầng thì trần ở tận nóc
    const tops = [], piece = (b, h, low) => { const w = b.x1 - b.x0, d = b.z1 - b.z0; if (w > 0.3 && d > 0.3) tops.push({ x: (b.x0 + b.x1) / 2, z: (b.z0 + b.z1) / 2, w, d, H: h, low }) }
    for (const z of map.zones) if (!z.sky) {
      const b = { x0: z.x - z.w / 2, x1: z.x + z.w / 2, z0: z.z - z.d / 2, z1: z.z + z.d / 2 }
      if (z.y) { piece(b, up.H2); continue }
      if (!up || up.sky) { piece(b, H); continue }
      const r = up.rect, X0 = clamp(r.x0, b.x0, b.x1), X1 = clamp(r.x1, b.x0, b.x1), Z0 = clamp(r.z0, b.z0, b.z1), Z1 = clamp(r.z1, b.z0, b.z1)
      if (X1 - X0 < 0.02 || Z1 - Z0 < 0.02) { piece(b, H); continue }
      piece({ ...b, x1: X0 }, H); piece({ ...b, x0: X1 }, H); piece({ x0: X0, x1: X1, z0: b.z0, z1: Z0 }, H); piece({ x0: X0, x1: X1, z0: Z1, z1: b.z1 }, H)
      for (const f of up.floors) piece({ x0: Math.max(f.x0, b.x0), x1: Math.min(f.x1, b.x1), z0: Math.max(f.z0, b.z0), z1: Math.min(f.z1, b.z1) }, up.under - 0.004, true)
      if (Math.abs(z.x - up.cell.x) < 0.1 && Math.abs(z.z - up.cell.z) < 0.1) piece(up.hole, up.H2)
    }
    const lamps = []
    const roomH = H; for (const z of tops) {
      const H = z.H, st = L.ceil, ceil = z.low && st !== 'panel' ? 'plain' : st
      // trần sẫm dần về phía tường, trông như ánh sáng dội thật
      const m = add(new THREE.Mesh(new THREE.PlaneGeometry(z.w, z.d, 5, 5), ceil === 'panel' ? this.cm : this.cw)), pa = m.geometry.attributes.position, pc = new Float32Array(pa.count * 3); m.position.set(z.x, H, z.z); m.rotation.set(PI / 2, 0, 0, 'YXZ')
      for (let i = 0; i < pa.count; i++) { const f = (n, L) => Math.sign(n) * [0, 0, 0.5 - Math.min(1.9 / L, 0.24), 0.5 - Math.min(0.55 / L, 0.1), 0.5][Math.round(Math.abs(n) * 5 / L - 0.5) + 2] * L, X = f(pa.getX(i), z.w), Y = f(pa.getY(i), z.d), e = Math.min(z.w / 2 - Math.abs(X), z.d / 2 - Math.abs(Y)), s = e < 0.1 ? 0.7 : e < 0.8 ? 0.84 : 0.97; pa.setXY(i, X, Y); pc[i * 3] = s * 0.985; pc[i * 3 + 1] = s; pc[i * 3 + 2] = s * 0.99 }
      m.geometry.setAttribute('color', new THREE.BufferAttribute(pc, 3)); uvw(m, 2.4)
      if (z.w < 1.6 || z.d < 1.6) continue
      const nx = Math.max(1, Math.round(z.w / 4.4)), nz = Math.max(1, Math.round(z.d / 3.6))
      for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const x = z.x - z.w / 2 + ((i + 0.5) * z.w) / nx, y = z.z - z.d / 2 + ((j + 0.5) * z.d) / nz; lamps.push([x, map.base(H - 1), y]); if (ceil === 'panel') { lg.push(new THREE.BoxGeometry(1.7, 0.03, 0.5).translate(x, H - 0.012, y)); k.flat(1.8, 0.02, 0.6, '#d8d4ca', [x, H - 0.004, y]) } else if (ceil === 'plain') { lg.push(new THREE.CylinderGeometry(0.11, 0.11, 0.03, 18).toNonIndexed().translate(x, H - 0.012, y)); k.cyl(0.14, 0.14, 0.02, '#e2ddd2', [x, H - 0.006, y], null, 18) } }
      if (ceil === 'plain') for (const s of [-1, 1]) k.flat(z.w, 0.1, 0.09, '#ffffff', [z.x, H - 0.05, z.z + s * (z.d / 2 - 0.14)]).flat(0.09, 0.1, z.d, '#ffffff', [z.x + s * (z.w / 2 - 0.14), H - 0.05, z.z])
      if (ceil === 'beam') { const n = Math.round(z.w / 2.3); k.m('wood'); for (let i = 0; i < n; i++) k.flat(0.16, 0.22, z.d - 0.2, '#7b563b', [z.x - z.w / 2 + ((i + 0.5) * z.w) / n, H - 0.11, z.z]); k.flat(z.w - 0.2, 0.28, 0.22, '#6b4a32', [z.x, H - 0.14, z.z]).m() }
      if (ceil === 'truss') { const n = Math.round(z.d / 3.4); k.m('metal'); for (let i = 0; i < n; i++) { const y = z.z - z.d / 2 + ((i + 0.5) * z.d) / n; k.flat(z.w, 0.12, 0.14, '#7d8a94', [z.x, H - 0.1, y]).flat(z.w, 0.08, 0.1, '#7d8a94', [z.x, H - 0.72, y]); const q = Math.round(z.w / 1.3); for (let j = 0; j < q; j++) k.flat(0.05, 0.86, 0.05, '#6c7983', [z.x - z.w / 2 + ((j + 0.5) * z.w) / q, H - 0.41, y], [0, 0, j % 2 ? 0.72 : -0.72]) } k.m() }
    }
    this.lm = this.lm || new THREE.MeshBasicMaterial({ toneMapped: false }); this.lm.color.set(L.lamp || '#fffdf4')
    if (lg.length) add(new THREE.Mesh(mergeGeometries(lg.map(g => (g.index ? g.toNonIndexed() : g))), this.lm))
    // tường: mỗi mặt mang màu của căn phòng nó quay vào
    const pal = z => (z && L.z[z.kind].w ? L.z[z.kind] : { w: L.wall, d: L.dado }), lowH = 0.94, trimC = L.trim
    const face = (w, vert, s, z) => { // nửa tường phía s
      const th = (vert ? w.x1 - w.x0 : w.z1 - w.z0) / 2, a = vert ? w.z0 : w.x0, b = vert ? w.z1 : w.x1, m = (a + b) / 2, len = b - a, c = (vert ? w.x0 + w.x1 : w.z0 + w.z1) / 2 + (s * th) / 2, p = pal(z), Y = w.y0 || 0, H = w.kind === 'outer' && !Y ? roomH : w.h
      const bx = (h, y, t, col, off = 0, q = wk) => q.flat(vert ? t : len, h, vert ? len : t, col, vert ? [c + s * off, y + Y, m] : [m, y + Y, c + s * off])
      if (w.void) { bx(H, H / 2, th, p.w); bx(0.09, H - 0.045, 0.05, '#fbf8f1', th / 2, k); return }
      if (z && z.sky) { bx(H, H / 2, th, L.wall); bx(0.35, 0.18, 0.03, trimC, th / 2 + 0.012); return }
      if (p.d) { bx(lowH, lowH / 2, th, p.d); bx(H - lowH, (H + lowH) / 2, th, p.w); bx(0.05, lowH, 0.05, trimC, th / 2, k) } else bx(H, H / 2, th, p.w)
      bx(0.13, 0.065, 0.035, trimC, th / 2, k); if (L.ceil === 'panel' || L.ceil === 'plain') bx(0.07, H - 0.035, 0.05, '#fbf8f1', th / 2, k)
    }
    const back = map.zones.some(z => z.sky) // nhà nhìn từ ngoài sân vào thì mặt ngoài tường cũng phải có màu
    this.wmats = this.wmats || { city: new THREE.MeshBasicMaterial({ map: windowTex() }), garden: new THREE.MeshBasicMaterial({ map: gardenTex() }) }
    let po = R.int(4); const wins = []
    for (const w of map.walls) {
      const sx = w.x1 - w.x0, sz = w.z1 - w.z0, cx = (w.x0 + w.x1) / 2, cz = (w.z0 + w.z1) / 2, vert = w.side ? w.side === 'e' || w.side === 'w' : sz > sx, len = vert ? sz : sx, Y = w.y0 || 0
      if (w.kind === 'glass') {
        const H = w.h, k0 = k.g.length, g0 = gk.g.length
        gk.flat(vert ? 0.03 : sx, H - 1.15, vert ? sz : 0.03, '#ffffff', [cx, (H + 0.92) / 2, cz])
        const fr = L.ceil === 'beam' || L.ceil === 'plain' ? '#5b4030' : C.char
        k.flat(sx, 0.9, sz, mix(L.dado, '#ffffff', 0.12), [cx, 0.45, cz]).flat(sx + 0.03, 0.06, sz + 0.03, fr, [cx, 0.92, cz]).flat(sx + 0.03, 0.12, sz + 0.03, fr, [cx, H - 0.06, cz]).flat(sx + 0.03, 0.1, sz + 0.03, fr, [cx, 0.05, cz])
        const n = Math.max(1, Math.round(len / 1.5)); for (let i = 0; i <= n; i++) { const o = -len / 2 + (len * i) / n; k.flat(vert ? 0.09 : 0.05, H - 0.95, vert ? 0.05 : 0.09, fr, [cx + (vert ? 0 : o), (H + 0.95) / 2, cz + (vert ? o : 0)]) }
        k.flat(vert ? 0.07 : sx, 0.04, vert ? sz : 0.07, fr, [cx, 2.32, cz])
        if (Y) for (const [q, i] of [[k, k0], [gk, g0]]) for (let j = i; j < q.g.length; j++) q.g[j].translate(0, Y, 0)
      } else if (w.kind === 'wall') { for (const s of [-1, 1]) face(w, vert, s, zone(cx + (vert ? s * 0.4 : 0), cz + (vert ? 0 : s * 0.4), Y)) }
      else if (w.kind === 'outer') { const s = w.side === 'n' || w.side === 'w' ? 1 : -1; face(w, vert, s, zone(clamp(cx + (vert ? s * 0.6 : 0), -W / 2, W / 2), clamp(cz + (vert ? 0 : s * 0.6), -D / 2, D / 2), w.void ? 0 : Y)); if (back && !w.void) { const t = (vert ? sx : sz) / 2, h = Y ? w.h : H; wk.flat(vert ? t : sx, h, vert ? sz : t, L.wall, [cx - (vert ? (s * t) / 2 : 0), Y + h / 2, cz - (vert ? 0 : (s * t) / 2)]) } wins.push([w, vert, s, len, cx, cz]) }
      else if (w.kind === 'hedge' || w.kind === 'fence' || w.kind === 'bamboo') this.hedge(k, w, vert, len, cx, cz, w.h, w.kind, R)
      else if (w.kind === 'edge') { if (L.edge === 'hedge') this.hedge(k, w, vert, len, cx, cz, 1.9, 'hedge', R); else if (L.edge === 'fence') this.hedge(k, w, vert, len, cx, cz, 1.7, 'fence', R); else if (L.edge === 'facade') wk.flat(vert ? 0.14 : len, 3.4, vert ? len : 0.14, L.wall, [w.side === 'w' ? w.x1 - 0.5 : w.side === 'e' ? w.x0 + 0.5 : cx, 1.7, w.side === 'n' ? w.z1 - 0.5 : w.side === 's' ? w.z0 + 0.5 : cz]); else if (L.edge === 'beach') this.hedge(k, w, vert, len, cx, cz, w.side === 'n' ? 0.75 : 1.3, w.side === 'n' ? 'rope' : 'bamboo', R) }
    }
    // tường chéo: góc phòng vát và vách đứng xiên
    for (const o of map.slant) {
      const ux = o.b[0] - o.a[0], uz = o.b[1] - o.a[1], len = Math.hypot(ux, uz), ry = -Math.atan2(uz, ux), mx = (o.a[0] + o.b[0]) / 2, mz = (o.a[1] + o.b[1]) / 2, [nx, nz] = o.n
      if (o.sky) {
        if (o.fix && L.edge === 'facade') continue
        const t = new Kit(), kind = L.edge === 'hedge' ? 'hedge' : L.edge === 'fence' ? 'fence' : 'bamboo'; this.hedge(t, o, false, len, 0, 0, o.fix ? (L.edge === 'beach' ? 1.3 : 1.9) : o.h, kind, R)
        for (const g of t.g) k.g.push(g.rotateY(ry).translate(mx, 0, mz)); continue
      }
      const p = L.z[o.zone].w ? L.z[o.zone] : { w: L.wall, d: L.dado }, bar = (h, y, t, c, off = 0, q = wk, l = len) => q.flat(l, h, t, c, [mx + nx * off, y, mz + nz * off], [0, ry, 0])
      if (o.fix) {
        const h = o.h, T = 0.12, z = -T / 2
        if (p.d) { bar(lowH, lowH / 2, T, p.d, z); bar(h - lowH, (h + lowH) / 2, T, p.w, z); bar(0.05, lowH, 0.05, trimC, 0, k) } else bar(h, h / 2, T, p.w, z)
        bar(0.13, 0.065, 0.035, trimC, 0, k); if (L.ceil === 'panel' || L.ceil === 'plain') bar(0.07, h - 0.035, 0.05, '#fbf8f1', 0, k)
      } else {
        const h = o.h, c = mix(p.d || L.sign, '#ffffff', 0.1), T = 0.2
        bar(Math.min(h, lowH), Math.min(h, lowH) / 2, T, c); if (!o.low) bar(h - lowH, (h + lowH) / 2, T - 0.04, p.w)
        bar(0.12, 0.06, T + 0.04, trimC, 0, k); k.m('wood'); bar(0.06, h + 0.02, T + 0.06, L.ceil === 'beam' || L.ceil === 'plain' ? '#7b563b' : '#c8976a', 0, k, len + 0.06); k.m()
        if (!o.low) bar(0.05, lowH, T + 0.02, trimC, 0, k)
      }
    }
    // cửa sổ và áp phích
    const wmat = this.wmats[L.win === 'garden' ? 'garden' : 'city']
    const rays = [], sunX = L.sun[2][0], sunZ = L.sun[2][2]
    for (const [w, vert, s, len, cx, cz] of wins) {
      const Y = w.y0 || 0, H = Y + (Y ? w.h : roomH)
      const n = Math.floor(len / 3.6), ry = vert ? (s * PI) / 2 : s > 0 ? 0 : PI, cs = Math.cos(ry), sn = Math.sin(ry), hi = L.win === 'high'
      for (let i = 0; i < n; i++) {
        const o = (i + 0.5) * (len / n) - len / 2, x = vert ? (s > 0 ? w.x1 : w.x0) : cx + o, z = vert ? cz + o : s > 0 ? w.z1 : w.z0
        if (map.decos.some(d => d.wall && Math.abs(d.y - Y - 1.8) < 1.6 && Math.hypot(d.x - x, d.z - z) < 1.75) || map.decos.some(d => /bboard|rolldoor|hood|mirror/.test(d.type) && Math.abs(d.y - Y - 1.5) < 1.9 && Math.hypot(d.x - x, d.z - z) < 3.2)) continue
        if (map.furn.some(f => f.y === Y && f.wall && FURN[f.type].h > 1.3 && Math.hypot(f.x - x, f.z - z) < 1.25 + FURN[f.type].d / 2)) continue // tủ cao kê ở đó thì không trổ cửa sổ
        if (up && !up.sky && !Y && Math.hypot(x, z) && map.roof(x, z, 1) < 2.9) continue
        if (!Y && map.slant.some(b => b.fix && x > b.x0 - (vert ? 0.2 : 1.45) && x < b.x1 + (vert ? 0.2 : 1.45) && z > b.z0 - (vert ? 1.45 : 0.2) && z < b.z1 + (vert ? 1.45 : 0.2))) continue
        if (map.th === 'office' && R.chance(0.16)) { plane(0.9, 1.2, this.sign(posterTex(po++)), x + sn * 0.02, Y + 1.8, z + cs * 0.02, 0, ry).renderOrder = 2; continue }
        const ww = hi ? 2.2 : 2.5, wh = hi ? 0.95 : Math.min(2.3, 1.5 + Math.max(0, H - Y - 3.2) * 0.8), y = hi ? H - 1.25 : Y + 1.18 + wh / 2, m = plane(ww, wh, wmat, x + sn * 0.012, y, z + cs * 0.012, 0, ry), a = m.geometry.attributes.uv, u0 = R() * 0.7
        for (let j = 0; j < a.count; j++) { a.setX(j, u0 + a.getX(j) * 0.28); if (hi) a.setY(j, 0.55 + a.getY(j) * 0.4) }
        if ((vert ? -s * sunX : -s * sunZ) > 5 && !w.void) rays.push([x, Y, z, ry, ww]) // cửa sổ phía mặt trời thì nắng rọi xuống sàn
        const wc = L.ceil === 'beam' ? '#6d4c35' : '#fbf7ee', f = (fw, h, ox, yy, d = 0.07) => k.add(new THREE.BoxGeometry(fw, h, d), wc, [x + ox * cs + sn * (d / 2 - 0.005), yy, z - ox * sn + cs * (d / 2 - 0.005)], [0, ry, 0])
        f(ww + 0.14, 0.08, 0, y + wh / 2 + 0.03); f(ww + 0.24, 0.07, 0, y - wh / 2 - 0.03, 0.16); f(0.08, wh, -ww / 2, y); f(0.08, wh, ww / 2, y); f(0.045, wh, 0, y); if (!hi) f(ww, 0.045, 0, y + wh * 0.18)
        if (!hi && (L.ceil === 'plain' || L.ceil === 'beam')) for (const q of [-1, 1]) for (let j = 0; j < 4; j++) k.add(new THREE.CylinderGeometry(0.05, 0.06, wh + 0.5, 7), V3(R, L.dado), [x + q * (ww / 2 + 0.02 + j * 0.075) * cs + sn * 0.1, y - 0.1, z - q * (ww / 2 + 0.02 + j * 0.075) * sn + cs * 0.1], null, null, 2)
      }
    }
    // khung cửa và bảng tên phòng
    for (const d of map.doors) {
      if (d.low) continue
      const Y = d.y || 0, H = (d.top || roomH) - Y
      const c = d.kind === 'glass' ? (L.ceil === 'beam' || L.ceil === 'plain' ? '#5b4030' : C.char) : mix(L.trim, '#000000', 0.1), g = d.w, w = (a, h, b, p, y) => k.flat(d.vert ? b : a, h, d.vert ? a : b, c, [d.x + (d.vert ? 0 : p), y + Y, d.z + (d.vert ? p : 0)])
      w(0.09, 2.32, 0.27, -g / 2 + 0.02, 1.16); w(0.09, 2.32, 0.27, g / 2 - 0.02, 1.16); w(g + 0.14, 0.11, 0.27, 0, 2.33)
      for (const s of [-1, 1]) {
        const here = zone(d.x + (d.vert ? s : 0), d.z + (d.vert ? 0 : s), Y), q = zone(d.x + (d.vert ? -s : 0), d.z + (d.vert ? 0 : -s), Y), y = Y + (H + 2.36) / 2
        wk.flat(d.vert ? 0.1 : g, H - 2.36, d.vert ? g : 0.1, here && here.sky ? L.wall : pal(here).w, [d.x + (d.vert ? s * 0.05 : 0), y, d.z + (d.vert ? 0 : s * 0.05)])
        const t = labelTex(q.name, { bg: L.sign, color: '#fff', size: 40 }), h = Math.min(0.32, H - 2.5), m = plane(h * t.userData.ar, h, this.sign(t), d.x + (d.vert ? s * 0.14 : 0), Y + 2.42 + h / 2 + 0.03, d.z + (d.vert ? 0 : s * 0.14), 0, d.vert ? (s * PI) / 2 : s > 0 ? 0 : PI)
        m.renderOrder = 2
      }
    }
    // biển treo khu vực mở
    for (const z of map.zones) if (!z.wall && !(z.sky && L.edge !== 'facade' && L.edge !== 'beach')) {
      const t = labelTex(z.name, { bg: L.sign, color: '#fff', size: 40 }), h = 0.36, Y = z.y, H = z.sky ? 9 : map.roof(z.x, z.z, Y + 1), y = Y + Math.min(H - Y - 0.42, 3.05); if (z.lane || map.th === 'mart' || z.kind === 'gate') continue
      // ngoài trời thì cắm cột ở chỗ trống gần giữa khu, trong nhà thì treo trần
      const hall = up && !z.y && Math.abs(z.x - up.cell.x) < 0.1 && Math.abs(z.z - up.cell.z) < 0.1 // ô thông tầng: gắn biển lên mép hành lang lầu
      if (hall) { const w2 = h * t.userData.ar, zz = up.ge - up.back * 0.05; k.flat(w2 + 0.1, h + 0.08, 0.06, mix(L.sign, '#000000', 0.25), [up.cell.x, up.y - 0.16, zz]); plane(w2, h, this.sign(t), up.cell.x, up.y - 0.16, zz - up.back * 0.04, 0, up.back < 0 ? 0 : PI).renderOrder = 2; continue }
      const q = z.sky ? this.gap(map, z) : [z.x, z.z]
      for (const s of [0, PI]) plane(h * t.userData.ar, h, this.sign(t), q[0], y, q[1] + (s ? -0.035 : 0.035), 0, s).renderOrder = 2
      k.flat(h * t.userData.ar + 0.06, h + 0.06, 0.05, mix(L.sign, '#000000', 0.25), [q[0], y, q[1]]); if (z.sky) k.m('wood').cyl(0.035, 0.045, y - Y, C.wood2, [q[0], (y + Y) / 2, q[1]], null, 8).m(); if (!z.sky) for (const s of [-1, 1]) k.flat(0.012, H - y, 0.012, C.char, [z.x + s * 0.5, (H + y) / 2, z.z])
    }
    // trần cao lên thì dây của đèn thả và biển treo dài ra theo
    for (const d of map.decos) { const q = { pendant: [0], highbay: [0], aislesign: [-0.5, 0.5], hangsign: [-0.8, 0.8] }[d.type]; if (!q) continue; const top = map.roof(d.x, d.z, d.y), a = d.y + (d.type === 'pendant' || d.type === 'highbay' ? 0 : 0.95); if (top - a > 0.05 && top - a < 6) for (const e of q) k.flat(0.014, top - a, 0.014, C.ink, [d.x + e * Math.cos(d.yaw), (top + a) / 2, d.z - e * Math.sin(d.yaw)]) }
    // mái hiên nơi trong nhà giáp ngoài trời
    for (const o of map.eaves) { const L2 = o.hi - o.lo, m = (o.lo + o.hi) / 2, roof = L.trim === '#f7f3ea' ? '#b5523c' : '#5b4030', at = (q, y) => (o.vert ? [o.c + o.s * q, y, m] : [m, y, o.c + o.s * q]), b = (h, t, c, q, y) => k.flat(o.vert ? t : L2, h, o.vert ? L2 : t, c, at(q, y)); k.m('wood'); b(0.4, 0.14, roof, 0.62, H + 0.05); b(0.08, 0.7, '#8a6a4c', 0.32, H - 0.02); k.m() }
    if (up) this.loft(map, L, add)
    this.glowFloor(lamps, rays, L)
    const sh = (kit, mat, cast = true) => { if (kit.g.length) { const m = add(new THREE.Mesh(mergeGeometries(kit.g), mat)); m.castShadow = cast; m.receiveShadow = true } }
    sh(wk, this.wallMat); sh(k, this.mat, !!map.sky || map.zones.some(z => z.sky))
    if (gk.g.length) { this.gm = this.gm || new THREE.MeshLambertMaterial({ color: '#cfe8ef', transparent: true, opacity: 0.17, depthWrite: false }); add(new THREE.Mesh(mergeGeometries(gk.g), this.gm)).renderOrder = 3 }
    // mặt đất xung quanh, biển
    if (L.sky) { const m = plane(240, 240, new THREE.MeshLambertMaterial({ color: L.out }), 0, -0.03, L.edge === 'beach' ? 120 - D / 2 - 1.5 : 0, -PI / 2, 0); m.userData.own = true; m.receiveShadow = true }
    this.water = null
    if (L.edge === 'beach') {
      const wt = waterTex(), sea = plane(260, 130, new THREE.MeshLambertMaterial({ map: wt, color: '#eafcff' }), 0, -0.1, -D / 2 - 65.4, -PI / 2, 0); wt.repeat.set(34, 17)
      const fm = foamTex(), foam = plane(120, 3.2, new THREE.MeshBasicMaterial({ map: fm, transparent: true, depthWrite: false }), 0, -0.012, -D / 2 - 1.7, -PI / 2, 0); fm.repeat.set(9, 1); foam.renderOrder = 1
      this.water = { sea, foam, wt, fm, z: -D / 2 - 1.7 }
      const ik = new Kit(); for (const [x, z, s] of [[-60, -95, 1], [48, -110, 1.3], [90, -90, 0.8]]) for (let i = 0; i < 4; i++) ik.cone(9 * s, 13 * s, mix('#7fa79a', '#cfe9f5', 0.45), [x + i * 9 * s, 4 * s - i * 1.4, z], [0, i, 0], 7)
      add(new THREE.Mesh(mergeGeometries(ik.g), this.mat))
    }
  }
  // sàn lầu, cầu thang, lan can, cột và mái
  loft(map, L, add) {
    const u = map.up, s = new Kit(), t = new Kit(), wood = u.sky || L.ceil === 'beam' || L.ceil === 'plain', edge = u.sky ? '#8a5f3f' : mix(L.trim, '#ffffff', 0.12), tread = u.sky ? '#b98b5d' : wood ? '#a9764c' : '#8d97a0', riser = wood ? '#f1e8d8' : '#c9d0d5', bar = u.sky ? '#8a5f3f' : wood ? '#6d4c35' : '#3d4852'
    s.m(wood ? 'wood' : null)
    for (const b of u.floors) s.flat(b.x1 - b.x0, u.y - u.under, b.z1 - b.z0, edge, [(b.x0 + b.x1) / 2, (u.y + u.under) / 2, (b.z0 + b.z1) / 2])
    if (u.beam) { const b = u.beam; s.flat(b.x1 - b.x0, u.y - u.under, b.z1 - b.z0, edge, [(b.x0 + b.x1) / 2, (u.y + u.under) / 2, (b.z0 + b.z1) / 2]) }
    if (u.sky) for (const b of u.floors) { const n = Math.max(2, Math.round((b.x1 - b.x0) / 1.6)); for (let i = 0; i <= n; i++) s.flat(0.12, 0.16, b.z1 - b.z0 - 0.1, '#6f4b31', [b.x0 + 0.08 + ((b.x1 - b.x0 - 0.16) * i) / n, u.under - 0.07, (b.z0 + b.z1) / 2]) }
    for (const q of u.stairs) { // bậc thang có mặt gỗ nhô ra, má thang và tay vịn hai bên
      const n = Math.round(u.y / 0.2), w = (q.run - q.flat) / n, h = u.y / n, W = q.x1 - q.x0, x = (q.x0 + q.x1) / 2, at = e => q.top - q.dir * e
      for (let i = 0; i < n; i++) {
        const a = i === n - 1 ? 0 : q.run - (i + 1) * w, b = q.run - i * w, top = (i + 1) * h, L2 = b - a
        s.m(wood ? 'paper' : null).flat(W, top <= 0.95 ? top : 0.3, L2, riser, [x, top <= 0.95 ? top / 2 : top - 0.15, at((a + b) / 2)])
        s.m('wood').flat(W + 0.05, 0.045, L2 + 0.03, tread, [x, top - 0.018, at((a + b) / 2 + 0.015)])
      }
      const len = Math.hypot(q.run - q.flat, u.y), ang = Math.atan2(u.y, q.run - q.flat) * q.dir, mz = at(q.flat + (q.run - q.flat) / 2)
      for (const e of [-1, 1]) {
        const X = x + e * (W / 2 + 0.01)
        t.m(wood ? 'wood' : 'metal').flat(0.06, 0.3, len + 0.15, edge, [X, u.y / 2 - 0.05, mz], [-ang, 0, 0])
        t.m('wood').flat(0.07, 0.06, len, tread, [X, u.y / 2 + 0.92, mz], [-ang, 0, 0])
        t.m(wood ? 'wood' : 'metal'); for (let i = 0; i <= 6; i++) { const f = i / 6, e2 = q.flat + (q.run - q.flat) * f; t.flat(0.035, 0.95, 0.035, bar, [X, u.y * (1 - f) + 0.47, at(e2)]) }
      }
    }
    for (const r of u.rails) {
      const v = r.z1 - r.z0 > r.x1 - r.x0, len = v ? r.z1 - r.z0 : r.x1 - r.x0, x = (r.x0 + r.x1) / 2, z = (r.z0 + r.z1) / 2, b = (l, h, w, c, y, o = 0, cls) => t.m(cls).flat(v ? w : l, h, v ? l : w, c, [x + (v ? 0 : o), r.y0 + y, z + (v ? o : 0)])
      b(len, 0.06, 0.09, tread, 0.99, 0, 'wood'); b(len, 0.03, 0.04, bar, 0.12, 0, wood ? 'wood' : 'metal')
      const n = Math.max(1, Math.round(len / (u.sky ? 0.32 : 0.17))); for (let i = 0; i <= n; i++) { const o = -len / 2 + 0.03 + ((len - 0.06) * i) / n, main = i % (u.sky ? 5 : 8) === 0 || i === n; b(main ? 0.06 : 0.02, main ? 1.0 : 0.86, main ? 0.06 : 0.02, bar, main ? 0.5 : 0.55, o, wood ? 'wood' : 'metal') }
    }
    s.m('wood'); for (const [x, z, a, b] of u.posts) { s.cyl(0.075, 0.09, b - a, a ? '#8a5f3f' : '#7a5236', [x, (a + b) / 2, z], null, 10); if (!a) s.box(0.3, 0.12, 0.3, '#b9ab95', [x, 0.06, z], null, 0.02) }
    if (u.sky) for (const c of u.cells.slice(0, -1)) { // mái dốc hai bên trên mỗi gian
      const W = c.w + 0.9, half = c.d / 2 + 0.6, rise = 1.25, len = Math.hypot(half, rise), a = Math.atan2(rise, half), tet = map.th === 'tet', col = tet ? '#b5432f' : '#cfae6a'
      for (const e of [-1, 1]) {
        s.m(tet ? 'paper' : 'paper').flat(W, 0.12, len, col, [c.x, u.H2 + rise / 2 - 0.12, c.z + (e * half) / 2], [e * a, 0, 0])
        const n = Math.round(len / 0.42); for (let i = 0; i < n; i++) { const f = (i + 0.5) / n; s.flat(W, 0.05, 0.06, mix(col, i % 2 ? '#5a2018' : '#fff0d0', tet ? 0.28 : 0.2), [c.x, u.H2 + rise * (1 - f) - 0.04, c.z + e * half * f], [e * a, 0, 0]) }
      }
      s.m('wood').flat(W + 0.1, 0.16, 0.2, tet ? '#8a2f22' : '#a8854a', [c.x, u.H2 + rise + 0.02, c.z]); for (const e of [-1, 1]) s.flat(c.w, 0.14, 0.12, '#7a5236', [c.x, u.H2 - 0.2, c.z + e * (c.d / 2 - 0.17)])
    }
    for (const [q, cast] of [[s, true], [t, true]]) if (q.g.length) { const m = add(new THREE.Mesh(mergeGeometries(q.g), this.mat)); m.castShadow = cast; m.receiveShadow = true }
  }
  // vũng sáng dưới đèn trần và vệt nắng qua cửa sổ: rẻ hơn đèn thật rất nhiều mà phòng có chiều sâu
  glowFloor(lamps, rays, L) {
    this.poolM = this.poolM || new THREE.MeshBasicMaterial({ map: blobTex(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })
    this.rayM = this.rayM || new THREE.MeshBasicMaterial({ map: rayTex(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })
    this.poolC = new THREE.Color(L.lamp || '#fff6e0').multiplyScalar(0.026); this.rayC = new THREE.Color(L.sun[0]).multiplyScalar(0.24)
    if (lamps.length) { const m = new THREE.InstancedMesh(new THREE.PlaneGeometry(4.6, 4.2).rotateX(-PI / 2), this.poolM, lamps.length); lamps.forEach((p, i) => m.setMatrixAt(i, M.makeTranslation(p[0], p[1] + 0.012, p[2]))); m.frustumCulled = false; m.renderOrder = 1; this.world.add(m) }
    if (rays.length) {
      const P = [], T = [], I = [], sx = -L.sun[2][0], sz = -L.sun[2][2], q = Math.hypot(sx, sz) || 1
      for (const [x, y, z, ry, w] of rays) { const cs = Math.cos(ry), sn = Math.sin(ry), n = P.length / 3, dx = sx / q, dz = sz / q; for (const [a, d] of [[-1, 0.5], [1, 0.5], [1, 3.4], [-1, 3.4]]) { P.push(x + cs * a * w * 0.5 + dx * d, y + 0.014, z - sn * a * w * 0.5 + dz * d); T.push((a + 1) / 2, d < 1 ? 1 : 0) } I.push(n, n + 1, n + 2, n, n + 2, n + 3) }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2)); g.setIndex(I); this.rayM.side = THREE.DoubleSide; const m = new THREE.Mesh(g, this.rayM); m.renderOrder = 1; this.world.add(m)
    }
  }
  gap(map, z) { let b = [z.x, z.z], bs = 99; for (let x = -z.w / 2 + 0.6; x < z.w / 2; x += 0.5) for (let y = -z.d / 2 + 0.6; y < z.d / 2; y += 0.5) { const d = Math.hypot(x, y), X = z.x + x, Y = z.z + y; if (d < bs && map.world.free(X, z.y || 0, Y, 0.35, 2.9)) { bs = d; b = [X, Y] } } return b }
  hedge(k, w, vert, len, cx, cz, h, kind, R) {
    const at = (o, y, s = 0) => [cx + (vert ? s : o), y, cz + (vert ? o : s)], b = (a, hh, t, c, o, y, s) => k.box(vert ? t : a, hh, vert ? a : t, c, at(o, y, s), null, 0.012)
    if (kind === 'hedge') { const n = Math.max(1, Math.round(len / 0.42)); k.m('leaf'); b(len, h - 0.1, 0.42, C.leaf3, 0, h / 2, 0); for (let i = 0; i < n; i++) for (const y of [h * 0.28, h * 0.66, h * 0.97]) k.sph(0.3, V3(R, C.leaf, C.leaf3, C.leaf2, C.leaf), at(-len / 2 + (i + 0.5) * (len / n), y + R.range(-0.08, 0.08), R.range(-0.07, 0.07)), [1.05, 0.85, 1], 6); k.m('paper'); b(len, 0.16, 0.62, '#b9ab95', 0, 0.08, 0); k.m() }
    else if (kind === 'fence') { const n = Math.max(1, Math.round(len / 0.2)); for (let i = 0; i < n; i++) b(0.13, h - 0.12, 0.03, i % 5 ? '#f3ede0' : '#e9e1d0', -len / 2 + (i + 0.5) * (len / n), h / 2 + 0.04, 0); for (const y of [0.35, h - 0.3]) b(len, 0.08, 0.06, '#e2d8c4', 0, y, 0.03); const m = Math.max(1, Math.round(len / 2.4)); for (let i = 0; i <= m; i++) b(0.14, h + 0.12, 0.14, '#f7f2e6', -len / 2 + (i * len) / m, h / 2, 0); k.m('leaf'); for (let i = 0; i < len / 0.6; i++) k.sph(0.26, V3(R, C.leaf, C.leaf2, C.leaf3), at(-len / 2 + i * 0.6 + R.range(-0.2, 0.2), 0.16, (cx + cz < 0 ? 1 : -1) * 0.18), [1.1, 0.9, 0.8], 6); k.m() }
    else if (kind === 'bamboo') { k.m('wood'); const n = Math.max(1, Math.round(len / 0.13)); for (let i = 0; i < n; i++) k.cyl(0.055, 0.055, h + R.range(-0.06, 0.06), i % 3 ? C.bamboo : C.bamboo2, at(-len / 2 + (i + 0.5) * (len / n), h / 2, 0), null, 6); for (const y of [0.3, h - 0.25]) b(len, 0.05, 0.13, C.dark, 0, y, 0); k.m() }
    else if (kind === 'rope') { const n = Math.max(1, Math.round(len / 2)); k.m('wood'); for (let i = 0; i <= n; i++) k.cyl(0.05, 0.06, h + 0.25, C.wood2, at(-len / 2 + (i * len) / n, h / 2, 0), null, 8); k.m('cloth'); for (let i = 0; i < n; i++) for (let j = 0; j < 6; j++) { const o = -len / 2 + ((i + (j + 0.5) / 6) * len) / n, y = h - Math.sin(((j + 0.5) / 6) * PI) * 0.16; k.sph(0.032, C.white, at(o, y, 0), vert ? [1, 1, 5.4] : [5.4, 1, 1], 5) } k.m() }
  }
  lights(map, L, glow) {
    const s = this.scene, sky = L.sky
    this.hemi.color.set(L.hemi[0]); this.hemi.groundColor.set(L.hemi[1]); this.sun.color.set(L.sun[0]); this.sun.position.set(...L.sun[2])
    // sương nhạt cho có chiều sâu: trong nhà rất mỏng, ngoài trời dày dần ra xa
    this.hemi.color.lerp(MIST, 0.35); this.hemi.groundColor.lerp(MOSS, 0.4)
    s.fog = L.fog ? new THREE.Fog(...L.fog) : map.sky ? new THREE.Fog('#d5e6de', 16, 105) : new THREE.Fog(sky ? '#d5e6de' : '#d3dfda', 9, sky ? 125 : 140)
    this.fogC = s.fog && s.fog.color.clone()
    if (sky) {
      const t = skyTex(sky); t.mapping = THREE.EquirectangularReflectionMapping
      if (!this.envs[sky]) this.envs[sky] = this.pm.fromEquirectangular(t).texture
      s.background = t; s.environment = map.sky ? this.envs[sky] : this.envs.room
    } else { s.background = this.bgc = this.bgc || new THREE.Color(); this.bgc.set(L.out); s.environment = this.envs.room }
    this.base = { hemi: L.hemi[2] * (map.th === 'tet' ? 1.5 : map.sky ? 1.06 : 0.78), sun: L.sun[1] * (map.sky ? 1.04 : 0.9), env: L.env, exp: L.exp * 0.95 }
    this.halo && this.halo.geometry.dispose()
    if (glow.length) {
      const g = new THREE.BufferGeometry(), n = glow.length, P = new Float32Array(n * 3); glow.forEach((q, i) => P.set(q.slice(0, 3), i * 3)); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('gs', new THREE.BufferAttribute(new Float32Array(glow.map(q => q[3])), 1))
      this.hm = this.hm || (() => { const m = new THREE.PointsMaterial({ map: blobTex(), size: 1, transparent: true, opacity: 0.3, color: '#ffc777', blending: THREE.AdditiveBlending, depthWrite: false, fog: false }); m.onBeforeCompile = q => { q.vertexShader = q.vertexShader.replace('uniform float size;', 'uniform float size;attribute float gs;').replace('gl_PointSize = size;', 'gl_PointSize = size*gs;') }; return m })()
      this.halo = new THREE.Points(g, this.hm); this.halo.frustumCulled = false; this.halo.renderOrder = 4; this.world.add(this.halo)
      this.hmo = map.th === 'tet' ? 0.36 : 0.17
    }
    this.applyDark(true)
  }
  // cúp điện: darkTo = 1 thì tối dần. Thợ săn gần như không thấy gì ngoài luồng đèn pin, người trốn còn chút ánh trăng để canh
  applyDark(force) {
    const d = this.dark, b = this.base
    if (!b || (!force && Math.abs(this.darkTo - d) < 0.002 && d === this.lastDark && this.torchOn === this.lastTorch)) return
    this.lastDark = d; this.lastTorch = this.torchOn
    const low = this.torchOn ? 0.012 : 0.05, f = 1 - d * (1 - low), L = this.look
    this.hemi.intensity = b.hemi * f; this.hemi.color.set(L.hemi[0]).lerp(MIST, 0.35).lerp(MOON, d * 0.85); this.sun.intensity = b.sun * (1 - d); this.scene.environmentIntensity = b.env * f; this.scene.backgroundIntensity = 1 - d * 0.97
    this.r.toneMappingExposure = b.exp
    U.uGlow.value = (L.glow || 1) * (1 - d * 0.88)
    if (this.scene.fog) this.scene.fog.color.copy(this.fogC).multiplyScalar(1 - d * 0.97)
    this.cm && this.cm.color.set('#f6f3ec').multiplyScalar(1 - d * 0.985); this.lm.color.set(L.lamp || '#fffdf4').multiplyScalar(1 - d * 0.99)
    this.cw && this.cw.color.set({ beam: '#efe6d6', truss: '#56616a', plain: '#f8f4ec' }[L.ceil] || '#f6f3ec').multiplyScalar(1 - d * 0.985)
    if (this.wmats) for (const m of Object.values(this.wmats)) m.color.setScalar(1 - d * 0.955)
    for (const m of this.signs || []) m.color.setScalar(1 - d * 0.86)
    if (this.poolC) { this.poolM.color.copy(this.poolC).multiplyScalar(1 - d); this.rayM.color.copy(this.rayC).multiplyScalar(1 - d) }
    if (this.hm) this.hm.opacity = this.hmo * (1 - d)
    if (this.water) this.water.foam.material.color.setScalar(1 - d * 0.96)
    if (!L.sky && this.bgc) this.bgc.set(L.out).multiplyScalar(1 - d * 0.97)
  }
  sign(t) { if (!t.userData.mat) { t.userData.mat = new THREE.MeshBasicMaterial({ map: t, transparent: true, toneMapped: false }); (this.signs = this.signs || []).push(t.userData.mat) } return t.userData.mat }

  // ---- người chơi ----
  person(s) {
    let o = this.people.get(s.n)
    const hunter = s.role === 'hunter', key = s.color + '_' + hunter + s.name
    if (o && o.key === key) return o
    if (o) this.scene.remove(o.g)
    const c = PLAYER_COLORS[s.color % 10], g = new THREE.Group(), mk = (geo, p) => { const m = new THREE.Mesh(geo, this.mat); m.castShadow = true; if (p) m.position.set(...p); g.add(m); return m }
    o = { key, g, t: Math.random() * 9, w: 0, sq: 0 }
    o.body = mk(humanParts(c, s.n, hunter))
    o.la = mk(limbGeo('arm', c), [-0.255, 0.79, 0]); o.ra = mk(limbGeo('arm', c), [0.255, 0.79, 0])
    o.ll = mk(limbGeo('leg', c), [-0.1, 0.37, 0]); o.rl = mk(limbGeo('leg', c), [0.1, 0.37, 0])
    o.parts = [o.body, o.la, o.ra, o.ll, o.rl]
    if (hunter) { const u = new THREE.Mesh(gunGeo(), this.mat); u.position.set(0, -0.3, 0.1); u.rotation.x = PI / 2; o.ra.add(u); this.coneM = this.coneM || new THREE.MeshBasicMaterial({ color: '#fff0c0', vertexColors: true, transparent: true, opacity: 0.2, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }); this.coneG = this.coneG || fadeCone(new THREE.ConeGeometry(1.7, 6, 28, 6, true).translate(0, -3, 0).rotateX(-PI / 2), 6); o.cone = new THREE.Mesh(this.coneG, this.coneM); o.cone.position.set(0.2, 1.05, 0.3); o.cone.visible = false; g.add(o.cone) }
    const t = labelTex(short(s.name, 18) || ' ', { size: 38, bg: hunter ? '#d83a34' : 'rgba(39,50,63,.82)', color: '#fff', pad: 16 })
    o.tag = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthTest: true })); o.tag.scale.set(0.17 * t.userData.ar, 0.17, 1); o.tag.position.y = 1.78; g.add(o.tag)
    this.scene.add(g); this.people.set(s.n, o)
    return o
  }
  ghost(n) { let g = this.ghosts.get(n); if (!g) { g = { id: this.batch.addInstance(0), form: 0, w: 0, sq: 0 }; this.batch.setVisibleAt(g.id, false); this.ghosts.set(n, g) } return g }
  setForm(g, form) { const f = formType(form) * 8 + formVar(form); if (g.form === f && g.ok !== undefined) return g.ok; g.form = f; const id = this.gid.get('p' + formType(f) + '_' + formVar(f)); g.ok = id !== undefined; if (g.ok) this.batch.setGeometryIdAt(g.id, id); return g.ok }
  // states: trạng thái đã nội suy; me: người đang xem; decoys: mồi giả [n, x, y, z, yaw, form]
  players(states, me, fpv, dt, decoys = []) {
    if (!this.batch) return
    const live = new Set(); let bi = this.blobBase || 0, moved = false
    for (const s of states) {
      live.add(s.n)
      const o = this.person(s), g = this.ghost(s.n), self = me && s.n === me.n, prop = s.form >= 0 && this.setForm(g, s.form)
      const show = !(self && fpv) && !s.hide
      if (s.moving && Math.hypot(s.x - this.cam.position.x, s.z - this.cam.position.z) < 24) moved = true // người ở xa thì bóng đổ khỏi cần vẽ lại liên tục
      if (prop) {
        // món đồ lắc lư khi chạy, nhún khi chạm đất
        g.w = lerp(g.w, s.moving && !s.air ? 1 : 0, 1 - Math.exp(-dt * 12)); g.t = (g.t || 0) + dt * 13
        if (g.air && !s.air) g.sq = 1; g.air = s.air; g.sq = Math.max(0, g.sq - dt * 5)
        const a = Math.sin(g.t) * 0.1 * g.w, q = 1 - Math.sin(g.sq * PI) * 0.16 + (s.air ? 0.05 : 0), d = PROPS[formType(s.form)]
        this.batch.setMatrixAt(g.id, M.compose(P3.set(s.x, s.y + Math.abs(Math.sin(g.t)) * 0.035 * g.w, s.z), Q.setFromEuler(E3.set(Math.cos(g.t * 0.5) * 0.04 * g.w, s.py, a, 'YXZ')), S3.set(2 - q > 1.001 ? 1 + (1 - q) * 0.6 : 1, q, q !== 1 ? 1 + (1 - q) * 0.6 : 1)))
        if (show) this.blob(bi++, s.x, s.air ? this.floorAt(s) : s.y, s.z, d.w, d.d, s.py)
      }
      if (g.vis !== (prop && show)) { g.vis = prop && show; this.batch.setVisibleAt(g.id, g.vis); moved = true }
      // tên: đồng đội thấy nhau, thợ săn không thấy tên người trốn
      const mate = me && (me.role !== 'hunter' || s.role !== 'hider')
      o.tag.visible = !self && mate && !!s.name
      const onlyTag = prop && mate && !self && show
      o.g.visible = onlyTag || (show && !prop)
      for (const q of o.parts) q.visible = !prop
      o.tag.position.y = prop ? PROPS[formType(s.form)].h + 0.32 : 1.78
      if (o.g.visible) {
        o.g.position.set(s.x, s.y, s.z); o.g.rotation.y = prop ? 0 : s.yaw
        if (o.cone) { o.cone.visible = this.dark > 0.3 && !prop; o.cone.rotation.x = -(s.pitch || 0) }
        if (!prop) {
          o.t += dt * (s.moving ? 11.5 : 2.2)
          const a = s.moving ? Math.sin(o.t) * 0.9 : 0, bob = s.moving ? Math.abs(Math.sin(o.t)) * 0.055 : Math.sin(o.t) * 0.009
          o.w = lerp(o.w, s.moving ? 1 : 0, 1 - Math.exp(-dt * 10))
          o.ll.rotation.x = s.air ? 0.7 : a; o.rl.rotation.x = s.air ? -0.5 : -a; o.la.rotation.x = s.wave ? -2.6 + Math.sin(o.t * 5) * 0.3 : s.air ? -1.6 : -a * 0.8; o.la.rotation.z = s.wave ? -0.35 + Math.sin(o.t * 5) * 0.35 : -0.16
          o.ra.rotation.x = s.role === 'hunter' ? -1.45 - (s.pitch || 0) : s.air ? -1.6 : a * 0.8; o.ra.rotation.z = s.role === 'hunter' ? 0 : 0.16
          o.body.position.y = bob; o.body.rotation.x = o.w * 0.09; o.body.rotation.z = s.stun ? Math.sin(o.t * 7) * 0.13 : Math.sin(o.t) * 0.035 * o.w
          this.blob(bi++, s.x, s.air ? this.floorAt(s) : s.y, s.z, 0.5, 0.46, 0)
        }
      }
    }
    if (this.dark > 0.05 || this.lit) {
      const c = this.cam.position, hs = states.filter(s => s.role === 'hunter' && !(me && s.n === me.n)).sort((a, b) => Math.hypot(a.x - c.x, a.z - c.z) - Math.hypot(b.x - c.x, b.z - c.z)); this.lit = this.dark > 0.05
      this.mates.forEach((l, i) => { const h = hs[i]; l.intensity = h && this.lit ? this.dark * 55 : 0; if (h) { const p = h.pitch || 0; l.position.set(h.x + Math.sin(h.yaw) * 0.35, h.y + 1.15, h.z + Math.cos(h.yaw) * 0.35); l.target.position.set(h.x + Math.sin(h.yaw) * 5, h.y + 1.15 + Math.tan(p) * 5, h.z + Math.cos(h.yaw) * 5) } })
    }
    for (const d of decoys) { const n = 'd' + d[0], g = this.ghost(n); live.add(n); if (g.done || !this.setForm(g, d[5])) continue; g.done = true; this.batch.setMatrixAt(g.id, M.compose(P3.set(d[1], d[2], d[3]), Q.setFromAxisAngle(UP, d[4]), S1)); this.batch.setVisibleAt(g.id, true); moved = true }
    for (const d of decoys) { const p = PROPS[formType(d[5])]; this.blob(bi++, d[1], d[2], d[3], p.w, p.d, d[4]) }
    for (const [n, o] of this.people) if (!live.has(n)) { this.scene.remove(o.g); this.people.delete(n) }
    for (const [n, g] of this.ghosts) if (!live.has(n)) { this.batch.deleteInstance(g.id); this.ghosts.delete(n); moved = true }
    this.blobs.count = bi; this.blobs.instanceMatrix.needsUpdate = true
    // bóng đổ chỉ vẽ lại khi có thứ chuyển động, và cách khung
    if ((moved || this.bumps.length || this.settle > 0) && performance.now() - (this.shAt || 0) > (this.big ? 45 : 120)) { this.shAt = performance.now(); this.r.shadowMap.needsUpdate = true } // vẽ lại bóng đổ tốn 5-7 ms trên card tích hợp nên giãn nhịp ra
    this.settle = moved ? 200 : Math.max(0, (this.settle || 0) - dt * 1000)
  }
  // sao trên map và khối băng quanh người bị đóng băng
  marks(stars, ice, bombs = []) {
    if (!this.starG) {
      const s = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = i * 0.62832 + PI / 2, r = i % 2 ? 0.1 : 0.22; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r) } s.closePath()
      this.starG = new THREE.ExtrudeGeometry(s, { depth: 0.05, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.025, bevelSegments: 2 }).translate(0, 0, -0.025)
      this.starM = new THREE.MeshStandardMaterial({ color: '#ffc928', emissive: '#e89a00', emissiveIntensity: 0.55, roughness: 0.35 })
      this.haloG = new THREE.RingGeometry(0.26, 0.36, 40).rotateX(-PI / 2); this.haloM = new THREE.MeshBasicMaterial({ color: '#ffd23e', transparent: true, opacity: 0.65, depthWrite: false, toneMapped: false })
      this.iceG = new THREE.BoxGeometry(0.86, 1.72, 0.8).translate(0, 0.86, 0); this.iceM = new THREE.MeshStandardMaterial({ color: '#9fe2ff', emissive: '#2f8fc4', emissiveIntensity: 0.25, transparent: true, opacity: 0.45, roughness: 0.12, depthWrite: false })
      this.iceE = new THREE.EdgesGeometry(this.iceG); this.iceL = new THREE.LineBasicMaterial({ color: '#f0fbff', transparent: true, opacity: 0.9 })
      this.mk = new Map()
    }
    const live = new Set(), t = performance.now() / 1000, put = (k, make) => { live.add(k); let o = this.mk.get(k); if (!o) { o = make(); this.mk.set(k, o); this.scene.add(o) } return o }
    for (const s of stars) { const o = put('s' + s[0], () => { const g = new THREE.Group(); g.add(new THREE.Mesh(this.starG, this.starM), new THREE.Mesh(this.haloG, this.haloM)); return g }); o.position.set(s[1], s[4] || 0, s[2]); o.children[0].position.y = 0.55 + Math.sin(t * 2.4 + s[0]) * 0.07; o.children[0].rotation.y = t * 1.8 + s[0]; o.children[1].position.y = 0.03; o.children[1].scale.setScalar(1 + Math.sin(t * 3 + s[0]) * 0.1) }
    for (const s of bombs) { const o = put('b' + s[0], () => { this.bombG = this.bombG || bombGeo(); this.bombH = this.bombH || new THREE.MeshBasicMaterial({ color: '#bfe3dc', transparent: true, opacity: 0.7, depthWrite: false, toneMapped: false }); const g = new THREE.Group(); g.add(new THREE.Mesh(this.bombG, this.mat), new THREE.Mesh(this.haloG, this.bombH)); return g }); o.position.set(s[1], s[3], s[2]); o.children[0].position.y = 0.42 + Math.sin(t * 2.2 + s[0]) * 0.06; o.children[0].rotation.y = t * 1.2; o.children[0].rotation.z = 0.25; o.children[1].position.y = 0.03; o.children[1].scale.setScalar(1.25 + Math.sin(t * 3 + s[0]) * 0.12) }
    for (const p of ice) { const o = put('i' + p.n, () => { const g = new THREE.Group(); g.add(new THREE.Mesh(this.iceG, this.iceM), new THREE.LineSegments(this.iceE, this.iceL)); return g }); o.position.set(p.x, p.y, p.z); o.rotation.y = 0.2; const k = 1 - (p.rp || 0) * 0.35; o.scale.set(k, k, k) }
    for (const [k, o] of this.mk) if (!live.has(k)) { this.scene.remove(o); this.mk.delete(k) }
  }
  // bóng xuyên tường: vẽ lớp độ sâu riêng ở sát ống kính rồi mới tô màu, nên không bị tường che và cũng không chồng màu lên chính nó
  shades(list, now) {
    if (!this.shadeM) {
      if (!list.length) return
      const mk = pre => new THREE.ShaderMaterial({ transparent: true, depthWrite: pre, colorWrite: !pre, uniforms: { a: { value: 1 } }, vertexShader: 'varying float f;void main(){vec4 p=modelViewMatrix*vec4(position,1.);vec3 n=normalize(normalMatrix*normal);f=1.-abs(dot(n,normalize(-p.xyz)));gl_Position=projectionMatrix*p;gl_Position.z=gl_Position.z*.004-gl_Position.w*.99;}', fragmentShader: 'uniform float a;varying float f;void main(){gl_FragColor=vec4(mix(vec3(.93,.16,.12),vec3(1.,.72,.38),f*f),a*(.62+.38*f));}' })
      this.shadeM = [mk(true), mk(false)]; this.shadeO = new Map()
    }
    const live = new Set()
    for (const s of list) {
      live.add(s.n); let o = this.shadeO.get(s.n)
      if (!o) { o = new THREE.Group(); for (const i of [0, 1]) { const m = new THREE.Mesh(undefined, i ? this.shadeM[1].clone() : this.shadeM[0]); m.renderOrder = 20 + i; m.frustumCulled = false; o.add(m) } this.shadeO.set(s.n, o); this.scene.add(o) }
      const g = s.form < 0 ? (this.shadeH = this.shadeH || humanParts('#ffffff', 0, false)) : propGeo(formType(s.form), formVar(s.form), true); for (const m of o.children) m.geometry = g
      o.position.set(s.x, s.y, s.z); o.rotation.y = s.yaw; o.children[1].material.uniforms.a.value = Math.min(1, s.k * 14, (1 - s.k) * 5) * (0.86 + Math.sin(now * 0.012) * 0.14)
    }
    for (const [n, o] of this.shadeO) if (!live.has(n)) { this.scene.remove(o); o.children[1].material.dispose(); this.shadeO.delete(n) }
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
    // khói bụi: các tấm mềm luôn quay mặt về máy quay
    const pg = new THREE.InstancedBufferGeometry().copy(new THREE.PlaneGeometry(1, 1)); this.pq = new THREE.InstancedBufferAttribute(new Float32Array(260 * 4), 4).setUsage(THREE.DynamicDrawUsage); this.pc = new THREE.InstancedBufferAttribute(new Float32Array(260 * 4), 4).setUsage(THREE.DynamicDrawUsage); pg.setAttribute('q', this.pq); pg.setAttribute('c', this.pc); pg.instanceCount = 0
    this.puffs = new THREE.Mesh(pg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { map: { value: puffTex() }, lit: { value: 1 } }, vertexShader: 'attribute vec4 q,c;varying vec4 vC;varying vec2 vU;varying float vL;void main(){vec4 m=viewMatrix*vec4(q.xyz,1.);float a=fract(sin(dot(c.rg+float(gl_InstanceID),vec2(12.99,78.23)))*43758.5)*6.283,s=sin(a),k=cos(a);vec2 o=position.xy*q.w;m.xy+=vec2(o.x*k-o.y*s,o.x*s+o.y*k);vL=.8+.3*(o.x*s+o.y*k)/q.w;vU=uv;vC=c;vC.a*=smoothstep(.15,1.3,-m.z);gl_Position=projectionMatrix*m;}', fragmentShader: 'uniform sampler2D map;uniform float lit;varying vec4 vC;varying vec2 vU;varying float vL;void main(){float a=texture2D(map,vU).a*vC.a;if(a<.01)discard;gl_FragColor=vec4(vC.rgb*vL*lit,a);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' }))
    this.puffs.frustumCulled = false; this.puffs.renderOrder = 6; this.pf = []
    this.scene.add(this.puffs)
    this.beams = []; this.texts = []; this.rings = []
    this.beamGeo = new THREE.CylinderGeometry(0.012, 0.012, 1, 6).translate(0, 0.5, 0).rotateX(PI / 2)
    this.ringGeo = new THREE.RingGeometry(0.955, 1, 64).rotateX(-PI / 2)
    this.hl = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: '#ffd23e', side: THREE.BackSide, toneMapped: false })); this.hl.visible = false
    this.scene.add(this.hl)
  }
  poof(x, y, z, color = '#ffffff', n = 14, size = 1) {
    for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, u = Math.random(); this.pf.push({ x, y: y + 0.15 + Math.random() * 0.4 * size, z, vx: Math.cos(a) * (0.5 + u) * size, vy: 0.5 + Math.random() * 1.3, vz: Math.sin(a) * (0.5 + u) * size, t: 0, L: 0.4 + Math.random() * 0.3, s: (0.22 + Math.random() * 0.3) * size, c: new THREE.Color(color) }) }
    if (this.pf.length > 260) this.pf.splice(0, this.pf.length - 260)
  }
  // đám khói rộng R mét, bốc trong T giây. Quãng đường trôi của mỗi cụm khoảng vận tốc / 3,7
  smoke(x, y, z, R = 7, T = 2.6) {
    for (let i = 0; i < 130; i++) {
      const a = i * 2.4 + Math.random() * 0.6, u = Math.sqrt((i + 0.5) / 130), v = u * R * 0.86 * 3.7, g = 0.7 + Math.random() * 0.24
      this.pf.push({ x, y: y + 0.25 + Math.random() * 1.2, z, vx: Math.cos(a) * v, vy: 0.25 + Math.random() * 1.4, vz: Math.sin(a) * v, t: -Math.random() * 0.25, L: T * (0.86 + Math.random() * 0.2), s: 2.2 + Math.random() * 2, hold: 0.85, c: new THREE.Color(g * 0.97, g, g * 0.99) })
    }
    if (this.pf.length > 260) this.pf.splice(0, this.pf.length - 260)
  }
  ring(x, y, z, R, color, L = 0.9) { const m = new THREE.Mesh(this.ringGeo, new THREE.MeshBasicMaterial({ color, transparent: true, depthTest: false, depthWrite: false, toneMapped: false, side: THREE.DoubleSide })); m.position.set(x, y + 0.05, z); m.renderOrder = 8; m.userData = { t: 0, R, L }; this.scene.add(m); this.rings.push(m) }
  beam(a, b, color) {
    const d = P3.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]), L = d.length(), m = new THREE.Mesh(this.beamGeo, new THREE.MeshBasicMaterial({ color, transparent: true, toneMapped: false }))
    m.position.set(...a); m.scale.set(1, 1, L); m.lookAt(b[0], b[1], b[2]); m.userData.t = 0
    this.scene.add(m); this.beams.push(m)
  }
  text(x, y, z, str, color, size = 0.34) {
    const t = labelTex(str, { size: 60, weight: 900, color, stroke: '#fffdf6', pad: 20 }), m = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthTest: false, toneMapped: false }))
    size *= Math.min(1, Math.max(0.3, this.cam.position.distanceTo(P3.set(x, y, z)) / 4.5)) // sát mặt thì thu nhỏ, không che màn hình
    m.scale.set(size * t.userData.ar, size, 1); m.position.set(x, y, z); m.renderOrder = 9; m.userData = { t: 0, y, s: size, ar: t.userData.ar }
    this.scene.add(m); this.texts.push(m)
  }
  bump(i) { const p = this.map.props[i]; if (p) this.bumps.push({ i, p, t: 0 }) }
  highlight(p) {
    this.hl.visible = !!p
    if (!p) return
    const k = p.t + '_' + p.c
    if (this.hl.userData.k !== k || this.hl.userData.m !== this.map) { this.hl.geometry = propGeo(p.t, p.c); this.hl.userData.k = k; this.hl.userData.m = this.map }
    const s = PROPS[p.t], e = 0.05 + Math.sin(performance.now() * 0.006) * 0.008
    this.hl.position.set(p.x, p.y - e / 2, p.z); this.hl.rotation.y = p.yaw; this.hl.scale.set(1 + e / s.w, 1 + e / s.h, 1 + e / s.d)
  }
  initHand() {
    const g = (this.hand = new THREE.Group()), m = new THREE.Mesh(gunGeo(), this.mat), a = new THREE.Mesh(limbGeo('arm', '#27323f'), this.mat)
    m.rotation.y = PI; a.position.set(0.02, -0.12, 0.2); a.rotation.x = 1.2; g.add(m, a); g.position.set(0.2, -0.2, -0.42); g.scale.setScalar(0.62); g.visible = false
    this.cam.add(g); this.recoil = 0
  }
  fx(dt) {
    let n = 0
    this.tick++; const lit = this.dark > 0 || this.darkTo > 0; if (lit !== this.torch.visible) this.spots(lit)
    U.uT.value += dt
    if (this.dark !== this.darkTo) { this.dark = Math.abs(this.darkTo - this.dark) < 0.01 ? this.darkTo : lerp(this.dark, this.darkTo, 1 - Math.exp(-dt * 7)); this.applyDark() }
    this.torch.intensity = this.dark > 0.05 && this.torchOn ? this.dark * 70 : 0
    if (this.water) { const t = U.uT.value, w = this.water; w.wt.offset.set(t * 0.012, t * 0.02); w.foam.position.z = w.z + Math.sin(t * 0.7) * 0.42; w.foam.material.opacity = 0.75 + Math.sin(t * 0.7 + 1.2) * 0.25; w.fm.offset.x = t * 0.004 }
    this.pf = this.pf.filter(p => (p.t += dt) < p.L)
    for (const p of this.pf) { if (p.t < 0) continue; const f = Math.pow(0.94, dt * 60); p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.vx *= f; p.vz *= f; p.vy *= f; const u = p.t / p.L, k = (p.hold ? Math.min(1, u * 7) * Math.min(1, (1 - u) * 4) * (1 + u * 0.25) : Math.pow(Math.sin(u * PI), 0.7)) * p.s; this.pq.setXYZW(n, p.x, p.y, p.z, k); this.pc.setXYZW(n++, p.c.r, p.c.g, p.c.b, p.hold ? p.hold * Math.min(1, u * 7) * Math.min(1, (1 - u) * 4) : 0.9 * Math.min(1, (1 - u) * 2.4)) }
    this.puffs.geometry.instanceCount = n; this.puffs.visible = n > 0; if (n) { this.pq.needsUpdate = this.pc.needsUpdate = true; this.puffs.material.uniforms.lit.value = 1 - this.dark * 0.9 }
    this.beams = this.beams.filter(m => { m.userData.t += dt; const k = 1 - m.userData.t / 0.22; if (k <= 0) { this.scene.remove(m); m.material.dispose(); return false } m.material.opacity = k; m.scale.x = m.scale.y = 0.4 + k; return true })
    this.rings = this.rings.filter(m => { const u = m.userData; u.t += dt; const k = u.t / u.L; if (k >= 1) { this.scene.remove(m); m.material.dispose(); return false } const s = u.R * (1 - Math.pow(1 - k, 2.4)); m.scale.set(s, 1, s); m.material.opacity = (1 - k) * 0.85; return true })
    this.texts = this.texts.filter(m => { const u = m.userData; u.t += dt; if (u.t > 1.3) { this.scene.remove(m); m.material.dispose(); return false } const k = Math.min(1, u.t * 7), b = 1 + Math.max(0, 0.35 - u.t) * 0.8; m.scale.set(u.s * u.ar * k * b, u.s * k * b, 1); m.position.y = u.y + u.t * 0.5; m.material.opacity = Math.min(1, (1.3 - u.t) * 3); return true })
    this.bumps = this.bumps.filter(b => { b.t += dt; const k = b.t / 0.5, e = k < 1 ? Math.sin(k * PI * 3) * (1 - k) * 0.12 : 0; this.batch.setMatrixAt(this.propInst[b.i], M.compose(P3.set(b.p.x, b.p.y + Math.abs(e) * 0.5, b.p.z), Q.setFromEuler(E3.set(0, b.p.yaw, e, 'XYZ')), S1)); return k < 1 })
    this.recoil = Math.max(0, this.recoil - dt * 6)
    this.shake = Math.max(0, this.shake - dt * 3)
  }
  handAnim(t, moving, stun, dx = 0, dy = 0) {
    const h = this.hand, r = this.recoil
    this.sx = lerp(this.sx || 0, clamp(dx * 0.0012, -0.05, 0.05), 0.18); this.sy = lerp(this.sy || 0, clamp(dy * 0.0012, -0.04, 0.04), 0.18)
    h.position.set(0.2 - this.sx + (moving ? Math.sin(t * 9) * 0.009 : 0), -0.2 + this.sy + (moving ? Math.abs(Math.cos(t * 9)) * 0.013 : Math.sin(t * 2) * 0.003) - (stun ? 0.16 : 0), -0.42 + r * 0.08)
    h.rotation.set(r * 0.35 - (stun ? 0.5 : 0), this.sx * 1.6, this.sx * 1.2)
  }
  render() {
    if (this.lod && this.lod.length) { this.lods(this.fresh !== this.map); this.fresh = this.map }
    // lần đầu mở trang: biên dịch hiệu ứng ở luồng khác, menu bấm được ngay, xong thì hình hiện dần; quá 4 giây thì vẽ luôn
    if (this.wait === undefined) { const c = this.r.domElement, go = () => { if (this.wait) { this.primer(); this.wait = 0; c.style.opacity = '' } }; c.style.opacity = 0; this.wait = performance.now() + 4000; this.r.compileAsync(this.scene, this.cam).then(go, go) }
    if (this.wait) { if (performance.now() < this.wait) return; this.primer(); this.wait = 0; this.r.domElement.style.opacity = '' }
    this.timed(() => this.r.render(this.scene, this.cam))
  }
}
const V3 = (R, ...a) => R.pick(a)
function bombGeo() { const k = new Kit(); k.m('metal').cyl(0.11, 0.11, 0.3, '#6f8f88', [0, 0, 0], null, 18).cyl(0.075, 0.1, 0.05, '#4d6660', [0, 0.17, 0], null, 18).cyl(0.03, 0.03, 0.06, '#c9ccc6', [0, 0.22, 0], null, 10).m().cyl(0.113, 0.113, 0.07, '#e9e2cf', [0, 0.02, 0], null, 18).box(0.03, 0.17, 0.02, '#c9ccc6', [0.09, 0.15, 0], [0, 0, 0.35], 0.006); return k.done() }
export { HUMAN, clamp }
