import type { Color, PieceSymbol } from 'chess.js';

export type Role = 'footman' | 'tower' | 'knight' | 'archbishop' | 'queen' | 'king';
export type Side = 'light' | 'dark';

export const ROLES: Role[] = ['footman', 'tower', 'knight', 'archbishop', 'queen', 'king'];

export const ROLE_BY_SYMBOL: Record<PieceSymbol, Role> = {
  p: 'footman',
  r: 'tower',
  n: 'knight',
  b: 'archbishop',
  q: 'queen',
  k: 'king',
};

export const ROLE_LABEL: Record<Role, string> = {
  footman: 'Footman',
  tower: 'Tower',
  knight: 'Knight',
  archbishop: 'Archbishop',
  queen: 'Queen',
  king: 'King',
};

export const sideOf = (color: Color): Side => (color === 'w' ? 'light' : 'dark');

// One height system for every piece, in board units (a square is 1 unit).
// Loaded GLB models are scaled to these heights, base at y = 0.
export const ROLE_HEIGHT: Record<Role, number> = {
  footman: 0.82,
  tower: 0.98,
  knight: 1.1,
  archbishop: 1.24,
  queen: 1.38,
  king: 1.52,
};

// Extra turn around the vertical axis, so the knight shows its profile to
// the players instead of the back of its head.
export const ROLE_YAW: Record<Role, number> = {
  footman: 0,
  tower: 0,
  knight: 0.95,
  archbishop: 0,
  queen: 0,
  king: 0,
};

// File name of a piece model in public/pieces.
export const modelFile = (side: Side, role: Role) => `${side}_${role}.glb`;
