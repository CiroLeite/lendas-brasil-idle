// Mapas da campanha: uma cena vista de cima (128×176) por mapa, com a trilha dos 10 estágios
// e enfeites do lugar. Os botões dos estágios são HTML por cima; aqui só a pintura e as posições.
import { Canvas } from './engine.mjs';
import { OUTLINE } from '../../public/sprites/palette.js';
import { SCENES, paintGround, rng, place, P, L } from './scenes.mjs';

export const MAP_W = 128, MAP_H = 176;

// Enfeites só dos mapas (os de scenes.mjs também valem).
const MP = {
  casinha: [
    '....QQQQQQ....',
    '...QRRRRRRQ...',
    '..QRRRRRRRRQ..',
    '.QQQQQQQQQQQQ.',
    '..cccccccccc..',
    '..cdddcceecc..',
    '..cdadcceecc..',
    '..cdddcceecc..',
    '..cccccceecc..',
  ],
  rochedo: [
    '.....eee......',
    '...eedddee....',
    '..edddcdddee..',
    '.eddcddddddde.',
    'edddddddcdddde',
    'eddcdddddddddf',
    'edddddddddddff',
    '.ffffffffffff.',
  ],
  tufo: ['M.M', '.M.'],
  pedrinha: ['dc', 'dd'],
  xique: ['.M..', 'MGM.', 'MGMM', 'MGMG', '.MM.'],
  barraca: [
    'RaRaRaRaRa',
    'aRaRaRaRaR',
    'RRRRRRRRRR',
    '.e......e.',
    '.eTTUTTUe.',
    '.eUTTUTTe.',
    '.eeeeeeee.',
  ],
  lanterna: ['.e.', 'SFS', 'FSF', 'SFS', '.e.', '.e.', '.e.'],
  buriti: [
    'M..M..M..M',
    '.M.M..M.M.',
    'MMGMMMMGMM',
    '..MMGGMM..',
    '....UU....',
    '....eU....',
    '....Ue....',
    '....eU....',
    '....Ue....',
    '....eU....',
    '...eUUe...',
  ],
  palafita: [
    '...UUUUUU...',
    '..UTTTTTTU..',
    '.UUUUUUUUUU.',
    '..eeeeeeee..',
    '..edde.eee..',
    '..edde.eee..',
    '..eeeeeeee..',
    '..e..e..e...',
    '..e..e..e...',
  ],
  canoa: ['.eeeeeee.', 'eUUUUUUUe', '.eeeeeee.'],
  predio: [
    'dddddddddd',
    'dAAdAAdAAd',
    'dAAdAAdAAd',
    'dddddddddd',
    'dAAdSSdAAd',
    'dAAdSSdAAd',
    'dddddddddd',
    'dAAdAAdAAd',
    'dAAdAAdAAd',
    'dddddddddd',
    'ddddeeddddd',
  ],
  barraco: ['.RRRRRR.', 'RRRRRRRR', 'cPPcAAcc', 'cPPcAAcc', 'cccceecc', 'cccceecc'],
  poste: ['eSe', '.e.', '.e.', '.e.', '.e.', '.e.', 'eee'],
  arvore: ['..MMM..', '.MGMMM.', 'MGGMMMM', 'MMMMMMM', '.MMeMM.', '...e...', '...e...', '..eee..'],
  estancia: [
    '..QQQQQQQQQQ..',
    '.QRRRRRRRRRRQ.',
    'QQQQQQQQQQQQQQ',
    '.aaaaaaaaaaaa.',
    '.aeeaaddaaeea.',
    '.aeeaaddaaeea.',
    '.aaaaaddaaaaa.',
  ],
  porteira: ['e......e', 'eddddddde', 'e.d..d.e', 'eddddddde', 'e......e'],
  tuiuiu: ['..gg.', '.gRg.', '..aa.', '.aaa.', 'aaaa.', '.aaa.', '..e..', '..e..'],
};

const mprop = name => {
  const rows = MP[name] || P[name];
  return new Canvas(Math.max(...rows.map(r => r.length)) + 2, rows.length + 2).stamp(rows, 1, 1, L).outline();
};

