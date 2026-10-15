import type { Color } from 'chess.js';
import type { App, Screen } from '../app';
import { play } from '../audio/sound';
import { Board2D } from '../board2d/Board2D';
import { timeControl } from '../config/timeControls';
import { GameController, other } from '../game/GameController';
import type { BoardView, GameResult } from '../game/types';
import { CAMERA_PRESETS, type CameraPreset } from '../scene/CameraRig';
import { getSettings, onSettings, updateSettings } from '../settings';
import { h } from './dom';
import { closePanel, openPanel } from './panels';
import { pickPromotion } from './promotion';

const NAME: Record<Color, string> = { w: 'White', b: 'Black' };
const PRESET_LABEL: Record<CameraPreset, string> = { player: 'Behind', top: 'Above', low: 'Low' };

export interface GameScreenOptions {
  tc: string;
  fen?: string;
  clockScale?: number;
}

interface PlayerUi {
  el: HTMLElement;
  name: HTMLElement;
  clock: HTMLElement;
  shown: string;
}

// A local game for two players on one screen.
export class GameScreen implements Screen {
  readonly el: HTMLElement;
  readonly slot: HTMLElement;
  private game!: GameController;
  private view: BoardView | null = null;
  private board2d: Board2D | null = null;
  private orientation: Color = 'w';
  private preset: CameraPreset = 'player';
  private top: PlayerUi;
  private bottom: PlayerUi;
  private moves: HTMLElement;
  private controls: HTMLElement;
  private timer: ReturnType<typeof setInterval> | undefined;
  private offs: (() => void)[] = [];
  private gameOffs: (() => void)[] = [];
  private confirming = false;

  constructor(
    private app: App,
    private opts: GameScreenOptions,
  ) {
    this.slot = h('div', { class: 'board-slot' });
    this.top = playerUi('top');
    this.bottom = playerUi('bottom');
    this.moves = h('div', { class: 'moves live', 'aria-label': 'Moves' });
    this.controls = h('div', { class: 'controls live' });
    this.el = h(
      'main',
      { class: 'game' },
      h('h1', { class: 'sr-only' }, 'Game on this device'),
      h('div', { class: 'rail-left' }, this.top.el, this.bottom.el),
      this.slot,
      h('div', { class: 'rail-right' }, this.moves, this.controls),
    );
  }

