import { scr, pt } from './screen.js'
// Điều khiển: bàn phím + chuột trên laptop, cần ảo + vuốt trên điện thoại.
// Chuột có hai trạng thái. Bị trình duyệt giữ (locked): xoay không giới hạn. Đang thả ra (bấm Esc, chuyển cửa sổ rồi quay lại):
// vẫn xoay chỉ bằng cách rê chuột, đưa sát mép thì xoay tiếp, và game tự giữ lại chuột ở lần bấm chuột hoặc bấm phím kế tiếp.
// Con trỏ luôn ẩn khi đang chơi. Muốn bấm nút thì nhấn Esc: menu tạm nghỉ mở ra cùng con trỏ.
// vài bàn phím đặt phím này ở vị trí khác, nên nhận cả theo ký tự
export const isAlarm = e => e.code === 'Backquote' || e.key === '`' || e.key === '~'
export class Input {
  constructor(canvas, pad, on) {
    Object.assign(this, { canvas, pad, on, keys: new Set(), mx: 0, mz: 0, dx: 0, dy: 0, jump: false, live: false, locked: false, touch: matchMedia('(pointer: coarse)').matches, noLock: false, fails: 0, cur: null, at: performance.now() })
    addEventListener('keydown', e => {
      if (isAlarm(e)) { e.preventDefault(); if (!e.repeat) on.boss(); return } // chỉ bật: hoảng quá bấm hai lần cũng không bị tắt
      if (on.bossOn()) { if (e.code === 'Escape') { e.preventDefault(); if (!e.repeat) on.bossOff() } return }
      if (e.target instanceof HTMLInputElement) return
      if (!this.live) return
      if (on.paused()) { if (!['Escape', 'KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyE', 'KeyF', 'KeyG'].includes(e.code) || e.repeat) return; on.resume(); if (e.code === 'Escape') return }
      else if (!on.playing()) { if (e.code === 'Escape' && !e.repeat) on.resume(); return }
      else if (e.code === 'Escape') { if (!e.repeat) on.esc(); return }
      if (['Space', 'Tab', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault()
      if (e.repeat) return
      if (!e.ctrlKey && !e.altKey && !e.metaKey) this.grab()
      this.keys.add(e.code)
      if (e.code === 'Space') this.jump = true
      if (e.code === 'KeyT') on.taunt()
      if (e.code === 'KeyE') on.hold()
      if (e.code === 'KeyF') on.skill(0)
      if (e.code === 'KeyG') on.skill(1)
      if (e.code === 'KeyQ') on.turn(1)
      if (e.code === 'KeyR') on.turn(-1)
      if (e.code === 'KeyM') on.map()
      if (e.code === 'KeyN') on.mute()
    })
    addEventListener('keyup', e => this.keys.delete(e.code))
    addEventListener('blur', () => { this.keys.clear(); this.cur = null })
    addEventListener('focus', () => { this.fresh = true })
    document.addEventListener('mouseleave', () => (this.cur = null))
    document.addEventListener('pointerlockchange', () => {
      this.locked = document.pointerLockElement === canvas
      if (this.locked) { this.fails = 0; this.noLock = false; this.cur = null } else {
        this.fresh = true
        // tự mất chuột mà trang vẫn đang được chọn nghĩa là người chơi vừa nhấn Esc; còn chuyển cửa sổ thì không mở menu
        if (!this.script) setTimeout(() => { if (!this.locked && document.hasFocus() && this.free()) on.esc() }, 140)
      }
      this.script = false
      on.lock(this.locked)
    })
    document.addEventListener('pointerlockerror', () => this.failed())
    canvas.addEventListener('mousedown', e => {
      if (this.touch || !this.live) return
      if (!this.locked) { const first = this.fresh && !this.noLock; this.fresh = false; this.grab(); if (first) return } // cú bấm đầu tiên khi quay lại chỉ để vào game, không bắn hay biến hình nhầm
      if (e.button === 0) on.act()
      if (e.button === 2) on.skill(0)
    })
    addEventListener('mousemove', e => {
      if (!this.locked && !this.free()) { this.cur = null; return }
      if (!e.movementX && !e.movementY) return
      this.curAt = performance.now()
      if (Math.abs(e.movementX) < 400 && Math.abs(e.movementY) < 400 && (this.locked || this.cur)) { this.dx += e.movementX; this.dy += e.movementY }
      if (!this.locked) this.cur = e.target === canvas ? [(e.clientX / scr.w) * 2 - 1, (e.clientY / scr.h) * 2 - 1] : null
    })
    canvas.addEventListener('wheel', e => { if (this.live) on.turn(e.deltaY > 0 ? -1 : 1) }, { passive: true })
    canvas.addEventListener('contextmenu', e => e.preventDefault())
    this.touches()
  }
  free() { return this.live && !this.touch && this.on.playing() }
  // chuột đang thả thì tự giữ lại, dùng cho mọi cú bấm chuột và bấm phím
  grab() { if (!this.locked && this.free()) { this.tries = 0; this.lock() } }
  // xin chế độ chuột không gia tốc trước, máy nào không có thì dùng chế độ thường
  lock(raw = !this.noRaw) {
    if (this.touch || !this.canvas.requestPointerLock) { this.noLock = true; return }
    try { const p = this.canvas.requestPointerLock(raw ? { unadjustedMovement: true } : undefined); if (p && p.catch) p.catch(e => { if (raw && e && e.name === 'NotSupportedError') { this.noRaw = true; this.lock(false) } else this.failed() }) } catch { this.failed() }
  }
  // Vừa bấm Esc xong thì trình duyệt cấm giữ chuột khoảng một giây, nên thử lại vài lần thay vì bỏ cuộc
  failed() {
    const now = performance.now(); if (this.locked || now - (this.failAt || -1e9) < 60) return
    this.failAt = now; if (++this.fails > 14) this.noLock = true
    clearTimeout(this.again); if ((this.tries = (this.tries || 0) + 1) < 8) this.again = setTimeout(() => { if (!this.locked && this.free() && (!navigator.userActivation || navigator.userActivation.isActive)) this.lock() }, 320)
    this.on.lock(false)
  }
  unlock() { clearTimeout(this.again); this.tries = 99; if (document.pointerLockElement) { this.script = true; document.exitPointerLock() } }
  touches() {
    const c = this.canvas, stick = this.pad.querySelector('.stick'), nub = stick.firstElementChild
    let move = null, look = null
    const R = 46
    c.addEventListener('touchstart', e => {
      this.setTouch()
      const now = performance.now(); if (e.targetTouches.length === e.changedTouches.length) this.t0 = now
      if (e.targetTouches.length >= 3 && now - this.t0 < 350) { e.preventDefault(); this.on.boss(); return } // ba ngón đặt xuống cùng lúc, để vừa đi vừa ngắm vừa bấm nút không bị báo động nhầm
      if (!this.live) return
      e.preventDefault()
      for (const t of e.changedTouches) {
        const [X, Y] = pt(t)
        if (X < scr.w * 0.45 && !move) { move = { id: t.identifier, x: X, y: Y }; stick.style.left = X + 'px'; stick.style.top = Y + 'px'; stick.classList.add('on') }
        else if (!look) look = { id: t.identifier, x: X, y: Y }
      }
    }, { passive: false })
    const drag = e => {
      if (!this.live) return
      e.preventDefault()
      for (const t of e.changedTouches) {
        const [X, Y] = pt(t)
        if (move && t.identifier === move.id) {
          let x = X - move.x, y = Y - move.y; const L = Math.hypot(x, y)
          if (L > R) { x *= R / L; y *= R / L }
          nub.style.transform = `translate(${x}px,${y}px)`
          this.mx = Math.abs(x) < 7 ? 0 : x / R; this.mz = Math.abs(y) < 7 ? 0 : -y / R
        } else if (look && t.identifier === look.id) { this.dx += (X - look.x) * 2.3; this.dy += (Y - look.y) * 2.0; look.x = X; look.y = Y }
      }
    }
    c.addEventListener('touchmove', drag, { passive: false })
    const end = e => { for (const t of e.changedTouches) { if (move && t.identifier === move.id) { move = null; this.mx = this.mz = 0; nub.style.transform = ''; stick.classList.remove('on') } if (look && t.identifier === look.id) look = null } }
    this.pad.parentElement.addEventListener('touchend', () => { if (this.live) this.on.tap() }); c.addEventListener('touchend', () => { if (this.live) this.on.tap() })
    c.addEventListener('touchend', end); c.addEventListener('touchcancel', end)
    // ngón tay đặt trên nút rồi kéo thì vẫn xoay máy quay, vì màn hình ngang nhỏ nên nút chiếm nhiều chỗ
    this.pad.addEventListener('touchmove', drag, { passive: false }); this.pad.addEventListener('touchend', end); this.pad.addEventListener('touchcancel', end)
    this.pad.querySelectorAll('button').forEach(b => b.addEventListener('touchstart', e => { e.preventDefault(); e.stopPropagation(); this.setTouch(); b.classList.add('hit'); setTimeout(() => b.classList.remove('hit'), 160); const t = e.changedTouches[0]; if (!look) { const [X, Y] = pt(t); look = { id: t.identifier, x: X, y: Y } } const k = b.dataset.k; if (k === 'jump') this.jump = true; else if (k === 'act') this.on.act(); else if (k === 'turn') this.on.turn(1); else if (k === 'taunt') this.on.taunt(); else if (k === 'hold') this.on.hold(); else if (k === 's0') this.on.skill(0); else if (k === 's1') this.on.skill(1) }, { passive: false }))
  }
  setTouch() { if (!this.touch) { this.touch = true; this.on.lock(false); this.on.turned() } document.body.classList.add('touch') }
  read() {
    const k = this.keys, h = (a, b) => (k.has(a) || k.has(b) ? 1 : 0)
    let x = h('KeyD', 'ArrowRight') - h('KeyA', 'ArrowLeft') + this.mx, z = h('KeyW', 'ArrowUp') - h('KeyS', 'ArrowDown') + this.mz
    const L = Math.hypot(x, z); if (L > 1) { x /= L; z /= L }
    const now = performance.now(), dt = Math.min(0.05, (now - this.at) / 1000); this.at = now
    if (this.cur && !this.locked && (this.noLock || now - this.curAt < 600)) for (const [i, k, v] of [[0, 'dx', 1250], [1, 'dy', 600]]) { const e = Math.abs(this.cur[i]) - 0.8; if (e > 0) this[k] += Math.sign(this.cur[i]) * Math.min(1, e / 0.18) * v * dt } // con trỏ sát mép thì xoay tiếp, nhưng chỉ khi tay còn đang rê: con trỏ đã ẩn mà cam tự quay thì người chơi không hiểu vì sao
    const r = { x, z, dx: this.dx, dy: this.dy, jump: this.jump || k.has('Space') }
    this.dx = this.dy = 0; this.jump = false
    return r
  }
  reset() { this.keys.clear(); this.dx = this.dy = 0; this.jump = false }
}
