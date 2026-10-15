import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Role } from '../../config/pieces';

// Simple stand-in pieces until the real models arrive. Same units and
// conventions as the models: base center at the origin, y up, facing +z.
// The right hand is on -x.

export interface PieceGeometry {
  body: THREE.BufferGeometry;
  inlay: THREE.BufferGeometry;
}

type Profile = [number, number][];

const SEG = 40;

function lathe(profile: Profile, segments = SEG) {
  return new THREE.LatheGeometry(
    profile.map(([r, y]) => new THREE.Vector2(r, y)),
    segments,
  );
}

// Plinth shared by every piece. r is the base radius.
function plinth(r: number): Profile {
  return [
    [0, 0],
    [r, 0],
    [r, 0.03],
    [r * 0.96, 0.055],
    [r * 0.88, 0.068],
    [r * 0.88, 0.1],
    [r * 0.8, 0.118],
  ];
}

function baseRing(r: number) {
  return lathe([
    [r * 0.875, 0.07],
    [r * 0.905, 0.073],
    [r * 0.912, 0.084],
    [r * 0.905, 0.095],
    [r * 0.875, 0.098],
  ]);
}

function band(r: number, y0: number, y1: number, out = 0.012) {
  return lathe([
    [r - 0.004, y0],
    [r + out, y0 + 0.004],
    [r + out, y1 - 0.004],
    [r - 0.004, y1],
  ]);
}

const at = (g: THREE.BufferGeometry, x: number, y: number, z: number) => g.translate(x, y, z);

function cyl(r: number, y0: number, y1: number, x = 0, z = 0, seg = 12) {
  return at(new THREE.CylinderGeometry(r, r, y1 - y0, seg), x, (y0 + y1) / 2, z);
}

function sphere(r: number, x: number, y: number, z: number, seg = 16) {
  return at(new THREE.SphereGeometry(r, seg, Math.max(8, seg / 2)), x, y, z);
}

function cone(r: number, y0: number, y1: number, x = 0, z = 0, seg = 12) {
  return at(new THREE.ConeGeometry(r, y1 - y0, seg), x, (y0 + y1) / 2, z);
}

function box(w: number, h: number, d: number, x: number, y: number, z: number) {
  return at(new THREE.BoxGeometry(w, h, d), x, y, z);
}

function merge(parts: THREE.BufferGeometry[]) {
  const flat = parts.map((g) => {
    const n = g.index ? g.toNonIndexed() : g;
    n.clearGroups();
    for (const name of Object.keys(n.attributes)) {
      if (!['position', 'normal', 'uv'].includes(name)) n.deleteAttribute(name);
    }
    return n;
  });
  const merged = mergeGeometries(flat, false);
  if (!merged) throw new Error('Could not merge placeholder parts');
  merged.computeBoundingBox();
  merged.computeBoundingSphere();
  return merged;
}

function footman(): PieceGeometry {
  const r = 0.29;
  const body = lathe([
    ...plinth(r),
    [0.19, 0.14],
    [0.17, 0.2],
    [0.155, 0.3],
    [0.145, 0.375],
    [0.13, 0.43],
    [0.138, 0.47],
    [0.142, 0.5],
    [0.12, 0.53],
    [0.072, 0.545],
    [0.07, 0.562],
    [0.095, 0.578],
    [0.1, 0.6],
    [0.094, 0.624],
    [0.155, 0.632],
    [0.158, 0.642],
    [0.1, 0.65],
    [0.094, 0.672],
    [0.07, 0.696],
    [0.035, 0.71],
    [0, 0.714],
  ]);
  const x = -0.175;
  const z = 0.035;
  const shaft = cyl(0.017, 0.06, 0.745, x, z, 10);
  const hand = sphere(0.035, x + 0.02, 0.42, z, 12);
  return {
    body: merge([body, shaft, hand]),
    inlay: merge([baseRing(r), band(0.148, 0.375, 0.405), cone(0.036, 0.74, 0.82, x, z, 10)]),
  };
}

