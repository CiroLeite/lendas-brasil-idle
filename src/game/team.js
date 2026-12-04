// Líder e sinergias da party. O primeiro herói da party é o líder.
// Tudo é calculado no servidor e aplicado aos atributos antes da luta.
import { HEROES, REGIONS } from './data.js';

// Cada classe lidera puxando um atributo. Valor depende da raridade natural:
// 3★ vale para todos (fraco), 4★ vale só para heróis da mesma região (forte), 5★ vale para todos (forte).
const LEADER_BY_CLASS = {
  vaqueiro: { stat: 'def_pct', name: 'Couro Firme' },
  repentista: { stat: 'atk_pct', name: 'Verso de Guerra' },
  rezadeira: { stat: 'hp_pct', name: 'Corpo Fechado' },
  capoeirista: { stat: 'spd_pct', name: 'Ginga Ligeira' },
  pescador: { stat: 'crit', name: 'Olho de Pescador' },
  mateiro: { stat: 'atk_pct', name: 'Caminho da Mata' },
  sambista: { stat: 'spd_pct', name: 'Cadência' },
  mc: { stat: 'cdmg', name: 'Punchline' },
  grafiteiro: { stat: 'crit', name: 'Olho de Muro' },
  brincante: { stat: 'hp_pct', name: 'Cortejo' },
  bruxa: { stat: 'atk_pct', name: 'Sabá' },
  trapaceiro: { stat: 'spd_pct', name: 'Redemoinho' },
  protetor: { stat: 'hp_pct', name: 'Mata Fechada' },
  aguas: { stat: 'hp_pct', name: 'Águas Calmas' },
  fogo: { stat: 'crit', name: 'Fogo-Fátuo' },
  guardiao: { stat: 'def_pct', name: 'Muralha' },
};
const LEADER_VALUE = {
  hp_pct: { 3: 10, 4: 22, 5: 18 }, atk_pct: { 3: 10, 4: 22, 5: 18 }, def_pct: { 3: 12, 4: 25, 5: 20 },
  spd_pct: { 3: 6, 4: 14, 5: 12 }, crit: { 3: 6, 4: 14, 5: 12 }, cdmg: { 3: 12, 4: 28, 5: 24 },
};
const STAT_TEXT = { hp_pct: 'de vida', atk_pct: 'de ataque', def_pct: 'de defesa', spd_pct: 'de velocidade', crit: 'pontos de crítico', cdmg: 'de dano crítico' };
const regionName = id => REGIONS.find(r => r.id === id)?.name || id;

export function leaderOf(key) {
  const h = HEROES[key];
  const base = LEADER_BY_CLASS[h.cls];
  const val = LEADER_VALUE[base.stat][h.rarity];
  const scope = h.rarity === 4 ? h.region : null;
  const pct = base.stat === 'crit' ? '' : '%';
  return {
    name: base.name, stat: base.stat, val, scope,
    desc: `Como líder: +${val}${pct} ${STAT_TEXT[base.stat]} para ${scope ? `os heróis de ${regionName(scope)} na party` : 'toda a party'}.`,
  };
}

const MUSIC = ['repentista', 'sambista', 'mc', 'brincante'];
export const SYNERGIES = [
  { id: 'regiao3', name: 'Conterrâneos', desc: '3 heróis da mesma região: +8% de vida para eles.' },
  { id: 'regiao4', name: 'Time da Terra', desc: '4 heróis da mesma região: +15% de vida e +8% de ataque para todos.' },
  { id: 'elemento', name: 'Mesma Força', desc: '3 ou mais heróis do mesmo elemento: +10% de ataque para eles.' },
  { id: 'frente', name: 'Frente e Reza', desc: 'Um Vaqueiro e uma Rezadeira juntos: +10% de defesa para toda a party.' },
  { id: 'batucada', name: 'Batucada', desc: '2 ou mais músicos (Repentista, Sambista, MC ou Brincante): +6% de velocidade para toda a party.' },
];

// Devolve o líder, as sinergias ativas e o bônus de cada herói (na ordem da party).
export function teamBonuses(keys) {
  const list = keys.filter(k => HEROES[k]);
  const bonus = list.map(() => ({ hp_pct: 0, atk_pct: 0, def_pct: 0, spd_pct: 0, crit: 0, cdmg: 0 }));
  const active = [];
  const leader = list.length ? { key: list[0], ...leaderOf(list[0]) } : null;
  if (leader) list.forEach((k, i) => { if (!leader.scope || HEROES[k].region === leader.scope) bonus[i][leader.stat] += leader.val; });

  const count = (f) => list.reduce((m, k) => { const v = f(HEROES[k]); m[v] = (m[v] || 0) + 1; return m; }, {});
  const regions = count(h => h.region);
  const topRegion = Object.entries(regions).sort((a, b) => b[1] - a[1])[0];
  if (topRegion && topRegion[1] === 4) {
    active.push('regiao4');
    bonus.forEach(b => { b.hp_pct += 15; b.atk_pct += 8; });
  } else if (topRegion && topRegion[1] === 3) {
    active.push('regiao3');
    list.forEach((k, i) => { if (HEROES[k].region === topRegion[0]) bonus[i].hp_pct += 8; });
  }
  const els = count(h => h.el);
  const topEl = Object.entries(els).sort((a, b) => b[1] - a[1])[0];
  if (topEl && topEl[1] >= 3) {
    active.push('elemento');
    list.forEach((k, i) => { if (HEROES[k].el === topEl[0]) bonus[i].atk_pct += 10; });
  }
  const classes = list.map(k => HEROES[k].cls);
  if (classes.includes('vaqueiro') && classes.includes('rezadeira')) { active.push('frente'); bonus.forEach(b => { b.def_pct += 10; }); }
  if (classes.filter(c => MUSIC.includes(c)).length >= 2) { active.push('batucada'); bonus.forEach(b => { b.spd_pct += 6; }); }
  return { leader, synergies: active, bonus };
}

// Aplica o bônus da party sobre atributos finais (já com patuás e equipamentos).
export function applyTeam(stats, b) {
  return {
    ...stats,
    hp: Math.round(stats.hp * (1 + b.hp_pct / 100)),
    atk: Math.round(stats.atk * (1 + b.atk_pct / 100)),
    def: Math.round(stats.def * (1 + b.def_pct / 100)),
    spd: Math.round(stats.spd * (1 + b.spd_pct / 100)),
    crit: (stats.crit ?? 0) + b.crit,
    cdmg: (stats.cdmg ?? 0) + b.cdmg,
  };
}

export function teamStats(party) {
  // party: [{hero_key, stats, ...}] → mesma lista com stats já com líder e sinergias
  const { bonus } = teamBonuses(party.map(h => h.hero_key));
  return party.map((h, i) => ({ ...h, stats: applyTeam(h.stats, bonus[i]) }));
}

