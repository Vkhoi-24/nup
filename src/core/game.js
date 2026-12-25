// Luật chơi. Chỉ chạy trên máy chủ phòng, các máy khác nhận kết quả.
import { makeMap } from './map.js'
import { THEME_IDS, THEMES } from './themes/index.js'
import { PROPS, VARIANTS, bodyDims, formOf, formType, HUMAN } from './props.js'
import { clamp } from './rng.js'
import { BotBrain } from './bot.js'

export const RULES = {
  min: 4, max: 10, rounds: 4, hide: 25, hunt: 150, result: 15,
  swap: 45, decoys: 1, smokeR: 10.5, smokeT: 5, show: 2.5, dark: 15, warn: 3, fool: 25, wait: 20, count: 3, caughtStun: 3, shotGap: 0.55, tauntGap: 8,
  // bom khói rơi trên map: mấy quả một ván, chạy gần bao nhiêu thì nhặt được, mang tối đa mấy quả
  bombs: 2, bombR: 1.2, bombMax: 3,
  // giải cứu: đóng băng bao lâu, đứng cạnh bao lâu, bao gần; điểm cho người cứu và người được cứu
  ice: 15, save: 2, saveR: 2.2, safe: 3, saved: 40, back: 15, haste: 4, hasteX: 1.35,
  // nhặt sao: thưởng cho người nhặt là hồi một kỹ năng, một lúc không bị lộ bóng và chạy nhanh; cứ đủ một phần ba số sao thì cả đội được soi thợ săn
  starT: 28, starGap: 6, starR: 1.1, star: 20, hush: 15, eye: 8,
  // đạn có hạn: bắn hết băng thì tự thay băng mới, người trốn quanh đó giật mình và lộ bóng
  ammo: 6, reload: 4, startle: 13, startleGap: 18,
  speed: { human: 4.7, hunter: 5.2, prop: 4.2 }, jump: 6.4, gravity: 18, reach: 26
}
// Mồi giả hồi đúng bằng hạn đổi đồ bắt buộc của phòng. Phòng tắt luật đổi đồ thì lấy mức mặc định
export const decoyGap = set => set.swap || RULES.swap
// Đạn có hạn thì người trốn phải theo luật gắt hơn: đổi đồ sớm hơn, lộ bóng dày hơn (AMMO.show)
export const AMMO = { swap: 0.8, show: 0.95 }
export const swapGap = set => (set.ammo ? Math.round(set.swap * AMMO.swap) : set.swap)
const tier = (a, b) => Math.abs(a.y - b.y) < 2.2 // cùng tầng
export const huntersFor = n => (n >= 9 ? 3 : n >= 6 ? 2 : 1)
// Bù trừ theo cỡ phòng, chỉnh bằng mô phỏng để hai phe gần 50/50. Dương là giúp thợ săn (phòng 4-5 người chỉ có một thợ săn):
// dò nhanh và rộng hơn, khựng ngắn hơn, người trốn lộ bóng dày hơn. Âm là giúp người trốn, vì phòng đông thì số thợ săn tăng rất nhanh.
const AID = { 4: 0.85, 5: 1.1, 6: 0.25, 7: 0.42, 8: 0.35, 9: -0.05, 10: -0.2 }
export const aidFor = n => AID[clamp(n, 4, 10)]
export const tune = a => ({ show: 42 * (1 - 0.42 * a), showEnd: 17 - 4 * a, endgame: 30 + 20 * a, radarGap: Math.max(6, 20 - 11 * a), radarR: 10 + 2 * a, wrongStun: Math.max(0.6, 2 - 0.7 * a) })
// Chế độ chơi. aid cộng vào phần bù trừ theo cỡ phòng, chỉnh bằng mô phỏng (test/sim.mjs)
export const MODES = {
  classic: { name: 'Lây lan', say: 'Ai bị bắt thì thành thợ săn', aid: 0 },
  rescue: { name: 'Giải cứu', say: 'Bị bắn thì đóng băng 15 giây, đồng đội chạy tới cứu là được thưởng', aid: 0.45 },
  star: { name: 'Nhặt sao', say: 'Người trốn phải gom đủ sao mới thắng. Mỗi sao hồi một kỹ năng', aid: 0 }
}
// Số sao cần gom theo cỡ phòng, chỉnh bằng mô phỏng, tính theo thời gian săn 150 giây
const STARS = { 4: 12, 5: 13, 6: 12, 7: 13, 8: 15, 9: 13, 10: 14 }
export const starGoal = (n, hunt) => Math.max(4, Math.round((STARS[clamp(n, 4, 10)] * hunt) / RULES.hunt))
export const EVENTS = { dark: 'Cúp điện', swap: 'Tổng đổi đồ', roll: 'Điểm danh' }
const BOTS = ['Chị Kế Toán', 'Anh IT', 'Cô Lao Công', 'Em Thực Tập', 'Bác Bảo Vệ', 'Chị Nhân Sự', 'Anh Sale', 'Sếp Phó', 'Bạn Lễ Tân', 'Anh Kho']

// Chọn ngẫu nhiên một món khác có mặt trên map, ưu tiên món hợp với chỗ đang đứng (trên bàn hoặc dưới sàn)
export function swapForm(map, form, high) {
  const cur = form >= 0 ? formType(form) : -1, all = map.types.filter(t => t !== cur)
  const surf = high ? 'desk' : cur >= 0 && Math.random() < 0.75 ? PROPS[cur].surf : Math.random() < 0.65 ? 'floor' : 'desk'
  const a = all.filter(t => PROPS[t].surf === surf), l = a.length ? a : all
  return formOf(l[(Math.random() * l.length) | 0], (Math.random() * VARIANTS) | 0)
}

