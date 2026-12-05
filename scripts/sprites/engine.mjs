// Motor de sprites: grades de texto → pixels na paleta → contorno, sombra, quadros → PNG.
import { PALETTE, OUTLINE } from '../../public/sprites/palette.js';
import { encodePNG } from './png.mjs';

export class Canvas {
  constructor(w = 32, h = 32) { this.w = w; this.h = h; this.px = Array(w * h).fill(null); }
  get(x, y) { return x < 0 || y < 0 || x >= this.w || y >= this.h ? null : this.px[y * this.w + x]; }
  set(x, y, c) { if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.px[y * this.w + x] = c; }
  // Carimba uma grade de texto. legend: letra → cor da paleta; '_' apaga; '.' e ' ' não mexem.
  stamp(rows, x0 = 0, y0 = 0, legend = {}, flip = false) {
    rows.forEach((row, y) => [...row].forEach((ch, i) => {
      const x = flip ? x0 + row.length - 1 - i : x0 + i;
      if (ch === '.' || ch === ' ') return;
      if (ch === '_') return this.set(x, y0 + y, null);
      if (ch in legend && legend[ch] === null) return;
      const c = legend[ch] ?? (PALETTE[ch] ? ch : undefined);
      if (c === undefined) throw new Error(`cor sem legenda: "${ch}"`);
      this.set(x, y0 + y, c);
    }));
    return this;
  }
  mirror() { const c = this.clone(); for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) c.set(x, y, this.get(this.w - 1 - x, y)); return c; }
  clone() { const c = new Canvas(this.w, this.h); c.px = [...this.px]; return c; }
  // Contorno de 1 px: cada vazio vizinho (4 direções) de um pixel pintado recebe o tom escuro daquela cor.
  outline() {
    const src = this.clone();
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) {
      if (src.get(x, y)) continue;
      const n = [src.get(x - 1, y), src.get(x + 1, y), src.get(x, y - 1), src.get(x, y + 1)].find(Boolean);
      if (n) this.set(x, y, OUTLINE[n]);
    }
    return this;
  }
  // Sombra no chão: elipse escura sob os pés, só onde está vazio.
  shadow(cx, cy, rx = 6, ry = 2) {
    for (let y = cy - ry; y <= cy + ry; y++) for (let x = cx - rx; x <= cx + rx; x++) {
      if (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1 && !this.get(x, y)) this.set(x, y, 'shadow');
    }
    return this;
  }
  // Respiração: tudo acima da linha `cut` desce 1 px.
  breathe(cut) {
    const c = this.clone();
    for (let y = cut; y >= 1; y--) for (let x = 0; x < this.w; x++) c.set(x, y, this.get(x, y - 1));
    for (let x = 0; x < this.w; x++) c.set(x, 0, null);
    return c;
  }
  colors() { return new Set(this.px.filter(c => c && c !== 'shadow')); }
}

export function hex(c) { return [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)); }

// Junta quadros lado a lado e gera o PNG.
export function sheetPNG(frames) {
  const w = frames[0].w, h = frames[0].h, W = w * frames.length;
  const rgba = new Uint8Array(W * h * 4);
  frames.forEach((f, i) => {
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const c = f.get(x, y); if (!c) continue;
      const o = (y * W + i * w + x) * 4;
      if (c === 'shadow') { rgba.set([27, 20, 16, 90], o); continue; }
      rgba.set([...hex(c[0] === '#' ? c : PALETTE[c]), 255], o); // '#rrggbb' = cor da interface (fora da paleta dos sprites)
    }
  });
  return encodePNG(W, h, rgba);
}

// Ampliação para conferência (sem suavização), com fundo de papel.
export function previewPNG(frames, scale = 4, cols = 8, bg = '#e8dcc0') {
  const w = frames[0].w * scale, h = frames[0].h * scale, rows = Math.ceil(frames.length / cols);
  const W = w * Math.min(cols, frames.length), H = h * rows;
  const rgba = new Uint8Array(W * H * 4);
  const [br, bgc, bb] = hex(bg);
  for (let i = 0; i < W * H; i++) rgba.set([br, bgc, bb, 255], i * 4);
  frames.forEach((f, i) => {
    const ox = (i % cols) * w, oy = Math.floor(i / cols) * h;
    for (let y = 0; y < f.h; y++) for (let x = 0; x < f.w; x++) {
      const c = f.get(x, y); if (!c) continue;
      const rgb = c === 'shadow' ? [180, 165, 140] : hex(PALETTE[c]);
      for (let dy = 0; dy < scale; dy++) for (let dx = 0; dx < scale; dx++) rgba.set([...rgb, 255], ((oy + y * scale + dy) * W + ox + x * scale + dx) * 4);
    }
  });
  return encodePNG(W, H, rgba);
}
