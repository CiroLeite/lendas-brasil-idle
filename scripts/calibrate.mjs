// Calibra LATE_GROWTH: times de fim de jogo no máximo devem vencer, em média, ~60% o chefe final (estágio 70).
// Uso: node scripts/calibrate.mjs  → mostra o valor e a curva de times de referência.
import { simulate, buildParty, buildEnemies } from '../src/game/combat.js';
import { teamStats } from '../src/game/team.js';
import { stageInfo, heroStats, _setLateGrowthForCalibration, RARITY_MAX_LEVEL, HEROES } from '../src/game/data.js';
import { fullStats, STICKERS } from '../src/game/gear.js';

const SIMS = 40;
function patua(slot, main, set, rarity, level, subs) {
  return { kind: 'patua', slot: String(slot), main, set_key: set, rarity, level, subs };
}
// time no máximo: lendários +12, refino +20 lendário, figurinhas de chefe, álbum completo
function maxedGear(r, lvl, ref, sticker) {
  const subs = [{ s: 'atk_pct', v: 5 + 5 * 1 }, { s: 'crit', v: 4 + 4 }, { s: 'cdmg', v: 5 + 5 }, { s: 'spd', v: 4 + 3 * 1 }];
  return [
    patua(1, 'atk', 'luacheia', r, lvl, subs), patua(2, 'atk_pct', 'luacheia', r, lvl, subs), patua(3, 'def', 'luacheia', r, lvl, subs),
    patua(4, 'cdmg', 'luacheia', r, lvl, subs), patua(5, 'hp', 'facao', r, lvl, subs), patua(6, 'atk_pct', 'facao', r, lvl, subs),
    { kind: 'equip', slot: 'arma', rarity: Math.min(4, r), level: ref, subs: [], sticker },
    { kind: 'equip', slot: 'armadura', rarity: Math.min(4, r), level: ref, subs: [], sticker: 'cobra_grande' },
    { kind: 'equip', slot: 'acessorio', rarity: Math.min(4, r), level: ref, subs: [], sticker: 'loira' },
  ];
}
function team(keys, prof) {
  const album = prof.album ? { hp_pct: Object.keys(STICKERS).length, atk_pct: 15 } : {};
  return keys.map(k => {
    const lv = Math.min(prof.level, RARITY_MAX_LEVEL[HEROES[k].rarity]);
    return { hero_key: k, level: lv, stats: fullStats(heroStats(k, lv), maxedGear(prof.pr, prof.pl, prof.ref, 'teiniagua'), album) };
  });
}
function winRate(party, n) {
  let w = 0;
  for (let s = 1; s <= SIMS; s++) if (simulate(buildParty(teamStats(party)), buildEnemies(stageInfo(n).enemies), s * 7919).win) w++;
  return w / SIMS;
}
const KEYS = ['peao', 'mc', 'nina', 'raizeira'];
// Referência do fim de jogo: um time misto e três times recomendados fortes (ver comps.js).
const ENDGAME = [KEYS, ['lanceiro', 'violeiro', 'arpoador', 'curandeira'], ['muralista', 'nina', 'mc', 'raizeira'], ['ventania', 'capoeira_lapa', 'nina', 'toinha']];
const avgWin = (prof, n) => ENDGAME.reduce((s, k) => s + winRate(team(k, prof), n), 0) / ENDGAME.length;
const MAX = { level: 40, pr: 5, pl: 12, ref: 20, album: true };
const MID = { level: 35, pr: 4, pl: 9, ref: 13, album: false };
const EARLY = { level: 30, pr: 3, pl: 6, ref: 10, album: false };

let lo = 1.2, hi = 40;
for (let i = 0; i < 18; i++) {
  const mid = Math.sqrt(lo * hi);
  _setLateGrowthForCalibration(mid);
  if (avgWin(MAX, 70) >= 0.6) lo = mid; else hi = mid;
}
const g = +lo.toFixed(2);
_setLateGrowthForCalibration(g);
console.log('LATE_GROWTH =', g);
for (const [name, prof] of [['no máximo', MAX], ['meio do caminho', MID], ['início do fim de jogo', EARLY]]) {
  console.log(name.padEnd(22), [30, 40, 50, 60, 70].map(n => `${n}:${Math.round(avgWin(prof, n) * 100)}%`).join('  '));
}
if (process.argv[2] === 'detalhe') {
  for (const [name, prof] of [['máximo', MAX], ['meio', MID], ['início', EARLY]])
    console.log(name.padEnd(8), [61, 63, 65, 67, 69, 70].map(n => `${n}:${Math.round(winRate(team(KEYS, prof), n) * 100)}%`).join(' '));
}
