// Cenários da tela de luta: um chão que se repete sem emenda (128×128) e uma faixa no meio (64×40)
// para cada região. Tudo procedural, com semente fixa e só com cores da paleta.
import { Canvas } from './engine.mjs';
import { OUTLINE } from '../../public/sprites/palette.js';

// Letras dos desenhos → cores da paleta.
export const L = {
  a: 'ink0', b: 'ink1', c: 'ink2', d: 'ink3', e: 'ink4', f: 'ink5', g: 'ink6',
  G: 'mata0', M: 'mata1', N: 'mata2', S: 'sol0', T: 'sol1', U: 'sol2', F: 'fogo0', R: 'fogo1', Q: 'fogo2',
  A: 'agua0', B: 'agua1', C: 'agua2', X: 'lua0', K: 'lua1', J: 'lua2', P: 'rosa', Z: 'turq', W: 'mar',
};

// Enfeites do chão (o contorno é posto pelo motor).
export const P = {
  mandacaru: [
    '...M......',
    '..MGM.....',
    '..MGM..M..',
    'M.MGM.MGM.',
    'MGMGM.MGM.',
    'MGMGMMMGM.',
    '.MMGMGMM..',
    '...MGM....',
    '...MGM....',
    '...MGM....',
    '...MNM....',
  ],
  pedra: ['..ddd..', '.dcccd.', 'dccbccd', 'dcccccd', '.ddddd.'],
  garrancho: ['e...e..e', '.e.e..e.', '..eee.e.', '.e.ee.e.', '...eee..', '....e...'],
  caveira: ['a.....a', '.aaaaa.', 'aagagaa', '.aaaaa.', '..a.a..'],
  pau_torto: [
    '..MMM.MMM...',
    '.MGMMMMGMM..',
    'MMGGMMGGMMM.',
    '.MMMeMMMMM..',
    '...e..e.....',
    '....e.e.....',
    '.....ee.....',
    '.....e......',
    '.....e......',
    '....eee.....',
  ],
  cupinzeiro: ['..UU..', '.UTTU.', '.UTUU.', 'UTUTUU', 'UUTUUU', 'UQUUQU'],
  capim: ['S.T.S', 'T.S.T', '.TTT.', '..T..'],
  junco: ['M.G..', 'M.G.M', 'MMG.M', '.MGMG', '.MMG.', '..MM.'],
  flor: ['.P.', 'PSP', '.P.', '.M.'],
  florx: ['.X.', 'XSX', '.X.', '.M.'],
  bueiro: ['.eeee.', 'efefef', 'eeeeee', 'efefef', '.eeee.'],
  vaso: ['.MGM.', 'MGMGM', '.MMM.', '.RRR.', '.QRQ.'],
  mourao: ['ee', 'ed', 'ee', 'ed', 'ee', 'ee'],
  caranda: ['M.M.M.M', '.MGMGM.', 'MGGMGGM', '..MeM..', '...e...', '...e...', '...e...', '...d...', '...e...', '..eee..'],
};