// Centro e Quebrada: orla com calçadão de ondas no alto, quadras do centro no meio, morro embaixo.
function paintCity(c, R) {
  for (let y = 0; y < MAP_H; y++) for (let x = 0; x < MAP_W; x++) {
    let col;
    if (y < 14) col = (x * 5 + y * 11) % 37 === 0 ? 'agua0' : y < 3 ? 'agua2' : 'agua1';
    else if (y < 20) col = R() < 0.08 ? 'sol1' : 'sol0';
    else if (y < 34) {
      const band = Math.floor((((Math.sin((x / MAP_W) * Math.PI * 6) * 3 + y) % 8) + 8) % 8);
      col = band < 4 ? 'ink1' : 'ink5';
    } else if (y < 118) {
      const bx = x % 32, by = (y - 34) % 28;
      const street = bx < 5 || by < 5;
      col = street ? ((bx === 2 && y % 6 < 3) || (by === 2 && x % 6 < 3) ? 'sol1' : 'ink5')
        : (bx === 5 || bx === 31 || by === 5 || by === 27) ? 'ink2' : ((Math.floor(x / 32) + Math.floor((y - 34) / 28)) % 3 === 0 ? 'mata1' : 'ink3');
    } else col = R() < 0.05 ? 'mata0' : R() < 0.5 ? 'mata1' : 'mata2';
    c.set(x, y, col);
  }
}

// Cada mapa: região do chão, trilha, enfeites e o que mais pinta (rio, noite).
export const MAP_DEFS = {
  1: { scene: 'sertao', path: ['sol2', 'ink3'], phase: 0.3, props: [['casinha', 2], ['mandacaru', 12], ['xique', 12], ['pedra', 8], ['garrancho', 9], ['caveira', 2], ['pedrinha', 14]] },
  2: { scene: 'sertao', path: ['ink2', 'ink4'], phase: 2.1, props: [['rochedo', 14], ['mandacaru', 6], ['garrancho', 6], ['pedra', 10], ['pedrinha', 16]], shade: true },
  3: { scene: 'sertao', path: ['sol2', 'ink4'], phase: 4.0, night: true, props: [['barraca', 12], ['casinha', 2], ['mandacaru', 5], ['garrancho', 4]], lights: 14 },
  4: { scene: 'cerrado', path: ['ink2', 'ink4'], phase: 1.2, props: [['buriti', 12], ['pau_torto', 6], ['cupinzeiro', 7], ['capim', 14], ['tufo', 14]], stream: 'vereda' },
  5: { scene: 'rios', path: ['sol2', 'ink4'], phase: 3.0, props: [['palafita', 4], ['canoa', 3], ['junco', 12], ['flor', 6], ['arvore', 12], ['tufo', 12]], river: true },
  6: { scene: 'metropole', path: ['ink5', 'ink6'], phase: 5.2, city: true, dashes: true,
    props: [['predio', 9, 36, 116], ['barraco', 14, 118, 176], ['poste', 10, 36, 116], ['arvore', 4, 118, 176], ['vaso', 4, 20, 34]] },
  7: { scene: 'pampa', path: ['sol2', 'ink3'], phase: 0.9, props: [['estancia', 2], ['porteira', 4], ['arvore', 7], ['pedra', 7], ['florx', 10], ['flor', 10], ['capim', 8], ['tufo', 12]] },
  8: { scene: 'pantanal', path: ['ink2', 'ink4'], phase: 2.6, props: [['caranda', 12], ['tuiuiu', 6], ['junco', 12], ['canoa', 2], ['capim', 8], ['tufo', 10]] },
};

// 10 estágios de baixo (1º) para cima (chefe), em zigue-zague suave.
export function mapNodes(id) {
  const d = MAP_DEFS[id];
  return Array.from({ length: 10 }, (_, i) => {
    const y = MAP_H - 16 - i * 16;
    const x = i === 9 ? 64 : Math.round(64 + 40 * Math.sin(i * 0.95 + d.phase));
    return [x, y];
  });
}

const DARK = { ink0: 'ink2', ink1: 'ink3', ink2: 'mar', ink3: 'lua2', ink4: 'ink6', ink5: 'ink6', ink6: 'ink6',
  sol0: 'sol2', sol1: 'sol2', sol2: 'ink5', mata0: 'mata1', mata1: 'mata2', mata2: 'ink6', fogo1: 'fogo2', fogo2: 'ink5' };
const darken = c => DARK[c] || OUTLINE[c] || c;

