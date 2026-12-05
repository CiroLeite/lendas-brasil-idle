// Otimiza a conta do dono (pedido de 05/12/2026): todos os heróis no máximo, melhor party pela simulação,
// equipamento perfeito pelas builds recomendadas, álbum completo e a melhor tática.
// Gera a migração SQL que roda no deploy: node scripts/owner-optimize.mjs > migrations/0014_owner_optimize.sql
import { HEROES, heroStats } from '../src/game/data.js';
import { KITS } from '../src/game/kits.js';
import { SETS, STATS, STICKERS, fullStats, albumBonus } from '../src/game/gear.js';
import { teamStats } from '../src/game/team.js';
import { simulate, buildParty, buildEnemies } from '../src/game/combat.js';
import { towerEnemies, weeklyBoss } from '../src/game/events.js';
import { powerOf } from '../src/game/player.js';

const OWNER = 'cirok4';
const SUB_HI = { atk: 10, def: 10, hp: 100, atk_pct: 7, def_pct: 7, hp_pct: 7, spd: 5, crit: 5, cdmg: 7 };
const MAIN_FIXED = { 1: 'atk', 3: 'def', 5: 'hp' };

// 6 patuás lendários +12 seguindo a build do herói; subatributos no valor máximo, reforços no mais importante.
export function patuasFor(key) {
  const b = KITS[key].build;
  const four = b.sets.find(s => SETS[s].pieces === 4);
  const twos = b.sets.filter(s => SETS[s].pieces === 2);
  const plan = four ? [four, four, four, four, twos[0] || four, twos[0] || four]
    : [0, 0, 1, 1, 2, 2].map(i => twos[i] || twos[0]);
  return [1, 2, 3, 4, 5, 6].map((slot, i) => {
    const main = MAIN_FIXED[slot] || b.mains[slot];
    const order = [...b.subs, 'spd', 'crit', 'atk_pct', 'hp_pct', 'cdmg', 'def_pct', 'atk', 'hp', 'def'];
    const subs = [...new Set(order)].filter(s => s !== main && STATS[s]).slice(0, 4).map(s => ({ s, v: SUB_HI[s] }));
    subs[0].v += 4 * SUB_HI[subs[0].s]; // os 4 reforços (+3, +6, +9, +12) caem no subatributo principal
    return { kind: 'patua', slot: String(slot), set_key: plan[i], rarity: 5, level: 12, main, subs };
  });
}
export function equipsFor(key) {
  const st = KITS[key].build.stickers;
  return ['arma', 'armadura', 'acessorio'].map((slot, i) => ({ kind: 'equip', slot, set_key: null, rarity: 4, level: 20, main: null, subs: [], sticker: st[i] || st[0] }));
}

const album = albumBonus(Object.keys(STICKERS).map(k => ({ sticker_key: k, in_album: 1 }))).bonus;
export const maxed = key => ({ hero_key: key, level: 45, awaken: 5, stats: fullStats(heroStats(key, 45, 6, 5), [...patuasFor(key), ...equipsFor(key)], album) });

function score(keys, tac = {}, floors = [62, 66], sims = 4) {
  const party = teamStats(keys.map(k => ({ ...maxed(k), tac, back: (tac.back || []).includes(k) })));
  let s = 0;
  for (const f of floors) for (let i = 1; i <= sims; i++) if (simulate(buildParty(party), buildEnemies(towerEnemies(f)), f * 977 + i).win) s++;
  return s / (floors.length * sims);
}