export class Game {
  constructor(emit) {
    this.emit = emit || (() => {})
    this.set = { mode: 'classic', ammo: false, rounds: RULES.rounds, fill: 6, hunt: RULES.hunt, swap: RULES.swap, skill: true, event: true, lv: 1, maps: [...THEME_IDS] }
    this.players = new Map()
    this.phase = 'lobby'; this.t = 0; this.round = 0; this.seed = 1; this.order = 0; this.rev = 0
    this.map = null; this.result = null; this.gone = new Map()
    this.th = 'office'; this.nx = null; this.bag = []; this.decoys = []; this.dn = 0; this.ev = null; this.dk = 0; this.setAid(0)
    this.mode = 'classic'; this.stars = []; this.sn = 0; this.got = 0; this.goal = 0; this.sg = 0 // sao đang nằm trên map: [số, x, z, số giây còn lại]
    this.ey = 0; this.bang = 0 // số giây người trốn còn soi thấy thợ săn; chờ tới lần giật mình kế tiếp
    this.bombs = []; this.bt = []; this.bn = 0; this.fogs = [] // bom khói đang nằm trên map: [số, x, z, y]; các mốc giờ sẽ rơi; đám khói đang bốc
    this.pz = null; this.al = [0, 0] // ván đang tạm dừng vì báo động; số lần báo động và người bấm gần nhất
  }
  setAid(a) { this.aid = +a.toFixed(2); this.k = tune(this.aid); if (this.set.ammo) { this.k.show *= AMMO.show; this.k.showEnd *= AMMO.show } }
  get list() { return [...this.players.values()] }
  count(role) { let n = 0; for (const p of this.players.values()) if (p.role === role) n++; return n }
  touch() { this.rev++ }

  add(id, name, bot) {
    if (this.players.has(id)) { const p = this.players.get(id); if (name) p.name = name; p.off = false; this.touch(); return p }
    if (!bot && this.players.size >= RULES.max) { const b = this.list.find(p => p.bot); if (!b) return null; this.remove(b.id, true) }
    const used = new Set(this.list.map(p => p.color))
    let color = 0; while (used.has(color)) color++
    const p = { id, n: this.order++, name, bot: !!bot, color: color % 10, role: 'hider', score: 0, rs: 0, hc: 0, got: 0, x: 0, y: 0, z: 0, yaw: 0, pitch: 0, form: -1, py: 0, fl: 0, stun: 0, cd: 0, tc: 0, nt: 0, alive: 0, sp: [0, 0], ch: [0, 0], sw: 0, blind: 0, rdc: 0, ice: 0, rp: 0, sv: 0, safe: 0, ft: 0, am: RULES.ammo, rl: 0, s: [0, 0, 0, 0, 0, 0, 0] }
    if (this.gone.has(id)) { Object.assign(p, this.gone.get(id)); this.gone.delete(id) } // rớt mạng rồi vào lại thì giữ điểm
    this.players.set(id, p)
    if (this.phase === 'hunt' || this.phase === 'hide') { // vào giữa chừng thì làm thợ săn
      p.role = 'hunter'; p.first = false; p.sp = this.map.hunterSpawn[p.n % 4]; this.spawn(p)
    }
    if (bot) p.brain = new BotBrain(p)
    this.touch()
    return p
  }
  remove(id, quiet) {
    const p = this.players.get(id)
    if (!p) return
    this.players.delete(id)
    if (!p.bot) this.gone.set(id, { score: p.score, hc: p.hc, s: p.s })
    this.touch()
    if (!quiet) this.emit({ e: 'left', name: p.name })
    if (this.phase === 'hide' || this.phase === 'hunt') {
      if (!this.count('hunter')) { const c = this.list.sort((a, b) => b.bot - a.bot)[0]; if (c) this.toHunter(c) }
      this.checkEnd()
    }
  }
  fillBots() {
    const want = clamp(this.set.fill, RULES.min, RULES.max)
    while (this.players.size > want) { const b = this.list.reverse().find(p => p.bot); if (!b) break; this.remove(b.id, true) }
    while (this.players.size < want) {
      const names = new Set(this.list.map(p => p.name))
      this.add('b' + Math.random().toString(36).slice(2, 8), BOTS.find(n => !names.has(n)) || 'Bot', true)
    }
  }
  start() {
    this.fillBots(); this.gone.clear()
    for (const p of this.list) { p.score = 0; p.hc = 0; p.s = [0, 0, 0, 0, 0, 0, 0] } // bắn nhầm, bắt được, trêu, lừa bằng mồi, số giây trốn được, cứu đồng đội, nhặt sao
    this.round = 0
    this.nextRound()
  }
  toLobby() { this.pz = null; this.phase = 'lobby'; this.t = 0; this.result = null; this.nx = null; this.bag = []; this.touch() }
  // Rút map từ túi xáo trộn, hết túi mới lặp lại
  draw() {
    const on = THEME_IDS.filter(t => this.set.maps.includes(t)), all = on.length ? on : ['office']
    this.bag = this.bag.filter(t => all.includes(t))
    if (!this.bag.length) { this.bag = [...all].sort(() => Math.random() - 0.5); if (this.bag.length > 1 && this.bag[this.bag.length - 1] === this.th) this.bag.unshift(this.bag.pop()) }
    return [this.bag.pop(), (Math.random() * 1e9) | 0]
  }

