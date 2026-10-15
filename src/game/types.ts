import type { Color, Move, PieceSymbol, Square } from 'chess.js';

export type EndReason =
  | 'checkmate'
  | 'stalemate'
  | 'insufficient'
  | 'threefold'
  | 'fifty'
  | 'timeout'
  | 'timeout-insufficient'
  | 'resign'
  | 'agreement';

export interface GameResult {
  winner: Color | null;
  reason: EndReason;
}

export type MoveSource = 'drag' | 'click' | 'remote';

export interface Target {
  square: Square;
  capture: boolean;
}

export interface BoardPiece {
  square: Square;
  type: PieceSymbol;
  color: Color;
}

// What a board view reports from the pointer. The controller decides.
export interface BoardInput {
  // Pointer went down on a square. 'drag' means the view may pick the piece up.
  press(square: Square): 'drag' | 'none';
  // Pointer released. `to` is null when released off the board.
  release(from: Square, to: Square | null, dragged: boolean): 'moved' | 'cancel' | 'none';
  // Pointer went down off the board.
  pressOff(): void;
}

// The 3D board and the 2D board both implement this.
export interface BoardView {
  setOrientation(color: Color): void;
  // Place pieces with no animation.
  sync(pieces: BoardPiece[]): void;
  // Animate a move that the controller has already applied.
  playMove(move: Move, source: MoveSource, pieces: BoardPiece[]): Promise<void>;
  setSelection(square: Square | null, targets: Target[]): void;
  setLastMove(move: { from: Square; to: Square } | null): void;
  setCheck(square: Square | null): void;
  // Screen position (CSS px) of a square, for anchoring the promotion picker.
  squareScreenPos(square: Square): { x: number; y: number } | null;
  setInput(input: BoardInput | null): void;
  // Finish any running motion now.
  skip(): void;
  dispose(): void;
}

export const FILES = 'abcdefgh';

export function squareAt(file: number, rank: number): Square {
  return `${FILES[file]}${rank + 1}` as Square;
}

export function fileOf(sq: Square) {
  return FILES.indexOf(sq[0]);
}

export function rankOf(sq: Square) {
  return Number(sq[1]) - 1;
}
