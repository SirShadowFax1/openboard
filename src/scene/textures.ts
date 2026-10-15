import * as THREE from 'three';
import { stone, palette } from '../config/theme';
import { canvas, fbm, hexToRgb, rng } from './noise';

// Board layout in board units. A square is 1 unit.
export const BOARD = {
  side: 0.85, // frame width left and right
  end: 1.45, // frame width at the near and far ends, room for coordinates and the logo
  get width() {
    return 8 + 2 * this.side;
  },
  get depth() {
    return 8 + 2 * this.end;
  },
};

export interface StoneMaps {
  map: THREE.Texture;
  bump: THREE.Texture;
  // Green channel is roughness, blue is metalness.
  orm: THREE.Texture;
}

function toTexture(c: HTMLCanvasElement, srgb: boolean, repeat = false) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.anisotropy = 4;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.needsUpdate = true;
  return t;
}

const clamp255 = (v: number) => (v < 0 ? 0 : v > 255 ? 255 : v);

// Sample a size x size field at fractional coordinates, wrapping.
function sample(field: Float32Array, size: number, x: number, y: number) {
  const xi = ((Math.floor(x) % size) + size) % size;
  const yi = ((Math.floor(y) % size) + size) % size;
  return field[yi * size + xi];
}

// The 8x8 playing surface. Each square is its own stone with a joint around it.
export function squareMaps(): StoneMaps {
  const size = 1024;
  const cell = size / 8;
  const fs = 512;
  const grain = fbm(fs, 11, 6, 5, 0.55);
  const veins = fbm(fs, 23, 3, 4, 0.5);
  const rand = rng(7);
  const light = hexToRgb(stone.lightSquare);
  const dark = hexToRgb(stone.darkSquare);

  const col = canvas(size);
  const bump = canvas(size);
  const orm = canvas(size);
  const cImg = col.ctx.createImageData(size, size);
  const bImg = bump.ctx.createImageData(size, size);
  const oImg = orm.ctx.createImageData(size, size);

  for (let sy = 0; sy < 8; sy++) {
    for (let sx = 0; sx < 8; sx++) {
      // a1 is dark. Canvas row 0 is rank 8, so (sx + sy) odd means dark.
      const isDark = (sx + sy) % 2 === 1;
      const base = isDark ? dark : light;
      const tint = 1 + (rand() - 0.5) * 0.08;
      const warm = (rand() - 0.5) * 6;
      const ox = rand() * fs;
      const oy = rand() * fs;
      const veinScale = 0.6 + rand() * 0.8;
      for (let py = 0; py < cell; py++) {
        for (let px = 0; px < cell; px++) {
          const x = sx * cell + px;
          const y = sy * cell + py;
          const i = (y * size + x) * 4;
          const g = sample(grain, fs, px + ox, py + oy);
          const m = sample(grain, fs, (px + ox) * 0.35, (py + oy) * 0.35);
          const v = sample(veins, fs, (px * veinScale + ox) * 0.5, (py * veinScale + oy) * 0.5);
          const vein = Math.pow(1 - Math.min(1, Math.abs(v - 0.5) * 30), 4);
          const speck = rand();
          // Distance to the joint, in pixels.
          const edge = Math.min(px, py, cell - 1 - px, cell - 1 - py);
          const joint = edge < 2 ? 0.55 : edge < 4 ? 0.85 : 1;

          // Mottled stone with fine grit, faint veins and small pits.
          let shade = tint * (0.84 + m * 0.2 + g * 0.1 + (rand() - 0.5) * 0.05);
          if (isDark) shade += vein * 0.07;
          else shade -= vein * 0.06;
          if (speck > 0.994) shade *= isDark ? 1.25 : 0.78;
          shade *= joint;

          cImg.data[i] = clamp255(base[0] * shade + warm);
          cImg.data[i + 1] = clamp255(base[1] * shade);
          cImg.data[i + 2] = clamp255(base[2] * shade - warm);
          cImg.data[i + 3] = 255;

          const h = clamp255((0.55 + (g - 0.5) * 0.5) * 255 * (edge < 3 ? 0.35 + edge * 0.2 : 1));
          bImg.data[i] = bImg.data[i + 1] = bImg.data[i + 2] = h;
          bImg.data[i + 3] = 255;

          const rough = (isDark ? 0.62 : 0.55) + (g - 0.5) * 0.25 + (edge < 3 ? 0.2 : 0);
          oImg.data[i] = 255;
          oImg.data[i + 1] = clamp255(rough * 255);
          oImg.data[i + 2] = 0;
          oImg.data[i + 3] = 255;
        }
      }
    }
  }
  col.ctx.putImageData(cImg, 0, 0);
  bump.ctx.putImageData(bImg, 0, 0);
  orm.ctx.putImageData(oImg, 0, 0);
  return { map: toTexture(col.c, true), bump: toTexture(bump.c, false), orm: toTexture(orm.c, false) };
}