  nextRound() {
    this.fillBots()
    this.round++
    ;[this.th, this.seed] = this.nx || this.draw()
    this.nx = this.round < this.set.rounds ? this.draw() : null // báo trước để các máy dựng sẵn map kế tiếp
    this.map = makeMap(this.seed, this.th)
    this.result = null; this.decoys = []; this.dk = 0; this.stars = []; this.got = 0; this.sn = 0; this.sg = 0; this.ey = 0; this.bang = 0; this.bombs = []; this.fogs = []
    this.bt = this.set.skill ? Array.from({ length: RULES.bombs }, (_, i) => this.set.hunt * (0.9 - (i + 0.15 + Math.random() * 0.7) * (0.75 / RULES.bombs))) : [] // mỗi quả rơi ở một lúc khác nhau
    const ms = Object.keys(MODES), old = this.round > 1 ? this.mode : ''
    this.mode = this.set.mode === 'mix' ? (l => l[(Math.random() * l.length) | 0])(ms.filter(m => m !== old)) : MODES[this.set.mode] ? this.set.mode : 'classic'
    this.ev = this.set.event ? { k: ['dark', 'swap', 'roll'][(Math.random() * 3) | 0], at: this.set.hunt * (0.34 + Math.random() * 0.3), w: 0 } : null
    const all = this.list, k = huntersFor(all.length)
    this.setAid(aidFor(all.length) + (THEMES[this.th].aid || 0) + MODES[this.mode].aid)
    this.goal = this.mode === 'star' ? starGoal(all.length, this.set.hunt) : 0
    // ai ít làm thợ săn nhất thì tới lượt, ưu tiên người thật
    const pick = all.map(p => [p.hc + (p.bot ? 0.12 : 0) + Math.random() * 0.8, p]).sort((a, b) => a[0] - b[0]).slice(0, k).map(e => e[1])
    let h = 0, d = 0
    for (const p of all) {
      p.role = pick.includes(p) ? 'hunter' : 'hider'
      p.first = p.role === 'hunter'
      if (p.first) p.hc++
      p.sp = p.first ? this.map.hunterSpawn[h++ % 4] : this.map.hiderSpawn[d++ % 10]
      p.rs = 0; p.got = 0; p.stun = 0; p.cd = 0; p.tc = 0; p.alive = 0; p.caughtAt = 0
      p.nt = this.k.show * (0.5 + Math.random() * 0.8)
      p.ch = this.set.skill ? [1, 1] : [0, 0]; p.dcd = 0; p.sw = swapGap(this.set); p.blind = 0; p.rdc = 4; p.ice = 0; p.rp = 0; p.sv = 0; p.safe = 0; p.ft = 0; p.am = RULES.ammo; p.rl = 0
      this.spawn(p)
      if (p.brain) p.brain.reset(this)
    }
    this.phase = 'hide'; this.t = RULES.hide
    this.touch()
    this.emit({ e: 'round' })
  }
  spawn(p) { p.x = p.sp[0]; p.z = p.sp[1]; p.y = 0; p.form = -1; p.fl = 0; p.vy = 0; p.yaw = Math.atan2(-p.x, -p.z); p.pitch = 0 }

