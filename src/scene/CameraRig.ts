import * as THREE from 'three';
import type { Color } from 'chess.js';
import { BOARD } from './textures';

export type CameraPreset = 'player' | 'top' | 'low';
export const CAMERA_PRESETS: CameraPreset[] = ['player', 'top', 'low'];

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

interface View {
  az: number;
  polar: number;
  dist: number;
  offX: number;
  offY: number;
}

// Home view angle around the board, in landscape and portrait.
const HOME_AZ: [number, number] = [0.55, 0.32];

// Polar angle (from straight down) for each preset, in landscape and portrait.
const POLAR: Record<CameraPreset, [number, number]> = {
  player: [0.74, 0.62],
  top: [0.05, 0.05],
  low: [1.0, 0.86],
};
const HOME_POLAR: [number, number] = [0.98, 0.66];

export class CameraRig {
  readonly camera = new THREE.PerspectiveCamera(32, 1, 0.5, 120);
  mode: 'home' | 'play' = 'home';
  preset: CameraPreset = 'player';
  orientation: Color = 'w';
  // Disables drift, shake and smoothing.
  still = false;

  private W = 1;
  private H = 1;
  private rect: Rect = { x: 0, y: 0, w: 1, h: 1 };
  private cur: View | null = null;
  private goal: View = { az: 0, polar: 0.7, dist: 20, offX: 0, offY: 0 };
  private time = 0;
  private shakeAmp = 0;
  private dirty = true;
  private readonly fitPoints: THREE.Vector3[];
  private readonly target = new THREE.Vector3(0, 0, 0);

