import * as THREE from 'three';
import { palette, stone } from '../config/theme';
import { roughStone, softDot } from './textures';
import { rng } from './noise';

export const TABLE_TOP = -0.42;

// Position of the one warm light, from the left side of the white player.
export const LIGHT_POS = new THREE.Vector3(-8.5, 8, 3.2);

export interface Hall {
  group: THREE.Group;
  light: THREE.SpotLight;
  update(dt: number, still: boolean): void;
  setShadowQuality(size: number): void;
}

export function buildHall(): Hall {
  const group = new THREE.Group();

  // Stone table under the board, with a rounded edge.
  const tableMaps = roughStone(101, stone.table, 0.3, 512, 4, 0.08);
  for (const t of [tableMaps.map, tableMaps.bump, tableMaps.orm]) t.repeat.set(3, 2.2);
  const tw = 18;
  const td = 14;
  const shape = roundedRect(tw, td, 0.6);
  const tableGeo = new THREE.ExtrudeGeometry(shape, {
    depth: 1.0,
    bevelEnabled: true,
    bevelThickness: 0.08,
    bevelSize: 0.08,
    bevelSegments: 3,
    curveSegments: 8,
  });
  tableGeo.rotateX(-Math.PI / 2);
  // Extrude UVs are in shape units. Scale them to the texture repeat.
  scaleUv(tableGeo, 1 / tw, 1 / td);
  const tableMat = new THREE.MeshStandardMaterial({
    map: tableMaps.map,
    bumpMap: tableMaps.bump,
    bumpScale: 1.2,
    roughnessMap: tableMaps.orm,
    roughness: 1,
    color: '#ffffff',
  });
  const table = new THREE.Mesh(tableGeo, tableMat);
  table.position.y = TABLE_TOP - 1.0 - 0.08;
  table.receiveShadow = true;
  group.add(table);

  // Floor and walls, mostly lost in the dark.
  const wallMaps = roughStone(202, '#3a332c', 0.5, 512, 3);
  for (const t of [wallMaps.map, wallMaps.bump]) t.repeat.set(6, 3);
  const wallMat = new THREE.MeshStandardMaterial({
    map: blocks(wallMaps.map),
    bumpMap: wallMaps.bump,
    bumpScale: 2,
    roughness: 0.95,
  });
  const floorMaps = roughStone(303, '#191613', 0.4, 512, 4);
  for (const t of [floorMaps.map, floorMaps.bump]) t.repeat.set(8, 8);
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(80, 80),
    new THREE.MeshStandardMaterial({ map: floorMaps.map, bumpMap: floorMaps.bump, roughness: 0.9 }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -4.2;
  floor.receiveShadow = true;
  group.add(floor);

  const back = new THREE.Mesh(new THREE.PlaneGeometry(60, 24), wallMat);
  back.position.set(0, 7.8, -22);
  group.add(back);
  const left = new THREE.Mesh(new THREE.PlaneGeometry(60, 24), wallMat);
  left.rotation.y = Math.PI / 2;
  left.position.set(-24, 7.8, 0);
  group.add(left);

  // Pillars at the edge of the light, to give the room depth.
  const pillarMat = new THREE.MeshStandardMaterial({ map: wallMaps.map, roughness: 0.9, color: '#8a8278' });
  for (const [x, z] of [
    [-13, -9],
    [12, -11],
    [-15, 7],
  ]) {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.25, 24, 20), pillarMat);
    p.position.set(x, 7.8, z);
    p.castShadow = true;
    p.receiveShadow = true;
    group.add(p);
  }

  // The one warm light, low and from the side.
  const light = new THREE.SpotLight('#ffb36b', 820, 0, 0.66, 0.8, 2);
  light.position.copy(LIGHT_POS);
  light.target.position.set(1.4, 0, -0.4);
  light.castShadow = true;
  light.shadow.mapSize.set(2048, 2048);
  light.shadow.bias = -0.0004;
  light.shadow.normalBias = 0.02;
  light.shadow.radius = 3;
  light.shadow.camera.near = 4;
  light.shadow.camera.far = 30;
  group.add(light, light.target);

  // Very low fill, so the shadow side is dark but not black.
  const fill = new THREE.HemisphereLight('#3c4452', '#21170e', 0.7);
  group.add(fill);

  // Dust specks drifting through the light.
  const dust = buildDust();
  group.add(dust.points);

  return {
    group,
    light,
    update: (dt, still) => dust.update(dt, still),
    setShadowQuality(size) {
      light.shadow.mapSize.set(size, size);
      light.shadow.map?.dispose();
      light.shadow.map = null;
    },
  };
}

