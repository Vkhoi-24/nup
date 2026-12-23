// Luật chơi. Chỉ chạy trên máy chủ phòng, các máy khác nhận kết quả.
import { makeMap } from './map.js'
import { THEME_IDS, THEMES } from './themes/index.js'
import { PROPS, VARIANTS, bodyDims, formOf, formType, HUMAN } from './props.js'
import { clamp } from './rng.js'
import { BotBrain } from './bot.js'

export const RULES = {
  min: 4, max: 10, rounds: 4, hide: 25, hunt: 150, result: 15,
  swap: 45, decoys: 1, smokeR: 7, smokeT: 2.6, dark: 15, warn: 3, fool: 25, wait: 20, count: 3, caughtStun: 3, shotGap: 0.55, tauntGap: 8,
  speed: { human: 4.7, hunter: 5.2, prop: 4.2 }, jump: 6.4, gravity: 18, reach: 26
}
// Mồi giả hồi đúng bằng hạn đổi đồ bắt buộc của phòng. Phòng tắt luật đổi đồ thì lấy mức mặc định
export const decoyGap = set => set.swap || RULES.swap
export const huntersFor = n => (n >= 9 ? 3 : n >= 6 ? 2 : 1)
// Bù trừ theo cỡ phòng, chỉnh bằng mô phỏng để hai phe gần 50/50. Dương là giúp thợ săn (phòng 4-5 người chỉ có một thợ săn):
// dò nhanh và rộng hơn, khựng ngắn hơn, người trốn kêu dày hơn. Âm là giúp người trốn, vì phòng đông thì số thợ săn tăng rất nhanh.
const AID = { 4: 0.85, 5: 1, 6: 0.12, 7: 0.25, 8: 0.3, 9: -0.25, 10: -0.25 }
export const aidFor = n => AID[clamp(n, 4, 10)]
export const tune = a => ({ taunt: 28 * (1 - 0.42 * a), tauntEnd: 11 - 3 * a, endgame: 30 + 20 * a, radarGap: 20 - 11 * a, radarR: 10 + 2 * a, wrongStun: 2 - 0.7 * a })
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
    this.set = { rounds: RULES.rounds, fill: 6, hunt: RULES.hunt, swap: RULES.swap, skill: true, event: true, alarm: true, lv: 1, maps: [...THEME_IDS] }
    this.players = new Map()
    this.phase = 'lobby'; this.t = 0; this.round = 0; this.seed = 1; this.order = 0; this.rev = 0
    this.map = null; this.result = null; this.gone = new Map()
    this.th = 'office'; this.nx = null; this.bag = []; this.decoys = []; this.dn = 0; this.ev = null; this.dk = 0; this.setAid(0)
    this.pz = null; this.al = [0, 0] // ván đang tạm dừng vì báo động; số lần báo động và người bấm gần nhất
  }
  setAid(a) { this.aid = +a.toFixed(2); this.k = tune(this.aid) }
  get list() { return [...this.players.values()] }
  count(role) { let n = 0; for (const p of this.players.values()) if (p.role === role) n++; return n }
  touch() { this.rev++ }

  add(id, name, bot) {
    if (this.players.has(id)) { const p = this.players.get(id); if (name) p.name = name; p.off = false; this.touch(); return p }
    if (!bot && this.players.size >= RULES.max) { const b = this.list.find(p => p.bot); if (!b) return null; this.remove(b.id, true) }
    const used = new Set(this.list.map(p => p.color))
    let color = 0; while (used.has(color)) color++
    const p = { id, n: this.order++, name, bot: !!bot, color: color % 10, role: 'hider', score: 0, rs: 0, hc: 0, got: 0, x: 0, y: 0, z: 0, yaw: 0, pitch: 0, form: -1, py: 0, fl: 0, stun: 0, cd: 0, tc: 0, nt: 0, alive: 0, sp: [0, 0], ch: [0, 0], sw: 0, blind: 0, rdc: 0, s: [0, 0, 0, 0, 0] }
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
    for (const p of this.list) { p.score = 0; p.hc = 0; p.s = [0, 0, 0, 0, 0] } // bắn nhầm, bắt được, trêu, lừa bằng mồi, số giây trốn được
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
    this.result = null; this.decoys = []; this.dk = 0
    this.ev = this.set.event ? { k: ['dark', 'swap', 'roll'][(Math.random() * 3) | 0], at: this.set.hunt * (0.34 + Math.random() * 0.3), w: 0 } : null
    const all = this.list, k = huntersFor(all.length)
    this.setAid(aidFor(all.length) + (THEMES[this.th].aid || 0))
    // ai ít làm thợ săn nhất thì tới lượt, ưu tiên người thật
    const pick = all.map(p => [p.hc + (p.bot ? 0.12 : 0) + Math.random() * 0.8, p]).sort((a, b) => a[0] - b[0]).slice(0, k).map(e => e[1])
    let h = 0, d = 0
    for (const p of all) {
      p.role = pick.includes(p) ? 'hunter' : 'hider'
      p.first = p.role === 'hunter'
      if (p.first) p.hc++
      p.sp = p.first ? this.map.hunterSpawn[h++ % 4] : this.map.hiderSpawn[d++ % 10]
      p.rs = 0; p.got = 0; p.stun = 0; p.cd = 0; p.tc = 0; p.alive = 0; p.caughtAt = 0
      p.nt = this.k.taunt * (0.6 + Math.random() * 0.8)
      p.ch = this.set.skill ? [1, 1] : [0, 0]; p.dcd = 0; p.sw = this.set.swap; p.blind = 0; p.rdc = 4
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
    if (p.role === 'hunter' && s[5] >= 0) return
    const f = p.form
    ;[p.x, p.y, p.z, p.yaw, p.pitch, p.form, p.py, p.fl] = s
    if (f !== p.form) this.swapped(p)
  }
  action(id, a) {
    const p = this.players.get(id)
    if (!p) return
    if (a.a === 'alarm') return this.alarm(p)
    if (this.pz) return
    if (a.a === 'shoot') this.shoot(p, a)
    else if (a.a === 'taunt') this.taunt(p, true, a.k)
    else if (a.a === 'decoy') this.decoy(p, a.s)
    else if (a.a === 'smoke') this.smoke(p, a.s)
    else if (a.a === 'radar') this.radar(p)
  }
  // ---- báo động ----
  // Một người bấm phím che màn hình thì mọi máy cùng hiện bảng tính. Ván phải dừng theo, nếu không phím này thành
  // cách che mắt thợ săn lúc sắp bị bắn, và ai tắt bảng tính trước sẽ được lợi.
  alarm(p) {
    if (!this.set.alarm || p.bot || (this.now || 0) - (p.al ?? -9) < 2) return
    p.al = this.now || 0; this.al = [this.al[0] + 1, p.n]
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
    p.sw = this.set.swap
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
  smoke(p, s) {
    if (this.phase !== 'hunt' || p.role !== 'hider' || !p.ch[1]) return
    p.ch[1]--
    const [x, y, z] = s || [p.x, p.y, p.z], hit = []
    for (const h of this.players.values()) if (h.role === 'hunter' && Math.hypot(h.x - x, h.z - z) < RULES.smokeR && (Math.hypot(h.x - x, h.z - z) < 2 || this.map.world.sees(h.x, h.y + 1.3, h.z, x, y + 0.5, z))) { h.blind = RULES.smokeT; hit.push(h.n) }
    this.emit({ e: 'smoke', n: p.n, x, y, z, b: hit })
    this.touch()
  }
  radar(p) { // đếm người trốn quanh thợ săn, mồi giả cũng bị đếm
    if (!this.set.skill || this.phase !== 'hunt' || p.role !== 'hunter' || p.rdc > 0 || p.stun > 0) return
    p.rdc = this.k.radarGap
    const near = (x, z) => Math.hypot(x - p.x, z - p.z) < this.k.radarR
    const q = this.list.filter(o => o.role === 'hider' && near(o.x, o.z)), c = q.length + this.decoys.filter(d => near(d[1], d[3])).length
    this.emit({ e: 'radar', n: p.n, x: p.x, y: p.y, z: p.z, r: this.k.radarR, c, q: q.map(o => o.n) })
    if (p.brain) p.brain.heat = { x: p.x, z: p.z, c, t: 18 }
    this.touch()
  }
  shoot(p, a) {
    if (this.phase !== 'hunt' || p.role !== 'hunter' || p.stun > 0 || p.cd > 0) return
    p.cd = RULES.shotGap - 0.12
    let res = 'miss', who
    if (a.hit && a.hit[0] === 'p') {
      const q = this.list.find(o => o.n === +a.hit.slice(1))
      if (q && q.role === 'hider' && Math.hypot(q.x - a.end[0], q.z - a.end[2]) < 2.5) { res = 'hit'; who = q }
    } else if (a.hit && a.hit[0] === 'd') { // trúng mồi giả: tính như bắn nhầm, chủ mồi được thưởng
      const i = this.decoys.findIndex(d => d[0] === +a.hit.slice(1))
      if (i >= 0) { const o = this.list.find(q => q.n === this.decoys[i][6]); this.decoys.splice(i, 1); res = 'decoy'; p.stun = this.k.wrongStun; if (o && o !== p) { o.rs += RULES.fool; o.score += RULES.fool; o.s[3]++; who = o } }
    } else if (a.hit && a.hit[0] === 'o') { res = 'wrong'; p.stun = this.k.wrongStun; p.s[0]++ }
    this.emit({ e: 'shot', n: p.n, end: a.end, res, o: a.hit && a.hit[0] === 'o' ? +a.hit.slice(1) : undefined, q: who && who.n })
    if (res === 'hit') {
      p.rs += 60; p.score += 60; p.got++; p.s[1]++
      this.toHunter(who)
      this.emit({ e: 'caught', n: who.n, by: p.n, f: who.was })
      this.checkEnd()
    }
    this.touch()
  }
  toHunter(p) {
    p.was = p.form
    p.role = 'hunter'; p.form = -1; p.fl = 0; p.stun = RULES.caughtStun; p.ch = [0, 0]; p.dcd = 0; p.rdc = 8; p.blind = 0; p.caughtAt = RULES.hunt - this.t
    if (p.brain) p.brain.reset(this)
    this.touch()
  }
  taunt(p, own, k) {
    if (this.phase !== 'hunt' || p.role !== 'hider') return
    if (own) { if (p.tc > 0) return; p.tc = RULES.tauntGap; p.rs += 10; p.score += 10; p.s[2]++ }
    const d = !own && this.decoys.find(d => d[6] === p.n), fake = d && Math.random() < 0.5 // mồi giả kêu thay một nửa số lần
    const ev = { e: 'taunt', n: p.n, k: k == null ? (Math.random() * 6) | 0 : k, x: fake ? d[1] : p.x, y: fake ? d[2] : p.y, z: fake ? d[3] : p.z, own: own ? 1 : 0, d: fake ? 1 : 0 }
    this.emit(ev)
    for (const b of this.players.values()) if (b.brain && b.role === 'hunter') b.brain.hear(ev)
  }
  event(k) {
    this.emit({ e: 'event', k })
    if (k === 'dark') this.dk = RULES.dark
    for (const p of this.list) if (p.role === 'hider') {
      if (k === 'roll') { this.taunt(p, false); p.nt = this.k.taunt * (0.8 + Math.random() * 0.4) }
      if (k === 'swap' && p.brain) p.brain.reform(this)
    }
    this.touch()
  }
  awards() { // danh hiệu vui cuối trận
    const out = [], top = (i, title, min, say) => { const p = [...this.list].sort((a, b) => b.s[i] - a.s[i] || a.bot - b.bot)[0]; if (p && p.s[i] >= min) out.push([title, p.n, say(Math.round(p.s[i]))]) }
    top(4, 'Trùm núp', 20, v => `trốn được ${v} giây`); top(1, 'Mắt diều hâu', 1, v => `bắt được ${v} người`); top(3, 'Diễn viên xuất sắc', 1, v => `mồi giả lừa ${v} phát bắn`)
    top(0, 'Kẻ phá hoại tài sản', 3, v => `bắn nhầm ${v} món đồ thật`); top(2, 'Liều ăn nhiều', 2, v => `trêu thợ săn ${v} lần`)
    return out
  }
  checkEnd() {
    if ((this.phase === 'hunt' || this.phase === 'hide') && !this.count('hider')) this.endRound()
  }
  endRound() {
    const alive = this.list.filter(p => p.role === 'hider')
    for (const p of alive) { p.rs += 50; p.score += 50 }
    if (!alive.length) for (const p of this.list) if (p.first) { p.rs += 50; p.score += 50 }
    this.result = { win: alive.length ? 'hider' : 'hunter', alive: alive.map(p => p.n), left: Math.max(0, Math.round(this.t)) }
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
        if (p.brain) p.brain.tick(dt, this)
        if (this.phase === 'hunt' && p.role === 'hider') {
          const near = hs.some(h => Math.hypot(h.x - p.x, h.z - p.z) < 5 && Math.abs(h.y - p.y) < 2.5)
          const g = dt * (near ? 2 : 1)
          p.rs += g; p.score += g; p.s[4] += dt
          if (this.set.swap && (p.sw -= dt) <= 0 && p.brain) p.brain.reform(this)
          p.nt -= dt
          if (this.t < this.k.endgame && p.nt > this.k.tauntEnd) p.nt = this.k.tauntEnd * (0.3 + Math.random() * 0.7)
          if (p.nt <= 0) { p.nt = (this.t < this.k.endgame ? this.k.tauntEnd : this.k.taunt) * (0.9 + Math.random() * 0.2); this.taunt(p, false) }
        }
      }
    }
    if (this.dk > 0 && (this.dk -= dt) <= 0) { this.dk = 0; this.touch() }
    if (this.phase === 'hunt' && this.ev && this.t < this.ev.at) {
      if (!this.ev.w) { this.ev.w = 1; this.emit({ e: 'warn', k: this.ev.k }) }
      else if (this.t < this.ev.at - RULES.warn) { const k = this.ev.k; this.ev = null; this.event(k) }
    }
    if (this.t > 0) return
    if (this.phase === 'hide') { this.phase = 'hunt'; this.t = this.set.hunt; for (const p of this.list) { p.sw = this.set.swap; if (p.brain && p.role === 'hider' && p.form < 0) p.brain.reform(this) } this.touch(); this.emit({ e: 'hunt' }) }
    else if (this.phase === 'hunt') { this.t = 0; this.endRound() }
    else if (this.phase === 'result') this.nextRound()
    else if (this.phase === 'final') this.toLobby()
  }

  // gói nhỏ gửi liên tục và gói đầy đủ gửi khi có thay đổi
  fast() {
    const r = v => Math.round(v * 100) / 100
    return [this.round, r(this.t), this.list.map(p => [p.n, r(p.x), r(p.y), r(p.z), r(p.yaw), r(p.pitch), p.form, r(p.py), p.fl | (p.stun > 0 ? 8 : 0)]), Math.round((this.now || 0) * 1000), this.pz ? [this.pz.n, r(this.pz.c), r(this.pz.w)] : 0]
  }
  full() {
    return {
      ph: this.phase, t: this.t, rd: this.round, seed: this.seed, th: this.th, nx: this.nx, dc: this.decoys, dk: +this.dk.toFixed(1), ev: this.ev, pz: this.pz, al: this.al, aid: this.aid, set: this.set, res: this.result, ord: this.order, rev: this.rev,
      pl: this.list.map(p => ({ id: p.id, n: p.n, name: p.name, bot: p.bot, color: p.color, role: p.role, first: p.first, score: Math.round(p.score), rs: Math.round(p.rs), hc: p.hc, got: p.got, sp: p.sp, cv: p.cv || 0, st: p.stun > 0 ? +p.stun.toFixed(1) : 0, form: p.form, ch: p.ch, bl: p.blind > 0 ? +p.blind.toFixed(1) : 0, rdc: Math.max(0, Math.round(p.rdc)), dcd: +Math.max(0, p.dcd || 0).toFixed(1), s: p.s.map(Math.round) }))
    }
  }
  // Tiếp quản phòng khi chủ phòng cũ thoát
  static restore(full, states, emit) {
    const g = new Game(emit)
    Object.assign(g, { phase: full.ph, t: full.t, round: full.rd, seed: full.seed, set: full.set, result: full.res, order: full.ord, rev: full.rev + 1000, th: full.th, nx: full.nx, decoys: full.dc || [], dk: full.dk || 0, ev: full.ev, pz: full.pz || null, al: full.al || [0, 0] })
    g.setAid(full.aid || 0)
    g.dn = g.decoys.reduce((m, d) => Math.max(m, d[0]), 0)
    if (g.phase !== 'lobby') g.map = makeMap(g.seed, g.th)
    for (const o of full.pl) {
      const s = states.get(o.n)
      const p = { ...o, x: o.sp[0], y: 0, z: o.sp[1], yaw: 0, pitch: 0, py: 0, fl: 0, stun: o.st, cd: 0, tc: 0, nt: g.k.taunt * Math.random(), vy: 0, sw: g.set.swap * (0.5 + Math.random() * 0.5), blind: o.bl || 0, dcd: o.dcd || 0 }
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
