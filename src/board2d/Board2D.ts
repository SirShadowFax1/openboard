import type { Color, Move, PieceSymbol, Square } from 'chess.js';
import { ROLE_BY_SYMBOL, sideOf } from '../config/pieces';
import { FILES, fileOf, rankOf, squareAt, type BoardInput, type BoardPiece, type BoardView, type MoveSource, type Target } from '../game/types';
import { prefersReducedMotion } from '../settings';
import { pieceUrl } from '../ui/pieceIcons';

export type Impact = 'move' | 'capture';

// Flat board for weak devices. Same rules and input as the 3D board.
export class Board2D implements BoardView {
  readonly el: HTMLDivElement;
  private grid: HTMLDivElement;
  private marks: HTMLDivElement;
  private layer: HTMLDivElement;
  private files: HTMLDivElement[] = [];
  private ranks: HTMLDivElement[] = [];
  private pieces = new Map<Square, HTMLDivElement>();
  private orientation: Color = 'w';
  private input: BoardInput | null = null;
  private lastEls: HTMLDivElement[] = [];
  private selEl: HTMLDivElement;
  private checkEl: HTMLDivElement;
  private hoverEl: HTMLDivElement;
  private targetEls: HTMLDivElement[] = [];
  private drag: { id: number; from: Square; x: number; y: number; dragging: boolean; el: HTMLDivElement | null } | null = null;
  private timers = new Set<ReturnType<typeof setTimeout>>();

  constructor(private onImpact?: (kind: Impact) => void) {
    this.el = div('b2d');
    const surface = div('b2d-surface');
    this.grid = div('b2d-grid');
    for (let r = 7; r >= 0; r--) {
      for (let f = 0; f < 8; f++) this.grid.append(div((f + r) % 2 === 0 ? 'b2d-sq dark' : 'b2d-sq light'));
    }
    this.marks = div('b2d-marks');
    this.layer = div('b2d-pieces');
    surface.append(this.grid, this.marks, this.layer);
    this.el.append(surface);
    for (let i = 0; i < 8; i++) {
      const f = div('b2d-coord file');
      const r = div('b2d-coord rank');
      this.files.push(f);
      this.ranks.push(r);
      this.el.append(f, r);
    }
    this.lastEls = [div('b2d-mark last'), div('b2d-mark last')];
    this.selEl = div('b2d-mark sel');
    this.checkEl = div('b2d-mark check');
    this.hoverEl = div('b2d-mark hover');
    for (const m of [...this.lastEls, this.selEl, this.checkEl, this.hoverEl]) {
      m.hidden = true;
      this.marks.append(m);
    }
    this.layoutCoords();

    surface.addEventListener('pointerdown', this.onDown);
    surface.addEventListener('pointermove', this.onMove);
    surface.addEventListener('pointerup', this.onUp);
    surface.addEventListener('pointercancel', this.onCancel);
  }

  dispose() {
    for (const t of this.timers) clearTimeout(t);
    this.el.remove();
  }

  setInput(input: BoardInput | null) {
    this.input = input;
    this.el.classList.toggle('interactive', !!input);
  }

  setOrientation(color: Color) {
    this.orientation = color;
    this.layoutCoords();
    for (const [sq, el] of this.pieces) this.put(el, sq);
    for (const m of this.marks.children) {
      const sq = (m as HTMLElement).dataset.sq as Square | undefined;
      if (sq) this.put(m as HTMLDivElement, sq);
    }
  }

  sync(list: BoardPiece[]) {
    const want = new Map(list.map((p) => [p.square, p]));
    for (const [sq, el] of this.pieces) {
      const p = want.get(sq);
      if (!p || el.dataset.t !== p.type || el.dataset.c !== p.color) {
        el.remove();
        this.pieces.delete(sq);
      }
    }
    for (const p of list) {
      let el = this.pieces.get(p.square);
      if (!el) {
        el = this.makePiece(p.type, p.color);
        this.pieces.set(p.square, el);
        this.layer.append(el);
      }
      el.classList.remove('lifted', 'dragging');
      this.put(el, p.square);
    }
  }

  playMove(move: Move, _source: MoveSource, list: BoardPiece[]): Promise<void> {
    const el = this.pieces.get(move.from);
    if (!el) {
      this.sync(list);
      return Promise.resolve();
    }
    let victim: HTMLDivElement | undefined;
    if (move.captured) {
      const capSq = move.isEnPassant() ? (`${move.to[0]}${move.from[1]}` as Square) : move.to;
      victim = this.pieces.get(capSq);
      this.pieces.delete(capSq);
    }
    this.pieces.delete(move.from);
    this.pieces.set(move.to, el);
    el.classList.remove('dragging', 'lifted');
    el.style.removeProperty('--dx');
    el.style.removeProperty('--dy');
    this.put(el, move.to);

    if (move.isKingsideCastle() || move.isQueensideCastle()) {
      const rank = move.from[1];
      const rf = `${move.isKingsideCastle() ? 'h' : 'a'}${rank}` as Square;
      const rt = `${move.isKingsideCastle() ? 'f' : 'd'}${rank}` as Square;
      const rook = this.pieces.get(rf);
      if (rook) {
        this.pieces.delete(rf);
        this.pieces.set(rt, rook);
        this.put(rook, rt);
      }
    }
    const dur = prefersReducedMotion() ? 0 : 170;
    if (victim) {
      victim.classList.add('captured');
      const v = victim;
      this.later(() => v.remove(), dur + 160);
    }
    return new Promise((resolve) => {
      this.later(() => {
        this.onImpact?.(victim ? 'capture' : 'move');
        if (move.promotion) this.setType(el, move.promotion, move.color);
        this.sync(list);
        resolve();
      }, dur);
    });
  }