function tower(): PieceGeometry {
  const r = 0.35;
  const body = lathe([
    ...plinth(r),
    [0.27, 0.14],
    [0.255, 0.2],
    [0.25, 0.6],
    [0.255, 0.655],
    [0.29, 0.695],
    [0.305, 0.715],
    [0.305, 0.78],
    [0.24, 0.78],
    [0.24, 0.755],
    [0, 0.755],
  ]);
  const merlons: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
    const m = box(0.13, 0.11, 0.065, 0, 0.835, 0);
    m.translate(0, 0, 0.272);
    m.rotateY(a);
    merlons.push(m);
  }
  // The guard standing on the roof.
  const guard = merge([
    cyl(0.06, 0.75, 0.83, 0, 0, 14),
    sphere(0.058, 0, 0.86, 0, 14),
  ]);
  return {
    body: merge([body, ...merlons, guard]),
    inlay: merge([
      baseRing(r),
      band(0.255, 0.63, 0.66),
      // Guard's helmet and the door on the front face.
      cone(0.066, 0.88, 0.98, 0, 0, 14),
      box(0.1, 0.18, 0.03, 0, 0.27, 0.25),
    ]),
  };
}

function knight(): PieceGeometry {
  const r = 0.35;
  const pedestal = lathe([
    ...plinth(r),
    [0.25, 0.14],
    [0.225, 0.19],
    [0.225, 0.215],
    [0, 0.215],
  ]);
  // Horse head and neck in profile, nose toward +x before rotation.
  const p: Profile = [
    [-0.21, 0.2],
    [0.2, 0.2],
    [0.2, 0.3],
    [0.15, 0.42],
    [0.1, 0.55],
    [0.13, 0.63],
    [0.24, 0.665],
    [0.34, 0.685],
    [0.385, 0.73],
    [0.37, 0.8],
    [0.3, 0.86],
    [0.18, 0.955],
    [0.14, 1.05],
    [0.115, 1.1],
    [0.07, 1.03],
    [0.03, 1.065],
    [-0.005, 1.08],
    [-0.04, 1.0],
    [-0.1, 0.93],
    [-0.17, 0.8],
    [-0.22, 0.62],
    [-0.24, 0.45],
    [-0.22, 0.3],
  ];
  const shape = new THREE.Shape(p.map(([x, y]) => new THREE.Vector2(x, y)));
  const depth = 0.15;
  const head = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.035,
    bevelSize: 0.028,
    bevelSegments: 3,
    curveSegments: 6,
  });
  head.translate(0, 0, -depth / 2);
  head.rotateY(-Math.PI / 2);
  head.translate(0, 0, -0.03);
  const eyes = merge([sphere(0.026, 0.115, 0.85, 0.185, 10), sphere(0.026, -0.115, 0.85, 0.185, 10)]);
  return {
    body: merge([pedestal, head]),
    inlay: merge([baseRing(r), band(0.226, 0.195, 0.22, 0.008), eyes]),
  };
}

function archbishop(): PieceGeometry {
  const r = 0.35;
  const body = lathe([
    ...plinth(r),
    [0.27, 0.15],
    [0.24, 0.25],
    [0.2, 0.45],
    [0.17, 0.62],
    [0.165, 0.7],
    [0.2, 0.74],
    [0.205, 0.76],
    [0.15, 0.8],
    [0.08, 0.82],
    [0.078, 0.84],
    [0.104, 0.87],
    [0.11, 0.9],
    [0.1, 0.93],
    [0.07, 0.95],
    [0, 0.955],
  ]);
  // Mitre: tall and pointed, flattened front to back.
  const mitre = lathe(
    [
      [0, 0.935],
      [0.112, 0.935],
      [0.122, 0.98],
      [0.118, 1.05],
      [0.1, 1.12],
      [0.06, 1.19],
      [0, 1.24],
    ],
    28,
  );
  mitre.scale(1, 1, 0.6);
  const mitreBand = band(0.115, 0.935, 0.975, 0.01);
  mitreBand.scale(1, 1, 0.62);
  // Censer hanging from the right hand on a chain.
  const x = -0.235;
  const z = 0.06;
  const hand = sphere(0.04, x, 0.7, z, 12);
  const chain = cyl(0.006, 0.42, 0.7, x, z, 6);
  const censer = merge([sphere(0.05, x, 0.375, z, 14), cone(0.04, 0.4, 0.45, x, z, 12)]);
  return {
    body: merge([body, mitre, hand]),
    inlay: merge([baseRing(r), mitreBand, chain, censer, band(0.2, 0.735, 0.762, 0.008)]),
  };
}

