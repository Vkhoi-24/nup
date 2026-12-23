// Khung hình của game. Trên điện thoại đang chơi mà màn hình vẫn dọc (máy khóa xoay, hoặc iPhone không cho web khóa ngang)
// thì xoay cả trang 90 độ: người chơi chỉ việc cầm ngang máy. Mọi tọa độ chạm phải đi qua pt() để khớp với khung đã xoay.
export const scr = { w: innerWidth, h: innerHeight, rot: false }
export function fit(want) {
  const W = innerWidth, H = innerHeight, rot = !!want && H > W, b = document.body
  Object.assign(scr, { rot, w: rot ? H : W, h: rot ? W : H })
  b.classList.toggle('rot', rot)
  b.style.setProperty('--rw', H + 'px'); b.style.setProperty('--rh', W + 'px')
}
export const pt = t => (scr.rot ? [t.clientY, innerWidth - t.clientX] : [t.clientX, t.clientY])
// Android cho phép web chiếm toàn màn hình rồi khóa ngang thật. Phải gọi ngay trong cú chạm của người chơi
const android = /Android/i.test(navigator.userAgent)
let mine = false
export async function lockWide() {
  if (!android || !(screen.orientation && screen.orientation.lock)) return
  try { if (!document.fullscreenElement) { await document.documentElement.requestFullscreen({ navigationUI: 'hide' }); mine = true } } catch {}
  try { await screen.orientation.lock('landscape') } catch {}
}
export function freeWide() {
  if (!android) return
  try { screen.orientation.unlock() } catch {}
  if (mine && document.fullscreenElement) document.exitFullscreen().catch(() => {})
  mine = false
}
