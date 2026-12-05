// Kit de interface "noite" do Brasilenda: molduras 9-slice em pixel art (latão, couro e a estrela do cangaço),
// botões, slots, faixa de título, ornamento e o fundo de azulejo. Usados no CSS com border-image.
import { Canvas } from './engine.mjs';

export const UI = {
  void: '#0b0910', deep: '#14111c', panel: '#211c2c', panel2: '#2a2338', inset: '#171320',
  brassD: '#6e4b22', brass: '#b8893f', brassL: '#e8c27a', gold: '#f2c46a', cream: '#fff1c8', ruby: '#c8361f',
  btn0: '#fff1cc', btn1: '#f4d79b', btn2: '#e7c182', btn3: '#d6a965', btn4: '#b8873f', btn5: '#8a5f2b', btnO: '#2b1a0c',
  parch0: '#f3e4bd', parch1: '#e2cb95', parch2: '#bf9f62', parch3: '#7c5a2c',
};
const U = UI;

// Estrela de couro (losango com o miolo vermelho), 7×7, nos cantos.
function star(c, cx, cy) {
  for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) {
    const d = Math.abs(dx) + Math.abs(dy);
    if (d > 3) continue;
    c.set(cx + dx, cy + dy, d === 3 ? U.brassD : d === 0 ? U.ruby : d === 1 ? U.cream : U.gold);
  }
}

// Painel: 24×24, fatia 8.
export function frame() {
  const W = 24, c = new Canvas(W, W);
  for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
    const e = Math.min(x, y, W - 1 - x, W - 1 - y);
    const tl = x <= y ? (x < W - 1 - y) : false; // lado de cima/esquerda iluminado
    const light = (y < W / 2 && y <= Math.min(x, W - 1 - x)) || (x < W / 2 && x <= Math.min(y, W - 1 - y));
    c.set(x, y, e === 0 ? U.void : e === 1 ? U.brassD : e === 2 ? (light ? U.brassL : U.brass) : e === 3 ? U.brass
      : e === 4 ? U.void : e === 5 && light ? U.panel2 : U.panel);
    void tl;
  }
  for (const [x, y] of [[3, 3], [W - 4, 3], [3, W - 4], [W - 4, W - 4]]) star(c, x, y);
  return c;
}

function button(fill, border, outline) {
  const W = 16, c = new Canvas(W, W);
  for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
    const e = Math.min(x, y, W - 1 - x, W - 1 - y);
    const corner = (x === 0 || x === W - 1) && (y === 0 || y === W - 1);
    if (corner) continue;
    if (e === 0) { c.set(x, y, outline); continue; }
    if (e === 1) { c.set(x, y, border); continue; }
    const f = y <= 2 ? fill[0] : y <= 4 ? fill[1] : y >= W - 3 ? fill[4] : y >= W - 5 ? fill[3] : fill[2];
    c.set(x, y, f);
  }
  return c;
}
export const btnGold = () => button([U.btn0, U.btn1, U.btn2, U.btn3, U.btn5], U.btn4, U.btnO);
export const btnDark = () => button(['#3a3150', U.panel2, U.panel, U.panel, U.inset], U.brass, U.void);
export const btnRed = () => button(['#f28a6e', '#e2593b', '#c8361f', '#a8281a', '#7a1c12'], '#e8c27a', U.void);

// Slot de item/herói: 16×16, fatia 5, fundo afundado.
export function slot() {
  const W = 16, c = new Canvas(W, W);
  for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
    const e = Math.min(x, y, W - 1 - x, W - 1 - y);
    c.set(x, y, e === 0 ? U.void : e === 1 ? (x + y < W ? U.brass : U.brassD) : e === 2 ? (x < 3 || y < 3 ? U.void : U.inset) : U.inset);
  }
  for (const [x, y] of [[1, 1], [W - 2, 1], [1, W - 2], [W - 2, W - 2]]) c.set(x, y, U.gold);
  return c;
}

// Faixa de título (pergaminho com pontas): 48×18, fatias 12 nas pontas.
export function ribbon() {
  const W = 48, H = 18, c = new Canvas(W, H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const inBody = y >= 2 && y <= H - 3;
    const end = Math.min(x, W - 1 - x);
    // pontas em "rabo de andorinha"
    if (end < 6) { const notch = Math.abs(y - H / 2 + 0.5); if (end < 6 - (notch < 3 ? 0 : 6) || !inBody) { if (end < 3 && notch < 4 - end) continue; } }
    if (!inBody) continue;
    const edge = y === 2 || y === H - 3 || end === 0;
    c.set(x, y, edge ? U.parch3 : y === 3 ? U.parch0 : y >= H - 5 ? U.parch2 : U.parch1);
  }
  for (let x = 6; x < W - 6; x++) { c.set(x, 4, U.parch0); }
  for (const x of [6, W - 7]) for (let y = 3; y < H - 3; y++) c.set(x, y, U.parch2);
  return c;
}

// Ornamento divisor: 64×9, estrela no meio e linhas de latão.
export function divider() {
  const W = 64, H = 9, c = new Canvas(W, H);
  for (let x = 2; x < W - 2; x++) { c.set(x, 3, U.brassL); c.set(x, 4, U.brass); c.set(x, 5, U.brassD); }
  for (const x of [8, W - 9]) for (let dy = -2; dy <= 2; dy++) c.set(x, 4 + dy, U.gold);
  star(c, W / 2, 4);
  return c;
}

// Fundo: azulejo português bem escuro (32×32, repete).
export function azulejo() {
  const W = 32, c = new Canvas(W, W);
  for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
    const dx = Math.min(x, W - x), dy = Math.min(y, W - y);
    const r = Math.hypot(dx, dy), cxd = Math.abs(x - 16) + Math.abs(y - 16);
    const line = Math.abs(r - 9) < 0.7 || cxd === 7 || (cxd < 3);
    c.set(x, y, line ? '#1c1828' : '#15121d');
  }
  return c;
}
