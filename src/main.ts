import '@fontsource/germania-one/latin-400.css';
import '@fontsource/alegreya-sans/latin-400.css';
import '@fontsource/alegreya-sans/latin-500.css';
import '@fontsource/alegreya-sans/latin-700.css';
import './styles/base.css';
import './styles/home.css';
import './styles/game.css';
import './styles/panels.css';

import { App } from './app';
import { Board3D } from './scene/Board3D';
import { PieceLibrary } from './scene/pieces/PieceLibrary';
import { Stage, webglAvailable } from './scene/Stage';
import { getSettings, updateSettings } from './settings';

const DISPLAY_FONT = 'Germania One';

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img.naturalWidth > 0 ? img : null);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

async function boot() {
  const ui = document.getElementById('ui')!;
  const canvas = document.getElementById('scene') as HTMLCanvasElement;

  // Board textures draw text, so the fonts must be ready first.
  await Promise.all([
    document.fonts.load(`400 40px "${DISPLAY_FONT}"`),
    document.fonts.load('400 16px "Alegreya Sans"'),
    document.fonts.load('500 16px "Alegreya Sans"'),
    document.fonts.load('700 16px "Alegreya Sans"'),
  ]).catch(() => undefined);
  const logo = await loadImage('/logo.png');
  if (logo) document.documentElement.style.setProperty('--logo', 'url("/logo.png")');

  let stage: Stage | null = null;
  let board3d: Board3D | null = null;
  let app: App | null = null;
  if (webglAvailable()) {
    try {
      stage = new Stage(canvas);
      const library = new PieceLibrary();
      await library.load();
      board3d = new Board3D(stage, library, {
        logo,
        displayFont: DISPLAY_FONT,
        onImpact: (kind) => app?.impact(kind),
      });
    } catch (err) {
      console.error('3D scene failed, using the 2D board.', err);
      stage = null;
      board3d = null;
    }
  }
  if (!stage) {
    canvas.remove();
    if (getSettings().view === '3d') updateSettings({ view: '2d' });
  }

  app = new App({ ui, stage, board3d, hasLogo: !!logo });
  app.start();
  if (import.meta.env.DEV) {
    // Saves the canvas at full resolution to .shots/<name>.png (see vite.config.ts).
    // Optional crop in CSS px, enlarged by `zoom`.
    const shot = async (name: string, crop?: [number, number, number, number], zoom = 2) => {
      if (!stage) return 'no stage';
      stage.rig.update(0);
      stage.renderer.render(stage.scene, stage.rig.camera);
      let src: HTMLCanvasElement = canvas;
      if (crop) {
        const k = canvas.width / canvas.clientWidth;
        const [x, y, w, h] = crop;
        src = document.createElement('canvas');
        src.width = w * zoom;
        src.height = h * zoom;
        src.getContext('2d')!.drawImage(canvas, x * k, y * k, w * k, h * k, 0, 0, w * zoom, h * zoom);
      }
      const blob = await new Promise<Blob | null>((r) => src.toBlob(r, 'image/png'));
      return blob ? (await fetch(`/__shot?name=${name}`, { method: 'POST', body: blob })).status : 'no blob';
    };
    // Test driver: plays moves like "e2e4 e7e5" through real pointer events.
    const tap = async (sq: string) => {
      const view = (app as unknown as { screen: { view: unknown } }).screen.view as
        | { squareScreenPos(s: string, h?: number): { x: number; y: number }; el?: HTMLElement }
        | undefined;
      if (!view) return;
      const is3d = view === (board3d as unknown);
      const p = is3d ? view.squareScreenPos(sq, 0.02) : view.squareScreenPos(sq);
      const target = is3d ? canvas : view.el!.querySelector('.b2d-surface')!;
      const o = { clientX: p.x, clientY: p.y, pointerId: 7, bubbles: true, button: 0, isPrimary: true, pointerType: 'mouse' };
      target.dispatchEvent(new PointerEvent('pointerdown', o));
      target.dispatchEvent(new PointerEvent('pointerup', o));
      await new Promise((r) => setTimeout(r, 60));
    };
    const playMoves = async (moves: string, gap = 700) => {
      for (const mv of moves.split(' ')) {
        await tap(mv.slice(0, 2));
        await tap(mv.slice(2, 4));
        await new Promise((r) => setTimeout(r, gap));
      }
    };
    Object.assign(window, { __ob: { app, stage, board3d, shot, tap, play: playMoves } });
  }
  document.getElementById('boot')?.remove();
}

void boot();
