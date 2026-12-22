// Điều khiển: bàn phím + chuột trên laptop, cần ảo + vuốt trên điện thoại.
export class Input {
  constructor(canvas, pad, on) {
    Object.assign(this, { canvas, pad, on, keys: new Set(), mx: 0, mz: 0, dx: 0, dy: 0, jump: false, live: false, locked: false, touch: matchMedia('(pointer: coarse)').matches, noLock: false })
    addEventListener('keydown', e => {
      if (e.code === 'Backquote') { e.preventDefault(); if (!e.repeat) on.boss(); return }
      if (on.bossOn()) return
      if (e.target instanceof HTMLInputElement) return
      if (!this.live) return
      if (['Space', 'Tab', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault()
      if (e.repeat) return
      this.keys.add(e.code)
      if (e.code === 'Space') this.jump = true
      if (e.code === 'KeyT') on.taunt()
      if (e.code === 'KeyE') on.act()
      if (e.code === 'KeyF') on.skill(0)
      if (e.code === 'KeyG') on.skill(1)
      if (e.code === 'KeyQ') on.turn(1)
      if (e.code === 'KeyR') on.turn(-1)
    })
    addEventListener('keyup', e => this.keys.delete(e.code))
    addEventListener('blur', () => this.keys.clear())
    document.addEventListener('pointerlockchange', () => { this.locked = document.pointerLockElement === canvas; on.lock(this.locked) })
    document.addEventListener('pointerlockerror', () => { this.noLock = true; on.lock(false) })
    canvas.addEventListener('mousedown', e => {
      if (this.touch || !this.live) return
      if (!this.locked && !this.noLock) { this.lock(); return }
      if (this.noLock) { this.drag = { x: e.clientX, y: e.clientY, m: 0 }; return }
      if (e.button === 0) on.act()
      if (e.button === 2) on.skill(0)
    })
    addEventListener('mousemove', e => {
      if (this.locked) { if (Math.abs(e.movementX) < 400) { this.dx += e.movementX; this.dy += e.movementY } }
      else if (this.drag) { const x = e.clientX - this.drag.x, y = e.clientY - this.drag.y; this.drag.x = e.clientX; this.drag.y = e.clientY; this.drag.m += Math.abs(x) + Math.abs(y); this.dx += x * 1.6; this.dy += y * 1.6 }
    })
    addEventListener('mouseup', () => { if (this.drag && this.drag.m < 5) on.act(); this.drag = null })
    canvas.addEventListener('wheel', e => { if (this.live) on.turn(e.deltaY > 0 ? -1 : 1) }, { passive: true })
    canvas.addEventListener('contextmenu', e => e.preventDefault())
    this.touches()
  }
  // xin chế độ chuột không gia tốc trước, máy nào không có thì dùng chế độ thường
  lock(raw = !this.noRaw) { try { const p = this.canvas.requestPointerLock(raw ? { unadjustedMovement: true } : undefined); if (p && p.catch) p.catch(e => { if (raw && e && e.name === 'NotSupportedError') { this.noRaw = true; return this.lock(false) } if (!document.pointerLockElement) { this.fails = (this.fails || 0) + 1; if (this.fails > 1) { this.noLock = true; this.on.lock(false) } } }) } catch { this.noLock = true } }
  unlock() { if (document.pointerLockElement) document.exitPointerLock() }
  touches() {
    const c = this.canvas, stick = this.pad.querySelector('.stick'), nub = stick.firstElementChild
    let move = null, look = null
    const R = 46
    c.addEventListener('touchstart', e => {
      this.setTouch()
      if (e.touches.length >= 3) { e.preventDefault(); this.on.boss(); return }
      if (!this.live) return
      e.preventDefault()
      for (const t of e.changedTouches) {
        if (t.clientX < innerWidth * 0.45 && !move) { move = { id: t.identifier, x: t.clientX, y: t.clientY }; stick.style.left = t.clientX + 'px'; stick.style.top = t.clientY + 'px'; stick.classList.add('on') }
        else if (!look) look = { id: t.identifier, x: t.clientX, y: t.clientY }
      }
    }, { passive: false })
    c.addEventListener('touchmove', e => {
      if (!this.live) return
      e.preventDefault()
      for (const t of e.changedTouches) {
        if (move && t.identifier === move.id) {
          let x = t.clientX - move.x, y = t.clientY - move.y; const L = Math.hypot(x, y)
          if (L > R) { x *= R / L; y *= R / L }
          nub.style.transform = `translate(${x}px,${y}px)`
          this.mx = Math.abs(x) < 7 ? 0 : x / R; this.mz = Math.abs(y) < 7 ? 0 : -y / R
        } else if (look && t.identifier === look.id) { this.dx += (t.clientX - look.x) * 2.3; this.dy += (t.clientY - look.y) * 2.0; look.x = t.clientX; look.y = t.clientY }
      }
    }, { passive: false })
    const end = e => { for (const t of e.changedTouches) { if (move && t.identifier === move.id) { move = null; this.mx = this.mz = 0; nub.style.transform = ''; stick.classList.remove('on') } if (look && t.identifier === look.id) look = null } }
    c.addEventListener('touchend', end); c.addEventListener('touchcancel', end)
    this.pad.querySelectorAll('button').forEach(b => b.addEventListener('touchstart', e => { e.preventDefault(); e.stopPropagation(); this.setTouch(); const k = b.dataset.k; if (k === 'jump') this.jump = true; else if (k === 'act') this.on.act(); else if (k === 'turn') this.on.turn(1); else if (k === 'taunt') this.on.taunt(); else if (k === 's0') this.on.skill(0); else if (k === 's1') this.on.skill(1) }, { passive: false }))
  }
  setTouch() { if (!this.touch) { this.touch = true; this.on.lock(false) } document.body.classList.add('touch') }
  read() {
    const k = this.keys, h = (a, b) => (k.has(a) || k.has(b) ? 1 : 0)
    let x = h('KeyD', 'ArrowRight') - h('KeyA', 'ArrowLeft') + this.mx, z = h('KeyW', 'ArrowUp') - h('KeyS', 'ArrowDown') + this.mz
    const L = Math.hypot(x, z); if (L > 1) { x /= L; z /= L }
    const r = { x, z, dx: this.dx, dy: this.dy, jump: this.jump || k.has('Space') }
    this.dx = this.dy = 0; this.jump = false
    return r
  }
  reset() { this.keys.clear(); this.dx = this.dy = 0; this.jump = false }
}
