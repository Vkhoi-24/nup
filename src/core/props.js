// Đồ vật có thể biến thành. Kích thước tính bằng mét: w (ngang), d (sâu), h (cao).
// Đồ to (bàn, kệ, sofa, tủ lạnh...) là nội thất cố định, không ai biến thành được.
const list = []
const P = (surf, ...rows) => rows.forEach(([id, name, w, d, h]) => list.push({ id, name, surf, w, d, h }))
P('floor',
  ['chair', 'Ghế xoay', 0.62, 0.62, 1.02], ['stool', 'Ghế đẩu', 0.42, 0.42, 0.52], ['bin', 'Thùng rác', 0.38, 0.38, 0.52], ['box', 'Thùng carton', 0.55, 0.45, 0.42],
  ['plant', 'Chậu cây', 0.5, 0.5, 1.2], ['cooler', 'Cây nước', 0.38, 0.42, 1.20], ['drawer', 'Tủ hộc', 0.45, 0.5, 0.6], ['ext', 'Bình chữa cháy', 0.38, 0.24, 0.64],
  ['bag', 'Ba lô', 0.42, 0.32, 0.54], ['fan', 'Quạt cây', 0.52, 0.46, 1.28], ['shredder', 'Máy hủy giấy', 0.44, 0.38, 0.70], ['reams', 'Chồng giấy A4', 0.42, 0.34, 0.44],
  ['printer', 'Máy in', 0.64, 0.74, 0.96], ['umbrella', 'Giỏ ô', 0.34, 0.34, 0.86], ['gift', 'Hộp quà', 0.44, 0.44, 0.5], ['crate', 'Két nước ngọt', 0.52, 0.38, 0.32])
P('desk',
  ['monitor', 'Màn hình', 0.64, 0.24, 0.54], ['laptop', 'Laptop', 0.46, 0.4, 0.32], ['mug', 'Cốc cà phê', 0.27, 0.19, 0.21], ['lamp', 'Đèn bàn', 0.3, 0.3, 0.52],
  ['cactus', 'Xương rồng', 0.24, 0.24, 0.36], ['phone', 'Điện thoại bàn', 0.32, 0.28, 0.17], ['tray', 'Khay hồ sơ', 0.4, 0.32, 0.26], ['binders', 'Bìa còng', 0.38, 0.3, 0.37],
  ['tissue', 'Hộp khăn giấy', 0.32, 0.2, 0.2], ['noodle', 'Mì ly', 0.22, 0.22, 0.26], ['kettle', 'Ấm siêu tốc', 0.3, 0.24, 0.34], ['microwave', 'Lò vi sóng', 0.56, 0.4, 0.34])
// siêu thị
P('floor', ['cart', 'Xe đẩy siêu thị', 0.56, 0.86, 1.0], ['basket', 'Giỏ mua hàng', 0.48, 0.34, 0.34], ['water', 'Lốc nước suối', 0.42, 0.3, 0.32], ['rice', 'Bao gạo', 0.5, 0.34, 0.62], ['wet', 'Biển sàn ướt', 0.36, 0.36, 0.68])
P('desk', ['melon', 'Dưa hấu', 0.36, 0.3, 0.3], ['cereal', 'Hộp ngũ cốc', 0.27, 0.20, 0.36], ['cans', 'Tháp đồ hộp', 0.38, 0.38, 0.38], ['milk', 'Hộp sữa', 0.18, 0.18, 0.32], ['soap', 'Can nước giặt', 0.3, 0.18, 0.36],
  ['chips', 'Gói snack', 0.28, 0.14, 0.36], ['bread', 'Khay bánh mì', 0.5, 0.34, 0.2], ['pine', 'Quả dứa', 0.24, 0.24, 0.42], ['banana', 'Nải chuối', 0.36, 0.26, 0.2], ['scale', 'Cân điện tử', 0.36, 0.36, 0.42], ['tp', 'Lốc giấy vệ sinh', 0.42, 0.28, 0.36], ['till', 'Máy tính tiền', 0.46, 0.42, 0.42])