  // vị trí do từng máy tự gửi lên
  input(id, s) {
    const p = this.players.get(id)
    if (!p || p.bot) return
    p.seen = this.now
    const cv = s[9] ? 1 : 0; if (cv !== (p.cv || 0)) { p.cv = cv; if (this.pz) this.touch() } // máy này đang mở bảng tính hay không
    if (this.phase === 'lobby' || s[8] !== this.round) return
    if (p.role === 'ice') { p.yaw = s[3]; p.pitch = s[4]; return } // đóng băng thì chỉ nhìn quanh được
    if (p.role === 'hunter' && s[5] >= 0) return
    const f = p.form, free = this.canMorph(p)
    ;[p.x, p.y, p.z, p.yaw, p.pitch, p.form, p.py, p.fl] = s
    if (f === p.form) return
    if (p.role === 'hider' && !free) p.form = f // hết giờ trốn thì không nhận hình tự chọn
    else this.swapped(p)
  }
  // Hết giờ trốn là hết tự biến hình. Chỉ nhận đổi hình khi chưa có hình (vừa được cứu), khi luật bắt đổi, và chừa vài giây cho mạng chậm
  canMorph(p) { return this.phase !== 'hunt' || p.form < 0 || p.mg > 0 || (this.set.swap > 0 && p.sw < 3) }
  action(id, a) {
    const p = this.players.get(id)
    if (!p) return
    if (a.a === 'alarm') return this.alarm(p, a.i)
    if (this.pz) return
    if (a.a === 'shoot') this.shoot(p, a)
    else if (a.a === 'taunt') this.taunt(p, a.k)
    else if (a.a === 'decoy') this.decoy(p, a.s)
    else if (a.a === 'smoke') this.smoke(p, a.s)
    else if (a.a === 'radar') this.radar(p)
    else if (a.a === 'sos' && p.role === 'ice' && !(p.tc > 0)) { p.tc = 3; this.emit({ e: 'sos', n: p.n, x: p.x, y: p.y, z: p.z }) }
  }
  // ---- báo động ----
  // Một người bấm phím che màn hình thì mọi máy cùng hiện bảng tính. Ván phải dừng theo, nếu không phím này thành
  // cách che mắt thợ săn lúc sắp bị bắn, và ai tắt bảng tính trước sẽ được lợi.
  // i: mã của lần bấm. Máy khách gửi lại tới khi chủ phòng nhận, nên cùng một mã chỉ tính một lần
  alarm(p, i) {
    if (p.bot || (i && p.ai === i)) return
    p.ai = i; this.al = [this.al[0] + 1, p.n]
    if (this.phase !== 'lobby') { for (const q of this.players.values()) if (!q.bot) q.cv = 1; this.pz = { n: p.n, w: 0, c: RULES.count, t: 0 } }
    this.touch()
    this.emit({ e: 'alarm', k: this.al[0], n: p.n })
  }
  // Chơi tiếp khi mọi người đã tắt bảng tính, hoặc quá nửa đã quay lại và chờ đủ lâu. Trước khi chạy có đếm ngược
  paused(dt) {
    const z = this.pz, H = this.list.filter(p => !p.bot), open = H.filter(p => p.cv).length
    z.t += dt; z.w = open * 2 <= H.length ? z.w + dt : 0
    if (z.t > 0.5 && (!open || z.w >= RULES.wait)) z.c -= H.length > 1 ? dt : 9
    else z.c = RULES.count
    if (z.c <= 0) { this.pz = null; this.touch(); this.emit({ e: 'go' }) }
  }
  // ---- kỹ năng ----
  swapped(p) { // vừa đổi hình: bot thợ săn đang nhìn thấy thì sinh nghi
    p.sw = swapGap(this.set)
    if (this.phase === 'hunt' && p.role === 'hider') for (const b of this.players.values()) if (b.brain && b.role === 'hunter') b.brain.glimpse(this, p)
  }
  decoy(p, s) { // để lại một bản sao y hệt món đang giả
    if (this.phase !== 'hunt' && this.phase !== 'hide') return
    if (p.role !== 'hider' || !p.ch[0] || !s || !(s[4] >= 0)) return
    p.ch[0]--; p.dcd = decoyGap(this.set)
    while (this.decoys.filter(d => d[6] === p.n).length >= RULES.decoys) this.decoys.splice(this.decoys.findIndex(d => d[6] === p.n), 1) // đặt mồi mới thì mồi cũ biến mất, để map không đầy đồ giả
    const r = v => Math.round(v * 100) / 100
    this.decoys.push([++this.dn, r(s[0]), r(s[1]), r(s[2]), r(s[3]), s[4], p.n])
    this.touch()
  }
  inFog(h, x, y, z) { const d = Math.hypot(h.x - x, h.z - z); return Math.abs(h.y - y) < 2.4 && d < RULES.smokeR && (d < 2 || this.map.world.sees(h.x, h.y + 1.3, h.z, x, y + 0.5, z)) }
  // đám khói còn bốc thì thợ săn nào chạy vào cũng bị mù tới khi khói tan
  fogTick(dt) {
    for (const f of this.fogs) if ((f.t -= dt) > 0.3) for (const h of this.players.values()) if (h.role === 'hunter' && h.blind < f.t - 0.3 && this.inFog(h, f.x, f.y, f.z)) { h.blind = f.t; this.emit({ e: 'haze', n: h.n, t: +f.t.toFixed(1) }); this.touch() }
    this.fogs = this.fogs.filter(f => f.t > 0)
  }
  // ---- bom khói rơi trên map ----
  // Cả hai phe đều thấy chỗ bom rơi, nhưng chỉ người trốn nhặt được
  bombTick() {
    while (this.bt.length && this.t < this.bt[0]) { this.bt.shift(); const s = this.farSpot(this.bombs.map(b => [0, b[1], b[2], 0, b[3]])); if (s) { this.bombs.push([++this.bn, Math.round(s.nx * 100) / 100, Math.round(s.nz * 100) / 100, Math.round(s.ny * 100) / 100]); this.touch(); this.emit({ e: 'drop', x: s.nx, y: s.ny, z: s.nz }) } }
    for (const b of [...this.bombs]) {
      const p = this.list.find(o => o.role === 'hider' && o.ch[1] < RULES.bombMax && Math.hypot(o.x - b[1], o.z - b[2]) < RULES.bombR && Math.abs(o.y - b[3]) < 1.2); if (!p) continue
      this.bombs.splice(this.bombs.indexOf(b), 1); p.ch[1]++; this.touch(); this.emit({ e: 'bomb', n: p.n, x: b[1], y: b[3], z: b[2] })
    }
  }
  smoke(p, s) {
    if (this.phase !== 'hunt' || p.role !== 'hider' || !p.ch[1]) return
    p.ch[1]--
    const [x, y, z] = s || [p.x, p.y, p.z], hit = []
    for (const h of this.players.values()) if (h.role === 'hunter' && this.inFog(h, x, y, z)) { h.blind = RULES.smokeT; hit.push(h.n) }
    this.fogs.push({ x, y, z, t: RULES.smokeT })
    this.emit({ e: 'smoke', n: p.n, x, y, z, b: hit })
    this.touch()
  }
  radar(p) { // đếm người trốn quanh thợ săn, mồi giả cũng bị đếm
    if (!this.set.skill || this.phase !== 'hunt' || p.role !== 'hunter' || p.rdc > 0 || p.stun > 0) return
    p.rdc = this.k.radarGap
    const near = (x, y, z) => Math.abs(y - p.y) < 2.4 && Math.hypot(x - p.x, z - p.z) < this.k.radarR // chỉ dò tầng đang đứng
    const q = this.list.filter(o => o.role === 'hider' && near(o.x, o.y, o.z)), c = q.length + this.decoys.filter(d => near(d[1], d[2], d[3])).length
    this.emit({ e: 'radar', n: p.n, x: p.x, y: p.y, z: p.z, r: this.k.radarR, c, q: q.map(o => o.n) })
    if (p.brain) p.brain.heat = { x: p.x, y: p.y, z: p.z, c, t: 18 }
    this.touch()
  }
  shoot(p, a) {
    if (this.phase !== 'hunt' || p.role !== 'hunter' || p.stun > 0 || p.cd > 0) return
    if (this.set.ammo) { if (p.am < 1 || p.rl > 0) return; p.am-- }
    p.cd = RULES.shotGap - 0.12
    let res = 'miss', who
    if (a.hit && a.hit[0] === 'p') {
      const q = this.list.find(o => o.n === +a.hit.slice(1))
      if (q && q.role === 'hider' && !(q.safe > 0) && Math.hypot(q.x - a.end[0], q.z - a.end[2]) < 2.5) { res = 'hit'; who = q }
    } else if (a.hit && a.hit[0] === 'd') { // trúng mồi giả: tính như bắn nhầm, chủ mồi được thưởng
      const i = this.decoys.findIndex(d => d[0] === +a.hit.slice(1))
      if (i >= 0) { const o = this.list.find(q => q.n === this.decoys[i][6]); this.decoys.splice(i, 1); res = 'decoy'; p.stun = this.k.wrongStun; if (o && o !== p) { o.rs += RULES.fool; o.score += RULES.fool; o.s[3]++; who = o } }
    } else if (a.hit && a.hit[0] === 'o') { res = 'wrong'; p.stun = this.k.wrongStun; p.s[0]++ }
    this.emit({ e: 'shot', n: p.n, end: a.end, res, o: a.hit && a.hit[0] === 'o' ? +a.hit.slice(1) : undefined, q: who && who.n })
    if (res === 'hit') {
      p.rs += 60; p.score += 60; p.got++; p.s[1]++; p.am = RULES.ammo; p.rl = 0
      const ice = this.mode === 'rescue' && !who.sv // bị bắt lần hai thì thành thợ săn, để không ai phải đứng chờ mãi
      if (ice) this.toIce(who); else this.toHunter(who)
      this.emit({ e: 'caught', n: who.n, by: p.n, f: who.was, i: ice ? 1 : 0 })
      this.checkEnd()
    }
    if (this.set.ammo && p.am < 1 && this.phase === 'hunt') this.empty(p)
    this.touch()
  }
  // Hết băng đạn: tự thay băng mới. Tiếng thay băng làm người trốn quanh đó giật mình và lộ bóng, nên bắn hụt cả băng vẫn có manh mối
  empty(p) {
    p.rl = RULES.reload
    const l = this.bang > 0 ? [] : this.list.filter(o => o.role === 'hider' && tier(o, p) && Math.hypot(o.x - p.x, o.z - p.z) < RULES.startle)
    if (l.length) this.bang = RULES.startleGap
    this.emit({ e: 'reload', n: p.n, x: p.x, y: p.y, z: p.z, c: l.length, q: l.map(o => o.n) })
    for (const o of l) this.reveal(o)
  }
  // ---- chế độ Giải cứu ----
  toIce(p) {
    p.was = p.form; p.role = 'ice'; p.form = -1; p.fl = 0; p.ice = RULES.ice; p.rp = 0; p.sv++; p.tc = 0; p.ft = 0; p.ch = [0, 0]; p.dcd = 0; p.blind = 0; p.caughtAt = RULES.hunt - this.t
    this.touch()
  }
  thaw(p, by) {
    p.role = 'hider'; p.ice = 0; p.rp = 0; p.safe = RULES.safe; p.ft = RULES.haste; p.sw = swapGap(this.set); p.nt = this.k.show; p.ch = this.set.skill ? [1, 1] : [0, 0]; p.dcd = 0
    p.rs += RULES.back; p.score += RULES.back
    by.rs += RULES.saved; by.score += RULES.saved; by.s[5]++; by.ft = RULES.haste; by.nt = Math.max(by.nt, RULES.hush) // người cứu được điểm, hồi đủ kỹ năng, chạy nhanh và một lúc không bị lộ bóng
    if (this.set.skill) { by.ch = [1, Math.max(1, by.ch[1])]; by.dcd = 0 }
    if (p.brain) { p.brain.reset(this); p.brain.reform(this) }
    this.touch()
    this.emit({ e: 'thaw', n: p.n, by: by.n, x: p.x, y: p.y, z: p.z })
  }
  frozen(p, dt) {
    const by = this.list.find(o => o.role === 'hider' && Math.hypot(o.x - p.x, o.z - p.z) < RULES.saveR && Math.abs(o.y - p.y) < 1.6 && this.map.world.sees(o.x, o.y + 0.6, o.z, p.x, p.y + 1, p.z))
    p.rp = clamp(p.rp + (by ? dt : -dt * 0.5) / RULES.save, 0, 1)
    if (p.rp >= 1) return this.thaw(p, by)
    if (!by && (p.ice -= dt) <= 0) { const y = p.y; this.toHunter(p); p.y = y; this.emit({ e: 'melt', n: p.n }); this.checkEnd() }
  }
  // ---- chế độ Nhặt sao ----
  // chỗ thoáng để thả sao hoặc bom khói
  farSpot(others) {
    let best = null, bs = -1
    for (let i = 0; i < 16; i++) { // ưu tiên chỗ xa thợ săn và xa các sao khác
      const s = this.map.spots[(Math.random() * this.map.spots.length) | 0]; let d = 14 + Math.random() * 6
      for (const o of others) d = Math.min(d, Math.hypot(o[1] - s.nx, o[2] - s.nz, (o[4] - s.ny) * 2))
      for (const h of this.players.values()) if (h.role === 'hunter') d = Math.min(d, Math.hypot(h.x - s.nx, h.z - s.nz, (h.y - s.ny) * 2))
      for (const h of this.players.values()) if (h.role === 'hider' && Math.hypot(h.x - s.nx, h.z - s.nz) < 4 && Math.abs(h.y - s.ny) < 2) d *= 0.1 // không mọc ngay chỗ người trốn đang đứng, để ai cũng phải đi nhặt
      if (d > bs) { bs = d; best = s }
    }
    return best
  }
  addStar() {
    const best = this.farSpot(this.stars)
    if (best) this.stars.push([++this.sn, Math.round(best.nx * 100) / 100, Math.round(best.nz * 100) / 100, RULES.starT * (0.8 + Math.random() * 0.4), Math.round(best.ny * 100) / 100])
  }
  starTick(dt) {
    const want = this.list.length >= 8 ? 5 : this.list.length >= 6 ? 4 : 3
    if (!this.sn) while (this.stars.length < want) this.addStar() // đầu giờ săn rải một loạt, sau đó mọc dần để cả ván đều phải đi nhặt
    if (this.stars.length < want && (this.sg += dt) >= RULES.starGap) { this.sg = 0; this.addStar(); this.touch() }
    for (const s of [...this.stars]) {
      const p = this.list.find(o => o.role === 'hider' && Math.hypot(o.x - s[1], o.z - s[2]) < RULES.starR && Math.abs(o.y - s[4]) < 1.2)
      if (!p) { if ((s[3] -= dt) <= 0) { this.stars.splice(this.stars.indexOf(s), 1); this.touch() } continue } // lâu không ai nhặt thì dời chỗ, để thợ săn không rình mãi một sao
      this.stars.splice(this.stars.indexOf(s), 1); this.got++
      p.rs += RULES.star; p.score += RULES.star; p.s[6]++
      // thưởng riêng: hồi mồi giả hoặc bom khói, chạy nhanh, một lúc không bị lộ bóng
      let k = ''; if (this.set.skill) { if (!p.ch[0]) { p.ch[0] = 1; p.dcd = 0; k = 'decoy' } else if (!p.ch[1]) { p.ch[1] = 1; k = 'smoke' } }
      p.ft = RULES.haste; p.nt = Math.max(p.nt, RULES.hush)
      const part = Math.ceil(this.goal / 3), eye = this.got % part === 0 && this.got < this.goal // thưởng cả đội
      if (eye) this.ey = RULES.eye
      const ev = { e: 'star', n: p.n, x: s[1], y: s[4], z: s[2], c: this.got, k, ey: eye ? 1 : 0 }
      this.emit(ev); this.touch()
      for (const b of this.players.values()) if (b.brain && b.role === 'hunter') b.brain.hear(ev)
      if (this.got >= this.goal) return this.endRound('hider')
    }
  }
  toHunter(p) {
    p.was = p.form; p.ice = 0; p.rp = 0; p.ft = 0; p.am = RULES.ammo; p.rl = 0
    p.role = 'hunter'; p.form = -1; p.fl = 0; p.stun = RULES.caughtStun; p.ch = [0, 0]; p.dcd = 0; p.rdc = 8; p.blind = 0; p.caughtAt = RULES.hunt - this.t
    if (p.brain) p.brain.reset(this)
    this.touch()
  }
  // Lộ bóng: thợ săn nhìn thấy hình của người trốn xuyên qua tường trong RULES.show giây. Mồi giả lộ thay một nửa số lần
  reveal(p) {
    if (this.phase !== 'hunt' || p.role !== 'hider') return
    p.lt = this.t; const d = this.decoys.find(d => d[6] === p.n), fake = d && Math.random() < 0.5
    const ev = { e: 'show', n: p.n, d: fake ? d[0] : 0, x: fake ? d[1] : p.x, y: fake ? d[2] : p.y, z: fake ? d[3] : p.z }
    this.emit(ev)
    if (p.brain && !fake) p.brain.exposed()
    for (const b of this.players.values()) if (b.brain && b.role === 'hunter') b.brain.hear(ev)
  }
  taunt(p, k) { // người chơi tự bấm nút Trêu để lấy điểm
    if (this.phase !== 'hunt' || p.role !== 'hider' || p.tc > 0) return
    p.tc = RULES.tauntGap; p.rs += 10; p.score += 10; p.s[2]++
    const ev = { e: 'taunt', n: p.n, k: k == null ? (Math.random() * 6) | 0 : k, x: p.x, y: p.y, z: p.z }
    this.emit(ev)
    for (const b of this.players.values()) if (b.brain && b.role === 'hunter') b.brain.hear(ev)
  }
  event(k) {
    this.emit({ e: 'event', k })
    if (k === 'dark') this.dk = RULES.dark
    for (const p of this.list) if (p.role === 'hider') {
      if (k === 'roll') { this.reveal(p); p.nt = this.k.show * (0.8 + Math.random() * 0.4) }
      if (k === 'swap') { p.mg = 3; if (p.brain) p.brain.reform(this) }
    }
    this.touch()
  }
  awards() { // danh hiệu vui cuối trận
    const out = [], top = (i, title, min, say) => { const p = [...this.list].sort((a, b) => b.s[i] - a.s[i] || a.bot - b.bot)[0]; if (p && p.s[i] >= min) out.push([title, p.n, say(Math.round(p.s[i]))]) }
    top(4, 'Trùm núp', 20, v => `trốn được ${v} giây`); top(1, 'Mắt diều hâu', 1, v => `bắt được ${v} người`); top(3, 'Diễn viên xuất sắc', 1, v => `mồi giả lừa ${v} phát bắn`)
    top(0, 'Kẻ phá hoại tài sản', 3, v => `bắn nhầm ${v} món đồ thật`); top(2, 'Liều ăn nhiều', 2, v => `trêu thợ săn ${v} lần`)
    top(5, 'Biệt đội giải cứu', 1, v => `cứu được ${v} đồng đội`); top(6, 'Vua nhặt sao', 2, v => `nhặt được ${v} sao`)
    return out
  }
  checkEnd() {
    if ((this.phase === 'hunt' || this.phase === 'hide') && !this.count('hider')) this.endRound()
  }
  endRound(win) {
    const alive = this.list.filter(p => p.role === 'hider')
    if (!win) win = alive.length && this.mode !== 'star' ? 'hider' : 'hunter' // nhặt sao: hết giờ mà chưa đủ sao thì thợ săn thắng
    if (win === 'hider') for (const p of alive) { p.rs += 50; p.score += 50 }
    else for (const p of this.list) if (p.first) { p.rs += 50; p.score += 50 }
    this.stars = []; this.bombs = []; this.fogs = []
    this.result = { win, alive: alive.map(p => p.n), left: Math.max(0, Math.round(this.t)) }
    this.dk = 0
    this.phase = this.round >= this.set.rounds ? 'final' : 'result'
    if (this.phase === 'final') this.result.aw = this.awards()
    this.t = this.phase === 'final' ? 60 : RULES.result
    this.touch()
    this.emit({ e: 'end' })
  }
  tick(dt) {
    this.now = (this.now || 0) + dt
    if (this.phase === 'lobby') return
    if (this.pz) return this.paused(dt)
    this.t -= dt
    if (this.ey > 0) this.ey -= dt
    if (this.bang > 0) this.bang -= dt
    if (this.phase === 'hide' || this.phase === 'hunt') {
      if (!this.map) this.map = makeMap(this.seed, this.th)
      const hs = this.list.filter(p => p.role === 'hunter')
      for (const p of this.players.values()) {
        if (p.stun > 0) p.stun -= dt
        if (p.cd > 0) p.cd -= dt
        if (p.tc > 0) p.tc -= dt
        if (p.rdc > 0) p.rdc -= dt
        if (p.dcd > 0 && (p.dcd -= dt) <= 0) { p.dcd = 0; if (p.role === 'hider' && this.set.skill) { p.ch[0] = 1; this.touch() } }
        if (p.blind > 0) p.blind -= dt
        if (p.safe > 0) p.safe -= dt
        if (p.mg > 0) p.mg -= dt
        if (p.ft > 0) p.ft -= dt
        if (p.rl > 0 && (p.rl -= dt) <= 0) { p.rl = 0; p.am = RULES.ammo; this.touch() }
        if (p.brain) p.brain.tick(dt, this)
        if (this.phase === 'hunt' && p.role === 'hider') {
          const near = hs.some(h => Math.hypot(h.x - p.x, h.z - p.z) < 5 && Math.abs(h.y - p.y) < 2.5)
          const g = dt * (near ? 2 : 1)
          p.rs += g; p.score += g; p.s[4] += dt
          if (this.set.swap && (p.sw -= dt) <= 0 && p.brain) p.brain.reform(this)
          p.nt -= dt
          if (this.t < this.k.endgame && p.nt > this.k.showEnd) p.nt = Math.max(this.k.showEnd * (0.3 + Math.random() * 0.7), 8 - (p.lt - this.t || 99)) // vừa lộ xong thì được yên ít nhất 8 giây
          if (p.nt <= 0) { p.nt = (this.t < this.k.endgame ? this.k.showEnd : this.k.show) * (0.8 + Math.random() * 0.4); this.reveal(p) }
        }
      }
    }
    if (this.phase === 'hunt') { this.bombTick(); this.fogTick(dt); if (this.mode === 'rescue') { for (const p of this.list) if (p.role === 'ice') this.frozen(p, dt) } else if (this.mode === 'star') this.starTick(dt) }
    if (this.dk > 0 && (this.dk -= dt) <= 0) { this.dk = 0; this.touch() }
    if (this.phase === 'hunt' && this.ev && this.t < this.ev.at) {
      if (!this.ev.w) { this.ev.w = 1; this.emit({ e: 'warn', k: this.ev.k }) }
      else if (this.t < this.ev.at - RULES.warn) { const k = this.ev.k; this.ev = null; this.event(k) }
    }
    if (this.t > 0) return
    if (this.phase === 'hide') { this.phase = 'hunt'; this.t = this.set.hunt; for (const p of this.list) { p.mg = 3; p.sw = swapGap(this.set); if (p.brain && p.role === 'hider' && p.form < 0) p.brain.reform(this) } this.touch(); this.emit({ e: 'hunt' }) }
    else if (this.phase === 'hunt') { this.t = 0; this.endRound() }
    else if (this.phase === 'result') this.nextRound()
    else if (this.phase === 'final') this.toLobby()
  }

