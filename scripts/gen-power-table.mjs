// Gera src/game/power-table.js: o poder recomendado de cada estágio e andar de masmorra.
// Recomendado = poder de um time de referência com a força mínima (busca contínua) para vencer 60% das lutas.
// Rode de novo sempre que mudar o balanceamento: node scripts/gen-power-table.mjs
import { writeFileSync } from 'node:fs';
import { simulate, buildParty, buildEnemies } from '../src/game/combat.js';
import { stageInfo, MAX_STAGE, dungeonEnemies, heroStats } from '../src/game/data.js';
import { DUNGEONS, DUNGEON_FLOORS } from '../src/game/gear.js';
import { powerOf } from '../src/game/player.js';
import { teamStats } from '../src/game/team.js';

const REF = ['ze_gibao', 'toinha', 'benedita', 'tonho'];
const SIMS = 20;

const BASE = REF.map(k => ({ ...heroStats(k, 1), crit: 10, cdmg: 50 }));
function partyAt(m) {
  return REF.map((k, i) => {
    const b = BASE[i];
    return { hero_key: k, level: 1, stats: { ...b, hp: Math.round(b.hp * m), atk: Math.round(b.atk * m), def: Math.round(b.def * m) } };
  });
}
function winRate(m, enemies) {
  let wins = 0;
  for (let s = 1; s <= SIMS; s++) if (simulate(buildParty(teamStats(partyAt(m))), buildEnemies(enemies), s * 7919).win) wins++;
  return wins / SIMS;
}
function recommended(enemies) {
  let lo = 0.05, hi = 120;
  for (let i = 0; i < 22; i++) {
    const mid = Math.sqrt(lo * hi);
    if (winRate(mid, enemies) >= 0.6) hi = mid; else lo = mid;
  }
  const power = teamStats(partyAt(hi)).reduce((sum, h) => sum + powerOf(h.stats), 0);
  return Math.round(power / 10) * 10;
}

export function buildTable() {
  const stages = {};
  for (let n = 1; n <= MAX_STAGE; n++) stages[n] = recommended(stageInfo(n).enemies);
  const dungeons = {};
  for (const [id, d] of Object.entries(DUNGEONS)) {
    dungeons[id] = {};
    for (let f = 1; f <= DUNGEON_FLOORS; f++) dungeons[id][f] = recommended(dungeonEnemies(d, f));
  }
  return { stages, dungeons };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const t = buildTable();
  writeFileSync(new URL('../src/game/power-table.js', import.meta.url),
    `// GERADO por scripts/gen-power-table.mjs — não edite à mão.\n// Poder recomendado: time de referência sem equipamento que vence ~60% das lutas.\nexport const POWER_TABLE = ${JSON.stringify(t)};\n`);
  console.log(JSON.stringify(t.stages));
}
