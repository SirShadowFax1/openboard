import * as THREE from 'three';
import type { Color, Move, PieceSymbol, Square } from 'chess.js';
import { ROLE_BY_SYMBOL, ROLE_YAW, sideOf } from '../config/pieces';
import { palette, stone } from '../config/theme';
import { fileOf, rankOf, squareAt, type BoardInput, type BoardPiece, type BoardView, type MoveSource, type Target } from '../game/types';
import { getSettings } from '../settings';
import { ease } from './animator';
import { TABLE_TOP, scaleUv } from './hall';
import type { PieceLibrary } from './pieces/PieceLibrary';
import type { Stage } from './Stage';
import { BOARD, frameMaps, roughStone, softDot, squareMaps } from './textures';

export const FRAME_TOP = 0.07;
const HOVER = 0.16; // selected piece floats this high
const CARRY = 0.42; // carried piece height
const OVERLAY_Y = 0.004;

export type Impact = 'move' | 'capture';

const sqX = (sq: Square) => fileOf(sq) - 3.5;
const sqZ = (sq: Square) => 3.5 - rankOf(sq);

export interface Board3DOptions {
  logo: HTMLImageElement | null;
  displayFont: string;
  onImpact?: (kind: Impact) => void;
}

export class Board3D implements BoardView {
  readonly group = new THREE.Group();
  private pieces = new Map<Square, THREE.Object3D>();
  private piecesGroup = new THREE.Group();
  private overlays = new THREE.Group();
  private input: BoardInput | null = null;
  private queue: Promise<void> = Promise.resolve();
  private moving = new Set<THREE.Object3D>();
  private hovered: Square | null = null;

  private lastFrom: THREE.Mesh;
  private lastTo: THREE.Mesh;
  private selected: THREE.Mesh;
  private check: THREE.Mesh;
  private dropTarget: THREE.Mesh;
  private dots: THREE.Mesh[] = [];
  private rings: THREE.Mesh[] = [];
  private dotGeo = new THREE.CircleGeometry(0.15, 28);
  private ringGeo = new THREE.RingGeometry(0.4, 0.47, 40);
  private markMat: THREE.MeshBasicMaterial;

  private drag: {
    pointerId: number;
    from: Square;
    startX: number;
    startY: number;
    dragging: boolean;
    obj: THREE.Object3D | null;
  } | null = null;

  constructor(
    private stage: Stage,
    private library: PieceLibrary,
    private opts: Board3DOptions,
  ) {
    this.buildSlab();
    this.group.add(this.piecesGroup, this.overlays);

    const tint = (color: string, opacity: number) =>
      new THREE.MeshStandardMaterial({ color, transparent: true, opacity, depthWrite: false, roughness: 0.8 });
    const square = () => new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    this.lastFrom = new THREE.Mesh(square(), tint('#d9a24f', 0.5));
    this.lastTo = new THREE.Mesh(square(), this.lastFrom.material);
    this.selected = new THREE.Mesh(square(), tint('#e0ad5c', 0.68));
    // Check: a red glow on the square and a red ring around the king's base.
    this.check = new THREE.Mesh(
      new THREE.PlaneGeometry(1.7, 1.7).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({
        color: palette.red,
        map: softDot(128),
        transparent: true,
        opacity: 1,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.4, 0.47, 48).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: palette.red, transparent: true, opacity: 0.95, depthWrite: false }),
    );
    ring.position.y = 0.003;
    this.check.add(ring);
    this.dropTarget = new THREE.Mesh(square(), new THREE.MeshBasicMaterial({ map: outlineTexture(), transparent: true, depthWrite: false }));
    // Unlit bronze, so legal moves read on light squares, dark squares and in shadow.
    this.markMat = new THREE.MeshBasicMaterial({ color: palette.bronzeBright, transparent: true, opacity: 0.8, depthWrite: false });
    for (const m of [this.lastFrom, this.lastTo, this.selected, this.check, this.dropTarget]) {
      m.visible = false;
      m.renderOrder = 1;
      this.overlays.add(m);
    }
    this.overlays.position.y = OVERLAY_Y;