export function buildMap(id) {
  const d = MAP_DEFS[id], R = rng(1000 + id * 37);
  const scene = SCENES[d.scene];
  const c = d.city ? new Canvas(MAP_W, MAP_H) : paintGround(scene, MAP_W, MAP_H, R);
  if (d.city) paintCity(c, R);
  const busy = new Uint8Array(MAP_W * MAP_H); // 1 = trilha/clareira/rio: enfeite não entra
  const mark = (x, y) => { if (x >= 0 && y >= 0 && x < MAP_W && y < MAP_H) busy[y * MAP_W + x] = 1; };

  // sombreado de serra: faixas mais escuras nas bordas
  if (d.shade) for (let y = 0; y < MAP_H; y++) for (let x = 0; x < MAP_W; x++)
    if (Math.min(x, MAP_W - 1 - x) < 10 + 4 * Math.sin(y / 9)) c.set(x, y, OUTLINE[c.get(x, y)] || c.get(x, y));

  // rio atravessando (Rio e Igapó) ou vereda serpenteando (Cerrado)
  if (d.river) {
    for (let x = 0; x < MAP_W; x++) {
      const yc = 88 + Math.round(5 * Math.sin(x / 14));
      for (let y = yc - 9; y <= yc + 9; y++) {
        const edge = Math.abs(y - yc);
        c.set(x, y, edge > 8 ? 'ink4' : edge > 6 ? 'agua2' : (x * 3 + y * 7) % 29 === 0 ? 'agua0' : 'agua1');
        mark(x, y);
      }
    }
  }
  if (d.stream) {
    for (let y = 0; y < MAP_H; y++) {
      const xc = 20 + Math.round(10 * Math.sin(y / 17));
      for (let x = xc - 2; x <= xc + 2; x++) { c.set(x, y, Math.abs(x - xc) === 2 ? 'mata2' : 'agua1'); mark(x, y); }
    }
  }

  // trilha entre os estágios
  const nodes = mapNodes(id);
  const brush = (x, y, col, r) => { for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) if (dx * dx + dy * dy <= r * r + 1) { c.set(x + dx, y + dy, col); mark(x + dx, y + dy); } };
  const line = (a, b, f) => {
    const n = Math.max(Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1]));
    for (let i = 0; i <= n; i++) f(Math.round(a[0] + (b[0] - a[0]) * i / n), Math.round(a[1] + (b[1] - a[1]) * i / n), i);
  };
  const [pathCol, pathEdge] = d.path;
  for (let i = 0; i < 9; i++) line(nodes[i], nodes[i + 1], (x, y) => brush(x, y, pathEdge, 3));
  for (let i = 0; i < 9; i++) line(nodes[i], nodes[i + 1], (x, y) => brush(x, y, pathCol, 2));
  if (d.dashes) for (let i = 0; i < 9; i++) line(nodes[i], nodes[i + 1], (x, y, k) => { if (k % 6 < 3) c.set(x, y, 'sol1'); });
  // ponte de tábuas onde a trilha cruza o rio
  if (d.river) for (let i = 0; i < 9; i++) line(nodes[i], nodes[i + 1], (x, y, k) => {
    const yc = 88 + Math.round(5 * Math.sin(x / 14));
    if (Math.abs(y - yc) <= 8) for (let dx = -3; dx <= 3; dx++) c.set(x + dx, y, Math.abs(dx) === 3 ? 'ink5' : k % 3 === 0 ? 'ink4' : 'sol2');
  });
  // clareira de pedra em cada estágio (o do chefe é maior)
  nodes.forEach(([x, y], i) => {
    const r = i === 9 ? 8 : 6;
    brush(x, y, 'ink4', r); brush(x, y, i === 9 ? 'ink3' : 'ink2', r - 1);
    for (let k = 0; k < 6; k++) c.set(x - r + 2 + Math.floor(R() * (2 * r - 3)), y - r + 2 + Math.floor(R() * (2 * r - 3)), 'ink3');
  });

  if (d.night) for (let i = 0; i < c.px.length; i++) c.px[i] = darken(c.px[i]);

  // enfeites fora da trilha, sem se sobrepor
  const fits = (p, x0, y0) => {
    if (x0 < -2 || y0 < -2 || x0 + p.w > MAP_W + 2 || y0 + p.h > MAP_H + 2) return false;
    for (let y = y0 - 1; y < y0 + p.h + 1; y++) for (let x = x0 - 1; x < x0 + p.w + 1; x++)
      if (x >= 0 && y >= 0 && x < MAP_W && y < MAP_H && busy[y * MAP_W + x]) return false;
    return true;
  };
  const stampProp = (p, x0, y0) => {
    for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) mark(x0 + x, y0 + y);
    const cx = x0 + Math.floor(p.w / 2), cy = y0 + p.h - 1;
    for (let x = cx - Math.max(2, Math.floor(p.w / 2) - 1); x <= cx + Math.max(2, Math.floor(p.w / 2) - 1); x++) {
      const u = c.get(x, cy); if (u) c.set(x, cy, OUTLINE[u]);
    }
    for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) { const v = p.get(x, y); if (v) c.set(x0 + x, y0 + y, d.night ? darken(v) : v); }
  };
  const chimneys = [], lamps = [];
  for (const [name, count, ymin = -2, ymax = MAP_H + 2] of d.props) {
    const p = mprop(name);
    for (let i = 0; i < count; i++) {
      for (let t = 0; t < 120; t++) {
        const x = Math.floor(R() * (MAP_W - p.w + 4)) - 2, y = ymin + Math.floor(R() * Math.max(1, ymax - ymin - p.h));
        if (fits(p, x, y)) { stampProp(p, x, y); if (CHIMNEY.has(name)) chimneys.push([x, y, p.w]); break; }
      }
    }
  }
  // lampiões acesos da feira (não escurecem) com um halo
  if (d.lights) {
    const lamp = mprop('lanterna');
    let placed = 0;
    for (let t = 0; t < 400 && placed < d.lights; t++) {
      const x = Math.floor(R() * (MAP_W - lamp.w)), y = Math.floor(R() * (MAP_H - lamp.h));
      if (!fits(lamp, x, y)) continue;
      for (let dy = -6; dy <= 6; dy++) for (let dx = -6; dx <= 6; dx++) {
        if (dx * dx + dy * dy > 36) continue;
        const px = x + 1 + dx, py = y + 2 + dy, u = c.get(px, py);
        if (u && !busy[py * MAP_W + px]) c.set(px, py, (dx * dx + dy * dy) < 12 ? 'sol2' : u === 'ink6' ? 'ink5' : u);
      }
      for (let yy = 0; yy < lamp.h; yy++) for (let xx = 0; xx < lamp.w; xx++) { const v = lamp.get(xx, yy); if (v) c.set(x + xx, y + yy, v); }
      for (let yy = 0; yy < lamp.h; yy++) for (let xx = 0; xx < lamp.w; xx++) mark(x + xx, y + yy);
      lamps.push([x, y, lamp.w, lamp.h]);
      placed++;
    }
  }
  return animate(c, chimneys, lamps, d.night);
}

