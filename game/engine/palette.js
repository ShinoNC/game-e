// engine/palette.js — the Midnight Slurp colour script.
// Warm lantern market at night: indigo sky, lantern orange, spirit teal.
// Every colour the game draws comes from here so the scene stays coherent.

export const PALETTE = {
  skyTop: '#020410',
  skyBot: '#0E1130',
  night: '#1B1B3A',
  night2: '#2A2A55',
  nightDeep: '#12122A',
  panel: 'rgba(8,6,18,0.95)',
  amber: '#FFB347',
  jade: '#57E6C4',
  lantern: '#FFB347',
  lanternHot: '#FFD166',
  lanternDeep: '#E07B2A',
  spirit: '#57E6C4',
  spiritDeep: '#2FB79B',
  broth: '#E8A838',
  brothLight: '#F6C667',
  vermillion: '#E63946',
  cream: '#FFF3E0',
  ink: '#14142B',
  wood: '#5A3A28',
  woodDark: '#3E281C',
  awningRed: '#B23A48',
  awningTeal: '#2A7F76',
  feverRed: '#FF5A3C',
  feverGold: '#FFC24A',
};

export const SPIRIT_COLORS = {
  bao: '#F6E7C8',
  teapot: '#8AD8C8',
  serpent: '#FFB35C',
  wisp: '#A8F0E0',
  mochi: '#FFD9E8',
  phantom: '#C9B8FF',
  soda: '#7FE3FF',
  chili: '#FF7A5C',
  brute: '#E8C98A',
};

export function withAlpha(hex, a) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

export function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.min(255, Math.max(0, Math.round(((n >> 16) & 255) * f)));
  const g = Math.min(255, Math.max(0, Math.round(((n >> 8) & 255) * f)));
  const b = Math.min(255, Math.max(0, Math.round((n & 255) * f)));
  return `rgb(${r},${g},${b})`;
}
