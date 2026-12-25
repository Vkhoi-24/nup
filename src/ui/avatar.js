// Ảnh đại diện. Mỗi máy giữ ảnh của mình và gửi thẳng cho người cùng phòng khi được hỏi, không đi kèm trạng thái phòng để gói dữ liệu vẫn nhẹ.
export const FACES = ['🐱', '🐶', '🦊', '🐼', '🐸', '🐵', '🐯', '🐰', '🐧', '🦉', '🐙', '👻']
export const MAXPIC = 9000 // ký tự, khoảng 6,5 KB
const PIC = /^data:image\/(webp|jpeg);base64,[A-Za-z0-9+/]+={0,2}$/
// Dữ liệu đến từ máy khác nên chỉ nhận đúng hai dạng: 'e' + số thứ tự hình có sẵn, hoặc ảnh webp/jpeg nhỏ. Mọi thứ khác coi như không có ảnh
export const okFace = d => (typeof d !== 'string' ? '' : /^e\d{1,2}$/.test(d) && FACES[+d.slice(1)] ? d : d.length <= MAXPIC && PIC.test(d) ? d : '')
const all = new Map() // id người chơi → { d, img }
export const known = id => all.has(id)
export const faceOf = id => { const f = all.get(id); return f ? f.d : '' }
export function setFace(id, d) {
  d = okFace(d); const o = all.get(id); if (o && o.d === d) return false
  const f = { d }; if (d[0] === 'd') { f.img = new Image(); f.img.src = d }
  all.delete(id); all.set(id, f); if (all.size > 60) for (const k of all.keys()) { if (k !== id) { all.delete(k); break } } // ở lâu nhiều phòng thì bỏ ảnh cũ nhất
  return true
}
export const imgOf = id => { const f = all.get(id); return f && f.img && f.img.complete && f.img.naturalWidth ? f.img : null }
// Cắt ảnh thành ô vuông 96 px rồi nén tới khi đủ nhỏ. Ảnh gốc không rời khỏi máy
export async function shrink(file) {
  const url = URL.createObjectURL(file), im = new Image()
  try { im.src = url; await im.decode() } catch { return '' } finally { setTimeout(() => URL.revokeObjectURL(url), 0) }
  const w = im.naturalWidth, h = im.naturalHeight, s = Math.min(w, h); if (!s) return ''
  const c = document.createElement('canvas'), g = c.getContext('2d')
  for (const n of [96, 64]) {
    c.width = c.height = n; g.fillStyle = '#fff'; g.fillRect(0, 0, n, n); g.imageSmoothingQuality = 'high'
    g.drawImage(im, (w - s) / 2, (h - s) * 0.35, s, s, 0, 0, n, n) // ảnh dọc thì lấy lệch lên trên, chỗ thường có mặt
    for (const q of [0.82, 0.65, 0.45]) { let d = c.toDataURL('image/webp', q); if (!d.startsWith('data:image/webp')) d = c.toDataURL('image/jpeg', q); if (okFace(d)) return d }
  }
  return ''
}
