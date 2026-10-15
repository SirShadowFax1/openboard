import * as THREE from 'three';
import { stone } from '../config/theme';
import type { Side } from '../config/pieces';
import { pieceGrain } from './textures';

// Materials shared by every piece, so both sets match.
export interface PieceMaterials {
  body: THREE.MeshStandardMaterial;
  inlay: THREE.MeshStandardMaterial;
}

let cache: Record<Side, PieceMaterials> | null = null;

export function pieceMaterials(): Record<Side, PieceMaterials> {
  if (cache) return cache;
  const grainLight = pieceGrain(41);
  const grainDark = pieceGrain(43);
  for (const t of [grainLight, grainDark]) t.repeat.set(3, 2);

  cache = {
    light: {
      body: new THREE.MeshStandardMaterial({
        name: 'limestone',
        color: stone.limestone,
        roughness: 0.52,
        roughnessMap: grainLight,
        bumpMap: grainLight,
        bumpScale: 0.6,
        envMapIntensity: 0.9,
      }),
      inlay: new THREE.MeshStandardMaterial({
        name: 'pewter',
        color: stone.pewterInlay,
        metalness: 0.5,
        roughness: 0.45,
      }),
    },
    dark: {
      body: new THREE.MeshStandardMaterial({
        name: 'basalt',
        color: stone.basalt,
        roughness: 0.3,
        roughnessMap: grainDark,
        bumpMap: grainDark,
        bumpScale: 0.4,
        envMapIntensity: 1.2,
      }),
      inlay: new THREE.MeshStandardMaterial({
        name: 'dark bronze',
        color: stone.bronzeInlay,
        metalness: 0.85,
        roughness: 0.4,
      }),
    },
  };
  return cache;
}

// A small dark room with one warm opening on the light side, used only for
// reflections. It matches the hall light so stone and metal read in the dark.
export function hallEnvironment(renderer: THREE.WebGLRenderer, lightDir: THREE.Vector3): THREE.Texture {
  const env = new THREE.Scene();
  env.background = new THREE.Color('#050404');
  const room = new THREE.Mesh(
    new THREE.BoxGeometry(20, 12, 20),
    new THREE.MeshBasicMaterial({ color: '#0d0b09', side: THREE.BackSide }),
  );
  env.add(room);
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(6, 5), new THREE.MeshBasicMaterial({ color: '#ffb066' }));
  glow.material.color.multiplyScalar(2.4);
  glow.position.copy(lightDir).normalize().multiplyScalar(9.5);
  glow.lookAt(0, 0, 0);
  env.add(glow);
  const fill = new THREE.Mesh(new THREE.PlaneGeometry(10, 4), new THREE.MeshBasicMaterial({ color: '#2a3140' }));
  fill.position.set(-lightDir.x, 3, -lightDir.z).normalize().multiplyScalar(9.5);
  fill.lookAt(0, 0, 0);
  env.add(fill);

  const pmrem = new THREE.PMREMGenerator(renderer);
  const rt = pmrem.fromScene(env, 0.02);
  pmrem.dispose();
  return rt.texture;
}
