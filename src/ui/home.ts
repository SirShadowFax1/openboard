import { Chess } from 'chess.js';
import { TIME_CONTROLS } from '../config/timeControls';
import type { App, Screen } from '../app';
import { getSettings, updateSettings } from '../settings';
import { h } from './dom';

// Home: the hall, the board, one Play button and the time picker.
export class HomeScreen implements Screen {
  readonly el: HTMLElement;
  readonly slot: HTMLElement;
  private controls: HTMLElement;

  constructor(private app: App) {
    this.slot = h('div', { class: 'board-slot' });
    this.controls = h('div', { class: 'home-controls live' });
    this.el = h('main', { class: 'home' }, h('h1', { class: 'sr-only' }, 'Open Board'), this.slot, this.controls);
    this.showPlay();
  }

  mount() {
    const view = this.app.board3d;
    if (view) {
      view.setInput(null);
      view.setSelection(null, []);
      view.setLastMove(null);
      view.setCheck(null);
      view.setOrientation('w');
      view.sync(startPieces());
    }
    this.app.stage?.rig.setMode('home');
  }

  unmount() {}

  stageMode() {
    return getSettings().view === '3d' ? 'live' : 'static';
  }

  private showPlay() {
    const tc = getSettings().timeControl;
    const options = TIME_CONTROLS.map((t) =>
      h('button', {
        role: 'radio',
        'aria-checked': String(t.id === tc),
        onclick: (e: Event) => {
          updateSettings({ timeControl: t.id });
          for (const b of picker.children) b.setAttribute('aria-checked', String(b === e.currentTarget));
        },
      }, t.id),
    );
    const picker = h('div', { class: 'picker', role: 'radiogroup', 'aria-label': 'Time control' }, ...options);
    const play = h('button', { class: 'play-btn', onclick: () => this.showModes() }, 'Play');
    this.controls.replaceChildren(picker, play);
  }

  private showModes() {
    const tc = getSettings().timeControl;
    const online = h(
      'button',
      { class: 'mode-btn', disabled: true },
      h('span', { class: 'name' }, 'Online'),
      h('span', { class: 'note' }, 'Not open yet'),
    );
    const local = h(
      'button',
      { class: 'mode-btn', onclick: () => this.app.navigate(`/local?${new URLSearchParams({ tc })}`) },
      h('span', { class: 'name' }, 'This device'),
      h('span', { class: 'note' }, `Two players, ${tc}`),
    );
    const back = h('button', { class: 'tbtn', onclick: () => this.showPlay() }, 'Back');
    this.controls.replaceChildren(h('div', { class: 'mode-choice' }, online, local, back));
    local.focus({ preventScroll: true });
  }
}

export function startPieces() {
  const out = [];
  for (const row of new Chess().board()) for (const p of row) if (p) out.push({ square: p.square, type: p.type, color: p.color });
  return out;
}
