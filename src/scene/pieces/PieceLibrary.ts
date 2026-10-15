import * as THREE from 'three';
import manifest from 'virtual:piece-manifest';
import { ROLES, ROLE_HEIGHT, modelFile, type Role, type Side } from '../../config/pieces';
import { pieceMaterials } from '../materials';
import { placeholderGeometry } from './placeholders';

// One place to get a piece object. Uses public/pieces/<side>_<role>.glb when
// that file exists, and a lathe placeholder otherwise. Models face +z, with the
// base center at the origin. They are scaled here to the shared height system.

const key = (side: Side, role: Role) => `${side}_${role}`;

export class PieceLibrary {
  private templates = new Map<string, THREE.Object3D>();

  async load(): Promise<void> {
    const wanted = new Set(manifest);
    const jobs: Promise<void>[] = [];
    let loader: { loadAsync(url: string): Promise<{ scene: THREE.Group }> } | null = null;

    for (const side of ['light', 'dark'] as Side[]) {
      for (const role of ROLES) {
        const file = modelFile(side, role);
        if (!wanted.has(file)) {
          this.templates.set(key(side, role), this.placeholder(side, role));
          continue;
        }
        loader ??= await createGltfLoader();
        const l = loader;
        jobs.push(
          l
            .loadAsync(`/pieces/${file}`)
            .then((gltf) => {
              this.templates.set(key(side, role), normalize(gltf.scene, role));
            })
            .catch((err: unknown) => {
              console.warn(`Could not load ${file}, using the placeholder.`, err);
              this.templates.set(key(side, role), this.placeholder(side, role));
            }),
        );
      }
    }
    await Promise.all(jobs);
  }

  // A new instance. Geometry and materials are shared with the template.
  create(side: Side, role: Role): THREE.Object3D {
    const t = this.templates.get(key(side, role)) ?? this.placeholder(side, role);
    const obj = t.clone(true);
    obj.userData = { side, role };
    return obj;
  }

  private placeholder(side: Side, role: Role): THREE.Object3D {
    const geo = placeholderGeometry(role);
    const mats = pieceMaterials()[side];
    const group = new THREE.Group();
    for (const [g, m] of [
      [geo.body, mats.body],
      [geo.inlay, mats.inlay],
    ] as const) {
      const mesh = new THREE.Mesh(g, m);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      group.add(mesh);
    }
    return group;
  }
}

async function createGltfLoader() {
  const [{ GLTFLoader }, { DRACOLoader, DRACO_GLTF_CONFIG }] = await Promise.all([
    import('three/addons/loaders/GLTFLoader.js'),
    import('three/addons/loaders/DRACOLoader.js'),
  ]);
  // three bundles its Draco decoder. The glTF build of it is the smaller one.
  const draco = new DRACOLoader();
  draco.setDecoderPath(DRACO_GLTF_CONFIG);
  const loader = new GLTFLoader();
  loader.setDRACOLoader(draco);
  return loader;
}

// Base at y = 0 and overall height from the shared height system. The x/z
// origin is kept, since cleanup puts it at the base center.
function normalize(scene: THREE.Object3D, role: Role): THREE.Object3D {
  const box = new THREE.Box3().setFromObject(scene);
  const size = box.getSize(new THREE.Vector3());
  const s = size.y > 0 ? ROLE_HEIGHT[role] / size.y : 1;
  const wrapper = new THREE.Group();
  scene.scale.multiplyScalar(s);
  scene.position.y -= box.min.y * s;
  wrapper.add(scene);
  wrapper.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (mesh.isMesh) {
      mesh.castShadow = true;
      mesh.receiveShadow = true;
    }
  });
  return wrapper;
}
