import { unlockAudio } from './audio/sound';
import type { Board3D } from './scene/Board3D';
import type { Stage, StageMode } from './scene/Stage';
import { getSettings, onSettings, prefersReducedMotion, updateSettings } from './settings';
import { h } from './ui/dom';
import { GameScreen } from './ui/gameScreen';
import { HomeScreen } from './ui/home';
import { openMenu } from './ui/menu';
import { closePanel } from './ui/panels';
import { dismissToast, toast } from './ui/toast';

// Matches .panel width in styles/panels.css.
const PANEL_WIDTH = 400;

export interface Screen {
  readonly el: HTMLElement;
  readonly slot: HTMLElement;
  mount(): void;
  unmount(): void;
  stageMode(): StageMode;
  layout?(rect: DOMRect): void;
  impact?(kind: 'move' | 'capture'): void;
}

export interface AppOptions {
  ui: HTMLElement;
  stage: Stage | null;
  board3d: Board3D | null;
  hasLogo: boolean;
}

// Routes between screens and keeps the 3D scene sized to the layout.
export class App {
  readonly stage: Stage | null;
  readonly board3d: Board3D | null;
  private ui: HTMLElement;
  private screen: Screen | null = null;
  private brand: HTMLElement;
  private panelOpen = false;

  constructor(opts: AppOptions) {
    this.stage = opts.stage;
    this.board3d = opts.board3d;
    this.ui = opts.ui;

    this.brand = h(
      'button',
      { class: 'brand live', 'aria-label': 'Open Board, home', onclick: () => this.navigate('/') },
      opts.hasLogo ? h('span', { class: 'logo' }) : h('span', { class: 'wordmark' }, 'OPEN BOARD'),
    );
    const menu = h('button', { class: 'tbtn menu-btn live', onclick: () => this.openMenu() }, 'Menu');
    this.ui.append(this.brand, menu);

    addEventListener('popstate', () => this.route());
    addEventListener('resize', () => this.layout());
    addEventListener('ob:panel', (e) => {
      this.panelOpen = (e as CustomEvent<{ open: boolean }>).detail.open;
      this.layout();
    });
    addEventListener('pointerdown', unlockAudio, { capture: true });
    addEventListener('keydown', unlockAudio, { capture: true });
    new ResizeObserver(() => this.layout()).observe(this.ui);

    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    const applyMotion = () => this.stage?.setStill(prefersReducedMotion());
    motion.addEventListener('change', applyMotion);
    applyMotion();

    onSettings(() => this.applyStageMode());
    this.stage?.onLowFps(() => this.offer2d());
  }

  start() {
    this.route();
    this.stage?.rig.snap();
  }

  navigate(path: string) {
    if (location.pathname + location.search !== path) history.pushState(null, '', path);
    this.route();
  }

  // Called after anything that can move the board slot.
  layout() {
    const s = this.screen;
    if (!s) return;
    const rect = s.slot.getBoundingClientRect();
    const fit = { x: rect.left, y: rect.top, w: rect.width, h: rect.height };
    // A side panel covers the right of wide screens. Move the 3D board into
    // the space that is left, so the scene stays visible beside it.
    if (this.panelOpen && innerWidth >= 900) {
      const free = innerWidth - PANEL_WIDTH - 24;
      fit.x = 24;
      fit.w = Math.max(200, free - 24);
    } else if (this.panelOpen) {
      // On phones the panel is a bottom sheet. Fit the board above it.
      const sheet = document.querySelector<HTMLElement>('.panel');
      if (sheet) {
        const top = innerHeight - sheet.offsetHeight;
        fit.x = 16;
        fit.w = innerWidth - 32;
        fit.y = 56;
        fit.h = Math.max(160, top - 56 - 8);
      }
    }
    this.stage?.resize(innerWidth, innerHeight, fit);
    s.layout?.(rect);
  }

  applyStageMode() {
    if (!this.stage || !this.screen) return;
    this.stage.setMode(this.screen.stageMode());
  }

  impact(kind: 'move' | 'capture') {
    this.screen?.impact?.(kind);
  }

  private route() {
    closePanel();
    dismissToast();
    this.screen?.unmount();
    this.screen?.el.remove();
    const params = new URLSearchParams(location.search);
    let next: Screen;
    if (location.pathname === '/local') {
      next = new GameScreen(this, {
        tc: params.get('tc') ?? getSettings().timeControl,
        fen: params.get('fen') ?? undefined,
        clockScale: Number(params.get('clockScale')) || 1,
      });
    } else {
      if (location.pathname !== '/') history.replaceState(null, '', '/');
      next = new HomeScreen(this);
    }
    this.screen = next;
    this.ui.prepend(next.el);
    this.brand.hidden = next instanceof HomeScreen;
    document.title = next instanceof HomeScreen ? 'Open Board' : 'Game on this device - Open Board';
    next.mount();
    this.applyStageMode();
    this.layout();
  }

  private openMenu() {
    const inGame = this.screen instanceof GameScreen;
    openMenu({ inGame, leaveGame: () => this.navigate('/') });
  }

  private offer2d() {
    const s = getSettings();
    if (s.fpsPrompt === 'never' || s.view === '2d') return;
    toast('Low frame rate. Switch to the 2D board?', [
      { label: 'Switch', onClick: () => updateSettings({ view: '2d' }) },
      { label: 'Keep 3D', onClick: () => updateSettings({ fpsPrompt: 'never' }) },
    ]);
  }
}
