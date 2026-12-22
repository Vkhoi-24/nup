// Bộ sinh số ngẫu nhiên theo seed: mọi máy cùng seed thì ra cùng một map.
export function rng(seed) {
  let a = (seed >>> 0) || 1
  const f = () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  f.range = (lo, hi) => lo + (hi - lo) * f()
  f.int = n => Math.floor(f() * n)
  f.pick = arr => arr[Math.floor(f() * arr.length)]
  f.chance = p => f() < p
  f.shuffle = arr => {
    const b = arr.slice()
    for (let i = b.length - 1; i > 0; i--) {
      const j = Math.floor(f() * (i + 1))
      ;[b[i], b[j]] = [b[j], b[i]]
    }
    return b
  }
  return f
}
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v)
export const lerp = (a, b, t) => a + (b - a) * t
export const wrapPi = a => {
  a = (a + Math.PI) % (Math.PI * 2)
  return a < 0 ? a + Math.PI : a - Math.PI
}
export const lerpAngle = (a, b, t) => a + wrapPi(b - a) * t
