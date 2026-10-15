import type { Color, PieceSymbol } from 'chess.js';
import { ROLE_BY_SYMBOL, ROLE_LABEL, sideOf } from '../config/pieces';
import { h } from './dom';
import { pieceUrl } from './pieceIcons';

const CHOICES: PieceSymbol[] = ['q', 'r', 'b', 'n'];

// Lets the player pick what the footman becomes. Resolves null on cancel.
export function pickPromotion(color: Color, anchor: { x: number; y: number } | null): Promise<PieceSymbol | null> {
  return new Promise((resolve) => {
    const done = (v: PieceSymbol | null) => {
      el.remove();
      catcher.remove();
      removeEventListener('keydown', onKey);
      resolve(v);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') done(null);
    };
    const catcher = h('div', { class: 'panel-catch', onclick: () => done(null) });
    const el = h(
      'div',
      { class: 'promo', role: 'dialog', 'aria-label': 'Promote to' },
      h('div', { class: 'promo-title' }, 'Promote to'),
      ...CHOICES.map((t) => {
        const role = ROLE_BY_SYMBOL[t];
        const icon = h('span', { class: 'icon' });
        icon.style.backgroundImage = pieceUrl(sideOf(color), role);
        return h('button', { onclick: () => done(t) }, icon, ROLE_LABEL[role]);
      }),
    );
    document.body.append(catcher, el);
    // Place next to the square, kept on screen.
    const r = el.getBoundingClientRect();
    const x = anchor ? anchor.x + 40 : innerWidth / 2 - r.width / 2;
    const y = anchor ? anchor.y - r.height / 2 : innerHeight / 2 - r.height / 2;
    el.style.left = `${Math.max(12, Math.min(innerWidth - r.width - 12, x))}px`;
    el.style.top = `${Math.max(12, Math.min(innerHeight - r.height - 12, y))}px`;
    addEventListener('keydown', onKey);
    (el.querySelector('button') as HTMLButtonElement).focus({ preventScroll: true });
  });
}