if (import.meta.url !== `file://${process.argv[1]}`) { /* importado: só as funções acima */ } else main();
function main() {
// Desempate: dano médio contra os 7 Chefes da Semana (em milhões, peso pequeno).
function bossDmg(keys, tac = {}) {
  const party = teamStats(keys.map(k => ({ ...maxed(k), tac, back: (tac.back || []).includes(k) })));
  let d = 0;
  for (let w = 0; w < 7; w++) for (let i = 1; i <= 2; i++) d += simulate(buildParty(party), buildEnemies([weeklyBoss(Date.now() + w * 7 * 864e5).enemy]), w * 31 + i).damage;
  return d / 14;
}
// Busca: Ravenna lidera; parceiros entre os 5★ e os 4★ mais fortes.
const pool = Object.keys(HEROES).filter(k => k !== 'ravenna' && (HEROES[k].rarity === 5 || powerOf(maxed(k).stats) > 0))
  .sort((a, b) => powerOf(maxed(b).stats) - powerOf(maxed(a).stats)).slice(0, 26);
const results = [];
for (let a = 0; a < pool.length; a++) for (let b = a + 1; b < pool.length; b++) for (let c = b + 1; c < pool.length; c++) {
  const keys = ['ravenna', pool[a], pool[b], pool[c]];
  results.push({ keys, s: score(keys, {}, [62, 66, 68], 3) });
}
results.sort((x, y) => y.s - x.s);
const finalists = results.slice(0, 40).map(r => ({ ...r, s: score(r.keys, {}, [58, 60, 62, 64, 66, 68, 70], 8) + bossDmg(r.keys) / 5e6 })).sort((x, y) => y.s - x.s);
const best = finalists[0].keys;
// Ordem: Ravenna é líder (Sabá +18% de ataque para todos). Tática: testa todas.
let bestTac = null;
for (const target of ['fraco', 'forte', 'chefe']) for (const ginga of ['logo', 'esperta']) for (const back of [[], ...best.slice(1).map(k => [k])]) {
  const t = { target, ginga, back };
  const s = score(best, t, [58, 60, 62, 64, 66, 68, 70], 8) + bossDmg(best, t) / 5e6;
  if (!bestTac || s > bestTac.s) bestTac = { ...t, s };
}
// Reservas equipadas: os 4 melhores fora da party, para trocas.
const reserves = finalists.flatMap(r => r.keys).filter(k => !best.includes(k)).filter((k, i, a) => a.indexOf(k) === i).slice(0, 4);
const geared = [...best, ...reserves];

const q = s => `'${String(s).replace(/'/g, "''")}'`;
const owner = `(SELECT id FROM users WHERE username = ${q(OWNER)})`;
const now = "CAST(strftime('%s','now') AS INTEGER) * 1000";
const out = [];
out.push(`-- Conta do dono otimizada (pedido de 05/12/2026). Gerado por scripts/owner-optimize.mjs.`);
out.push(`-- Party: ${best.join(', ')} · tática: alvo ${bestTac.target}, Ginga ${bestTac.ginga}, atrás: ${bestTac.back.join(', ') || 'ninguém'}`);
out.push(`-- Pontuação simulada (vitórias na Serra do Roncador 58–70 + dano no Chefe da Semana): ${bestTac.s.toFixed(3)}`);
out.push(`UPDATE heroes SET level = 45, xp = 0, stars = 6, awaken = 5 WHERE user_id = ${owner};`);
out.push(`UPDATE items SET hero_key = NULL WHERE user_id = ${owner} AND hero_key IN (${geared.map(q).join(', ')});`);
for (const k of geared) for (const it of [...patuasFor(k), ...equipsFor(k)]) {
  out.push(`INSERT INTO items (user_id, kind, slot, set_key, rarity, level, main, subs, sticker, hero_key, created_at) SELECT id, ${q(it.kind)}, ${q(it.slot)}, ${it.set_key ? q(it.set_key) : 'NULL'}, ${it.rarity}, ${it.level}, ${it.main ? q(it.main) : 'NULL'}, ${q(JSON.stringify(it.subs))}, ${it.sticker ? q(it.sticker) : 'NULL'}, ${q(k)}, ${now} FROM users WHERE username = ${q(OWNER)};`);
}
for (const k of Object.keys(STICKERS)) {
  out.push(`INSERT INTO stickers (user_id, sticker_key, count, in_album) SELECT id, ${q(k)}, 1, 1 FROM users WHERE username = ${q(OWNER)} ON CONFLICT(user_id, sticker_key) DO UPDATE SET in_album = 1, count = MAX(count, 1);`);
}
out.push(`UPDATE players SET party = ${q(JSON.stringify(best))}, tactics = ${q(JSON.stringify({ target: bestTac.target, ginga: bestTac.ginga, back: bestTac.back }))}, version = version + 1 WHERE user_id = ${owner};`);
out.push(`INSERT INTO admin_log (admin_id, target_id, action, detail, at) SELECT id, id, 'optimize-account', ${q(JSON.stringify({ party: best, reserves, via: 'migration 0014' }))}, ${now} FROM users WHERE username = ${q(OWNER)};`);
console.log(out.join('\n'));
console.error(`party ${best.join(', ')} | reservas ${reserves.join(', ')} | tática ${JSON.stringify(bestTac)} | top3 ${finalists.slice(0, 3).map(f => f.keys.join('+') + ':' + f.s.toFixed(2)).join(' ; ')}`);
}
