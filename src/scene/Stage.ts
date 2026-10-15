import * as THREE from 'three';
import { palette } from '../config/theme';
import { Animator } from './animator';
import { CameraRig, type Rect } from './CameraRig';
import { buildHall, LIGHT_POS, type Hall } from './hall';
import { hallEnvironment } from './materials';

export type StageMode = 'live' | 'static' | 'hidden';

const isTouch = () => typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;

export function webglAvailable(): boolean {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    return false;
  }
}

// Owns the renderer, the hall, the camera and the render loop.
export class Stage {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly rig = new CameraRig();
  readonly animator = new Animator();
  readonly hall: Hall;
  readonly canvas: HTMLCanvasElement;
  readonly root = new THREE.Group();

  private mode: StageMode | null = null;
  private timer = new THREE.Timer();
  private raf = 0;
  private listeners = new Set<(dt: number) => void>();
  private lowFps: (() => void) | null = null;
  private fps = new FpsWatch();
  private maxPixelRatio = isTouch() ? 1.5 : 2;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.timer.connect(document);
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, this.maxPixelRatio));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;

    this.scene.background = new THREE.Color(palette.ink);
    this.scene.fog = new THREE.Fog(palette.ink, 22, 58);
    this.scene.environment = hallEnvironment(this.renderer, LIGHT_POS);
    this.scene.environmentIntensity = 0.7;

    this.hall = buildHall();
    if (isTouch()) this.hall.setShadowQuality(1024);
    this.scene.add(this.hall.group, this.root);
  }

  setStill(still: boolean) {
    this.rig.still = still;
    this.animator.speed = still ? 0.15 : 1;
  }

  onFrame(fn: (dt: number) => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  onLowFps(fn: () => void) {
    this.lowFps = fn;
  }

  resize(W: number, H: number, boardRect: Rect) {
    this.renderer.setSize(W, H, false);
    this.rig.setViewport(W, H, boardRect);
    if (this.mode === 'static') this.renderOnce();
  }

  setMode(mode: StageMode) {
    if (mode === this.mode) return;
    // Coming back from 2D: jump to the current view instead of easing from
    // wherever the camera was left.
    if (mode === 'live' && this.mode !== null) this.rig.snap();
    this.mode = mode;
    this.canvas.style.visibility = mode === 'hidden' ? 'hidden' : 'visible';
    cancelAnimationFrame(this.raf);
    this.fps.reset();
    if (mode === 'live') this.start();
    else if (mode === 'static') this.renderOnce();
  }

  start() {
    this.timer.reset();
    const loop = (t: number) => {
      this.raf = requestAnimationFrame(loop);
      this.timer.update(t);
      this.frame();
    };
    cancelAnimationFrame(this.raf);
    this.raf = requestAnimationFrame(loop);
  }

  // Draws one settled frame. Used for the static backdrop in 2D mode.
  renderOnce() {
    this.animator.finishAll();
    this.rig.snap();
    this.rig.update(0);
    this.fitFog();
    this.renderer.render(this.scene, this.rig.camera);
  }

  // Projects a world point to CSS pixels.
  toScreen(p: THREE.Vector3): { x: number; y: number } {
    const v = p.clone().project(this.rig.camera);
    const r = this.canvas.getBoundingClientRect();
    return { x: r.left + ((v.x + 1) / 2) * r.width, y: r.top + ((1 - v.y) / 2) * r.height };
  }

  // Ray from a pointer position in CSS pixels.
  rayFrom(clientX: number, clientY: number): THREE.Raycaster {
    const r = this.canvas.getBoundingClientRect();
    const ndc = new THREE.Vector2(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
    const ray = new THREE.Raycaster();
    ray.setFromCamera(ndc, this.rig.camera);
    return ray;
  }

  private frame() {
    const dt = Math.min(0.1, Math.max(0, this.timer.getDelta()));
    this.animator.update(dt);
    this.hall.update(dt, this.rig.still);
    for (const fn of this.listeners) fn(dt);
    this.rig.update(dt);
    this.fitFog();
    this.renderer.render(this.scene, this.rig.camera);
    if (this.fps.sample(dt)) this.handleLowFps();
  }

  // Fog starts just past the board, so the board never fades but the hall does.
  private fitFog() {
    const fog = this.scene.fog as THREE.Fog;
    const d = this.rig.distance;
    fog.near = d + 2;
    fog.far = d + 38;
  }

  private handleLowFps() {
    // First lower the cost, then let the page offer 2D.
    this.renderer.setPixelRatio(1);
    this.hall.setShadowQuality(1024);
    this.lowFps?.();
  }
}

// Reports once when the average frame rate stays under 30 fps for 5 seconds,
// after a 3 second warm-up. ?fakeFps=20 in dev pretends the frame rate is low.
class FpsWatch {
  private elapsed = 0;
  private window: number[] = [];
  private fired = false;
  private fake = import.meta.env.DEV ? Number(new URLSearchParams(location.search).get('fakeFps')) || 0 : 0;

  reset() {
    this.elapsed = 0;
    this.window = [];
  }

  sample(dt: number): boolean {
    if (this.fired || document.hidden) return false;
    const d = this.fake ? 1 / this.fake : dt;
    this.elapsed += d;
    if (this.elapsed < 3) return false;
    this.window.push(d);
    let total = this.window.reduce((a, b) => a + b, 0);
    while (total > 5 && this.window.length > 1) total -= this.window.shift()!;
    if (total < 4.9) return false;
    const fps = this.window.length / total;
    if (fps < 30) {
      this.fired = true;
      return true;
    }
    return false;
  }
}