export function rng(seed) { let s = seed >>> 0; return () => (s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32; }

// Ruído suave que se repete nas bordas (para o chão não ter emenda).
function noise(w, h, cells, rand) {
  const g = Array.from({ length: cells * cells }, () => rand());
  const at = (i, j) => g[((j % cells) + cells) % cells * cells + ((i % cells) + cells) % cells];
  return (x, y) => {
    const fx = (x / w) * cells, fy = (y / h) * cells, i = Math.floor(fx), j = Math.floor(fy);
    const tx = fx - i, ty = fy - j, sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
    const a = at(i, j) + (at(i + 1, j) - at(i, j)) * sx, b = at(i, j + 1) + (at(i + 1, j + 1) - at(i, j + 1)) * sx;
    return a + (b - a) * sy;
  };
}

export function prop(name) {
  const rows = P[name];
  const c = new Canvas(rows[0].length + 2, rows.length + 2).stamp(rows, 1, 1, L);
  return c.outline();
}

// Cola um enfeite dando a volta nas bordas, com sombrinha embaixo.
export function place(dst, src, x0, y0, shadow = true) {
  if (shadow) {
    const cx = x0 + Math.floor(src.w / 2), cy = y0 + src.h - 1, rx = Math.max(2, Math.floor(src.w / 2) - 1);
    for (let x = cx - rx; x <= cx + rx; x++) { const xx = ((x % dst.w) + dst.w) % dst.w, yy = cy % dst.h; const u = dst.get(xx, yy); if (u) dst.set(xx, yy, OUTLINE[u]); }
  }
  for (let y = 0; y < src.h; y++) for (let x = 0; x < src.w; x++) {
    const c = src.get(x, y); if (c) dst.set((x0 + x) % dst.w, (y0 + y) % dst.h, c);
  }
}

// Calçadão de ondas (Copacabana) em pedra portuguesa.
function waves(c) {
  for (let y = 0; y < c.h; y++) for (let x = 0; x < c.w; x++) {
    const v = Math.sin((x / c.w) * Math.PI * 4) * 6 + y;
    const band = Math.floor(((v % 16) + 16) % 16);
    c.set(x, y, band < 7 ? 'ink2' : band < 8 ? 'ink3' : band < 15 ? 'ink4' : 'ink3');
  }
  // juntas das pedrinhas
  for (let y = 0; y < c.h; y += 4) for (let x = (y / 4) % 2 * 2; x < c.w; x += 4) c.set(x, y, c.get(x, y) === 'ink2' ? 'ink1' : 'ink5');
}

export const SCENES = {
  sertao: {
    name: 'Sertão', seed: 11,
    ground: ['ink2', 'ink3', 'sol2'], speck: ['ink1', 'ink3'], crack: 'ink3',
    props: [['mandacaru', 3], ['pedra', 4], ['garrancho', 4], ['caveira', 1]],
  },
  cerrado: {
    name: 'Cerrado', seed: 23,
    ground: ['sol2', 'fogo2', 'sol1'], speck: ['sol0', 'mata1'],
    props: [['pau_torto', 2], ['cupinzeiro', 3], ['capim', 9]],
  },
  rios: {
    name: 'Rios e Várzeas', seed: 37,
    ground: ['mata1', 'mata2', 'mata0'], speck: ['mata0', 'sol0'],
    props: [['junco', 7], ['flor', 4], ['pedra', 2]],
    band: 'rio',
  },
  pantanal: {
    name: 'Pantanal', seed: 61,
    ground: ['mata1', 'agua1', 'mata0'], speck: ['agua0', 'sol0'],
    props: [['caranda', 4], ['junco', 6], ['capim', 4]],
    band: 'rio',
  },
  metropole: {
    name: 'Metrópole', seed: 41, custom: waves,
    props: [['bueiro', 2], ['vaso', 3]],
    band: 'rua',
  },
  pampa: {
    name: 'Pampa', seed: 53,
    ground: ['mata0', 'mata1', 'sol0'], speck: ['mata2', 'sol1'],
    props: [['flor', 5], ['florx', 5], ['pedra', 4], ['capim', 5]],
    band: 'estrada',
  },
};

// Só o chão (sem enfeites), em qualquer tamanho. Usa o gerador R que receber.
export function paintGround(def, W, H, R) {
  const c = new Canvas(W, H);
  if (def.custom) def.custom(c);
  else {
    const n = noise(W, H, 6, R), n2 = noise(W, H, 16, R);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const v = n(x, y) * 0.7 + n2(x, y) * 0.3;
      c.set(x, y, v < 0.3 ? def.ground[1] : v > 0.72 ? def.ground[2] : def.ground[0]);
      if (R() < 0.035) c.set(x, y, def.speck[R() < 0.5 ? 0 : 1]);
    }
    // rachaduras da terra seca
    if (def.crack) for (let k = 0; k < Math.round(14 * W * H / 16384); k++) {
      let x = Math.floor(R() * W), y = Math.floor(R() * H);
      for (let s = 0; s < 10; s++) { c.set(x % W, y % H, def.crack); x += R() < 0.5 ? 1 : 0; y += R() < 0.6 ? 1 : 0; }
    }
  }
  return c;
}

export function buildGround(key) {
  const def = SCENES[key], W = 128, H = 128, R = rng(def.seed);
  const c = paintGround(def, W, H, R);
  const taken = [];
  for (const [name, count] of def.props) for (let i = 0; i < count; i++) {
    const p = prop(name);
    let x, y, tries = 0;
    do { x = Math.floor(R() * W); y = Math.floor(R() * H); tries++; }
    while (tries < 40 && taken.some(t => Math.abs(t[0] - x) < 18 && Math.abs(t[1] - y) < 18));
    taken.push([x, y]);
    place(c, p, x, y);
  }
  return c;
}

// Faixa do meio, que se repete na horizontal.
export function buildBand(kind) {
  const W = 64, H = 40, c = new Canvas(W, H), R = rng(kind.length * 97);
  const row = (y, col) => { for (let x = 0; x < W; x++) c.set(x, y, col); };
  if (kind === 'rio') {
    for (let y = 0; y < H; y++) row(y, y < 3 || y > H - 4 ? 'ink4' : y < 5 || y > H - 6 ? 'agua2' : 'agua1');
    for (let y = 5; y < H - 5; y++) for (let x = 0; x < W; x++) {
      if ((x + y * 3) % 23 === 0 || (x * 7 + y) % 31 === 0) { c.set(x, y, 'agua0'); c.set((x + 1) % W, y, 'agua0'); }
    }
    // vitórias-régias
    for (const [x, y] of [[8, 12], [36, 24], [52, 10]]) {
      const v = new Canvas(9, 6).stamp(['..GGGG..', '.GMGGGG.', 'GMGGPGGG', '.GGGGGG.', '..GGGG..'], 0, 0, L);
      place(c, v, x, y, false);
    }
  } else if (kind === 'rua') {
    for (let y = 0; y < H; y++) row(y, y < 3 || y > H - 4 ? 'ink2' : y === 3 || y === H - 4 ? 'ink4' : 'ink5');
    for (let y = 4; y < H - 4; y++) for (let x = 0; x < W; x++) if (R() < 0.05) c.set(x, y, 'ink4');
    for (let x = 0; x < W; x++) if (x % 16 < 9) { c.set(x, 19, 'sol1'); c.set(x, 20, 'sol1'); }
  } else {
    for (let y = 0; y < H; y++) row(y, y < 6 || y > H - 7 ? 'mata1' : y < 8 || y > H - 9 ? 'ink3' : 'sol2');
    for (let y = 8; y < H - 8; y++) for (let x = 0; x < W; x++) if (R() < 0.06) c.set(x, y, R() < 0.5 ? 'ink3' : 'sol1');
    for (let x = 0; x < W; x++) if (x % 12 === 2) for (let y = 0; y < 6; y++) c.set(x, y, y === 0 ? 'ink3' : 'ink4');
    for (let x = 0; x < W; x++) { c.set(x, 1, 'ink4'); c.set(x, 3, 'ink4'); }
  }
  return c;
}
