// Palette shared by the CSS (see styles/base.css) and the 3D scene.
// Red is reserved for check and resign.
export const palette = {
  ink: '#0c0b0a',
  ink2: '#151311',
  ink3: '#211e1a',
  ink4: '#2e2a25',
  bone: '#e6dcc6',
  boneDim: '#a59b87',
  boneFaint: '#6f675a',
  bronze: '#a8793a',
  bronzeBright: '#cf9d55',
  bronzeDark: '#5e4220',
  pewter: '#9b9c98',
  red: '#b0281c',
} as const;

// Stone colors for the board and the pieces.
export const stone = {
  lightSquare: '#a49d8f',
  darkSquare: '#47413a',
  frame: '#1e1b18',
  table: '#3b342c',
  limestone: '#f1e9d6',
  basalt: '#1d1c1b',
  pewterInlay: '#a2a4a3',
  bronzeInlay: '#6e4c25',
} as const;