  setSelection(square: Square | null, targets: Target[]) {
    for (const p of this.pieces.values()) p.classList.remove('lifted');
    this.mark(this.selEl, square);
    if (square) this.pieces.get(square)?.classList.add('lifted');
    for (const t of this.targetEls) t.remove();
    this.targetEls = targets.map((t) => {
      const m = div(t.capture ? 'b2d-mark ring' : 'b2d-mark dot');
      this.marks.append(m);
      this.mark(m, t.square);
      return m;
    });
  }

  setLastMove(move: { from: Square; to: Square } | null) {
    this.mark(this.lastEls[0], move?.from ?? null);
    this.mark(this.lastEls[1], move?.to ?? null);
  }

  setCheck(square: Square | null) {
    this.mark(this.checkEl, square);
  }

  squareScreenPos(square: Square) {
    const r = this.grid.getBoundingClientRect();
    const { col, row } = this.cell(square);
    return { x: r.left + ((col + 0.5) / 8) * r.width, y: r.top + ((row + 0.5) / 8) * r.height };
  }

  skip() {
    // CSS transitions are short. Nothing to finish.
  }

  // ---- internals ----

  private later(fn: () => void, ms: number) {
    const t = setTimeout(() => {
      this.timers.delete(t);
      fn();
    }, ms);
    this.timers.add(t);
  }

  private makePiece(type: PieceSymbol, color: Color) {
    const el = div('b2d-piece');
    this.setType(el, type, color);
    return el;
  }

  private setType(el: HTMLDivElement, type: PieceSymbol, color: Color) {
    el.dataset.t = type;
    el.dataset.c = color;
    el.style.backgroundImage = pieceUrl(sideOf(color), ROLE_BY_SYMBOL[type]);
  }

  private cell(sq: Square) {
    const f = fileOf(sq);
    const r = rankOf(sq);
    return this.orientation === 'w' ? { col: f, row: 7 - r } : { col: 7 - f, row: r };
  }

  private put(el: HTMLDivElement, sq: Square) {
    const { col, row } = this.cell(sq);
    el.style.setProperty('--col', String(col));
    el.style.setProperty('--row', String(row));
    el.dataset.sq = sq;
  }

  private mark(el: HTMLDivElement, sq: Square | null) {
    el.hidden = !sq;
    if (sq) this.put(el, sq);
  }

  private layoutCoords() {
    for (let i = 0; i < 8; i++) {
      const fileIdx = this.orientation === 'w' ? i : 7 - i;
      const rankIdx = this.orientation === 'w' ? 7 - i : i;
      this.files[i].textContent = FILES[fileIdx];
      this.files[i].style.setProperty('--i', String(i));
      this.ranks[i].textContent = String(rankIdx + 1);
      this.ranks[i].style.setProperty('--i', String(i));
    }
  }

  private squareAtPoint(x: number, y: number): Square | null {
    const r = this.grid.getBoundingClientRect();
    const col = Math.floor(((x - r.left) / r.width) * 8);
    const row = Math.floor(((y - r.top) / r.height) * 8);
    if (col < 0 || col > 7 || row < 0 || row > 7) return null;
    return this.orientation === 'w' ? squareAt(col, 7 - row) : squareAt(7 - col, row);
  }

  private onDown = (e: PointerEvent) => {
    if (!this.input || e.button > 0) return;
    const sq = this.squareAtPoint(e.clientX, e.clientY);
    if (!sq) {
      this.input.pressOff();
      return;
    }
    if (this.input.press(sq) !== 'drag') return;
    try {
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    } catch {
      // Some pointers cannot be captured. Dragging still works over the board.
    }
    this.drag = { id: e.pointerId, from: sq, x: e.clientX, y: e.clientY, dragging: false, el: this.pieces.get(sq) ?? null };
  };

  private onMove = (e: PointerEvent) => {
    const d = this.drag;
    if (!d || d.id !== e.pointerId || !d.el) return;
    if (!d.dragging && Math.hypot(e.clientX - d.x, e.clientY - d.y) > 4) {
      d.dragging = true;
      d.el.classList.add('dragging');
    }
    if (!d.dragging) return;
    d.el.style.setProperty('--dx', `${e.clientX - d.x}px`);
    d.el.style.setProperty('--dy', `${e.clientY - d.y}px`);
    const over = this.squareAtPoint(e.clientX, e.clientY);
    this.mark(this.hoverEl, over && over !== d.from ? over : null);
  };

  private onUp = (e: PointerEvent) => {
    const d = this.drag;
    if (!d || d.id !== e.pointerId || !this.input) return;
    this.drag = null;
    this.mark(this.hoverEl, null);
    const to = d.dragging ? this.squareAtPoint(e.clientX, e.clientY) : d.from;
    const res = this.input.release(d.from, to, d.dragging);
    if (d.el && res !== 'moved') this.dropBack(d.el);
  };

  private onCancel = (e: PointerEvent) => {
    const d = this.drag;
    if (!d || d.id !== e.pointerId) return;
    this.drag = null;
    this.mark(this.hoverEl, null);
    if (d.el) this.dropBack(d.el);
  };

  private dropBack(el: HTMLDivElement) {
    el.classList.remove('dragging');
    el.style.removeProperty('--dx');
    el.style.removeProperty('--dy');
  }
}

function div(className: string) {
  const d = document.createElement('div');
  d.className = className;
  return d;
}
