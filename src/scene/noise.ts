// Seeded random numbers and tileable value noise for procedural textures.

export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const smooth = (t: number) => t * t * (3 - 2 * t);

// Value noise on a lattice that wraps every `period` cells, so it tiles.
function lattice(period: number, rand: () => number) {
  const v = new Float32Array(period * period);
  for (let i = 0; i < v.length; i++) v[i] = rand();
  return (x: number, y: number) => {
    const xi = Math.floor(x);
    const yi = Math.floor(y);
    const tx = smooth(x - xi);
    const ty = smooth(y - yi);
    const x0 = ((xi % period) + period) % period;
    const y0 = ((yi % period) + period) % period;
    const x1 = (x0 + 1) % period;
    const y1 = (y0 + 1) % period;
    const a = v[y0 * period + x0];
    const b = v[y0 * period + x1];
    const c = v[y1 * period + x0];
    const d = v[y1 * period + x1];
    return a + (b - a) * tx + (c - a) * ty + (a - b - c + d) * tx * ty;
  };
}

// Fractal noise field of size x size, values roughly 0..1. Tiles at the edges.
export function fbm(size: number, seed: number, baseCells = 4, octaves = 5, gain = 0.5): Float32Array {
  const rand = rng(seed);
  const layers = Array.from({ length: octaves }, (_, o) => lattice(baseCells << o, rand));
  const out = new Float32Array(size * size);
  let norm = 0;
  for (let o = 0, amp = 1; o < octaves; o++, amp *= gain) norm += amp;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let sum = 0;
      let amp = 1;
      for (let o = 0; o < octaves; o++) {
        const cells = baseCells << o;
        sum += layers[o]((x / size) * cells, (y / size) * cells) * amp;
        amp *= gain;
      }
      out[y * size + x] = sum / norm;
    }
  }
  return out;
}

export function canvas(width: number, height = width) {
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('2D canvas not available');
  return { c, ctx };
}

export function hexToRgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
