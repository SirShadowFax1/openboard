import { Chess, type Color, type Move, type PieceSymbol, type Square } from 'chess.js';
import type { TimeControl } from '../config/timeControls';
import { Clock } from './Clock';
import type { BoardInput, BoardPiece, GameResult, MoveSource, Target } from './types';

type Events = {
  move: { move: Move; source: MoveSource };
  select: { square: Square | null; targets: Target[] };
  promotion: { from: Square; to: Square; color: Color };
  promotionCancel: undefined;
  end: GameResult;
};

type Handler<T> = (payload: T) => void;

export const other = (c: Color): Color => (c === 'w' ? 'b' : 'w');

export interface GameOptions {
  timeControl: TimeControl;
  fen?: string;
  clockScale?: number;
  // Which colors this screen may move. Local play allows both.
  canMove?: (color: Color) => boolean;
}

// Rules and turn flow for one game, on top of chess.js. Views report
// pointer input through the BoardInput methods and listen for events.
export class GameController implements BoardInput {
  readonly chess: Chess;
  readonly clock: Clock;
  result: GameResult | null = null;

  private selected: Square | null = null;
  private targets = new Map<Square, Move[]>();
  private pressWasSelected = false;
  private pending: { from: Square; to: Square; source: MoveSource } | null = null;
  private handlers = new Map<keyof Events, Set<Handler<never>>>();
  private canMove: (color: Color) => boolean;

  constructor(opts: GameOptions) {
    this.chess = new Chess(opts.fen);
    this.clock = new Clock(opts.timeControl, opts.clockScale ?? 1);
    this.canMove = opts.canMove ?? (() => true);
  }

  on<K extends keyof Events>(event: K, fn: Handler<Events[K]>): () => void {
    let set = this.handlers.get(event) as Set<Handler<Events[K]>> | undefined;
    if (!set) {
      set = new Set();
      this.handlers.set(event, set as Set<Handler<never>>);
    }
    const s = set;
    s.add(fn);
    return () => s.delete(fn);
  }

  private emit<K extends keyof Events>(event: K, payload: Events[K]) {
    const set = this.handlers.get(event) as Set<Handler<Events[K]>> | undefined;
    set?.forEach((fn) => fn(payload));
  }

  // ---- state for views ----

  pieces(): BoardPiece[] {
    const out: BoardPiece[] = [];
    for (const row of this.chess.board()) for (const p of row) if (p) out.push({ square: p.square, type: p.type, color: p.color });
    return out;
  }

  history(): Move[] {
    return this.chess.history({ verbose: true });
  }

  lastMove(): Move | null {
    const h = this.history();
    return h.length ? h[h.length - 1] : null;
  }

  checkSquare(): Square | null {
    if (!this.chess.inCheck()) return null;
    const turn = this.chess.turn();
    return this.chess.findPiece({ type: 'k', color: turn })[0] ?? null;
  }

  // Current selection, so a view that is swapped in can show it.
  selection(): { square: Square | null; targets: Target[] } {
    return { square: this.selected, targets: this.targetList() };
  }

  get turn(): Color {
    return this.chess.turn();
  }

  get over() {
    return this.result !== null;
  }

  get awaitingPromotion() {
    return this.pending !== null;
  }

  // ---- BoardInput ----

  press(square: Square): 'drag' | 'none' {
    if (this.over || this.pending) return 'none';
    if (this.selected && this.targets.has(square)) {
      this.tryMove(this.selected, square, 'click');
      return 'none';
    }
    const piece = this.chess.get(square);
    if (piece && piece.color === this.turn && this.canMove(piece.color)) {
      this.pressWasSelected = this.selected === square;
      this.select(square);
      return 'drag';
    }
    this.clearSelection();
    return 'none';
  }