  constructor() {
    const w = BOARD.width / 2;
    const d = BOARD.depth / 2;
    this.fitPoints = [];
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        this.fitPoints.push(new THREE.Vector3(sx * w, 0.07, sz * d));
        this.fitPoints.push(new THREE.Vector3(sx * 3.6, 1.45, sz * 3.6));
      }
    }
  }

  setViewport(W: number, H: number, rect: Rect) {
    this.W = Math.max(1, W);
    this.H = Math.max(1, H);
    this.rect = rect;
    const aspect = this.W / this.H;
    this.camera.aspect = aspect;
    // Keep at least 36 degrees across, so tall phone screens do not push the
    // camera far away.
    const minAcross = (36 * Math.PI) / 180;
    const vfov = Math.max(32, (2 * Math.atan(Math.tan(minAcross / 2) / aspect) * 180) / Math.PI);
    this.camera.fov = Math.min(vfov, 62);
    this.dirty = true;
  }

  // Current distance from the board center, for fog.
  get distance() {
    return this.cur?.dist ?? this.goal.dist;
  }

  setMode(mode: 'home' | 'play') {
    this.mode = mode;
    this.dirty = true;
  }

  setPreset(p: CameraPreset) {
    this.preset = p;
    this.dirty = true;
  }

  setOrientation(c: Color) {
    if (c === this.orientation) return;
    this.orientation = c;
    this.dirty = true;
  }

  shake(strength = 1) {
    if (!this.still) this.shakeAmp = Math.max(this.shakeAmp, 0.05 * strength);
  }

  // Jump to the goal with no transition.
  snap() {
    this.computeGoal();
    this.cur = { ...this.goal };
  }

  update(dt: number) {
    this.time += dt;
    if (this.dirty) this.computeGoal();
    if (!this.cur) this.cur = { ...this.goal };

    const goal = { ...this.goal };
    if (this.mode === 'home' && !this.still) {
      goal.az += Math.sin((this.time / 52) * Math.PI * 2) * 0.1;
      goal.polar += Math.sin((this.time / 37) * Math.PI * 2) * 0.025;
    }

    const k = this.still ? 1 : 1 - Math.exp(-dt * 2.6);
    const c = this.cur;
    c.az += (goal.az - c.az) * k;
    c.polar += (goal.polar - c.polar) * k;
    c.dist += (goal.dist - c.dist) * k;
    c.offX += (goal.offX - c.offX) * k;
    c.offY += (goal.offY - c.offY) * k;

    this.place(c);
    this.camera.setViewOffset(this.W, this.H, c.offX, c.offY, this.W, this.H);

    if (this.shakeAmp > 0.0005) {
      const a = this.shakeAmp;
      this.camera.position.x += (Math.random() - 0.5) * a;
      this.camera.position.y += (Math.random() - 0.5) * a;
      this.camera.position.z += (Math.random() - 0.5) * a;
      this.shakeAmp *= Math.exp(-dt * 14);
    } else {
      this.shakeAmp = 0;
    }
  }

  private portrait() {
    return this.W / this.H < 0.9;
  }

  private computeGoal() {
    this.dirty = false;
    const p = this.portrait() ? 1 : 0;
    const base = this.orientation === 'w' ? 0 : Math.PI;
    let az: number;
    let polar: number;
    if (this.mode === 'home') {
      az = base + HOME_AZ[p];
      polar = HOME_POLAR[p];
    } else {
      az = base;
      polar = POLAR[this.preset][p];
    }
    // Keep the turn short when the orientation flips.
    if (this.cur) {
      while (az - this.cur.az > Math.PI) az -= Math.PI * 2;
      while (az - this.cur.az < -Math.PI) az += Math.PI * 2;
      // A flip of exactly half a turn always goes the same way.
      if (Math.abs(Math.abs(az - this.cur.az) - Math.PI) < 0.01) az = this.cur.az + Math.PI;
    }
    const { dist, offX, offY } = this.fit(az, polar);
    this.goal = { az, polar, dist, offX, offY };
  }

  private place(v: View) {
    const sinP = Math.sin(v.polar);
    this.camera.position.set(
      this.target.x + v.dist * sinP * Math.sin(v.az),
      this.target.y + v.dist * Math.cos(v.polar),
      this.target.z + v.dist * sinP * Math.cos(v.az),
    );
    this.camera.up.set(0, 1, 0);
    // Looking straight down needs an up vector along the board.
    if (v.polar < 0.2) this.camera.up.set(-Math.sin(v.az), 0, -Math.cos(v.az));
    this.camera.lookAt(this.target);
  }

  // Distance and pixel offset that fit the board inside the layout rect.
  private fit(az: number, polar: number) {
    const cam = this.camera;
    cam.clearViewOffset();
    cam.aspect = this.W / this.H;
    cam.updateProjectionMatrix();
    const margin = this.portrait() ? 0.99 : 0.94;
    const allowW = (this.rect.w / this.W) * 2 * margin;
    const allowH = (this.rect.h / this.H) * 2 * margin;
    let dist = 24;
    let box = { minX: 0, maxX: 0, minY: 0, maxY: 0 };
    for (let i = 0; i < 6; i++) {
      this.place({ az, polar, dist, offX: 0, offY: 0 });
      cam.updateMatrixWorld();
      box = this.project();
      const s = Math.max((box.maxX - box.minX) / allowW, (box.maxY - box.minY) / allowH);
      if (Math.abs(s - 1) < 0.002) break;
      dist *= s;
    }
    const cx = (box.minX + box.maxX) / 2;
    const cy = (box.minY + box.maxY) / 2;
    const wantX = ((this.rect.x + this.rect.w / 2) / this.W) * 2 - 1;
    const wantY = 1 - ((this.rect.y + this.rect.h / 2) / this.H) * 2;
    return {
      dist,
      offX: -(wantX - cx) * (this.W / 2),
      offY: (wantY - cy) * (this.H / 2),
    };
  }

  private project() {
    const v = new THREE.Vector3();
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    for (const p of this.fitPoints) {
      v.copy(p).project(this.camera);
      minX = Math.min(minX, v.x);
      maxX = Math.max(maxX, v.x);
      minY = Math.min(minY, v.y);
      maxY = Math.max(maxY, v.y);
    }
    return { minX, maxX, minY, maxY };
  }
}