const CHIMNEY = new Set(['casinha', 'palafita', 'estancia', 'barraco']);

// Segundo quadro: a água brilha em outro lugar, os lampiões tremem e sai fumaça das casas.
function animate(a, chimneys, lamps, night) {
  const b = a.clone();
  for (let y = 0; y < MAP_H; y++) for (let x = 0; x < MAP_W; x++) {
    const v = a.get(x, y);
    if (v === 'agua0') b.set(x, y, 'agua1');
    else if (v === 'agua1' && (x * 3 + y * 7 + 13) % 29 === 0) b.set(x, y, 'agua0');
  }
  for (const [x0, y0, w, h] of lamps) for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) {
    const v = a.get(x, y);
    if (v === 'sol0') b.set(x, y, 'fogo0'); else if (v === 'fogo0') b.set(x, y, 'sol0');
  }
  const smoke = night ? ['ink3', 'ink4'] : ['ink1', 'ink2'];
  for (const [x0, y0, w] of chimneys) {
    const cx = x0 + w - 4;
    for (const [c, dx, dy, k] of [[a, 0, -2, 0], [a, 1, -3, 1], [a, -1, -5, 1], [b, 1, -2, 1], [b, 0, -4, 0], [b, 2, -6, 1], [b, 1, -7, 1]]) {
      c.set(cx + dx, y0 + dy, smoke[k]);
    }
  }
  return [a, b];
}