// Tileable rough stone for the frame sides, the table and the hall.
export function roughStone(seed: number, color: string, contrast = 0.3, size = 512, baseCells = 4, pitDepth = 0.2): StoneMaps {
  const g = fbm(size, seed, baseCells, 6, 0.55);
  const pits = fbm(size, seed + 1, baseCells * 8, 3, 0.5);
  const rgb = hexToRgb(color);
  const col = canvas(size);
  const bump = canvas(size);
  const orm = canvas(size);
  const cImg = col.ctx.createImageData(size, size);
  const bImg = bump.ctx.createImageData(size, size);
  const oImg = orm.ctx.createImageData(size, size);
  for (let i = 0; i < size * size; i++) {
    const n = g[i];
    const p = pits[i] < 0.26 ? 1 - pitDepth : 1;
    const shade = (1 - contrast / 2 + n * contrast) * p;
    const j = i * 4;
    cImg.data[j] = clamp255(rgb[0] * shade);
    cImg.data[j + 1] = clamp255(rgb[1] * shade);
    cImg.data[j + 2] = clamp255(rgb[2] * shade);
    cImg.data[j + 3] = 255;
    const h = clamp255(n * p * 255);
    bImg.data[j] = bImg.data[j + 1] = bImg.data[j + 2] = h;
    bImg.data[j + 3] = 255;
    oImg.data[j] = 255;
    oImg.data[j + 1] = clamp255((0.75 + (0.5 - n) * 0.3) * 255);
    oImg.data[j + 2] = 0;
    oImg.data[j + 3] = 255;
  }
  col.ctx.putImageData(cImg, 0, 0);
  bump.ctx.putImageData(bImg, 0, 0);
  orm.ctx.putImageData(oImg, 0, 0);
  return { map: toTexture(col.c, true, true), bump: toTexture(bump.c, false, true), orm: toTexture(orm.c, false, true) };
}