// quán cà phê
P('floor', ['guitar', 'Đàn guitar', 0.4, 0.34, 1.04], ['menu', 'Bảng thực đơn', 0.56, 0.42, 0.96], ['bean', 'Ghế lười', 0.8, 0.8, 0.66], ['sack', 'Bao cà phê', 0.48, 0.4, 0.62], ['wchair', 'Ghế gỗ', 0.44, 0.46, 0.9], ['can', 'Bình tưới cây', 0.5, 0.22, 0.36])
P('desk', ['boba', 'Ly trà sữa', 0.2, 0.2, 0.36], ['cake', 'Bánh kem', 0.36, 0.36, 0.28], ['crois', 'Đĩa bánh sừng bò', 0.40, 0.40, 0.15], ['espresso', 'Máy pha cà phê', 0.60, 0.50, 0.50], ['grinder', 'Máy xay cà phê', 0.24, 0.3, 0.54],
  ['teapot', 'Ấm trà', 0.34, 0.22, 0.26], ['vase', 'Bình hoa', 0.28, 0.28, 0.5], ['books', 'Chồng sách', 0.34, 0.28, 0.26], ['cat', 'Mèo thần tài', 0.28, 0.24, 0.36])
// kho hàng
P('floor', ['barrel', 'Thùng phuy', 0.58, 0.58, 0.88], ['cone', 'Cọc tiêu', 0.38, 0.38, 0.64], ['tires', 'Chồng lốp xe', 0.66, 0.66, 0.6], ['gas', 'Bình gas', 0.38, 0.38, 0.62], ['dolly', 'Xe đẩy tay', 0.5, 0.48, 1.2], ['paint', 'Thùng sơn', 0.32, 0.32, 0.36],
  ['wcrate', 'Thùng gỗ', 0.64, 0.64, 0.6], ['jerry', 'Can dầu', 0.36, 0.2, 0.44], ['roll', 'Cuộn màng co', 0.28, 0.28, 0.52], ['wlamp', 'Đèn công trường', 0.5, 0.44, 0.98], ['mop', 'Xô lau nhà', 0.42, 0.36, 1.1])
