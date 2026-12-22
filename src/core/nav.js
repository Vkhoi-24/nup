// Lưới tìm đường cho bot (ô 0,5 m), dùng A*.
import { HUMAN } from './props.js'
const S = 0.5
export class Nav {
  constructor(world, W, D) {
    this.w = world
    this.ox = -W / 2; this.oz = -D / 2; this.nx = Math.ceil(W / S); this.nz = Math.ceil(D / S)
    this.ok = new Uint8Array(this.nx * this.nz)
    for (let k = 0; k < this.nz; k++) for (let i = 0; i < this.nx; i++)
      this.ok[k * this.nx + i] = world.free(this.X(i), 0.01, this.Z(k), HUMAN.r - 0.02, HUMAN.h) ? 1 : 0
    // chỉ giữ vùng liên thông lớn nhất
    const seen = new Int32Array(this.ok.length)
    let best = 0, bn = 0, id = 0
    for (let s = 0; s < seen.length; s++) if (this.ok[s] && !seen[s]) {
      const q = [s]; seen[s] = ++id; let n = 0
      while (q.length) { const c = q.pop(); n++; for (const d of [1, -1, this.nx, -this.nx]) { const e = c + d; if (e >= 0 && e < seen.length && !(d === 1 && e % this.nx === 0) && !(d === -1 && c % this.nx === 0) && this.ok[e] && !seen[e]) { seen[e] = id; q.push(e) } } }
      if (n > bn) { bn = n; best = id }
    }
    for (let s = 0; s < seen.length; s++) if (seen[s] !== best) this.ok[s] = 0
  }
  X(i) { return this.ox + (i + 0.5) * S }
  Z(k) { return this.oz + (k + 0.5) * S }
  idx(x, z) {
    const i = Math.floor((x - this.ox) / S), k = Math.floor((z - this.oz) / S)
    return i < 0 || k < 0 || i >= this.nx || k >= this.nz ? -1 : k * this.nx + i
  }
  open(x, z) { const c = this.idx(x, z); return c >= 0 && !!this.ok[c] }
  near(x, z, max = 3) {
    let b = null, bd = max * max
    const r = Math.ceil(max / S), ci = Math.floor((x - this.ox) / S), ck = Math.floor((z - this.oz) / S)
    for (let k = Math.max(0, ck - r); k <= Math.min(this.nz - 1, ck + r); k++) for (let i = Math.max(0, ci - r); i <= Math.min(this.nx - 1, ci + r); i++) {
      if (!this.ok[k * this.nx + i]) continue
      const d = (this.X(i) - x) ** 2 + (this.Z(k) - z) ** 2
      if (d < bd) { bd = d; b = [this.X(i), this.Z(k)] }
    }
    return b
  }
  connected(zones) {
    return zones.every(z => {
      let n = 0
      const w = Math.floor(z.w / 2 - 1), d = Math.floor(z.d / 2 - 1)
      for (let a = -w; a <= w; a++) for (let b = -d; b <= d; b++) if (this.open(z.x + a, z.z + b)) n++
      return n > (2 * w + 1) * (2 * d + 1) * 0.2
    })
  }
  path(ax, az, bx, bz) {
    const A = this.near(ax, az, 2.5), B = this.near(bx, bz, 2.5)
    if (!A || !B) return null
    const s = this.idx(...A), e = this.idx(...B), nx = this.nx
    const g = new Float32Array(this.ok.length).fill(1e9), from = new Int32Array(this.ok.length).fill(-1)
    const heap = [], push = (c, f) => { heap.push([f, c]); let i = heap.length - 1; while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p } }
    const pop = () => { const r = heap[0], l = heap.pop(); if (heap.length) { heap[0] = l; let i = 0; for (;;) { let m = i; const a = i * 2 + 1; if (a < heap.length && heap[a][0] < heap[m][0]) m = a; if (a + 1 < heap.length && heap[a + 1][0] < heap[m][0]) m = a + 1; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m } } return r[1] }
    const ei = e % nx, ek = (e / nx) | 0
    const H = c => { const a = Math.abs((c % nx) - ei), b = Math.abs(((c / nx) | 0) - ek); return Math.max(a, b) + 0.414 * Math.min(a, b) }
    g[s] = 0; push(s, H(s))
    while (heap.length) {
      const c = pop()
      if (c === e) break
      const ci = c % nx
      for (let dk = -1; dk <= 1; dk++) for (let di = -1; di <= 1; di++) {
        if (!di && !dk) continue
        const i = ci + di, n = c + di + dk * nx
        if (i < 0 || i >= nx || n < 0 || n >= this.ok.length || !this.ok[n]) continue
        if (di && dk && (!this.ok[c + di] || !this.ok[c + dk * nx])) continue
        const v = g[c] + (di && dk ? 1.414 : 1)
        if (v < g[n] - 1e-4) { g[n] = v; from[n] = c; push(n, v + H(n)) }
      }
    }
    if (from[e] < 0 && s !== e) return null
    const pts = [[bx, bz]]
    for (let c = e; c >= 0 && c !== s; c = from[c]) pts.push([this.X(c % nx), this.Z((c / nx) | 0)])
    pts.reverse()
    // rút gọn đường thẳng
    const out = [], cur = [ax, az]
    let i = 0
    while (i < pts.length) {
      let j = i
      for (let q = Math.min(pts.length - 1, i + 14); q > i; q--) if (this.line(cur[0], cur[1], pts[q][0], pts[q][1])) { j = q; break }
      out.push(pts[j]); cur[0] = pts[j][0]; cur[1] = pts[j][1]; i = j + 1
    }
    return out
  }
  line(ax, az, bx, bz) {
    const L = Math.hypot(bx - ax, bz - az), n = Math.ceil(L / 0.2)
    for (let i = 0; i <= n; i++) if (!this.open(ax + ((bx - ax) * i) / (n || 1), az + ((bz - az) * i) / (n || 1))) return false
    return true
  }
}
