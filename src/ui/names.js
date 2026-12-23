// Tên không giới hạn độ dài. Danh sách và bảng điểm giữ nguyên tên, còn chỗ chật (bảng tên 3D, thông báo giữa ván) thì rút gọn.
const seg = (() => { try { return new Intl.Segmenter('vi', { granularity: 'grapheme' }) } catch { return null } })()
export const letters = s => (seg ? Array.from(seg.segment(s), x => x.segment) : Array.from(s)) // không cắt đôi chữ có dấu hay emoji ghép
const SAFE = 300 // chốt kỹ thuật: tên được gửi kèm mỗi gói dữ liệu phòng, dán cả một trang văn bản vào thì cả phòng giật
export const cleanName = s => { const t = String(s || '').replace(/[\u0000-\u001f\u007f\u200e\u200f\u2028-\u202e\u2066-\u2069]+/g, ' ').replace(/\s+/g, ' ').trim(); return t.length > SAFE ? letters(t.slice(0, SAFE * 2)).slice(0, SAFE).join('').trim() : t }
export const short = (s, n = 18) => { s = String(s || ''); if (s.length <= n) return s; const l = letters(s.slice(0, n * 12)); return l.length <= n && s.length <= n * 12 ? s : l.slice(0, n - 1).join('').trimEnd() + '…' }
export const initial = s => (letters(String(s || '?').slice(0, 24))[0] || '?').toUpperCase()
