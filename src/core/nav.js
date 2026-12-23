// Lưới tìm đường cho bot (ô 0,5 m), dùng A*. Hai lớp: mặt đất (gồm cả cầu thang) và tầng lầu.
import { HUMAN } from './props.js'
import { rampAt } from './world.js'
const S = 0.5, STEP = 0.62
export class Nav {
  constructor(world, W, D, up) {
    this.w = world
    this.ox = -W / 2; this.oz = -D / 2; this.nx = Math.ceil(W / S); this.nz = Math.ceil(D / S)
    const n = (this.n = this.nx * this.nz), L = (this.L = up ? 2 : 1), inr = (b, x, z, m) => x > b.x0 + m && x < b.x1 - m && z > b.z0 + m && z < b.z1 - m
    this.ok = new Uint8Array(n * L); this.ht = new Float32Array(n * L); this.sc = new Uint8Array(n * L) // sc: ô nằm trên cầu thang
    for (let k = 0; k < this.nz; k++) for (let i = 0; i < this.nx; i++) {
      const c = k * this.nx + i, x = this.X(i), z = this.Z(k)
      if (up) { const st = up.stairs.find(s => x > s.x0 + 0.24 && x < s.x1 - 0.24 && z >= s.z0 && z <= s.z1); if (st) this.ht[c] = rampAt(st, x, z); if (up.stairs.some(s => x > s.x0 + 0.24 && x < s.x1 - 0.24 && z > s.z0 - (s.dir > 0 ? 0.34 : 0) && z < s.z1 + (s.dir < 0 ? 0.34 : 0))) this.sc[c] = 1 }
      this.ok[c] = world.free(x, this.ht[c] + 0.01, z, HUMAN.r - 0.02, HUMAN.h) ? 1 : 0
      if (up) { this.ht[n + c] = up.y; this.ok[n + c] = up.floors.some(b => inr(b, x, z, 0)) && world.free(x, up.y + 0.01, z, HUMAN.r - 0.02, HUMAN.h) ? 1 : 0 }
    }
    // chỉ giữ vùng liên thông lớn nhất
    const seen = new Int32Array(this.ok.length)
    let best = 0, bn = 0, id = 0
    for (let s = 0; s < seen.length; s++) if (this.ok[s] && !seen[s]) {
      const q = [s]; seen[s] = ++id; let m = 0
      while (q.length) { const c = q.pop(); m++; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const e = this.step(c, a, b); if (e >= 0 && !seen[e]) { seen[e] = id; q.push(e) } } }
      if (m > bn) { bn = m; best = id }
    }
    for (let s = 0; s < seen.length; s++) if (seen[s] !== best) this.ok[s] = 0
  }
  X(i) { return this.ox + (i + 0.5) * S }
  Z(k) { return this.oz + (k + 0.5) * S }
  cx(c) { return this.X((c % this.n) % this.nx) }
  cz(c) { return this.Z(((c % this.n) / this.nx) | 0) }
  // ô kề bên bước sang được, có thể đổi lớp ở đầu cầu thang
  step(c, di, dk) {
    const b = c % this.n, i = (b % this.nx) + di, k = ((b / this.nx) | 0) + dk
    if (i < 0 || k < 0 || i >= this.nx || k >= this.nz) return -1
    const e = k * this.nx + i, h = this.ht[c], own = c - b
    if (this.ok[e + own] && Math.abs(this.ht[e + own] - h) < STEP) return di && this.sc[c] !== this.sc[e + own] ? -1 : e + own // không bước ngang qua hông cầu thang
    if (this.L > 1) { const o = own ? e : e + this.n; if (this.ok[o] && Math.abs(this.ht[o] - h) < STEP) return o }
    return -1
  }
  idx(x, z, y = 0) {
    const i = Math.floor((x - this.ox) / S), k = Math.floor((z - this.oz) / S)
    if (i < 0 || k < 0 || i >= this.nx || k >= this.nz) return -1
    const c = k * this.nx + i
    if (this.L < 2) return c
    const u = c + this.n, a = this.ok[c] ? Math.abs(this.ht[c] - y) : 99, b = this.ok[u] ? Math.abs(this.ht[u] - y) : 99
    return Math.min(a, b) > 2.2 ? -1 : b < a ? u : c
  }
  open(x, z, y = 0) { const c = this.idx(x, z, y); return c >= 0 && !!this.ok[c] }
  near(x, z, max = 3, y = 0) {
    let b = null, bd = max * max
    const r = Math.ceil(max / S), ci = Math.floor((x - this.ox) / S), ck = Math.floor((z - this.oz) / S)
    for (let k = Math.max(0, ck - r); k <= Math.min(this.nz - 1, ck + r); k++) for (let i = Math.max(0, ci - r); i <= Math.min(this.nx - 1, ci + r); i++) for (let l = 0; l < this.L; l++) {
      const c = k * this.nx + i + l * this.n
      if (!this.ok[c]) continue
      const dy = Math.abs(this.ht[c] - y); if (dy > 2.2) continue
      const d = (this.X(i) - x) ** 2 + (this.Z(k) - z) ** 2 + (this.L > 1 ? Math.max(0, dy - 1) ** 2 : 0)
      if (d < bd) { bd = d; b = [this.X(i), this.Z(k), this.ht[c]] }
    }
    return b
  }
  connected(zones) {
    return zones.every(z => {
      let n = 0
      const w = Math.floor(z.w / 2 - 1), d = Math.floor(z.d / 2 - 1)
      for (let a = -w; a <= w; a++) for (let b = -d; b <= d; b++) if (this.open(z.x + a, z.z + b, z.y || 0)) n++
      return n > (2 * w + 1) * (2 * d + 1) * 0.2
    })
  }
  // trả về các điểm [x, z, cao]
  path(ax, az, bx, bz, ay = 0, by = 0) {
    const A = this.near(ax, az, 2.5, ay), B = this.near(bx, bz, 2.5, by)
    if (!A || !B) return null
    const s = this.idx(...A), e = this.idx(...B), nx = this.nx, N = this.n
    const g = new Float32Array(this.ok.length).fill(1e9), from = new Int32Array(this.ok.length).fill(-1)
    const heap = [], push = (c, f) => { heap.push([f, c]); let i = heap.length - 1; while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p } }
    const pop = () => { const r = heap[0], l = heap.pop(); if (heap.length) { heap[0] = l; let i = 0; for (;;) { let m = i; const a = i * 2 + 1; if (a < heap.length && heap[a][0] < heap[m][0]) m = a; if (a + 1 < heap.length && heap[a + 1][0] < heap[m][0]) m = a + 1; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m } } return r[1] }
    const ei = (e % N) % nx, ek = ((e % N) / nx) | 0
    const H = c => { c %= N; const a = Math.abs((c % nx) - ei), b = Math.abs(((c / nx) | 0) - ek); return Math.max(a, b) + 0.414 * Math.min(a, b) }
    g[s] = 0; push(s, H(s))
    while (heap.length) {
      const c = pop()
      if (c === e) break
      const q = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(d => this.step(c, d[0], d[1]))
      for (let j = 0; j < 8; j++) {
        let n, w = 1
        if (j < 4) n = q[j]
        else { const a = j & 1, b = 2 + ((j >> 1) & 1); if (q[a] < 0 || q[b] < 0) continue; n = this.step(c, a ? -1 : 1, b === 2 ? 1 : -1); w = 1.414 }
        if (n < 0) continue
        const v = g[c] + w
        if (v < g[n] - 1e-4) { g[n] = v; from[n] = c; push(n, v + H(n)) }
      }
    }
    if (from[e] < 0 && s !== e) return null
    const pts = [[bx, bz, B[2]]]
    for (let c = e; c >= 0 && c !== s; c = from[c]) pts.push([this.cx(c), this.cz(c), this.ht[c]])
    pts.reverse()
    // rút gọn đường thẳng
    const out = [], cur = [ax, az, A[2]]
    let i = 0
    while (i < pts.length) {
      let j = i
      for (let q = Math.min(pts.length - 1, i + 14); q > i; q--) if (this.line(cur, pts[q])) { j = q; break }
      out.push(pts[j]); cur[0] = pts[j][0]; cur[1] = pts[j][1]; cur[2] = pts[j][2]; i = j + 1
    }
    return out
  }
  line(a, b) {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.ceil(L / 0.2)
    let c = this.idx(...a)
    if (c < 0 || !this.ok[c]) return false
    for (let i = 1; i <= n; i++) {
      const x = a[0] + ((b[0] - a[0]) * i) / n, z = a[1] + ((b[1] - a[1]) * i) / n, u = Math.floor((x - this.ox) / S), v = Math.floor((z - this.oz) / S), q = c % this.n, du = u - (q % this.nx), dv = v - ((q / this.nx) | 0)
      if (!du && !dv) continue
      if (du && dv && (this.step(c, du, 0) < 0 || this.step(c, 0, dv) < 0)) return false
      if ((c = this.step(c, du, dv)) < 0) return false
    }
    return Math.abs(this.ht[c] - b[2]) < STEP
  }
}