// Fine grain for the piece stone, tiled over the lathe UVs.
export function pieceGrain(seed: number, size = 256): THREE.Texture {
  const g = fbm(size, seed, 4, 5, 0.6);
  const { c, ctx } = canvas(size);
  const img = ctx.createImageData(size, size);
  for (let i = 0; i < size * size; i++) {
    const v = clamp255(g[i] * 255);
    img.data[i * 4] = img.data[i * 4 + 1] = img.data[i * 4 + 2] = v;
    img.data[i * 4 + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  return toTexture(c, false, true);
}

const FILES = 'abcdefgh';

// Top face of the frame: dark stone with bronze coordinates and the carved logo.
// Canvas top is the far end (rank 8), bottom is the near end (rank 1).
export function frameMaps(logo: HTMLImageElement | null, displayFont: string): StoneMaps {
  const ppu = 112; // pixels per board unit
  const W = Math.round(BOARD.width * ppu);
  const H = Math.round(BOARD.depth * ppu);
  const base = roughStoneField(W, H, 31);
  const frameRgb = hexToRgb(stone.frame);

  const col = canvas(W, H);
  const bump = canvas(W, H);
  const orm = canvas(W, H);
  const cImg = col.ctx.createImageData(W, H);
  const bImg = bump.ctx.createImageData(W, H);
  const oImg = orm.ctx.createImageData(W, H);
  const rand = rng(5);
  for (let i = 0; i < W * H; i++) {
    const n = base[i];
    const chip = rand() > 0.997 ? 0.75 : 1;
    const shade = (0.8 + n * 0.4) * chip;
    const j = i * 4;
    cImg.data[j] = clamp255(frameRgb[0] * shade);
    cImg.data[j + 1] = clamp255(frameRgb[1] * shade);
    cImg.data[j + 2] = clamp255(frameRgb[2] * shade);
    cImg.data[j + 3] = 255;
    const h = clamp255((0.5 + (n - 0.5) * 0.6) * 255 * chip);
    bImg.data[j] = bImg.data[j + 1] = bImg.data[j + 2] = h;
    bImg.data[j + 3] = 255;
    oImg.data[j] = 255;
    oImg.data[j + 1] = clamp255((0.7 + (0.5 - n) * 0.2) * 255);
    oImg.data[j + 2] = 0;
    oImg.data[j + 3] = 255;
  }
  col.ctx.putImageData(cImg, 0, 0);
  bump.ctx.putImageData(bImg, 0, 0);
  orm.ctx.putImageData(oImg, 0, 0);

  // Board units to canvas pixels. x = 0 and z = 0 are the board center.
  const px = (x: number) => (x + BOARD.width / 2) * ppu;
  const pz = (z: number) => (z + BOARD.depth / 2) * ppu;

  // Bronze inlay: color, a slight recess in the bump map and metal in the ORM map.
  const inlay = (draw: (ctx: CanvasRenderingContext2D, layer: 'col' | 'bump' | 'orm') => void) => {
    for (const [layer, ctx] of [
      ['col', col.ctx],
      ['bump', bump.ctx],
      ['orm', orm.ctx],
    ] as const) {
      ctx.save();
      draw(ctx, layer);
      ctx.restore();
    }
  };

  const fontPx = Math.round(0.3 * ppu);
  const textAt = (text: string, x: number, z: number, flip: boolean) =>
    inlay((ctx, layer) => {
      ctx.translate(px(x), pz(z));
      if (flip) ctx.rotate(Math.PI);
      ctx.font = `${fontPx}px "${displayFont}"`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = layer === 'col' ? '#7d5d30' : layer === 'bump' ? '#5a5a5a' : 'rgb(255,150,255)';
      ctx.fillText(text, 0, 0);
    });

  const nearZ = 4 + 0.3;
  const farZ = -4 - 0.3;
  const sideX = 4 + BOARD.side / 2;
  for (let f = 0; f < 8; f++) {
    const x = -3.5 + f;
    textAt(FILES[f], x, nearZ, false);
    textAt(FILES[f], x, farZ, true);
  }
  for (let r = 0; r < 8; r++) {
    const z = 3.5 - r;
    textAt(String(r + 1), -sideX, z, false);
    textAt(String(r + 1), sideX, z, true);
  }

  // Thin bronze line around the playing surface.
  inlay((ctx, layer) => {
    ctx.strokeStyle = layer === 'col' ? palette.bronzeDark : layer === 'bump' ? '#606060' : 'rgb(255,130,255)';
    ctx.lineWidth = 0.035 * ppu;
    const m = 0.12;
    ctx.strokeRect(px(-4 - m), pz(-4 - m), (8 + 2 * m) * ppu, (8 + 2 * m) * ppu);
  });

  // Carved mark at both ends: the logo if there is one, else the name in the display face.
  const markZ = 4 + 0.92;
  const carve = (z: number, flip: boolean) => {
    const mask = markMask(logo, displayFont, ppu);
    const cx = px(0);
    const cz = pz(z);
    const draw = (ctx: CanvasRenderingContext2D, img: HTMLCanvasElement) => {
      ctx.save();
      ctx.translate(cx, cz);
      if (flip) ctx.rotate(Math.PI);
      ctx.drawImage(img, -img.width / 2, -img.height / 2);
      ctx.restore();
    };
    // Recess with pale stone dust left in it, so it reads on the dark frame.
    draw(col.ctx, tinted(mask, 'rgba(176,164,142,0.55)'));
    draw(bump.ctx, tinted(mask, 'rgba(0,0,0,0.8)', 2));
    draw(orm.ctx, tinted(mask, 'rgb(255,255,0)'));
  };
  carve(markZ, false);
  carve(-markZ, true);

  return { map: toTexture(col.c, true), bump: toTexture(bump.c, false), orm: toTexture(orm.c, false) };
}

function roughStoneField(w: number, h: number, seed: number) {
  const size = 512;
  const f = fbm(size, seed, 5, 6, 0.55);
  const out = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) out[y * w + x] = sample(f, size, x * 0.6, y * 0.6);
  return out;
}

// White-on-transparent mask of the mark, sized for the frame end.
function markMask(logo: HTMLImageElement | null, displayFont: string, ppu: number): HTMLCanvasElement {
  const maxW = 3.8 * ppu;
  const maxH = 0.62 * ppu;
  if (logo && logo.naturalWidth > 0) {
    const s = Math.min(maxW / logo.naturalWidth, maxH / logo.naturalHeight);
    const w = Math.max(1, Math.round(logo.naturalWidth * s));
    const h = Math.max(1, Math.round(logo.naturalHeight * s));
    const { c, ctx } = canvas(w, h);
    ctx.drawImage(logo, 0, 0, w, h);
    ctx.globalCompositeOperation = 'source-in';
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, w, h);
    return c;
  }
  const fontPx = Math.round(0.5 * ppu);
  const { c, ctx } = canvas(Math.round(maxW), Math.round(maxH));
  ctx.font = `${fontPx}px "${displayFont}"`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#fff';
  const text = 'OPEN BOARD';
  // Letter spacing by hand, since canvas letterSpacing is not everywhere yet.
  const spacing = fontPx * 0.12;
  const widths = [...text].map((ch) => ctx.measureText(ch).width);
  const total = widths.reduce((a, b) => a + b, 0) + spacing * (text.length - 1);
  let x = c.width / 2 - total / 2;
  ctx.textAlign = 'left';
  for (let i = 0; i < text.length; i++) {
    ctx.fillText(text[i], x, c.height / 2 + fontPx * 0.04);
    x += widths[i] + spacing;
  }
  return c;
}

function tinted(mask: HTMLCanvasElement, color: string, blur = 0): HTMLCanvasElement {
  const pad = blur * 2;
  const { c, ctx } = canvas(mask.width + pad * 2, mask.height + pad * 2);
  if (blur) ctx.filter = `blur(${blur}px)`;
  ctx.drawImage(mask, pad, pad);
  ctx.filter = 'none';
  ctx.globalCompositeOperation = 'source-in';
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, c.width, c.height);
  return c;
}

// Soft round sprite for dust and glows.
export function softDot(size = 64): THREE.Texture {
  const { c, ctx } = canvas(size);
  const r = size / 2;
  const img = ctx.createImageData(size, size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const d = Math.hypot(x + 0.5 - r, y + 0.5 - r) / r;
      const a = d >= 1 ? 0 : Math.pow(1 - d, 2);
      const i = (y * size + x) * 4;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = 255;
      img.data[i + 3] = clamp255(a * 255);
    }
  }
  ctx.putImageData(img, 0, 0);
  return toTexture(c, false);
}
