// Mapa do Brasil em pixel art (128×128) para o topo da aba Lutar.
// Camadas: base (mar + terra apagada) e uma camada colorida por região do jogo, que o cliente
// empilha conforme o jogador libera. O contorno é aproximado (pontos de longitude/latitude).
import { Canvas } from './engine.mjs';
import { OUTLINE } from '../../public/sprites/palette.js';

export const BR_SIZE = 128;

// Contorno do Brasil (longitude, latitude), no sentido horário a partir do Oiapoque.
const OUTLINE_LL = [
  [-51.6, 4.4], [-50.4, 2.0], [-49.9, 0.4], [-48.4, -0.3], [-47.4, -0.6], [-44.7, -1.9], [-43.3, -2.4], [-41.6, -2.9],
  [-39.9, -2.9], [-38.4, -3.7], [-37.2, -4.8], [-35.9, -5.1], [-35.1, -6.0], [-34.8, -7.2], [-34.9, -8.1], [-35.4, -9.0],
  [-36.4, -10.4], [-37.4, -11.5], [-38.4, -12.9], [-38.9, -14.0], [-39.0, -15.7], [-39.2, -17.6], [-39.8, -19.6],
  [-40.9, -21.3], [-41.9, -22.9], [-43.2, -23.0], [-44.7, -23.4], [-46.3, -24.0], [-47.8, -25.0], [-48.6, -26.3],
  [-48.6, -27.6], [-48.8, -28.6], [-49.8, -29.6], [-50.6, -30.8], [-51.8, -31.9], [-52.7, -33.1], [-53.4, -33.7],
  [-53.5, -32.5], [-54.7, -31.6], [-55.9, -30.9], [-57.6, -30.2], [-56.4, -28.6], [-55.2, -27.4], [-53.8, -26.9],
  [-53.9, -25.6], [-54.6, -25.5], [-54.3, -24.0], [-55.5, -23.9], [-55.8, -22.5], [-57.9, -22.1], [-58.1, -20.2],
  [-57.6, -18.4], [-58.4, -16.3], [-60.2, -16.2], [-60.4, -13.8], [-61.9, -13.5], [-64.4, -12.5], [-65.3, -10.8],
  [-66.6, -9.9], [-68.5, -11.0], [-70.5, -11.0], [-70.6, -9.5], [-72.4, -10.0], [-73.9, -7.4], [-72.9, -5.2],
  [-70.0, -4.2], [-69.4, -1.1], [-69.9, 1.2], [-67.3, 2.0], [-66.9, 1.2], [-64.0, 2.0], [-63.4, 3.9], [-62.0, 4.2],
  [-60.8, 5.2], [-59.8, 4.4], [-59.6, 2.5], [-58.0, 1.5], [-56.0, 1.9], [-54.6, 2.3], [-52.9, 2.2],
];

const LON0 = -74.4, LAT0 = 5.6, SPAN = 40;
const toPx = (lon, lat) => [((lon - LON0) / SPAN) * (BR_SIZE - 4) + 2, ((LAT0 - lat) / SPAN) * (BR_SIZE - 4) + 2];
const toLL = (x, y) => [LON0 + ((x - 2) / (BR_SIZE - 4)) * SPAN, LAT0 - ((y - 2) / (BR_SIZE - 4)) * SPAN];

function inside(lon, lat) {
  let ok = false;
  for (let i = 0, j = OUTLINE_LL.length - 1; i < OUTLINE_LL.length; j = i++) {
    const [xi, yi] = OUTLINE_LL[i], [xj, yj] = OUTLINE_LL[j];
    if ((yi > lat) !== (yj > lat) && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) ok = !ok;
  }
  return ok;
}

// Macrorregião aproximada → região do jogo (o Pantanal é a expansão dentro do Centro-Oeste).
export function regionAt(lon, lat) {
  if (lat < -24.3 || (lat < -22.6 && lon < -50.2 && lon > -54.6)) return 'pampa';
  if ((lat > -7.5 && lon < -47.6) || (lon < -60.4 && lat > -13.7) || (lon > -50.7 && lon < -46.2 && lat > -13.0)) return 'rios';
  if ((lat > -14.3 && lon > -46.3) || (lat > -18.4 && lon > -41.0)) return 'sertao';
  if (lon < -54.6 && lat < -15.6 && lat > -22.2) return 'pantanal';
  if (lon < -47.3 && !(lat < -18.0 && lon > -50.8)) return 'cerrado';
  return 'metropole';
}

export const BR_COLORS = {
  rios: ['mata1', 'mata2', 'mata0'], sertao: ['sol1', 'sol2', 'sol0'], cerrado: ['fogo1', 'fogo2', 'sol1'],
  metropole: ['lua1', 'lua2', 'lua0'], pampa: ['mata0', 'mata1', 'sol0'], pantanal: ['turq', 'agua1', 'agua0'],
};

export function buildBrasil() {
  const N = BR_SIZE, reg = Array(N * N).fill(null);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const [lon, lat] = toLL(x + 0.5, y + 0.5);
    if (inside(lon, lat)) reg[y * N + x] = regionAt(lon, lat);
  }
  const at = (x, y) => (x < 0 || y < 0 || x >= N || y >= N ? null : reg[y * N + x]);
  const border = (x, y) => { const r = at(x, y); return [[1, 0], [0, 1], [-1, 0], [0, -1]].some(([dx, dy]) => at(x + dx, y + dy) !== r); };
  const coast = (x, y) => [[1, 0], [0, 1], [-1, 0], [0, -1]].some(([dx, dy]) => at(x + dx, y + dy) === null);
  const hash = (x, y) => { let v = (Math.imul(x, 374761393) + Math.imul(y, 668265263)) | 0; v = Math.imul(v ^ (v >>> 13), 1274126177); return ((v ^ (v >>> 16)) >>> 0) % 1000; };
  const speck = (x, y) => hash(x, y) < 70;

  const base = new Canvas(N, N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const r = at(x, y);
    if (!r) { const v = hash(x, y); base.set(x, y, v < 18 ? 'agua1' : v < 24 ? 'agua0' : 'mar'); }
    else base.set(x, y, coast(x, y) ? 'ink5' : border(x, y) ? 'ink4' : speck(x, y) ? 'ink4' : 'ink3');
  }
  const layers = {};
  for (const id of Object.keys(BR_COLORS)) {
    const c = new Canvas(N, N), [main, dark, light] = BR_COLORS[id];
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      if (at(x, y) !== id) continue;
      c.set(x, y, coast(x, y) ? OUTLINE[main] : border(x, y) ? dark : speck(x, y) ? light : hash(y, x) < 60 ? dark : main);
    }
    layers[id] = c;
  }
  // centro de cada região (para o rótulo e o marcador da party)
  const centers = {};
  for (const id of Object.keys(BR_COLORS)) {
    let sx = 0, sy = 0, n = 0;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (at(x, y) === id) { sx += x; sy += y; n++; }
    centers[id] = [Math.round(sx / n), Math.round(sy / n)];
  }
  // ajustes finos para os rótulos não cairem no mar nem em cima de outro
  centers.metropole = toPx(-45.5, -21.0).map(Math.round);
  centers.sertao = toPx(-40.5, -8.5).map(Math.round);
  centers.pampa = toPx(-52.5, -28.5).map(Math.round);
  return { base, layers, centers };
}
