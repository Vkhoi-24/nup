// Màn hình ngụy trang: một bảng tính kết quả kinh doanh gõ được, chọn ô được.
const COLS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('')
const fmt = v => (typeof v === 'number' ? (Number.isInteger(v) ? v.toLocaleString('en-US') : (v * 100).toFixed(1) + '%') : v)
const neg = v => (typeof v === 'number' && v < 0 ? '(' + Math.abs(v).toLocaleString('en-US') + ')' : fmt(v))

function pnl() {
  const g = {}, put = (r, c, v, f, s) => (g[COLS[c] + r] = { v, f, s })
  put(1, 0, 'BÁO CÁO KẾT QUẢ KINH DOANH NĂM 2026', '', 'title'); put(2, 0, 'Đơn vị tính: triệu đồng', '', 'sub')
  const H = ['Chỉ tiêu', 'Mã số', ...Array.from({ length: 12 }, (_, i) => 'T' + (i + 1)), 'Lũy kế', 'Ngân sách', '% TH/NS']
  H.forEach((h, c) => put(4, c, h, '', 'head'))
  const sea = [0.86, 0.72, 0.95, 0.98, 1.0, 1.02, 0.99, 1.03, 1.05, 1.08, 1.14, 1.26]
  const rev = sea.map((k, i) => Math.round(10240 * k + ((i * 7919) % 173)))
  const L = [
    ['1. Doanh thu bán hàng và CCDV', '01', rev], ['2. Các khoản giảm trừ', '02', rev.map((v, i) => Math.round(v * (0.012 + (i % 3) * 0.002)))],
    ['3. Doanh thu thuần', '10', i => ['5', '6', (a, b) => a - b], 'b'], ['4. Giá vốn hàng bán', '11', rev.map((v, i) => Math.round(v * (0.712 + (i % 4) * 0.006)))],
    ['5. Lợi nhuận gộp', '20', i => ['7', '8', (a, b) => a - b], 'b'], ['6. Doanh thu hoạt động tài chính', '21', rev.map((v, i) => 38 + ((i * 13) % 29))],
    ['7. Chi phí tài chính', '22', rev.map((v, i) => 212 + ((i * 31) % 47))], ['   Trong đó: Chi phí lãi vay', '23', rev.map((v, i) => 188 + ((i * 29) % 39))],
    ['8. Chi phí bán hàng', '25', rev.map((v, i) => Math.round(v * (0.094 + (i % 5) * 0.003)))], ['9. Chi phí quản lý doanh nghiệp', '26', rev.map((v, i) => 742 + ((i * 53) % 121))],
    ['10. Lợi nhuận thuần từ HĐKD', '30', null, 'b'], ['11. Thu nhập khác', '31', rev.map((v, i) => (i * 17) % 23)], ['12. Chi phí khác', '32', rev.map((v, i) => (i * 11) % 17)],
    ['13. Tổng lợi nhuận kế toán trước thuế', '50', null, 'b'], ['14. Chi phí thuế TNDN hiện hành', '51', null], ['15. Lợi nhuận sau thuế TNDN', '60', null, 'b']
  ]
  const m = L.map(() => new Array(12).fill(0))
  L.forEach((l, r) => { if (Array.isArray(l[2])) m[r] = l[2] })
  for (let i = 0; i < 12; i++) { m[2][i] = m[0][i] - m[1][i]; m[4][i] = m[2][i] - m[3][i]; m[10][i] = m[4][i] + m[5][i] - m[6][i] - m[8][i] - m[9][i]; m[13][i] = m[10][i] + m[11][i] - m[12][i]; m[14][i] = Math.round(Math.max(0, m[13][i]) * 0.2); m[15][i] = m[13][i] - m[14][i] }
  const F = { 2: c => `=${c}5-${c}6`, 4: c => `=${c}7-${c}8`, 10: c => `=${c}9+${c}10-${c}11-${c}13-${c}14`, 13: c => `=${c}15+${c}16-${c}17`, 14: c => `=MAX(0,${c}18)*20%`, 15: c => `=${c}18-${c}19` }
  L.forEach((l, r) => {
    const R = r + 5, s = l[3] || ''
    put(R, 0, l[0], '', s); put(R, 1, l[1], '', s + ' ctr')
    let t = 0
    for (let i = 0; i < 12; i++) { const c = COLS[i + 2]; put(R, i + 2, m[r][i], F[r] ? F[r](c) : '', s + ' num'); t += m[r][i] }
    const b = Math.round((t * (0.965 + ((r * 37) % 9) / 100)) / 10) * 10
    put(R, 14, t, `=SUM(C${R}:N${R})`, s + ' num tot'); put(R, 15, b, '', s + ' num'); put(R, 16, b ? t / b + 1e-9 : 0, `=O${R}/P${R}`, s + ' num')
  })
  const n = [['Biên lợi nhuận gộp', 4], ['Biên lợi nhuận sau thuế', 15]]
  n.forEach(([a, r], k) => { put(22 + k, 0, a, '', 'it'); for (let i = 0; i < 12; i++) { const c = COLS[i + 2]; put(22 + k, i + 2, m[r][i] / m[2][i], `=${c}${r + 5}/${c}7`, 'it num') } })
  put(26, 0, 'Ghi chú:', '', 'b'); put(27, 0, '- T12 là số ước tính, chờ chốt công nợ và trích trước chi phí lương tháng 13', '', ''); put(28, 0, '- Chi phí bán hàng quý IV tăng do chương trình cuối năm', '', '')
  return g
}
function cash() {
  const g = {}, put = (r, c, v, f, s) => (g[COLS[c] + r] = { v, f, s })
  put(1, 0, 'DỰ BÁO DÒNG TIỀN 13 TUẦN', '', 'title'); put(2, 0, 'Đơn vị tính: triệu đồng', '', 'sub')
  ;['Khoản mục', '', ...Array.from({ length: 13 }, (_, i) => 'Tuần ' + (i + 1))].forEach((h, c) => put(4, c, h, '', 'head'))
  const rows = ['Số dư đầu kỳ', 'Thu từ khách hàng', 'Thu khác', 'Trả nhà cung cấp', 'Lương và bảo hiểm', 'Thuế phải nộp', 'Trả nợ vay và lãi', 'Chi phí vận hành', 'Dòng tiền thuần', 'Số dư cuối kỳ']
  rows.forEach((x, r) => put(5 + r, 0, x, '', r === 0 || r > 7 ? 'b' : ''))
  let bal = 6480
  for (let i = 0; i < 13; i++) {
    const c = i + 2, L = COLS[c], v = [bal, 2350 + ((i * 577) % 830), (i * 41) % 90, -(1610 + ((i * 313) % 520)), i % 4 === 2 ? -1480 : 0, i % 4 === 3 ? -390 : 0, i % 4 === 0 ? -610 : 0, -(165 + ((i * 47) % 60))]
    const net = v.slice(1).reduce((a, b) => a + b, 0)
    v.forEach((x, r) => put(5 + r, c, x, r === 0 && i ? `=${COLS[c - 1]}14` : '', (r ? '' : 'b') + ' num')); put(13, c, net, `=SUM(${L}6:${L}12)`, 'b num tot'); bal += net; put(14, c, bal, `=${L}5+${L}13`, 'b num')
  }
  return g
}
function ar() {
  const g = {}, put = (r, c, v, f, s) => (g[COLS[c] + r] = { v, f, s })
  put(1, 0, 'TUỔI NỢ PHẢI THU KHÁCH HÀNG', '', 'title'); put(2, 0, 'Đơn vị tính: triệu đồng', '', 'sub')
  ;['Mã khách hàng', 'Nhóm', 'Trong hạn', '1-30 ngày', '31-60 ngày', '61-90 ngày', 'Trên 90 ngày', 'Tổng cộng', '% quá hạn'].forEach((h, c) => put(4, c, h, '', 'head'))
  for (let i = 0; i < 22; i++) { const R = 5 + i, v = [420 + ((i * 397) % 900), (i * 83) % 310, (i * 61) % 170, i % 3 ? 0 : (i * 37) % 120, i % 5 ? 0 : (i * 29) % 90], t = v.reduce((a, b) => a + b, 0); put(R, 0, 'KH' + String(1001 + i * 7), '', ''); put(R, 1, ['Đại lý', 'Siêu thị', 'Dự án'][i % 3], '', ''); v.forEach((x, k) => put(R, 2 + k, x, '', 'num')); put(R, 7, t, `=SUM(C${R}:G${R})`, 'b num'); put(R, 8, (t - v[0]) / t + 1e-9, `=1-C${R}/H${R}`, 'num') }
  return g
}
const SHEETS = [['KQKD 2026', pnl], ['Dòng tiền', cash], ['Công nợ', ar]]

