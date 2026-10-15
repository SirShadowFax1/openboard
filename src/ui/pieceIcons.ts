import type { Role, Side } from '../config/pieces';

// Flat silhouettes of the six roles for the 2D board and the pickers.
// Drawn on a 100 x 100 grid, base at y = 92. Weapons sit on the viewer's right.
// b = stone body, i = metal inlay.

type Part = ['b' | 'i', string];

const plinth: Part[] = [
  ['b', '<path d="M24 92h52v-4.5q0-3.5-3.5-3.5h-45q-3.5 0-3.5 3.5z"/>'],
  ['i', '<rect x="27" y="87" width="46" height="2.2" rx="1.1"/>'],
];

const shapes: Record<Role, Part[]> = {
  footman: [
    ['b', '<rect x="68.4" y="20" width="3.4" height="68" rx="1.2"/>'],
    ['b', '<path d="M35 84 38.5 57Q40.5 50.5 50 50t11.5 7L65 84z"/>'],
    ['b', '<circle cx="50" cy="42" r="8"/>'],
    ['b', '<path d="M37 37.5Q37 35 40 34.8 40 25.5 50 25t10 9.8q3 .2 3 2.7z"/>'],
    ['b', '<circle cx="66" cy="66" r="3.6"/>'],
    ['i', '<rect x="37.2" y="66" width="25.6" height="3.4" rx="1"/>'],
    ['i', '<path d="M70.1 5 75 18.5 70.1 23.5 65.2 18.5z"/>'],
  ],
  tower: [
    ['b', '<path d="M31 84 33 44h34l2 40z"/>'],
    ['b', '<path d="M27 44h46l-1.5-8h-43z"/>'],
    ['b', '<path d="M28.5 36V24h10v12zM61.5 36V24h10v12z"/>'],
    ['b', '<circle cx="50" cy="29" r="6.5"/>'],
    ['i', '<path d="M43.5 28 50 14l6.5 14z"/>'],
    ['i', '<rect x="33" y="47.5" width="34" height="3.2" rx="1"/>'],
    ['i', '<path d="M44.5 84V74.5q0-6 5.5-6t5.5 6V84z"/>'],
  ],
  knight: [
    ['b', '<path d="M68 84 66.5 64Q69 54 63 44L58.5 37.5Q57 31 53 29l-2.5-8-4.5 7.5q-6.5 2-12.5 8.5L23.5 47.5q-3.5 4.5.5 7.5l3.5 1.5q4.5-.5 8.5-3.5l6-2.5q.5 8.5-6 16L34 84z"/>'],
    ['b', '<path d="M58 40V22q0-8 8-8t8 8v18q0 5-8 5t-8-5z"/>'],
    ['i', '<path d="M60 25h12v2.6H60z"/>'],
    ['i', '<circle cx="45" cy="38" r="2.4"/>'],
    ['i', '<path d="m29 50 13.5-7 1.2 2.2-13.5 7z"/>'],
  ],
  archbishop: [
    ['b', '<path d="M33 84 38.5 54Q40.5 47 50 47t11.5 7L67 84z"/>'],
    ['b', '<circle cx="50" cy="40" r="7.2"/>'],
    ['b', '<path d="M41.5 36.5Q40.5 22 50 11q9.5 11 8.5 25.5z"/>'],
    ['b', '<circle cx="64" cy="58" r="3.4"/>'],
    ['i', '<rect x="41.6" y="32.5" width="16.8" height="3.4" rx="1"/>'],
    ['i', '<rect x="48.2" y="56" width="3.6" height="28" rx="1"/>'],
    ['i', '<path d="m64.6 60.5 6.4 12.8-1.4.7-6.4-12.8z"/>'],
    ['i', '<circle cx="71.5" cy="76.5" r="5.2"/><path d="M66.8 74.5q4.7-7 9.4 0z"/>'],
  ],
  queen: [
    ['b', '<rect x="70.6" y="11" width="3.2" height="77" rx="1.2"/>'],
    ['b', '<path d="M73.8 13 92 16l-6 5.5 6 5.5-18.2 3z"/>'],
    ['b', '<path d="M30 84q10.5-12 12.5-28l1.5-5q6-4 12 0l1.5 5Q59.5 72 70 84z"/>'],
    ['b', '<circle cx="50" cy="40" r="7.2"/>'],
    ['b', '<circle cx="68" cy="58" r="3.4"/>'],
    ['i', '<path d="M42 35.5V26l4 4 4-7.5 4 7.5 4-4v9.5z"/>'],
    ['i', '<rect x="43.2" y="55" width="13.6" height="3" rx="1"/>'],
    ['i', '<circle cx="72.2" cy="9.5" r="2.8"/>'],
  ],
  king: [
    ['b', '<path d="M28.5 84 36.5 55Q38.5 48 50 48t13.5 7l8 29z"/>'],
    ['b', '<circle cx="50" cy="40" r="8"/>'],
    ['b', '<rect x="74.7" y="21.5" width="3" height="9" rx="1"/>'],
    ['b', '<circle cx="71" cy="60" r="3.6"/>'],
    ['i', '<path d="M40.5 35V25.5l4.5 4 2.8-6 2.2 3.6 2.2-3.6 2.8 6 4.5-4V35z"/>'],
    ['i', '<path d="M48.5 9h3v12h-3zM45 12.5h10v3H45z"/>'],
    ['i', '<path d="M74.4 33h3.6v47l-1.8 4-1.8-4z"/>'],
    ['i', '<rect x="69.2" y="30.5" width="14" height="3" rx="1"/>'],
    ['i', '<circle cx="76.2" cy="19.5" r="2.6"/>'],
    ['i', '<rect x="37.5" y="58" width="25" height="3" rx="1"/>'],
  ],
};

const look: Record<Side, { body: string; line: string; inlay: string }> = {
  light: { body: '#e3d9c3', line: '#2f2923', inlay: '#8d908f' },
  dark: { body: '#262422', line: '#a89a80', inlay: '#a8793a' },
};

export function pieceSvg(side: Side, role: Role): string {
  const s = look[side];
  const parts = [...plinth, ...shapes[role]];
  const body = parts.filter(([k]) => k === 'b').map(([, d]) => d).join('');
  const inlay = parts.filter(([k]) => k === 'i').map(([, d]) => d).join('');
  // Outline drawn under the fill, so joins between parts stay clean.
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" aria-hidden="true">` +
    `<g fill="${s.line}" stroke="${s.line}" stroke-width="4.4" stroke-linejoin="round">${body}${inlay}</g>` +
    `<g fill="${s.body}">${body}</g>` +
    `<g fill="${s.inlay}">${inlay}</g>` +
    `</svg>`
  );
}

const urlCache = new Map<string, string>();

export function pieceUrl(side: Side, role: Role): string {
  const k = side + role;
  let u = urlCache.get(k);
  if (!u) {
    u = `url("data:image/svg+xml,${encodeURIComponent(pieceSvg(side, role))}")`;
    urlCache.set(k, u);
  }
  return u;
}
