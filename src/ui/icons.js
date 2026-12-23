// Biểu tượng nét đơn, cùng một cỡ khung 24
const s = d => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`
export const ICONS = {
  decoy: s('<path d="M4 9l5-3 5 3v7l-5 3-5-3z"/><path d="M4 9l5 3 5-3M9 12v7"/><path d="M14 6.2L15.500 5.300l5 3v7l-4 2.400" stroke-dasharray="2.200 2.600"/>'),
  smoke: s('<path d="M7 18a4 4 0 0 1-.5-8A5 5 0 0 1 16 8.500a4.300 4.300 0 0 1 1.500 8.300"/><path d="M9.500 14.500h.01M13 17.500h.01M13.500 13h.01"/>'),
  radar: s('<circle cx="12" cy="12" r="8.500"/><circle cx="12" cy="12" r="4"/><path d="M12 12l6-6"/><path d="M12 12h.01"/>'),
  taunt: s('<path d="M9 18V6l10-2v12"/><circle cx="6.500" cy="18" r="2.500"/><circle cx="16.500" cy="16" r="2.500"/>'),
  turn: s('<path d="M19 12a7 7 0 1 1-2.200-5.100"/><path d="M19.500 3.500v4h-4"/>'),
  jump: s('<path d="M12 19V6M6.500 11L12 5.500 17.500 11"/>'),
  gun: s('<circle cx="12" cy="12" r="7"/><path d="M12 2.500v4M12 17.500v4M2.500 12h4M17.500 12h4"/>'),
  morph: s('<path d="M4 8h9l-2.500-3M20 16h-9l2.500 3"/><circle cx="6" cy="16" r="2"/><rect x="16" y="6" width="4" height="4" rx=".8"/>'),
  lock: s('<rect x="5" y="11" width="14" height="9" rx="2.200"/><path d="M8 11V8a4 4 0 0 1 8 0v3M12 15v2"/>'),
  eye: s('<path d="M2.500 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12z"/><circle cx="12" cy="12" r="3"/>'),
  pause: s('<path d="M8 5v14M16 5v14"/>'),
  crown: s('<path d="M4 18h16l1-10-5 4-4-7-4 7-5-4z"/>'),
  check: s('<path d="M5 12.500l4.500 4.500L19 7.500"/>')
}