export class Sheet {
  constructor(root, onClose) {
    this.root = root; this.onClose = onClose; this.i = 0; this.data = SHEETS.map(() => null); this.sel = 'C7'
    root.innerHTML = `<div class="xl-title"><span class="xl-ico"></span><b>KQKD_2026_v3_final.xlsx</b><i>Đã lưu</i><button class="xl-done">Xong</button></div>
<div class="xl-tabs"><button class="xl-back">Tệp</button><span class="on">Trang đầu</span><span>Chèn</span><span>Bố trí trang</span><span>Công thức</span><span>Dữ liệu</span><span>Xem lại</span><span>Xem</span></div>
<div class="xl-rib"><div><u>Dán</u></div><div><em>Calibri</em><em class="s">11</em><b>B</b><b class="i">I</b><b class="u">U</b></div><div><s></s><s class="c"></s><s class="r"></s></div><div><em>Số</em><b>%</b><b>,</b></div><div><u>Σ Tính tổng</u><u>Sắp xếp và lọc</u></div></div>
<div class="xl-fx"><span class="nm">C7</span><span class="fx">fx</span><input spellcheck="false" autocomplete="off" aria-label="Thanh công thức"></div>
<div class="xl-grid" tabindex="0"><table></table></div>
<div class="xl-foot"><div class="xl-sheets"></div><span class="st">Sẵn sàng</span></div>`
    this.grid = root.querySelector('.xl-grid'); this.tbl = root.querySelector('table'); this.fx = root.querySelector('input'); this.nm = root.querySelector('.nm'); this.st = root.querySelector('.st')
    root.querySelector('.xl-back').onclick = root.querySelector('.xl-done').onclick = () => this.onClose()
    const s = root.querySelector('.xl-sheets')
    SHEETS.forEach(([n], i) => { const b = document.createElement('button'); b.textContent = n; b.onclick = () => this.show(i); s.append(b) })
    this.tbl.addEventListener('pointerdown', e => { const td = e.target.closest('td'); if (td && td.dataset.k) { this.pick(td.dataset.k); this.grid.focus({ preventScroll: true }) } })
    this.grid.addEventListener('keydown', e => this.key(e))
    this.fx.addEventListener('keydown', e => { if (e.key === 'Enter') { this.set(this.fx.value); this.step(0, 1); this.grid.focus() } })
  }
  show(i) {
    this.i = i
    const g = (this.data[i] = this.data[i] || SHEETS[i][1]())
    const nc = 20, nr = 40
    let h = '<colgroup><col class="rh"><col class="c0">' + '<col>'.repeat(nc - 1) + '</colgroup><tr><th></th>' + COLS.slice(0, nc).map(c => `<th>${c}</th>`).join('') + '</tr>'
    for (let r = 1; r <= nr; r++) { h += `<tr><th>${r}</th>`; for (let c = 0; c < nc; c++) { const k = COLS[c] + r, d = g[k]; h += `<td data-k="${k}"${d && d.s ? ` class="${d.s}"` : ''}>${d ? esc(neg(d.v)) : ''}</td>` } h += '</tr>' }
    this.tbl.innerHTML = h
    this.root.querySelectorAll('.xl-sheets button').forEach((b, k) => b.classList.toggle('on', k === i))
    this.pick(this.sel); this.grid.scrollLeft = 0; this.grid.scrollTop = 0
  }
  // who: tên người vừa báo động, ghi như đang cùng sửa tệp để người ngoài nhìn vào không thấy lạ
  open(who, touch) { this.root.querySelector('.xl-title i').textContent = `${who ? who + ' đang chỉnh sửa' : 'Đã lưu'} · ${touch ? 'chạm Xong' : 'Esc'} để đóng`; this.root.hidden = false; if (!this.tbl.rows.length) this.show(0); this.grid.focus({ preventScroll: true }) }
  close() { this.root.hidden = true }
  cell(k) { return this.tbl.querySelector(`td[data-k="${k}"]`) }
  pick(k) {
    const o = this.cell(this.sel); if (o) o.classList.remove('sel')
    const n = this.cell(k); if (!n) return
    this.sel = k; n.classList.add('sel'); n.scrollIntoView({ block: 'nearest', inline: 'nearest' })
    const d = this.data[this.i][k]; this.nm.textContent = k; this.fx.value = d ? d.f || (typeof d.v === 'number' ? String(Number.isInteger(d.v) ? d.v : d.v.toFixed(4)) : d.v) : ''; this.buf = null
    this.st.textContent = d && typeof d.v === 'number' ? 'Sẵn sàng   Trung bình: ' + neg(d.v) + '   Đếm: 1   Tổng: ' + neg(d.v) : 'Sẵn sàng'
  }
  step(dx, dy) { const c = COLS.indexOf(this.sel[0]) + dx, r = +this.sel.slice(1) + dy; if (c >= 0 && c < 20 && r >= 1 && r <= 40) this.pick(COLS[c] + r) }
  set(t) {
    const n = t.trim() !== '' && !isNaN(t.replace(/,/g, '')) ? +t.replace(/,/g, '') : t, d = (this.data[this.i][this.sel] = { v: n, f: '', s: typeof n === 'number' ? 'num' : '' }), e = this.cell(this.sel)
    e.textContent = neg(d.v); e.className = 'sel ' + d.s
  }
  key(e) {
    if (e.code === 'Backquote' || e.key === '`' || e.key === '~') return
    const m = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1], Enter: [0, 1], Tab: [1, 0] }[e.key]
    if (m) { e.preventDefault(); if (this.buf != null) this.set(this.buf); this.step(...m) }
    else if (e.key === 'Delete' || (e.key === 'Backspace' && this.buf == null)) this.set('')
    else if (e.key === 'Backspace') { this.buf = this.buf.slice(0, -1); this.live() }
    else if (e.key.length === 1 && !e.ctrlKey && !e.metaKey) { this.buf = (this.buf || '') + e.key; this.live() }
  }
  live() { this.cell(this.sel).textContent = this.buf; this.fx.value = this.buf }
}
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])
export const ICON_SHEET = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect x="3" y="3" width="26" height="26" rx="4" fill="#1b7a48"/><path d="M8 10h16M8 16h16M8 22h16M13 8v16M19 8v16" stroke="#fff" stroke-width="2"/></svg>')
export const ICON_GAME = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect x="4" y="9" width="24" height="19" rx="3" fill="#c79a63"/><path d="M4 12h24" stroke="#a87850" stroke-width="2"/><circle cx="12" cy="19" r="2.4" fill="#27323f"/><circle cx="20" cy="19" r="2.4" fill="#27323f"/></svg>')