P('desk', ['tool', 'Hộp đồ nghề', 0.5, 0.26, 0.32], ['helmet', 'Mũ bảo hộ', 0.30, 0.36, 0.20], ['drill', 'Máy khoan', 0.34, 0.14, 0.28])
// chợ Tết
P('floor', ['mai', 'Chậu mai đào', 0.64, 0.64, 1.4], ['quat', 'Chậu quất', 0.6, 0.6, 1.2], ['drum', 'Trống hội', 0.6, 0.6, 0.74], ['lion', 'Đầu lân', 0.68, 0.58, 0.60], ['pstool', 'Ghế nhựa', 0.36, 0.36, 0.44], ['cuc', 'Chậu cúc vàng', 0.46, 0.46, 0.66], ['bcook', 'Nồi bánh chưng', 0.62, 0.62, 0.66], ['thung', 'Thúng hàng', 0.56, 0.56, 0.32])
P('desk', ['chung', 'Bánh chưng', 0.32, 0.32, 0.18], ['fruit', 'Mâm ngũ quả', 0.46, 0.46, 0.44], ['redl', 'Đèn lồng đỏ', 0.38, 0.38, 0.5], ['nonla', 'Chồng nón lá', 0.46, 0.46, 0.3], ['jar', 'Hũ mứt', 0.22, 0.22, 0.32], ['piggy', 'Heo đất', 0.36, 0.24, 0.28], ['incense', 'Lư hương', 0.34, 0.3, 0.42])
// trường học
P('floor', ['ball', 'Bóng rổ', 0.28, 0.28, 0.28], ['schair', 'Ghế học sinh', 0.42, 0.44, 0.82], ['bones', 'Bộ xương mô hình', 0.5, 0.4, 1.5], ['easel', 'Giá vẽ', 0.64, 0.6, 1.36])
P('desk', ['globe', 'Quả địa cầu', 0.32, 0.32, 0.46], ['micro', 'Kính hiển vi', 0.24, 0.3, 0.42], ['cup', 'Cúp vô địch', 0.34, 0.2, 0.44], ['beaker', 'Bình thí nghiệm', 0.36, 0.2, 0.32], ['pens', 'Ống bút', 0.18, 0.18, 0.3], ['clock', 'Đồng hồ báo thức', 0.26, 0.14, 0.3], ['lunch', 'Hộp cơm', 0.32, 0.24, 0.2], ['abacus', 'Bàn tính', 0.42, 0.14, 0.32])
// nhà phố
P('floor', ['teddy', 'Gấu bông', 0.44, 0.38, 0.52], ['laundry', 'Giỏ đồ giặt', 0.48, 0.42, 0.57], ['puff', 'Đôn tròn', 0.54, 0.54, 0.42], ['gnome', 'Chú lùn giữ vườn', 0.3, 0.28, 0.64], ['vac', 'Máy hút bụi', 0.36, 0.56, 0.5])
P('desk', ['ricec', 'Nồi cơm điện', 0.36, 0.34, 0.32], ['pot', 'Nồi canh', 0.42, 0.3, 0.26], ['pillow', 'Gối ôm', 0.52, 0.36, 0.22], ['duck', 'Vịt cao su', 0.26, 0.28, 0.26], ['bowl', 'Bể cá vàng', 0.34, 0.34, 0.32], ['radio', 'Radio', 0.42, 0.16, 0.34], ['toast', 'Máy nướng bánh', 0.36, 0.22, 0.26], ['shamp', 'Chai dầu gội', 0.16, 0.14, 0.32])
// bãi biển
P('floor', ['float', 'Phao bơi', 0.74, 0.74, 0.22], ['bball', 'Bóng bãi biển', 0.44, 0.44, 0.44], ['icebox', 'Thùng đá', 0.62, 0.42, 0.44], ['castle', 'Lâu đài cát', 0.64, 0.64, 0.48], ['pail', 'Xô xúc cát', 0.3, 0.3, 0.34], ['surf', 'Ván lướt sóng', 0.5, 0.34, 1.56], ['flam', 'Phao hồng hạc', 0.72, 0.8, 0.78], ['speaker', 'Loa kéo', 0.36, 0.32, 0.66], ['torch', 'Đuốc tre', 0.24, 0.24, 1.36], ['turtle', 'Rùa biển', 0.52, 0.58, 0.24])
P('desk', ['coco', 'Trái dừa', 0.28, 0.28, 0.36], ['shell', 'Vỏ ốc', 0.38, 0.24, 0.22], ['towel', 'Khăn tắm', 0.42, 0.32, 0.28], ['juice', 'Ly nước ép', 0.2, 0.2, 0.34])

export const PROPS = list
export const T = Object.fromEntries(PROPS.map((p, i) => [p.id, i]))
export const VARIANTS = 3
export const formOf = (t, c) => t * 8 + c
export const formType = f => f >> 3
export const formVar = f => f & 7
export const HUMAN = { w: 0.56, d: 0.56, h: 1.5, r: 0.27 }

export function bodyDims(form) {
  if (form < 0) return { r: HUMAN.r, h: HUMAN.h }
  const p = PROPS[formType(form)]
  return { r: Math.max(0.1, Math.min(p.w, p.d) / 2 - 0.02), h: p.h }
}
// Danh sách nhãn của mỗi map viết gọn: 'mug5 lamp3' nghĩa là mug trọng số 5, lamp trọng số 3
export const tagList = o => Object.fromEntries(Object.entries(o).map(([k, s]) => [k, s.split(' ').map(x => { const m = /^([a-z]+?\d?[a-z]*)(\d+)$/.exec(x); if (!m || T[m[1]] === undefined) throw new Error('nhãn sai: ' + k + ' ' + x); return [T[m[1]], +m[2]] })]))
export function pickTag(R, l) {
  let s = 0
  for (const e of l) s += e[1]
  let k = R() * s
  for (const e of l) if ((k -= e[1]) <= 0) return e[0]
  return l[0][0]
}