  mount() {
    this.newGame();
    this.app.stage?.rig.setMode('play');
    this.app.stage?.rig.setPreset(this.preset);
    this.offs.push(
      onSettings((s) => {
        if ((s.view === '2d') !== !!this.board2d) this.attachView();
        this.renderControls();
      }),
    );
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement) return;
      this.view?.skip();
      if (e.key === 'f') this.flip();
    };
    addEventListener('keydown', onKey);
    this.offs.push(() => removeEventListener('keydown', onKey));
    // An interval, not animation frames, so a flag still falls when the page
    // is not drawing.
    this.timer = setInterval(() => {
      this.game.tick();
      this.renderClocks();
    }, 100);
  }

  unmount() {
    clearInterval(this.timer);
    this.offs.forEach((f) => f());
    this.gameOffs.forEach((f) => f());
    this.view?.setInput(null);
    this.board2d?.dispose();
    this.board2d = null;
    closePanel();
  }

  stageMode() {
    return getSettings().view === '3d' ? 'live' : 'hidden';
  }

  // Called by the app after layout. Sizes the 2D board to the slot.
  layout(rect: DOMRect) {
    if (this.board2d) this.board2d.el.style.setProperty('--size', `${Math.floor(Math.min(rect.width, rect.height))}px`);
  }

  // Sound for a piece landing. Check gets its own knock.
  impact(kind: 'move' | 'capture') {
    play(this.game.checkSquare() ? 'check' : kind);
  }

  // ---- game lifecycle ----

  private newGame() {
    this.gameOffs.forEach((f) => f());
    this.gameOffs = [];
    this.confirming = false;
    closePanel();
    const dev = import.meta.env.DEV;
    this.game = new GameController({
      timeControl: timeControl(this.opts.tc),
      fen: dev ? this.opts.fen : undefined,
      clockScale: dev ? this.opts.clockScale : 1,
    });
    const g = this.game;
    this.gameOffs.push(
      g.on('select', ({ square, targets }) => this.view?.setSelection(square, targets)),
      g.on('move', ({ move, source }) => {
        const v = this.view;
        if (!v) return;
        v.setLastMove(move);
        v.setCheck(null);
        void v.playMove(move, source, g.pieces()).then(() => {
          if (this.view !== v || this.game !== g) return;
          v.setCheck(g.checkSquare());
          if (getSettings().autoFlip && !g.over) this.setOrientation(g.turn);
        });
        this.renderMoves();
        this.renderPlayers();
        this.renderControls();
      }),
      g.on('promotion', async ({ to, color }) => {
        const choice = await pickPromotion(color, this.view?.squareScreenPos(to) ?? null);
        g.choosePromotion(choice);
      }),
      g.on('promotionCancel', () => this.view?.sync(g.pieces())),
      g.on('end', (r) => this.onEnd(r)),
    );
    this.attachView();
    this.renderMoves();
    this.renderPlayers();
    this.renderControls();
  }

  // Puts the game on the 3D board or a 2D board, keeping the position.
  private attachView() {
    const want2d = getSettings().view === '2d' || !this.app.board3d;
    this.view?.setInput(null);
    if (want2d) {
      if (!this.board2d) {
        this.board2d = new Board2D((k) => this.impact(k));
        this.slot.append(this.board2d.el);
      }
      this.view = this.board2d;
    } else {
      this.board2d?.dispose();
      this.board2d = null;
      this.view = this.app.board3d!;
    }
    const v = this.view;
    v.setOrientation(this.orientation);
    v.sync(this.game.pieces());
    const sel = this.game.selection();
    v.setSelection(sel.square, sel.targets);
    const last = this.game.lastMove();
    v.setLastMove(last);
    v.setCheck(this.game.checkSquare());
    v.setInput(this.game.over ? null : this.game);
    this.app.applyStageMode();
    this.app.layout();
  }

  private onEnd(r: GameResult) {
    this.view?.setInput(null);
    this.renderControls();
    this.renderPlayers();
    play('end');
    // Let the last move land before the panel slides in.
    setTimeout(() => {
      if (this.game.result === r) this.showResult(r);
    }, 700);
  }

  private showResult(r: GameResult) {
    const title = r.winner ? `${NAME[r.winner]} wins` : 'Draw';
    const body = h(
      'div',
      { class: 'result' },
      h('h3', {}, title),
      h('p', {}, reasonText(r)),
      h(
        'div',
        { class: 'actions' },
        h('button', { class: 'primary', onclick: () => this.newGame() }, 'Rematch'),
        h('button', { class: 'secondary', onclick: () => closePanel() }, 'Look at the board'),
        h('button', { class: 'secondary', onclick: () => this.app.navigate('/') }, 'Home'),
      ),
    );
    openPanel('Game over', body);
  }

  // ---- view controls ----

  private flip() {
    this.setOrientation(other(this.orientation));
  }

  private setOrientation(c: Color) {
    if (c === this.orientation) return;
    this.orientation = c;
    this.view?.setOrientation(c);
    this.renderPlayers();
  }

  private cyclePreset() {
    const i = CAMERA_PRESETS.indexOf(this.preset);
    this.preset = CAMERA_PRESETS[(i + 1) % CAMERA_PRESETS.length];
    this.app.stage?.rig.setPreset(this.preset);
    this.renderControls();
  }

  // ---- rendering ----

  private renderPlayers() {
    const bottomColor = this.orientation;
    const topColor = other(bottomColor);
    for (const [ui, color] of [
      [this.top, topColor],
      [this.bottom, bottomColor],
    ] as const) {
      ui.name.textContent = NAME[color];
      ui.el.dataset.color = color;
      ui.shown = '';
    }
    this.renderClocks();
  }

  private renderClocks() {
    const g = this.game;
    // Before the first move no clock runs, but the side to move is still shown.
    const active = g.over ? null : (g.clock.active ?? g.turn);
    for (const ui of [this.top, this.bottom]) {
      const color = ui.el.dataset.color as Color;
      const ms = g.clock.remaining(color);
      const text = formatClock(ms);
      if (text !== ui.shown) {
        ui.shown = text;
        ui.clock.replaceChildren(...[...text].map((ch) => h('span', { class: /\d/.test(ch) ? 'ch' : 'sep' }, ch)));
        ui.clock.setAttribute('aria-label', `${NAME[color]} has ${text}`);
      }
      ui.el.classList.toggle('active', active === color);
      ui.el.classList.toggle('low', ms < 20_000);
    }
  }

  private renderMoves() {
    const hist = this.game.history();
    if (!hist.length) {
      this.moves.replaceChildren(h('div', { class: 'moves-title' }, 'Moves'), h('div', { class: 'empty' }, 'White to move.'));
      return;
    }
    const rows: HTMLElement[] = [];
    for (let i = 0; i < hist.length; i += 2) {
      const latest = (j: number) => (j === hist.length - 1 ? 'san latest' : 'san');
      rows.push(
        h(
          'li',
          {},
          h('span', { class: 'num' }, `${i / 2 + 1}.`),
          h('span', { class: latest(i) }, hist[i].san),
          hist[i + 1] ? h('span', { class: latest(i + 1) }, hist[i + 1].san) : h('span', {}),
        ),
      );
    }
    this.moves.replaceChildren(h('div', { class: 'moves-title' }, 'Moves'), h('ol', {}, ...rows));
    // Keep the newest move in view, on both layouts.
    this.moves.scrollTop = this.moves.scrollHeight;
    this.moves.scrollLeft = this.moves.scrollWidth;
  }

  private renderControls() {
    if (this.confirming) return;
    const s = getSettings();
    const is3d = !this.board2d;
    const g = this.game;
    const btn = (label: string, onclick: () => void, opts: { val?: string; danger?: boolean; disabled?: boolean } = {}) =>
      h(
        'button',
        { class: opts.danger ? 'tbtn danger' : 'tbtn', onclick, disabled: opts.disabled },
        label,
        opts.val ? h('span', { class: 'val' }, opts.val) : null,
      );
    const items = [
      btn('Flip', () => this.flip()),
      btn('View', () => this.cyclePreset(), { val: is3d ? PRESET_LABEL[this.preset] : '', disabled: !is3d }),
      btn('Sound', () => updateSettings({ sound: !s.sound }), { val: s.sound ? 'On' : 'Off' }),
      btn(is3d ? '2D' : '3D', () => updateSettings({ view: is3d ? '2d' : '3d' }), { disabled: !this.app.board3d && !is3d }),
    ];
    if (g.over) {
      items.push(btn('Rematch', () => this.newGame()), btn('Home', () => this.app.navigate('/')));
    } else {
      items.push(
        btn('Draw', () => this.confirmDraw(), { disabled: g.history().length < 2 }),
        btn('Resign', () => this.confirmResign(), { danger: true }),
      );
    }
    this.controls.replaceChildren(...items);
    // Sound label shows state for screen readers on the compact layout too.
    items[2].setAttribute('aria-label', `Sound ${s.sound ? 'on' : 'off'}`);
  }

  private confirm(text: string, yes: { label: string; danger?: boolean; run: () => void }, no: string) {
    this.confirming = true;
    const done = () => {
      this.confirming = false;
      this.renderControls();
    };
    this.controls.replaceChildren(
      h(
        'div',
        { class: 'confirm' },
        h('p', {}, text),
        h('button', { class: yes.danger ? 'tbtn danger' : 'tbtn', onclick: () => (done(), yes.run()) }, yes.label),
        h('button', { class: 'tbtn', onclick: done }, no),
      ),
    );
  }

  private confirmResign() {
    const side = this.game.turn;
    this.confirm(`${NAME[side]} resigns?`, { label: 'Resign', danger: true, run: () => this.game.resign(side) }, 'Keep playing');
  }

  private confirmDraw() {
    const side = this.game.turn;
    this.confirm(`${NAME[side]} offers a draw. ${NAME[other(side)]}, accept?`, { label: 'Accept', run: () => this.game.agreeDraw() }, 'Decline');
  }
}

function playerUi(pos: 'top' | 'bottom'): PlayerUi {
  const name = h('span', { class: 'name' });
  const clock = h('span', { class: 'clock', role: 'timer' });
  const el = h('div', { class: `player ${pos}` }, name, clock, h('span', { class: 'turn-mark' }));
  return { el, name, clock, shown: '' };
}

export function formatClock(ms: number): string {
  if (ms < 10_000) {
    const t = Math.floor(ms / 100);
    return `0:0${Math.floor(t / 10)}.${t % 10}`;
  }
  const s = Math.ceil(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

function reasonText(r: GameResult): string {
  const loser = r.winner ? NAME[other(r.winner)] : '';
  switch (r.reason) {
    case 'checkmate':
      return 'Checkmate.';
    case 'resign':
      return `${loser} resigned.`;
    case 'timeout':
      return `${loser} ran out of time.`;
    case 'timeout-insufficient':
      return 'Out of time, but the other side cannot mate.';
    case 'stalemate':
      return 'Stalemate.';
    case 'insufficient':
      return 'Neither side can mate.';
    case 'threefold':
      return 'The same position came up three times.';
    case 'fifty':
      return 'Fifty moves without a capture or a footman move.';
    case 'agreement':
      return 'Agreed draw.';
  }
}