  release(from: Square, to: Square | null, dragged: boolean): 'moved' | 'cancel' | 'none' {
    if (this.over || this.pending) return 'none';
    if (to && to !== from && this.selected === from && this.targets.has(to)) {
      this.tryMove(from, to, dragged ? 'drag' : 'click');
      return 'moved';
    }
    if (!dragged && to === from && this.pressWasSelected) {
      this.clearSelection();
      return 'none';
    }
    return dragged ? 'cancel' : 'none';
  }

  pressOff() {
    if (!this.pending) this.clearSelection();
  }

  // ---- actions ----

  choosePromotion(type: PieceSymbol | null) {
    const p = this.pending;
    if (!p) return;
    this.pending = null;
    if (!type) {
      this.emit('promotionCancel', undefined);
      return;
    }
    this.apply(p.from, p.to, p.source, type);
  }

  resign(color: Color) {
    if (this.over) return;
    this.finish({ winner: other(color), reason: 'resign' });
  }

  agreeDraw() {
    if (this.over) return;
    this.finish({ winner: null, reason: 'agreement' });
  }

  // Call often (the HUD does, every frame). Ends the game on a flag.
  tick() {
    if (this.over) return;
    const flag = this.clock.flagged();
    if (!flag) return;
    const winner = other(flag);
    if (cannotMate(this.chess, winner)) this.finish({ winner: null, reason: 'timeout-insufficient' });
    else this.finish({ winner, reason: 'timeout' });
  }

  // ---- internals ----

  private select(square: Square) {
    this.selected = square;
    this.targets.clear();
    for (const m of this.chess.moves({ square, verbose: true })) {
      const list = this.targets.get(m.to) ?? [];
      list.push(m);
      this.targets.set(m.to, list);
    }
    this.emit('select', { square, targets: this.targetList() });
  }

  private targetList(): Target[] {
    return [...this.targets.entries()].map(([sq, ms]) => ({ square: sq, capture: ms.some((m) => !!m.captured) }));
  }

  private clearSelection() {
    if (!this.selected) return;
    this.selected = null;
    this.targets.clear();
    this.emit('select', { square: null, targets: [] });
  }

  private tryMove(from: Square, to: Square, source: MoveSource) {
    const moves = this.targets.get(to);
    if (!moves) return;
    if (moves.some((m) => m.promotion)) {
      this.pending = { from, to, source };
      this.emit('promotion', { from, to, color: this.turn });
      return;
    }
    this.apply(from, to, source);
  }

  private apply(from: Square, to: Square, source: MoveSource, promotion?: PieceSymbol) {
    let move: Move;
    try {
      move = this.chess.move({ from, to, promotion });
    } catch {
      return;
    }
    this.selected = null;
    this.targets.clear();
    this.clock.press(move.color);
    this.emit('move', { move, source });
    this.emit('select', { square: null, targets: [] });
    this.checkEnd();
  }

  private checkEnd() {
    const c = this.chess;
    if (c.isCheckmate()) this.finish({ winner: other(c.turn()), reason: 'checkmate' });
    else if (c.isStalemate()) this.finish({ winner: null, reason: 'stalemate' });
    else if (c.isInsufficientMaterial()) this.finish({ winner: null, reason: 'insufficient' });
    else if (c.isThreefoldRepetition()) this.finish({ winner: null, reason: 'threefold' });
    else if (c.isDrawByFiftyMoves()) this.finish({ winner: null, reason: 'fifty' });
  }

  private finish(result: GameResult) {
    this.result = result;
    this.clock.stop();
    this.pending = null;
    this.clearSelection();
    this.emit('end', result);
  }
}

// True when `color` has no material that could ever mate: a bare king, or a
// king with one knight or one bishop. Used when the other side runs out of time.
function cannotMate(chess: Chess, color: Color): boolean {
  const own: PieceSymbol[] = [];
  for (const row of chess.board()) for (const p of row) if (p && p.color === color && p.type !== 'k') own.push(p.type);
  if (own.length === 0) return true;
  return own.length === 1 && (own[0] === 'n' || own[0] === 'b');
}