function queen(): PieceGeometry {
  const r = 0.355;
  const body = lathe([
    ...plinth(r),
    [0.29, 0.15],
    [0.26, 0.24],
    [0.22, 0.4],
    [0.17, 0.6],
    [0.14, 0.76],
    [0.135, 0.8],
    [0.155, 0.85],
    [0.17, 0.9],
    [0.16, 0.94],
    [0.1, 0.97],
    [0.07, 0.99],
    [0.07, 1.01],
    [0.095, 1.04],
    [0.106, 1.07],
    [0.1, 1.1],
    [0.085, 1.125],
    [0, 1.13],
  ]);
  const crownParts: THREE.BufferGeometry[] = [
    lathe([
      [0.088, 1.105],
      [0.112, 1.11],
      [0.116, 1.165],
      [0.1, 1.17],
      [0.088, 1.17],
    ]),
  ];
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const cx = Math.sin(a) * 0.1;
    const cz = Math.cos(a) * 0.1;
    crownParts.push(cone(0.02, 1.165, 1.225, cx, cz, 8), sphere(0.014, cx, 1.23, cz, 8));
  }
  // Banner pole in the right hand, with a pennant.
  const x = -0.245;
  const z = 0.04;
  const pole = cyl(0.017, 0.07, 1.33, x, z, 10);
  const hand = sphere(0.036, x + 0.015, 0.74, z, 12);
  const flag = new THREE.Shape([
    new THREE.Vector2(0, 0),
    new THREE.Vector2(-0.27, -0.03),
    new THREE.Vector2(-0.2, -0.085),
    new THREE.Vector2(-0.27, -0.14),
    new THREE.Vector2(0, -0.17),
  ]);
  const pennant = new THREE.ExtrudeGeometry(flag, { depth: 0.014, bevelEnabled: false });
  pennant.translate(x, 1.3, z - 0.007);
  return {
    body: merge([body, pole, hand, pennant]),
    inlay: merge([baseRing(r), ...crownParts, band(0.137, 0.785, 0.81, 0.008), sphere(0.03, x, 1.345, z, 10), cone(0.016, 1.36, 1.38, x, z, 8)]),
  };
}

function king(): PieceGeometry {
  const r = 0.37;
  const body = lathe([
    ...plinth(r),
    [0.31, 0.15],
    [0.28, 0.25],
    [0.24, 0.42],
    [0.2, 0.62],
    [0.185, 0.8],
    [0.2, 0.88],
    [0.215, 0.93],
    [0.2, 0.97],
    [0.12, 1.0],
    [0.085, 1.02],
    [0.085, 1.04],
    [0.115, 1.08],
    [0.125, 1.12],
    [0.118, 1.16],
    [0.1, 1.185],
    [0.06, 1.2],
    [0, 1.2],
  ]);
  const crown: THREE.BufferGeometry[] = [
    lathe([
      [0.1, 1.165],
      [0.132, 1.17],
      [0.137, 1.25],
      [0.12, 1.255],
      [0.1, 1.255],
    ]),
    cyl(0.03, 1.2, 1.31, 0, 0, 12),
    box(0.045, 0.21, 0.045, 0, 1.415, 0),
    box(0.14, 0.042, 0.042, 0, 1.43, 0),
  ];
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    crown.push(cone(0.026, 1.25, 1.32, Math.sin(a) * 0.12, Math.cos(a) * 0.12, 8));
  }
  // Sword held point down at the right side.
  const x = -0.31;
  const z = 0.05;
  return {
    body: merge([body, cyl(0.016, 0.845, 0.95, x, z, 8), sphere(0.03, x + 0.03, 0.9, z, 10)]),
    inlay: merge([
      baseRing(r),
      ...crown,
      box(0.052, 0.7, 0.014, x, 0.48, z),
      box(0.21, 0.032, 0.034, x, 0.835, z),
      sphere(0.03, x, 0.975, z, 10),
      band(0.19, 0.86, 0.89, 0.008),
    ]),
  };
}

const builders: Record<Role, () => PieceGeometry> = { footman, tower, knight, archbishop, queen, king };
const cache = new Map<Role, PieceGeometry>();

export function placeholderGeometry(role: Role): PieceGeometry {
  let g = cache.get(role);
  if (!g) {
    g = builders[role]();
    cache.set(role, g);
  }
  return g;
}