    const canvas = stage.canvas;
    canvas.addEventListener('pointerdown', this.onDown);
    canvas.addEventListener('pointermove', this.onMove);
    canvas.addEventListener('pointerup', this.onUp);
    canvas.addEventListener('pointercancel', this.onCancel);
    stage.root.add(this.group);
  }

  dispose() {
    const canvas = this.stage.canvas;
    canvas.removeEventListener('pointerdown', this.onDown);
    canvas.removeEventListener('pointermove', this.onMove);
    canvas.removeEventListener('pointerup', this.onUp);
    canvas.removeEventListener('pointercancel', this.onCancel);
    this.stage.root.remove(this.group);
  }

  setInput(input: BoardInput | null) {
    this.input = input;
    this.stage.canvas.style.cursor = input ? 'pointer' : 'default';
  }

  setOrientation(color: Color) {
    this.stage.rig.setOrientation(color);
  }

  sync(list: BoardPiece[]) {
    this.stage.animator.finishAll();
    this.reconcile(list);
  }

  setSelection(square: Square | null, targets: Target[]) {
    for (const d of [...this.dots, ...this.rings]) d.visible = false;
    if (square) {
      this.place(this.selected, square);
      this.selected.visible = true;
    } else {
      this.selected.visible = false;
    }
    let di = 0;
    let ri = 0;
    for (const t of targets) {
      const pool = t.capture ? this.rings : this.dots;
      const i = t.capture ? ri++ : di++;
      if (!pool[i]) {
        const m = new THREE.Mesh(t.capture ? this.ringGeo : this.dotGeo, this.markMat);
        m.rotation.x = -Math.PI / 2;
        m.renderOrder = 2;
        this.overlays.add(m);
        pool[i] = m;
      }
      pool[i].position.set(sqX(t.square), 0.002, sqZ(t.square));
      pool[i].visible = true;
    }
    this.setHover(square);
  }

  setLastMove(move: { from: Square; to: Square } | null) {
    this.lastFrom.visible = this.lastTo.visible = !!move;
    if (move) {
      this.place(this.lastFrom, move.from);
      this.place(this.lastTo, move.to);
    }
  }

  setCheck(square: Square | null) {
    this.check.visible = !!square;
    if (square) this.place(this.check, square);
  }

  squareScreenPos(square: Square, height = 0.3) {
    return this.stage.toScreen(new THREE.Vector3(sqX(square), height, sqZ(square)));
  }

  skip() {
    this.stage.animator.finishAll();
  }

  playMove(move: Move, source: MoveSource, list: BoardPiece[]): Promise<void> {
    this.stage.animator.finishAll();
    const obj = this.pieces.get(move.from);
    if (!obj) {
      this.reconcile(list);
      return Promise.resolve();
    }
    // Update the square map now. Motion catches up.
    let victim: THREE.Object3D | null = null;
    if (move.captured) {
      const capSq = move.isEnPassant() ? (`${move.to[0]}${move.from[1]}` as Square) : move.to;
      victim = this.pieces.get(capSq) ?? null;
      this.pieces.delete(capSq);
    }
    this.pieces.delete(move.from);
    this.pieces.set(move.to, obj);
    obj.userData.square = move.to;

    let rook: THREE.Object3D | null = null;
    let rookTo: Square | null = null;
    if (move.isKingsideCastle() || move.isQueensideCastle()) {
      const rank = move.from[1];
      const rookFrom = `${move.isKingsideCastle() ? 'h' : 'a'}${rank}` as Square;
      rookTo = `${move.isKingsideCastle() ? 'f' : 'd'}${rank}` as Square;
      rook = this.pieces.get(rookFrom) ?? null;
      if (rook) {
        this.pieces.delete(rookFrom);
        this.pieces.set(rookTo, rook);
        rook.userData.square = rookTo;
      }
    }
    if (this.hovered === move.from) this.hovered = null;

    const run = async () => {
      this.moving.add(obj);
      const jobs: Promise<void>[] = [];
      const hop = move.piece === 'n';
      jobs.push(
        this.carry(obj, move.to, source, hop, () => {
          if (victim) this.kill(victim, obj);
        }).then(() => this.opts.onImpact?.(victim ? 'capture' : 'move')),
      );
      if (rook && rookTo) {
        const r = rook;
        const to = rookTo;
        jobs.push(this.stage.animator.wait(0.12).then(() => this.carry(r, to, 'click', false)));
      }
      await Promise.all(jobs);
      if (victim) this.stage.rig.shake(1);
      this.moving.delete(obj);
      if (move.promotion) this.promote(move.to, move.color, move.promotion);
      this.reconcile(list);
    };
    this.queue = this.queue.then(run, run);
    return this.queue;
  }

  // ---- building ----

  private buildSlab() {
    const W = BOARD.width;
    const D = BOARD.depth;
    const bevel = 0.05;
    const outer = new THREE.Shape();
    outer.moveTo(-W / 2, -D / 2);
    outer.lineTo(W / 2, -D / 2);
    outer.lineTo(W / 2, D / 2);
    outer.lineTo(-W / 2, D / 2);
    outer.lineTo(-W / 2, -D / 2);
    const h = 4 + bevel;
    const hole = new THREE.Path();
    hole.moveTo(-h, -h);
    hole.lineTo(-h, h);
    hole.lineTo(h, h);
    hole.lineTo(h, -h);
    hole.lineTo(-h, -h);
    outer.holes.push(hole);
    const depth = FRAME_TOP - TABLE_TOP - 2 * bevel;
    const geo = new THREE.ExtrudeGeometry(outer, {
      depth,
      bevelEnabled: true,
      bevelThickness: bevel,
      bevelSize: bevel,
      bevelSegments: 3,
      curveSegments: 1,
    });
    geo.rotateX(-Math.PI / 2);
    scaleUv(geo, 1 / W, 1 / D);

    const top = frameMaps(this.opts.logo, this.opts.displayFont);
    const sideMaps = roughStone(61, stone.frame, 0.4, 256, 4);
    for (const t of [sideMaps.map, sideMaps.bump]) t.repeat.set(8, 8);
    const topMat = new THREE.MeshStandardMaterial({
      map: top.map,
      bumpMap: top.bump,
      bumpScale: 2.2,
      roughnessMap: top.orm,
      metalnessMap: top.orm,
      roughness: 1,
      metalness: 1,
    });
    const sideMat = new THREE.MeshStandardMaterial({ map: sideMaps.map, bumpMap: sideMaps.bump, roughness: 0.8 });
    const frame = new THREE.Mesh(geo, [topMat, sideMat]);
    frame.position.y = TABLE_TOP + bevel;
    frame.receiveShadow = true;
    frame.castShadow = true;
    this.group.add(frame);

    const sq = squareMaps();
    const surface = new THREE.Mesh(
      new THREE.PlaneGeometry(8, 8).rotateX(-Math.PI / 2),
      new THREE.MeshStandardMaterial({
        map: sq.map,
        bumpMap: sq.bump,
        bumpScale: 1.4,
        roughnessMap: sq.orm,
        roughness: 1,
      }),
    );
    surface.receiveShadow = true;
    this.group.add(surface);
  }

  // ---- pieces ----

  private reconcile(list: BoardPiece[]) {
    const want = new Map(list.map((p) => [p.square, p]));
    for (const [sq, obj] of this.pieces) {
      const p = want.get(sq);
      if (!p || obj.userData.symbol !== p.type || obj.userData.color !== p.color) {
        this.piecesGroup.remove(obj);
        this.pieces.delete(sq);
      }
    }
    for (const p of list) {
      let obj = this.pieces.get(p.square);
      if (!obj) {
        obj = this.makePiece(p.type, p.color);
        this.pieces.set(p.square, obj);
        this.piecesGroup.add(obj);
      }
      obj.userData.square = p.square;
      if (!this.moving.has(obj)) {
        obj.position.set(sqX(p.square), p.square === this.hovered ? HOVER : 0, sqZ(p.square));
        obj.rotation.set(0, obj.userData.baseRotY, 0);
        obj.scale.setScalar(1);
      }
    }
  }

  private makePiece(type: PieceSymbol, color: Color) {
    const role = ROLE_BY_SYMBOL[type];
    const obj = this.library.create(sideOf(color), role);
    // Models face +z. Light pieces face the dark side.
    const rotY = (color === 'w' ? Math.PI : 0) + ROLE_YAW[role];
    obj.rotation.y = rotY;
    obj.userData.baseRotY = rotY;
    obj.userData.symbol = type;
    obj.userData.color = color;
    return obj;
  }

  private promote(square: Square, color: Color, type: PieceSymbol) {
    const old = this.pieces.get(square);
    if (old) this.piecesGroup.remove(old);
    const obj = this.makePiece(type, color);
    obj.position.set(sqX(square), 0, sqZ(square));
    obj.userData.square = square;
    this.pieces.set(square, obj);
    this.piecesGroup.add(obj);
    obj.scale.setScalar(0.85);
    void this.stage.animator.tween(0.18, (k) => obj.scale.setScalar(0.85 + 0.15 * k), ease.outCubic);
  }

  // Lift, travel and set down with a short settle. onDrop runs as it starts to fall.
  private async carry(obj: THREE.Object3D, to: Square, source: MoveSource, hop: boolean, onDrop?: () => void) {
    const a = this.stage.animator;
    const start = obj.position.clone();
    const end = new THREE.Vector3(sqX(to), 0, sqZ(to));
    const dist = Math.hypot(end.x - start.x, end.z - start.z);
    const peak = hop ? 0.7 : CARRY;
    const baseRot = obj.userData.baseRotY as number;

    if (source === 'drag') {
      // Already carried by the pointer. Slide over the square, then drop.
      const from = obj.position.clone();
      await a.tween(0.07, (k) => {
        obj.position.x = from.x + (end.x - from.x) * k;
        obj.position.z = from.z + (end.z - from.z) * k;
      }, ease.outQuad);
    } else {
      if (start.y < peak * 0.6) {
        const y0 = start.y;
        await a.tween(0.13, (k) => (obj.position.y = y0 + (peak * 0.6 - y0) * k), ease.outCubic);
      }
      const y0 = obj.position.y;
      const yEnd = 0.1;
      const arc = Math.max(0, peak - Math.max(y0, yEnd));
      const dur = Math.min(0.5, Math.max(0.26, 0.2 + dist * 0.045));
      // Lean into the direction of travel.
      const dir = new THREE.Vector3(end.x - start.x, 0, end.z - start.z).normalize();
      const axis = new THREE.Vector3(dir.z, 0, -dir.x);
      await a.tween(dur, (k) => {
        obj.position.x = start.x + (end.x - start.x) * k;
        obj.position.z = start.z + (end.z - start.z) * k;
        obj.position.y = y0 + (yEnd - y0) * k + arc * Math.sin(Math.PI * k);
        const lean = Math.sin(Math.PI * k) * 0.09;
        obj.rotation.set(0, baseRot, 0);
        if (dist > 0.01) obj.rotateOnWorldAxis(axis, lean);
      }, ease.inOutSine);
    }
    onDrop?.();
    const yd = obj.position.y;
    obj.rotation.set(0, baseRot, 0);
    await a.tween(Math.max(0.06, 0.04 + yd * 0.22), (k) => (obj.position.y = yd * (1 - k)), ease.inQuad);
    obj.position.set(end.x, 0, end.z);
    // Settle: a tiny rebound, felt more than seen.
    await a.tween(0.09, (k) => (obj.position.y = Math.sin(Math.PI * k) * 0.012), ease.linear);
    obj.position.y = 0;
  }

  // Phase 1 capture: the piece tips over away from the attacker and fades.
  // Phase 5 replaces this with the attack and death animations.
  private kill(victim: THREE.Object3D, attacker: THREE.Object3D) {
    if (!getSettings().animations) {
      this.piecesGroup.remove(victim);
      return;
    }
    const a = this.stage.animator;
    const dir = new THREE.Vector3().subVectors(victim.position, attacker.position).setY(0);
    if (dir.lengthSq() < 1e-6) dir.set(0, 0, 1);
    dir.normalize();
    const axis = new THREE.Vector3(dir.z, 0, -dir.x);
    const mats: THREE.Material[] = [];
    victim.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh) return;
      const m = (mesh.material as THREE.Material).clone();
      m.transparent = true;
      mesh.material = m;
      mesh.castShadow = false;
      mats.push(m);
    });
    const p0 = victim.position.clone();
    const r0 = victim.rotation.clone();
    void a
      .tween(0.32, (k) => {
        victim.rotation.copy(r0);
        victim.rotateOnWorldAxis(axis, k * 1.35);
        victim.position.set(p0.x + dir.x * k * 0.3, p0.y - k * 0.05, p0.z + dir.z * k * 0.3);
      }, ease.inQuad)
      .then(() => a.tween(0.26, (k) => mats.forEach((m) => ((m as THREE.MeshStandardMaterial).opacity = 1 - k)), ease.linear))
      .then(() => {
        this.piecesGroup.remove(victim);
        mats.forEach((m) => m.dispose());
      });
  }

  // ---- highlights ----

  private place(mesh: THREE.Object3D, sq: Square) {
    mesh.position.set(sqX(sq), 0, sqZ(sq));
  }

  // The selected piece floats a little. Others sit down.
  private setHover(sq: Square | null) {
    if (sq === this.hovered) return;
    const a = this.stage.animator;
    const prev = this.hovered ? this.pieces.get(this.hovered) : undefined;
    this.hovered = sq;
    if (prev && !this.moving.has(prev) && prev !== this.drag?.obj) {
      const y0 = prev.position.y;
      void a.tween(0.12, (k) => (prev.position.y = y0 * (1 - k)), ease.inQuad).then(() => this.opts.onImpact?.('move'));
    }
    const next = sq ? this.pieces.get(sq) : undefined;
    if (next && !this.moving.has(next)) {
      const y0 = next.position.y;
      void a.tween(0.14, (k) => (next.position.y = y0 + (HOVER - y0) * k), ease.outCubic);
    }
  }

  // ---- pointer ----

  private squareFromPlane(ray: THREE.Raycaster): { sq: Square | null; point: THREE.Vector3 | null } {
    const p = new THREE.Vector3();
    const hit = ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), p);
    if (!hit) return { sq: null, point: null };
    const f = Math.floor(p.x + 4);
    const r = Math.floor(4 - p.z);
    if (f < 0 || f > 7 || r < 0 || r > 7) return { sq: null, point: p };
    return { sq: squareAt(f, r), point: p };
  }

  private squareAtPointer(e: PointerEvent): Square | null {
    const ray = this.stage.rayFrom(e.clientX, e.clientY);
    const hits = ray.intersectObjects([...this.pieces.values()], true);
    for (const h of hits) {
      let o: THREE.Object3D | null = h.object;
      while (o && !o.userData.square) o = o.parent;
      if (o?.userData.square) return o.userData.square as Square;
    }
    return this.squareFromPlane(ray).sq;
  }

  private onDown = (e: PointerEvent) => {
    if (!this.input || e.button > 0) return;
    if (this.stage.animator.busy) this.skip();
    const sq = this.squareAtPointer(e);
    if (!sq) {
      this.input.pressOff();
      return;
    }
    const res = this.input.press(sq);
    if (res !== 'drag') return;
    try {
      this.stage.canvas.setPointerCapture(e.pointerId);
    } catch {
      // Some pointers cannot be captured. Dragging still works inside the canvas.
    }
    this.drag = { pointerId: e.pointerId, from: sq, startX: e.clientX, startY: e.clientY, dragging: false, obj: this.pieces.get(sq) ?? null };
  };

  private onMove = (e: PointerEvent) => {
    const d = this.drag;
    if (!d || e.pointerId !== d.pointerId) return;
    if (!d.dragging && Math.hypot(e.clientX - d.startX, e.clientY - d.startY) > 6) {
      d.dragging = true;
      if (d.obj) this.moving.add(d.obj);
    }
    if (!d.dragging || !d.obj) return;
    const { sq, point } = this.squareFromPlane(this.stage.rayFrom(e.clientX, e.clientY));
    if (point) {
      d.obj.position.set(Math.max(-4.6, Math.min(4.6, point.x)), CARRY, Math.max(-4.6, Math.min(4.6, point.z)));
    }
    this.dropTarget.visible = !!sq && sq !== d.from;
    if (sq) this.place(this.dropTarget, sq);
  };

  private onUp = (e: PointerEvent) => {
    const d = this.drag;
    if (!d || e.pointerId !== d.pointerId || !this.input) return;
    this.drag = null;
    this.dropTarget.visible = false;
    const to = d.dragging ? this.squareFromPlane(this.stage.rayFrom(e.clientX, e.clientY)).sq : d.from;
    if (d.obj) this.moving.delete(d.obj);
    const res = this.input.release(d.from, to, d.dragging);
    if (res === 'cancel' && d.obj && d.dragging) void this.returnPiece(d.obj, d.from);
  };

  private onCancel = (e: PointerEvent) => {
    const d = this.drag;
    if (!d || e.pointerId !== d.pointerId) return;
    this.drag = null;
    this.dropTarget.visible = false;
    if (d.obj) {
      this.moving.delete(d.obj);
      void this.returnPiece(d.obj, d.from);
    }
  };

  private async returnPiece(obj: THREE.Object3D, sq: Square) {
    const a = this.stage.animator;
    const from = obj.position.clone();
    const y1 = this.hovered === sq ? HOVER : 0;
    this.moving.add(obj);
    await a.tween(0.2, (k) => {
      obj.position.set(from.x + (sqX(sq) - from.x) * k, from.y + (y1 - from.y) * k, from.z + (sqZ(sq) - from.z) * k);
    }, ease.outCubic);
    this.moving.delete(obj);
  }
}

// Bronze square outline, shown under the carried piece.
function outlineTexture(): THREE.Texture {
  const s = 128;
  const c = document.createElement('canvas');
  c.width = c.height = s;
  const ctx = c.getContext('2d')!;
  ctx.strokeStyle = palette.bronzeBright;
  ctx.lineWidth = 7;
  ctx.strokeRect(5, 5, s - 10, s - 10);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