function buildDust() {
  const count = 160;
  const rand = rng(77);
  const pos = new Float32Array(count * 3);
  const vel = new Float32Array(count * 3);
  const phase = new Float32Array(count);
  // Box from the light toward the board.
  const min = new THREE.Vector3(-9, 0.4, -5);
  const max = new THREE.Vector3(6, 7.5, 5);
  for (let i = 0; i < count; i++) {
    pos[i * 3] = min.x + rand() * (max.x - min.x);
    pos[i * 3 + 1] = min.y + rand() * (max.y - min.y);
    pos[i * 3 + 2] = min.z + rand() * (max.z - min.z);
    vel[i * 3] = (rand() - 0.5) * 0.05;
    vel[i * 3 + 1] = (rand() - 0.35) * 0.04;
    vel[i * 3 + 2] = (rand() - 0.5) * 0.05;
    phase[i] = rand() * Math.PI * 2;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const mat = new THREE.PointsMaterial({
    map: softDot(32),
    color: new THREE.Color(palette.bronzeBright).multiplyScalar(1.4),
    size: 0.06,
    sizeAttenuation: true,
    transparent: true,
    opacity: 0.55,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  let t = 0;
  return {
    points,
    update(dt: number, still: boolean) {
      if (still) return;
      t += dt;
      for (let i = 0; i < count; i++) {
        const j = i * 3;
        pos[j] += (vel[j] + Math.sin(t * 0.3 + phase[i]) * 0.02) * dt;
        pos[j + 1] += (vel[j + 1] + Math.cos(t * 0.23 + phase[i]) * 0.015) * dt;
        pos[j + 2] += (vel[j + 2] + Math.sin(t * 0.17 + phase[i] * 2) * 0.02) * dt;
        if (pos[j] < min.x) pos[j] = max.x;
        else if (pos[j] > max.x) pos[j] = min.x;
        if (pos[j + 1] < min.y) pos[j + 1] = max.y;
        else if (pos[j + 1] > max.y) pos[j + 1] = min.y;
        if (pos[j + 2] < min.z) pos[j + 2] = max.z;
        else if (pos[j + 2] > max.z) pos[j + 2] = min.z;
      }
      geo.attributes.position.needsUpdate = true;
    },
  };
}

export function roundedRect(w: number, h: number, r: number) {
  const s = new THREE.Shape();
  const x = -w / 2;
  const y = -h / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y);
  s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r);
  s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h);
  s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r);
  s.quadraticCurveTo(x, y, x + r, y);
  return s;
}

export function scaleUv(g: THREE.BufferGeometry, su: number, sv: number, ou = 0.5, ov = 0.5) {
  const uv = g.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * su + ou, uv.getY(i) * sv + ov);
  uv.needsUpdate = true;
}

// Draws mortar lines over a stone texture so walls read as laid blocks.
function blocks(src: THREE.Texture): THREE.Texture {
  const img = src.image as HTMLCanvasElement;
  const c = document.createElement('canvas');
  c.width = img.width;
  c.height = img.height;
  const ctx = c.getContext('2d')!;
  ctx.drawImage(img, 0, 0);
  ctx.strokeStyle = palette.ink;
  ctx.lineWidth = 3;
  const rows = 4;
  const rh = c.height / rows;
  for (let r = 0; r < rows; r++) {
    const y = r * rh;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(c.width, y);
    ctx.stroke();
    const off = r % 2 ? c.width / 4 : 0;
    for (let x = off; x <= c.width; x += c.width / 2) {
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x, y + rh);
      ctx.stroke();
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.copy(src.repeat);
  return t;
}
