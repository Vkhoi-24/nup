// Âm thanh tổng hợp bằng WebAudio, không cần file nhạc.
let ctx, master, vol = 0.55, muted = false, boss = false
export function initAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return }
  try { ctx = new (window.AudioContext || window.webkitAudioContext)(); master = ctx.createGain(); master.connect(ctx.destination); apply(); if (want) ambient(want) } catch {}
}
const apply = () => { if (master) master.gain.setTargetAtTime(muted || boss ? 0 : vol, ctx.currentTime, 0.01) }
export const setMuted = m => { muted = m; apply() }
export const setBoss = b => { boss = b; if (master && b) { master.gain.cancelScheduledValues(0); master.gain.value = 0 } apply() }
export const isMuted = () => muted
export const setVolume = v => { vol = v * 0.8; apply() }
export function listener(x, y, z, fx, fz) {
  if (!ctx) return
  const l = ctx.listener
  if (l.positionX) { l.positionX.value = x; l.positionY.value = y; l.positionZ.value = z; l.forwardX.value = fx; l.forwardY.value = 0; l.forwardZ.value = fz; l.upX.value = 0; l.upY.value = 1; l.upZ.value = 0 } else { l.setPosition(x, y, z); l.setOrientation(fx, 0, fz, 0, 1, 0) }
}
function out(pos, g = 1) {
  const n = ctx.createGain(); n.gain.value = g
  if (pos) { const p = ctx.createPanner(); p.panningModel = 'HRTF'; p.distanceModel = 'exponential'; p.refDistance = 2.4; p.rolloffFactor = 1.15; if (p.positionX) { p.positionX.value = pos[0]; p.positionY.value = pos[1]; p.positionZ.value = pos[2] } else p.setPosition(...pos); n.connect(p); p.connect(master) } else n.connect(master)
  return n
}
function tone(o, t, type, f, dur, g, lp) {
  const s = ctx.createOscillator(), a = ctx.createGain()
  s.type = type; f.forEach(([dt, hz], i) => (i ? s.frequency.exponentialRampToValueAtTime(hz, t + dt) : s.frequency.setValueAtTime(hz, t)))
  a.gain.setValueAtTime(0.0001, t); a.gain.exponentialRampToValueAtTime(g, t + 0.012); a.gain.setValueAtTime(g, t + dur * 0.6); a.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  let n = s; if (lp) { const b = ctx.createBiquadFilter(); b.type = lp[0]; b.frequency.value = lp[1]; b.Q.value = lp[2] || 1; s.connect(b); n = b }
  n.connect(a); a.connect(o); s.start(t); s.stop(t + dur + 0.02)
}
let nb
function noise(o, t, dur, g, f, q = 1, type = 'bandpass') {
  if (!nb) { nb = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1 }
  const s = ctx.createBufferSource(), b = ctx.createBiquadFilter(), a = ctx.createGain()
  s.buffer = nb; b.type = type; b.frequency.value = f; b.Q.value = q
  a.gain.setValueAtTime(g, t); a.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  s.connect(b); b.connect(a); a.connect(o); s.start(t, Math.random() * 0.5, dur + 0.02)
}
const S = {
  poof: (o, t) => { noise(o, t, 0.28, 0.5, 900, 0.7); tone(o, t, 'sine', [[0, 300], [0.16, 760]], 0.18, 0.22) },
  scan: (o, t) => { tone(o, t, 'square', [[0, 1900], [0.05, 1850]], 0.07, 0.13); noise(o, t, 0.05, 0.12, 4000) },
  wrong: (o, t) => { tone(o, t, 'sawtooth', [[0, 170], [0.3, 120]], 0.34, 0.24, ['lowpass', 900]); tone(o, t, 'square', [[0, 113], [0.3, 82]], 0.34, 0.12) },
  hit: (o, t) => { [523, 659, 784, 1047].forEach((f, i) => tone(o, t + i * 0.06, 'triangle', [[0, f], [0.1, f]], 0.16, 0.26)); noise(o, t, 0.12, 0.3, 1600) },
  step: (o, t) => noise(o, t, 0.07, 0.13, 260 + Math.random() * 120, 1.2, 'lowpass'),
  jump: (o, t) => tone(o, t, 'sine', [[0, 260], [0.12, 480]], 0.13, 0.14),
  tick: (o, t) => tone(o, t, 'square', [[0, 1100], [0.03, 1000]], 0.045, 0.08),
  go: (o, t) => { [392, 392, 587].forEach((f, i) => tone(o, t + i * 0.13, 'square', [[0, f], [0.1, f]], i === 2 ? 0.34 : 0.1, 0.13, ['lowpass', 2400])) },
  win: (o, t) => [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(o, t + i * 0.11, 'triangle', [[0, f], [0.1, f]], 0.2, 0.22)),
  lose: (o, t) => [440, 392, 349, 262].forEach((f, i) => tone(o, t + i * 0.16, 'triangle', [[0, f], [0.1, f * 0.98]], 0.24, 0.22)),
  caught: (o, t) => tone(o, t, 'sawtooth', [[0, 620], [0.45, 110]], 0.5, 0.22, ['lowpass', 1500]),
  smoke: (o, t) => { noise(o, t, 0.9, 0.7, 520, 0.5, 'lowpass'); tone(o, t, 'sine', [[0, 150], [0.2, 60]], 0.24, 0.4) },
  radar: (o, t) => { for (let i = 0; i < 2; i++) tone(o, t + i * 0.22, 'sine', [[0, 880 + i * 220], [0.18, 860 + i * 220]], 0.3, 0.2) },
  warn: (o, t) => { for (let i = 0; i < 3; i++) tone(o, t + i * 0.2, 'triangle', [[0, 740], [0.1, 740]], 0.13, 0.2) },
  power: (o, t) => { tone(o, t, 'sawtooth', [[0, 420], [0.9, 38]], 0.95, 0.26, ['lowpass', 900]); noise(o, t, 0.08, 0.4, 2400) },
  beat: (o, t) => { tone(o, t, 'sine', [[0, 78], [0.09, 46]], 0.13, 0.75); tone(o, t + 0.17, 'sine', [[0, 68], [0.09, 40]], 0.13, 0.5) },
  lock: (o, t) => { tone(o, t, 'square', [[0, 520], [0.03, 480]], 0.04, 0.1); tone(o, t + 0.07, 'square', [[0, 780], [0.03, 760]], 0.05, 0.1) },
  pop: (o, t) => tone(o, t, 'triangle', [[0, 880], [0.07, 1320]], 0.12, 0.16),
  ice: (o, t) => { [1760, 1320, 988].forEach((f, i) => tone(o, t + i * 0.07, 'triangle', [[0, f], [0.12, f * 0.94]], 0.22, 0.2)); noise(o, t, 0.3, 0.2, 5200) },
  thaw: (o, t) => [660, 880, 1175].forEach((f, i) => tone(o, t + i * 0.08, 'triangle', [[0, f], [0.1, f]], 0.2, 0.24)),
  sos: (o, t) => { for (let i = 0; i < 2; i++) [784, 1175].forEach((f, j) => tone(o, t + i * 0.3 + j * 0.12, 'square', [[0, f], [0.1, f]], 0.12, 0.13, ['lowpass', 2600])) },
  reload: (o, t) => { noise(o, t, 0.06, 0.4, 2600); tone(o, t + 0.02, 'square', [[0, 300], [0.05, 180]], 0.07, 0.16); noise(o, t + 0.42, 0.07, 0.45, 1800); tone(o, t + 0.45, 'square', [[0, 220], [0.05, 420]], 0.08, 0.16) },
  star: (o, t) => [988, 1319].forEach((f, i) => tone(o, t + i * 0.07, 'square', [[0, f], [0.1, f]], i ? 0.26 : 0.08, 0.1, ['lowpass', 3200])),
  show: (o, t) => { tone(o, t, 'sine', [[0, 1320], [0.14, 1760]], 0.18, 0.16); tone(o, t + 0.13, 'sine', [[0, 1760], [0.2, 1700]], 0.26, 0.12) }, // bóng người trốn vừa hiện
  seen: (o, t) => { for (let i = 0; i < 2; i++) tone(o, t + i * 0.16, 'triangle', [[0, 520], [0.1, 390]], 0.13, 0.24) }, // mình vừa bị lộ
  drop: (o, t) => { tone(o, t, 'sine', [[0, 420], [0.16, 130]], 0.18, 0.3); noise(o, t + 0.12, 0.22, 0.3, 700, 0.8, 'lowpass') },
  ui: (o, t) => tone(o, t, 'triangle', [[0, 660], [0.05, 880]], 0.07, 0.1)
}
const TAUNT = [
  (o, t) => { tone(o, t, 'sine', [[0, 1100], [0.18, 1900]], 0.2, 0.5); tone(o, t + 0.26, 'sine', [[0, 1900], [0.3, 950]], 0.34, 0.5) }, // huýt sáo
  (o, t) => { for (let i = 0; i < 2; i++) tone(o, t + i * 0.2, 'sawtooth', [[0, 330], [0.05, 420], [0.15, 260]], 0.16, 0.6, ['bandpass', 1100, 3]) }, // vịt
  (o, t) => tone(o, t, 'sawtooth', [[0, 480], [0.18, 860], [0.55, 430]], 0.58, 0.5, ['bandpass', 1300, 2.4]), // mèo
  (o, t) => { tone(o, t, 'sine', [[0, 180], [0.09, 520], [0.2, 260], [0.32, 430], [0.46, 300]], 0.5, 0.6) }, // lò xo
  (o, t) => { for (const f of [1568, 2093, 3136]) tone(o, t, 'sine', [[0, f], [0.5, f]], 0.6, 0.26) }, // chuông quầy
  (o, t) => { for (let i = 0; i < 3; i++) tone(o, t + i * 0.13, 'square', [[0, 700 + i * 130], [0.08, 740 + i * 130]], 0.1, 0.3, ['lowpass', 2200]) } // còi đồ chơi
]
export function play(name, pos, g) { if (!ctx || boss || muted) return; try { S[name](out(pos, g), ctx.currentTime + 0.005) } catch {} }
export function playTaunt(k, pos) { if (!ctx || boss || muted) return; try { TAUNT[k % TAUNT.length](out(pos, 1.5), ctx.currentTime + 0.005) } catch {} }

