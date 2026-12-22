// Đồ vật có thể biến thành. Kích thước tính bằng mét: w (ngang), d (sâu), h (cao).
// Đồ to (bàn, kệ, sofa, tủ lạnh...) là nội thất cố định, không ai biến thành được.
const P = (id, name, surf, w, d, h) => ({ id, name, surf, w, d, h })
export const PROPS = [
  P('chair', 'Ghế xoay', 'floor', 0.62, 0.62, 1.02),
  P('stool', 'Ghế đẩu', 'floor', 0.42, 0.42, 0.52),
  P('bin', 'Thùng rác', 'floor', 0.38, 0.38, 0.52),
  P('box', 'Thùng carton', 'floor', 0.55, 0.45, 0.42),
  P('plant', 'Chậu cây', 'floor', 0.5, 0.5, 1.2),
  P('cooler', 'Cây nước', 'floor', 0.4, 0.4, 1.2),
  P('drawer', 'Tủ hộc', 'floor', 0.45, 0.5, 0.6),
  P('ext', 'Bình chữa cháy', 'floor', 0.28, 0.28, 0.64),
  P('bag', 'Ba lô', 'floor', 0.42, 0.32, 0.54),
  P('fan', 'Quạt cây', 'floor', 0.52, 0.46, 1.28),
  P('shredder', 'Máy hủy giấy', 'floor', 0.44, 0.36, 0.64),
  P('reams', 'Chồng giấy A4', 'floor', 0.42, 0.34, 0.44),
  P('printer', 'Máy in', 'floor', 0.68, 0.58, 0.96),
  P('umbrella', 'Giỏ ô', 'floor', 0.34, 0.34, 0.86),
  P('gift', 'Hộp quà', 'floor', 0.44, 0.44, 0.5),
  P('crate', 'Két nước ngọt', 'floor', 0.52, 0.38, 0.32),
  P('monitor', 'Màn hình', 'desk', 0.64, 0.24, 0.54),
  P('laptop', 'Laptop', 'desk', 0.46, 0.4, 0.32),
  P('mug', 'Cốc cà phê', 'desk', 0.24, 0.2, 0.21),
  P('lamp', 'Đèn bàn', 'desk', 0.3, 0.3, 0.52),
  P('cactus', 'Xương rồng', 'desk', 0.24, 0.24, 0.36),
  P('phone', 'Điện thoại bàn', 'desk', 0.32, 0.28, 0.17),
  P('tray', 'Khay hồ sơ', 'desk', 0.4, 0.32, 0.26),
  P('binders', 'Bìa còng', 'desk', 0.38, 0.3, 0.37),
  P('tissue', 'Hộp khăn giấy', 'desk', 0.32, 0.2, 0.2),
  P('noodle', 'Mì ly', 'desk', 0.22, 0.22, 0.26),
  P('kettle', 'Ấm siêu tốc', 'desk', 0.3, 0.24, 0.34),
  P('microwave', 'Lò vi sóng', 'desk', 0.56, 0.4, 0.34)
]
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

// Mỗi loại vị trí nhận những món hợp lý: [loại, trọng số]
export const TAGS = {
  screen: [['monitor', 6], ['laptop', 5]],
  desk: [['mug', 5], ['lamp', 3], ['cactus', 3], ['phone', 3], ['tray', 3], ['binders', 3], ['tissue', 2], ['noodle', 2]],
  pantry: [['kettle', 4], ['microwave', 3], ['mug', 4], ['noodle', 5], ['tissue', 2], ['cactus', 1]],
  shelf: [['binders', 5], ['box', 4], ['tray', 2], ['reams', 4], ['crate', 3], ['gift', 2]],
  chair: [['chair', 1]],
  seat: [['stool', 4], ['chair', 2]],
  side: [['drawer', 5], ['bin', 4], ['bag', 4], ['reams', 1], ['box', 2]],
  corner: [['plant', 5], ['fan', 3], ['cooler', 3], ['umbrella', 3], ['ext', 4], ['bin', 2]],
  stock: [['box', 6], ['crate', 4], ['reams', 4], ['gift', 3], ['stool', 1]],
  print: [['printer', 4], ['shredder', 4], ['reams', 3], ['box', 2], ['bin', 2]]
}
export function pickTag(R, tag, allow) {
  const list = TAGS[tag].filter(([id]) => !allow || allow(T[id]))
  if (!list.length) return -1
  let s = 0
  for (const e of list) s += e[1]
  let k = R() * s
  for (const e of list) if ((k -= e[1]) <= 0) return T[e[0]]
  return T[list[0][0]]
}
