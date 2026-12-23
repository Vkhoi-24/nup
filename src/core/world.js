// Va chạm và tia ngắm trên các hộp thẳng trục. Không phụ thuộc đồ họa nên chạy được cả trên bot.
const C = 2
const key = (i, k) => i * 1000 + k
const STEP = 0.62 // chỉ riêng cầu thang mới bước lên được, đồ đạc thì vẫn phải nhảy
// Độ cao mặt dốc cầu thang tại một điểm. Hộp va chạm là từng bậc, còn chân đi trên mặt dốc cho êm
export const rampAt = (s, x, z) => { const q = Math.abs((s.vert ? z : x) - s.top); return s.y * Math.max(0, Math.min(1, (s.run - q) / (s.run - s.flat))) }
const onto = (s, x, z) => (s.vert ? x > s.x0 && x < s.x1 : z > s.z0 && z < s.z1) // chỉ bước lên từ chân cầu thang, không leo từ bên hông

export class World {
  constructor(boxes, props, dims) {
    this.boxes = boxes
    this.props = props
    this.dims = dims // chỉ số loại -> {w,d,h}
    this.grid = new Map()
    this.stamp = 0
    this.extra = [] // vật tạm thời: mồi giả và người trốn đang đứng yên, để thợ săn không đi xuyên qua mà lộ
    for (const b of boxes) this.add(b)
    for (const p of props) this.add(p.box)
  }
  add(b) {
    b._s = 0
    for (let i = Math.floor(b.x0 / C); i <= Math.floor(b.x1 / C); i++)
      for (let k = Math.floor(b.z0 / C); k <= Math.floor(b.z1 / C); k++) {
        const q = key(i, k)
        let l = this.grid.get(q)
        if (!l) this.grid.set(q, (l = []))
        l.push(b)
      }
  }
  query(x0, z0, x1, z1, fn) {
    const s = ++this.stamp
    for (let i = Math.floor(x0 / C); i <= Math.floor(x1 / C); i++)
      for (let k = Math.floor(z0 / C); k <= Math.floor(z1 / C); k++) {
        const l = this.grid.get(key(i, k))
        if (!l) continue
        for (const b of l) if (b._s !== s) { b._s = s; if (fn(b)) return true }
      }
    for (const b of this.extra) if (b.x1 > x0 && b.x0 < x1 && b.z1 > z0 && b.z0 < z1 && fn(b)) return true
    return false
  }
  free(x, y, z, r, h) {
    const e = 0.004
    return !this.query(x - r, z - r, x + r, z + r, b => !(b.stair && b.y1 <= y + STEP && onto(b.stair, x, z)) &&
      b.x0 < x + r - e && b.x1 > x - r + e && b.z0 < z + r - e && b.z1 > z - r + e && b.y0 < y + h - e && b.y1 > y + e)
  }
  // Di chuyển từng trục để trượt dọc theo tường
  move(b, dx, dy, dz) {
    const n = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dz), Math.abs(dy)) / 0.12))
    b.was = b.ground
    b.ground = false
    b.hitWall = false
    for (let i = 0; i < n; i++) {
      this.axis(b, 'x', dx / n)
      this.axis(b, 'z', dz / n)
      this.axisY(b, dy / n)
    }
  }
  axis(b, a, d) {
    if (!d) return
    const e = 0.003
    const nx = a === 'x' ? b.x + d : b.x
    const nz = a === 'z' ? b.z + d : b.z
    let lim = a === 'x' ? nx : nz
    let hit = false
    const { r, h, y } = b
    this.query(nx - r, nz - r, nx + r, nz + r, o => {
      if (o.y0 >= y + h - e || o.y1 <= y + e || (o.stair && o.y1 <= y + STEP && onto(o.stair, b.x, b.z))) return
      if (o.x0 >= nx + r - e || o.x1 <= nx - r + e || o.z0 >= nz + r - e || o.z1 <= nz - r + e) return
      const was = a === 'x'
        ? o.x0 < b.x + r - e && o.x1 > b.x - r + e
        : o.z0 < b.z + r - e && o.z1 > b.z - r + e
      if (was) return // đang kẹt sẵn thì cho thoát ra
      hit = true
      lim = d > 0 ? Math.min(lim, o[a + '0'] - r) : Math.max(lim, o[a + '1'] + r)
    })
    b[a] = lim
    if (hit) b.hitWall = true
  }
  axisY(b, d) {
    const e = 0.003
    const { r, h, x, z } = b
    let ny = b.y + d
    if (d <= 0) {
      let top = 0, st = 0
      this.query(x - r, z - r, x + r, z + r, o => {
        if (o.x0 >= x + r - e || o.x1 <= x - r + e || o.z0 >= z + r - e || o.z1 <= z - r + e) return
        if (o.stair) { const u = rampAt(o.stair, x, z); if (o.y1 <= b.y + STEP && (u <= b.y + 0.02 || onto(o.stair, x, z))) st = Math.max(st, u); return }
        if (o.y1 <= b.y + 0.02 && o.y1 > top) top = o.y1
      })
      if (st > top) { top = st; if (b.was && b.y - st < 0.3 && b.vy <= 0) ny = Math.min(ny, st) } // đang đi xuống thì bám bậc, không bị hẫng
      if (ny <= top) { ny = top; b.ground = true; b.vy = 0 }
    } else {
      this.query(x - r, z - r, x + r, z + r, o => {
        if (o.x0 >= x + r - e || o.x1 <= x - r + e || o.z0 >= z + r - e || o.z1 <= z - r + e) return
        if (!o.stair && o.y0 >= b.y + h - 0.02 && o.y0 < ny + h) { ny = o.y0 - h; b.vy = 0 }
      })
    }
    b.y = ny
  }
  // Tìm chỗ trống gần nhất quanh một điểm
  unstick(x, y, z, r, h, max = 1.2) {
    if (this.free(x, y, z, r, h)) return [x, y, z]
    for (const up of [0, 0.3, 0.78, 1.0])
      for (let d = 0.1; d <= max; d += 0.1)
        for (let a = 0; a < 16; a++) {
          const X = x + Math.cos(a * 0.3927) * d
          const Z = z + Math.sin(a * 0.3927) * d
          if (this.free(X, y + up, Z, r, h)) return [X, y + up, Z]
        }
    return null
  }
  // Tia vào vật cố định. glass: true thì nhìn xuyên kính
  castStatic(o, d, max, glass) {
    let best = max
    this.along(o, d, max, b => {
      if (b.prop || b.rail || (glass && b.glass)) return // lan can thưa: nhìn và bắn xuyên được
      const t = rayBox(o, d, b.x0, b.y0, b.z0, b.x1, b.y1, b.z1)
      if (t >= 0 && t < best) best = t
    })
    if (d[1] < 0) { const t = -o[1] / d[1]; if (t < best) best = t }
    return best
  }
  castProps(o, d, max) {
    let best = max, hit = -1
    this.along(o, d, max, b => {
      if (!b.prop) return
      const p = this.props[b.i], s = this.dims[p.t]
      const t = rayObb(o, d, p.x, p.y, p.z, p.yaw, s.w, s.h, s.d)
      if (t >= 0 && t < best) { best = t; hit = b.i }
    })
    return { t: best, i: hit }
  }
  along(o, d, max, fn) {
    const s = ++this.stamp
    const L = Math.hypot(d[0], d[2]) * max
    const n = Math.max(1, Math.ceil(L / 0.8))
    let pi = NaN, pk = NaN
    for (let q = 0; q <= n; q++) {
      const t = (q / n) * max
      const i = Math.floor((o[0] + d[0] * t) / C), k = Math.floor((o[2] + d[2] * t) / C)
      if (i === pi && k === pk) continue
      pi = i; pk = k
      for (let a = -1; a <= 1; a++) for (let c = -1; c <= 1; c++) {
        const l = this.grid.get(key(i + a, k + c))
        if (l) for (const b of l) if (b._s !== s) { b._s = s; fn(b) }
      }
    }
  }
  sees(ax, ay, az, bx, by, bz) {
    const dx = bx - ax, dy = by - ay, dz = bz - az
    const L = Math.hypot(dx, dy, dz) || 1e-6
    return this.castStatic([ax, ay, az], [dx / L, dy / L, dz / L], L, true) >= L - 0.25
  }
}

export function rayBox(o, d, x0, y0, z0, x1, y1, z1) {
  let a = 0, b = Infinity
  const lo = [x0, y0, z0], hi = [x1, y1, z1]
  for (let i = 0; i < 3; i++) {
    if (Math.abs(d[i]) < 1e-9) { if (o[i] < lo[i] || o[i] > hi[i]) return -1; continue }
    let p = (lo[i] - o[i]) / d[i], q = (hi[i] - o[i]) / d[i]
    if (p > q) [p, q] = [q, p]
    if (p > a) a = p
    if (q < b) b = q
    if (a > b) return -1
  }
  return a
}
export function rayObb(o, d, x, y, z, yaw, w, h, dep) {
  const c = Math.cos(yaw), s = Math.sin(yaw)
  const rx = o[0] - x, rz = o[2] - z
  const O = [rx * c - rz * s, o[1] - y, rx * s + rz * c]
  const D = [d[0] * c - d[2] * s, d[1], d[0] * s + d[2] * c]
  return rayBox(O, D, -w / 2, 0, -dep / 2, w / 2, h, dep / 2)
}
export const dirOf = (yaw, pitch) => [Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)]