// ---- tiếng nền rất nhỏ theo từng map ----
let amb, want = ''
export function ambient(th) {
  want = th
  if (amb) { const a = amb; amb = null; try { a.g.gain.setTargetAtTime(0, ctx.currentTime, 0.3); clearInterval(a.i); setTimeout(() => a.s.stop(), 1500) } catch {} }
  if (!th || !ctx) return
  try {
    if (!nb) noise(out(null, 0), ctx.currentTime, 0.02, 0.0001, 400)
    const g = ctx.createGain(), f = ctx.createBiquadFilter(), s = ctx.createBufferSource(), l = ctx.createOscillator(), lg = ctx.createGain()
    const [type, hz, lv, rate, dep] = { beach: ['lowpass', 620, 0.05, 0.11, 0.035], tet: ['bandpass', 520, 0.05, 0.3, 0.012], cafe: ['bandpass', 420, 0.03, 0.23, 0.008], mart: ['lowpass', 210, 0.05, 0.05, 0.004], depot: ['lowpass', 130, 0.09, 0.07, 0.02], school: ['lowpass', 180, 0.035, 0.09, 0.006], home: ['lowpass', 150, 0.03, 0.06, 0.004] }[th] || ['lowpass', 170, 0.045, 0.05, 0.004]
    s.buffer = nb; s.loop = true; f.type = type; f.frequency.value = hz; f.Q.value = 0.6; g.gain.value = 0; g.gain.setTargetAtTime(lv, ctx.currentTime, 1.2); l.frequency.value = rate; lg.gain.value = dep; l.connect(lg); lg.connect(g.gain)
    s.connect(f); f.connect(g); g.connect(master); s.start(); l.start()
    const bird = { beach: 1, home: 1, cafe: 1 }[th], cricket = th === 'tet'
    amb = { g, s, i: setInterval(() => { if (boss || muted || document.hidden) return; const t = ctx.currentTime + 0.02, o = out([Math.random() * 30 - 15, 4, Math.random() * 30 - 15], 0.35); if (bird) for (let i = 0; i < 3; i++) tone(o, t + i * 0.12, 'sine', [[0, 2300 + Math.random() * 900], [0.07, 3100]], 0.08, 0.1); else if (cricket) for (let i = 0; i < 6; i++) tone(o, t + i * 0.055, 'sine', [[0, 4300], [0.03, 4300]], 0.035, 0.05) }, 4200) }
  } catch {}
}
