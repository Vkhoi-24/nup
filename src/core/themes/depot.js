// Kho hàng: kệ cao, container chui vào được, bến xuất hàng
import { tagList } from '../props.js'
export const depot = {
  id: 'depot', name: 'Kho hàng', H: 5, cols: [15, 14, 14, 15], rows: [14, 14], start: 'dock', fill: 0.95, dense: 1.4, max: 175, shape: 't',
  groups: { tool: [['bench', 'bench', 'stool'], ['stack', 'garage']], pack: [['stack', 'stock'], ['bench', 'bench', 'stool']], yard: [['stack', 'stock']] },
  pairs: [['racks', 'racks', 1], ['dock', 'pack', 3], ['dock', 'yard', 2], ['pack', 'racks', 1]], // bến xuất hàng cạnh khu đóng gói và bãi container
  plan: R => { const k = R.shuffle(['racks', 'racks', 'racks', 'dock', 'pack', 'yard', 'tool', R.pick(['pack', 'yard', 'tool'])]); return [k.slice(0, 4), k.slice(4)] },
  zones: {
    racks: { name: 'Kệ cao tầng', gen(g, R) {
      for (const u of [-4.8, -1.6, 1.6, 4.8]) for (const v of [-3.4, 0, 3.4]) if (!R.chance(0.14)) g.f('rackhi', u, v, R.pick(['e', 'w']), { tag: 'rack' })
      g.mid('floor', 6, 0.6); g.rim('floor', 6, 0.7); g.corners('corner', 0.7)
      for (const v of [-4, 0, 4]) g.d('highbay', 0, v, 5); for (const u of [-3.2, 0, 3.2]) g.d('lane', u, 0, 0, 'e')
    } },
    dock: { name: 'Bến xuất hàng', gen(g, R) {
      const dk = [-4.4, 2.6].map(u => g.anchor(3.4, 0.2, u, -6.8, 's', { solid: true, room: [1.4, 5] })); for (const k of dk) { g.dby(k, 'rolldoor', 0, -0.08, 0); for (const e of [-1.35, 1.35]) g.dby(k, 'lane', e, 2.8, 0, Math.PI / 2) } g.by(dk[0], 'van', 0, 3) // xe tải đậu trước cửa cuốn
      if (R.chance(0.8)) g.f('forklift', 0.4, -2.0, R.pick(['e', 's', 'w']))
      for (const [u, v] of [[-4.6, 2.6], [-2.4, 3.8], [2.8, -4.6], [4.8, -3.0], [4.6, 0.4], [1.8, 3.4], [4.8, 4.2]]) if (!R.chance(0.12)) g.f('pallet', u + R.range(-0.3, 0.3), v, R.pick(['s', 'e']), { tag: 'pallet' })
      g.rim('floor', 7, 0.8); g.mid('floor', 5, 0.6); g.corners('corner', 0.8); for (const u of [-3.5, 3.5]) g.d('highbay', u, 0, 5)
    } },
    pack: { name: 'Khu đóng gói', gen(g, R) {
      for (const v of [-3.2, 0.2]) { g.f('conveyor', -2.4, v, 's', { tag: 'belt' }); g.f('conveyor', 1.65, v, 's', { tag: 'belt' }) }
      for (const w of g.row(['workbench', 'workbench', 'workbench'], -1.4, 6.4, 'n', { tag: 'bench', gap: 0.5 })) g.sby(w, 'stool', 0, 0.85, Math.PI, 0.7)
      for (const u of [-3.6, -0.6, 2.4]) if (R.chance(0.8)) g.s('stock', u, -1.5, 's', 0.9)
      g.f('pallet', 4.9, 3.0, 'e', { tag: 'pallet' }); g.rim('stock', 7, 0.8); g.mid('floor', 4, 0.6); g.corners('corner', 0.7); for (const u of [-3.5, 3.5]) g.d('highbay', u, 0, 5)
    } },
    yard: { name: 'Bãi container', gen(g, R) {
      for (const [u, v, d] of [[-3.6, -4.0, 's'], [-3.4, 0.4, 'n'], [4.2, -2.6, 'e'], [2.4, 4.4, 's']]) g.f('container', u, v, d, { tag: 'pallet' })
      for (const [u, v] of [[0.6, -5.2], [0.8, 0.6], [-5.6, 4.6]]) { g.f('bigcrate', u, v, 's', { tag: 'top' }); if (R.chance(0.6)) g.s('stock', u + 1.1, v, 's', 0.8) }
      g.rim('barrels', 7, 0.85); g.mid('barrels', 5, 0.6); g.corners('barrels', 0.7); for (const u of [-3.5, 3.5]) g.d('highbay', u, 0, 5)
    } },
    tool: { name: 'Xưởng sửa chữa', wall: 'wall', gen(g, R) {
      for (const u of [-3.7, 1.5]) g.row(['workbench', 'workbench'], u, -6.4, 's', { tag: 'bench', gap: 0.2 })
      g.f('forklift', R.range(-2.6, 0), 0.4, R.pick(['e', 'w'])); g.f('bigcrate', 4.6, 1.6, 's', { tag: 'top' })
      g.row(['cabinet', 'cabinet', 'cabinet'], 6.7, 0.2, 'w')
      for (const u of [-4.6, -2, 0.6, 3.2]) if (R.chance(0.8)) g.s('garage', u, 5.8, 'n', 0.9)
      g.rim('garage', 8, 0.8); g.mid('garage', 5, 0.6); g.corners('corner', 0.7); g.d('highbay', 0, 0, 5)
    } }
  },
  hang: { '*': [['notice', 1.7], ['hose', 1.4], ['pipes', 3.4], ['clockw', 2.8]] },
  // [nội thất, nhãn đồ đặt lên, true nếu kê giữa phòng]
  area: 34, more: { '*': [['pallet', 'pallet', true], ['bigcrate', 'top', true], ['pallet', 'pallet', true], ['workbench', 'bench'], ['bookcase', 'stock']] },
  tags: tagList({
    rack: 'box7 wcrate4 paint4 sack3 crate3 reams3 roll3 barrel3 tool2 helmet2', pallet: 'box6 wcrate5 barrel3 sack2 gas2 rice2', belt: 'box6 crate3 gift2 paint1 helmet1', bench: 'tool5 helmet4 drill4 paint2 radio2 mug2 lamp1', stool: 'stool3 pstool2',
    stock: 'box6 roll4 wcrate3 dolly2 bin2', floor: 'cone4 box4 dolly3 wcrate3 jerry2 roll2 wlamp2', barrels: 'barrel5 gas4 tires3 wcrate3 cone3 jerry3', garage: 'tires5 jerry3 barrel2 gas3 wlamp3 paint3 dolly2', top: 'helmet3 tool3 box3 paint2', corner: 'ext4 bin3 wlamp3 cone3 mop3 fan2'
  })
}