  // gói nhỏ gửi liên tục và gói đầy đủ gửi khi có thay đổi
  fast() {
    const r = v => Math.round(v * 100) / 100
    return [this.round, r(this.t), this.list.map(p => [p.n, r(p.x), r(p.y), r(p.z), r(p.yaw), r(p.pitch), p.form, r(p.py), p.fl | (p.stun > 0 ? 8 : 0), ...(p.rp > 0 ? [r(p.rp)] : [])]), Math.round((this.now || 0) * 1000), this.pz ? [this.pz.n, r(this.pz.c), r(this.pz.w)] : 0]
  }
  full() {
    return {
      ph: this.phase, md: this.mode, sr: this.stars.map(s => [s[0], s[1], s[2], Math.round(s[3]), s[4]]), bm: this.bombs, bt: this.bt, ey: +Math.max(0, this.ey).toFixed(1), sc: [this.got, this.goal], t: this.t, rd: this.round, seed: this.seed, th: this.th, nx: this.nx, dc: this.decoys, dk: +this.dk.toFixed(1), ev: this.ev, pz: this.pz, al: this.al, aid: this.aid, set: this.set, res: this.result, ord: this.order, rev: this.rev,
      pl: this.list.map(p => ({ id: p.id, n: p.n, name: p.name, bot: p.bot, color: p.color, role: p.role, first: p.first, score: Math.round(p.score), rs: Math.round(p.rs), hc: p.hc, got: p.got, sp: p.sp, cv: p.cv || 0, st: p.stun > 0 ? +p.stun.toFixed(1) : 0, form: p.form, ch: p.ch, bl: p.blind > 0 ? +p.blind.toFixed(1) : 0, rdc: Math.max(0, Math.round(p.rdc)), dcd: +Math.max(0, p.dcd || 0).toFixed(1), s: p.s.map(Math.round), sv: p.sv, am: p.am, ...(p.rl > 0 ? { rl: +p.rl.toFixed(1) } : {}), ...(p.ft > 0 ? { ft: +p.ft.toFixed(1) } : {}), ...(p.role === 'ice' ? { ice: +p.ice.toFixed(1), rp: +p.rp.toFixed(2) } : {}) }))
    }
  }
  // Tiếp quản phòng khi chủ phòng cũ thoát
  static restore(full, states, emit) {
    const g = new Game(emit)
    Object.assign(g, { phase: full.ph, mode: full.md || 'classic', stars: (full.sr || []).map(s => [s[0], s[1], s[2], s[3], s[4] || 0]), bombs: full.bm || [], bt: full.bt || [], bn: (full.bm || []).reduce((m, b) => Math.max(m, b[0]), 9), ey: full.ey || 0, got: (full.sc || [0])[0], goal: (full.sc || [0, 0])[1], t: full.t, round: full.rd, seed: full.seed, set: full.set, result: full.res, order: full.ord, rev: full.rev + 1000, th: full.th, nx: full.nx, decoys: full.dc || [], dk: full.dk || 0, ev: full.ev, pz: full.pz || null, al: full.al || [0, 0] })
    g.setAid(full.aid || 0)
    g.sn = g.stars.reduce((m, s) => Math.max(m, s[0]), 0)
    g.dn = g.decoys.reduce((m, d) => Math.max(m, d[0]), 0)
    if (g.phase !== 'lobby') g.map = makeMap(g.seed, g.th)
    for (const o of full.pl) {
      const s = states.get(o.n)
      const p = { ...o, x: o.sp[0], y: 0, z: o.sp[1], yaw: 0, pitch: 0, py: 0, fl: 0, stun: o.st, cd: 0, tc: 0, nt: g.k.show * (0.3 + Math.random() * 0.7), vy: 0, sw: o.bot ? swapGap(g.set) * (0.5 + Math.random() * 0.5) : 0, mg: 5, blind: o.bl || 0, dcd: o.dcd || 0, ice: o.ice || 0, rp: o.rp || 0, safe: 0, ft: o.ft || 0, rl: o.rl || 0 }
      if (s) Object.assign(p, { x: s.x, y: s.y, z: s.z, yaw: s.yaw, pitch: s.pitch, form: s.form, py: s.py, fl: s.fl & 7 })
      if (p.bot) { p.brain = new BotBrain(p); if (g.map) p.brain.reset(g, true) }
      g.players.set(p.id, p)
    }
    return g
  }
}

export function newBody(form) { const d = bodyDims(form); return { x: 0, y: 0, z: 0, vy: 0, r: d.r, h: d.h, ground: true } }
export const eyeOf = p => (p.form < 0 ? 1.32 : Math.min(1.3, PROPS[formType(p.form)].h * 0.8))
export { HUMAN }
