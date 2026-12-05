// Patuás (estilo runas), equipamentos com refino e figurinhas.
// Só o servidor sorteia e calcula; o cliente recebe o resultado.
import { secureRandom } from './gacha.js';

// ---------- Atributos ----------
export const STATS = {
  hp:      { name: 'Vida',            pct: false },
  hp_pct:  { name: 'Vida',            pct: true },
  atk:     { name: 'Ataque',          pct: false },
  atk_pct: { name: 'Ataque',          pct: true },
  def:     { name: 'Defesa',          pct: false },
  def_pct: { name: 'Defesa',          pct: true },
  spd:     { name: 'Velocidade',      pct: false },
  crit:    { name: 'Chance crítica',  pct: true },
  cdmg:    { name: 'Dano crítico',    pct: true },
};

// ---------- Patuás ----------
export const PATUA_SLOTS = 6;
export const PATUA_MAX_LEVEL = 12;
export const RARITY_NAMES = { 1: 'Comum', 2: 'Bom', 3: 'Raro', 4: 'Épico', 5: 'Lendário' };

export const SETS = {
  mandacaru: { name: 'Mandacaru',  pieces: 2, bonus: { hp_pct: 15 },  desc: '2 peças: +15% de vida' },
  couro:     { name: 'Couro',      pieces: 2, bonus: { def_pct: 15 }, desc: '2 peças: +15% de defesa' },
  facao:     { name: 'Facão',      pieces: 2, bonus: { atk_pct: 15 }, desc: '2 peças: +15% de ataque' },
  gaviao:    { name: 'Gavião',     pieces: 2, bonus: { crit: 12 },    desc: '2 peças: +12% de chance crítica' },
  asabranca: { name: 'Asa-Branca', pieces: 4, bonus: { spd_pct: 25 }, desc: '4 peças: +25% de velocidade' },
  luacheia:  { name: 'Lua Cheia',  pieces: 4, bonus: { cdmg: 40 },    desc: '4 peças: +40% de dano crítico' },
  pequi:     { name: 'Pequi',      pieces: 2, bonus: { atk_pct: 8, crit: 4 }, desc: '2 peças: +8% de ataque e +4% de chance crítica' },
  vitoria:   { name: 'Vitória-Régia', pieces: 4, bonus: { hp_pct: 30 }, desc: '4 peças: +30% de vida' },
  grafite:   { name: 'Grafite',    pieces: 2, bonus: { cdmg: 20 },    desc: '2 peças: +20% de dano crítico' },
  chimarrao: { name: 'Chimarrão',  pieces: 2, bonus: { hp_pct: 10, def_pct: 10 }, desc: '2 peças: +10% de vida e +10% de defesa' },
};

// atributo principal possível em cada encaixe (como no Summoners War)
const MAIN_BY_SLOT = {
  1: ['atk'], 3: ['def'], 5: ['hp'],
  2: ['atk_pct', 'def_pct', 'hp_pct', 'spd'],
  4: ['atk_pct', 'def_pct', 'hp_pct', 'crit', 'cdmg'],
  6: ['atk_pct', 'def_pct', 'hp_pct'],
};
// valor do principal = base + passo × nível, ajustado pela raridade
const MAIN_VALUE = { atk: [12, 7], def: [12, 7], hp: [120, 70], atk_pct: [4, 2.5], def_pct: [4, 2.5], hp_pct: [4, 2.5],
  spd: [3, 1.5], crit: [3, 2], cdmg: [5, 3.5] };
const SUB_RANGE = { atk: [4, 10], def: [4, 10], hp: [40, 100], atk_pct: [3, 7], def_pct: [3, 7], hp_pct: [3, 7],
  spd: [2, 5], crit: [2, 5], cdmg: [3, 7] };
const RARITY_MAIN_MULT = r => 0.7 + 0.1 * r;

export function patuaMainValue(stat, rarity, level) {
  const [b, s] = MAIN_VALUE[stat];
  return Math.round((b + s * level) * RARITY_MAIN_MULT(rarity));
}

function pick(arr, rand) { return arr[Math.floor(rand() * arr.length)]; }
function rollSub(stat, rand) {
  const [lo, hi] = SUB_RANGE[stat];
  return lo + Math.floor(rand() * (hi - lo + 1));
}

export function rollPatua(setKey, rarity, rand = secureRandom) {
  const slot = 1 + Math.floor(rand() * PATUA_SLOTS);
  const main = pick(MAIN_BY_SLOT[slot], rand);
  const subs = [];
  const pool = Object.keys(STATS).filter(s => s !== main);
  for (let i = 0; i < rarity - 1; i++) {
    const avail = pool.filter(s => !subs.some(x => x.s === s));
    const s = pick(avail, rand);
    subs.push({ s, v: rollSub(s, rand) });
  }
  return { kind: 'patua', slot, set_key: setKey, rarity, level: 0, main, subs };
}

export function patuaUpgradeCost(item) {
  return Math.round(80 * Math.pow(item.level + 1, 1.7) * (0.6 + 0.2 * item.rarity));
}

// Sobe 1 nível. A cada +3, ganha um atributo novo ou reforça um existente.
export function upgradePatua(item, rand = secureRandom) {
  const next = { ...item, subs: item.subs.map(x => ({ ...x })) };
  next.level++;
  let changed = null;
  if (next.level % 3 === 0) {
    if (next.subs.length < 4) {
      const pool = Object.keys(STATS).filter(s => s !== next.main && !next.subs.some(x => x.s === s));
      const s = pick(pool, rand);
      const v = rollSub(s, rand);
      next.subs.push({ s, v });
      changed = { s, v, added: true };
    } else {
      const sub = pick(next.subs, rand);
      const v = rollSub(sub.s, rand);
      sub.v += v;
      changed = { s: sub.s, v, added: false };
    }
  }
  return { item: next, changed };
}

// ---------- Equipamentos ----------
export const EQUIP_SLOTS = {
  arma:      { name: 'Arma',      base: 'Bordão de Aroeira' },
  armadura:  { name: 'Armadura',  base: 'Gibão de Couro' },
  acessorio: { name: 'Acessório', base: 'Chapéu de Couro' },
};
export const EQUIP_RARITY = { 1: 'Simples', 2: 'Reforçado', 3: 'de Mestre', 4: 'Lendário' };
const EQUIP_BASE = {
  arma:      r => ({ atk: [20, 35, 55, 80][r - 1] }),
  armadura:  r => ({ def: [15, 26, 40, 60][r - 1], hp: [150, 260, 400, 600][r - 1] }),
  acessorio: r => ({ hp: [200, 340, 520, 780][r - 1], crit: [2, 3, 5, 7][r - 1] }),
};
export const MAX_REFINE = 20;

export function equipName(slot, rarity) { return `${EQUIP_SLOTS[slot].base} ${EQUIP_RARITY[rarity]}`; }

export function refineMult(r) { return 1 + 0.08 * Math.min(r, 10) + 0.14 * Math.max(0, r - 10); }

export function equipStats(item) {
  const base = EQUIP_BASE[item.slot](item.rarity);
  const m = refineMult(item.level);
  const out = {};
  for (const [k, v] of Object.entries(base)) out[k] = k === 'crit' ? v + Math.floor(item.level / 4) : Math.round(v * m);
  return out;
}

export function rollEquip(rarity, rand = secureRandom) {
  return { kind: 'equip', slot: pick(Object.keys(EQUIP_SLOTS), rand), set_key: null, rarity, level: 0, main: null, subs: [] };
}

// Chance de sucesso para chegar em +alvo. Até +10 é garantido.
export function refineChance(target) {
  const table = { 11: 0.7, 12: 0.6, 13: 0.5, 14: 0.42, 15: 0.35, 16: 0.3, 17: 0.25, 18: 0.2, 19: 0.15, 20: 0.1 };
  return target <= 10 ? 1 : table[target];
}
export function refineCost(target) {
  return { gold: Math.round(150 * Math.pow(target, 1.6)), minerio: Math.ceil(target * 1.5) };
}
// Na falha perde 1 nível (2 a partir do +16), a não ser que use a Pedra de Proteção.
export function refineLoss(target) { return target >= 16 ? 2 : 1; }

// ---------- Figurinhas ----------
export const STICKERS = {
  calango:        { name: 'Calango Brabo', el: 'mata',          bonus: { spd: 4 } },
  carcara:        { name: 'Carcará', el: 'sol',                bonus: { crit: 5 } },
  cascavel:       { name: 'Cascavel', el: 'fogo',               bonus: { atk_pct: 8 } },
  assombro:       { name: 'Assombração da Estrada', el: 'lua', bonus: { def_pct: 10 } },
  bode:           { name: 'Bode Assombrado', el: 'agua',        bonus: { hp_pct: 10 } },
  papa_figo:      { name: 'Papa-Figo', el: 'lua', bonus: { crit: 5 } },
  mula:           { name: 'Mula sem Cabeça', el: 'fogo', bonus: { atk_pct: 9 } },
  cabra_cabriola: { name: 'Cabra Cabriola', el: 'fogo',         bonus: { atk_pct: 12 }, boss: true },
  corpo_seco:     { name: 'Corpo-Seco', el: 'mata',             bonus: { hp_pct: 12, def_pct: 8 }, boss: true },
  lobisomem:      { name: 'Lobisomem', el: 'lua',              bonus: { cdmg: 20, crit: 6 }, boss: true },
  // Cerrado e Chapadas
  ema:            { name: 'Ema Brava', el: 'sol', region: 'cerrado', bonus: { spd: 5 } },
  cupinzeiro:     { name: 'Cupinzeiro Vivo', el: 'mata', region: 'cerrado', bonus: { def_pct: 12 } },
  seriema:        { name: 'Seriema', el: 'fogo', region: 'cerrado', bonus: { crit: 6 } },
  vereda:         { name: 'Assombração da Vereda', el: 'lua', region: 'cerrado', bonus: { hp_pct: 10 } },
  romaozinho:     { name: 'Romãozinho', el: 'fogo', region: 'cerrado', bonus: { atk_pct: 9 } },
  minhocao:       { name: 'Minhocão', el: 'agua', region: 'cerrado', bonus: { hp_pct: 12 } },
  arranca:        { name: 'Arranca-Línguas', el: 'lua', region: 'cerrado', bonus: { cdmg: 15 } },
  pe_de_garrafa:  { name: 'Pé de Garrafa', el: 'mata', region: 'cerrado', bonus: { hp_pct: 14, atk_pct: 6 }, boss: true },
  // Rios e Várzeas
  piranha:        { name: 'Piranha-preta', el: 'agua', region: 'rios', bonus: { atk_pct: 10 } },
  jacare:         { name: 'Jacaré-açu', el: 'mata', region: 'rios', bonus: { def_pct: 12 } },
  poraque:        { name: 'Poraquê', el: 'sol', region: 'rios', bonus: { crit: 6 } },
  boto:           { name: 'Visagem do Igarapé', el: 'lua', region: 'rios', bonus: { spd: 5 } },
  mapinguari:     { name: 'Mapinguari', el: 'mata', region: 'rios', bonus: { hp_pct: 12 } },
  cobra_grande:   { name: 'Cobra Grande', el: 'agua', region: 'rios', bonus: { hp_pct: 18 }, boss: true },
  // Metrópole
  pombo:          { name: 'Pombo do Centro', el: 'sol', region: 'metropole', bonus: { spd: 5 } },
  rato:           { name: 'Rato de Bueiro', el: 'agua', region: 'metropole', bonus: { crit: 6 } },
  metro:          { name: 'Assombração do Metrô', el: 'lua', region: 'metropole', bonus: { atk_pct: 10 } },
  onibus:         { name: 'Ônibus Assombrado', el: 'fogo', region: 'metropole', bonus: { def_pct: 13 } },
  homem_saco:     { name: 'Homem do Saco', el: 'lua', region: 'metropole', bonus: { def_pct: 11 } },
  pisadeira:      { name: 'Pisadeira', el: 'agua', region: 'metropole', bonus: { spd: 5 } },
  loira:          { name: 'Loira do Banheiro', el: 'lua', region: 'metropole', bonus: { cdmg: 25, crit: 5 }, boss: true },
  // Pampa
  queroquero:     { name: 'Quero-quero Brabo', el: 'sol', region: 'pampa', bonus: { spd: 6 } },
  graxaim:        { name: 'Graxaim', el: 'mata', region: 'pampa', bonus: { crit: 7 } },
  touro:          { name: 'Touro Xucro', el: 'fogo', region: 'pampa', bonus: { hp_pct: 12 } },
  minuano:        { name: 'Vento Minuano', el: 'agua', region: 'pampa', bonus: { atk_pct: 10 } },
  aho_aho:        { name: 'Ahó-Ahó', el: 'mata', region: 'pampa', bonus: { hp_pct: 11 } },
  teiniagua:      { name: 'Teiniaguá', el: 'fogo', region: 'pampa', bonus: { atk_pct: 12, cdmg: 15 }, boss: true },
  // Pantanal (expansão)
  sucuri:         { name: 'Sucuri', el: 'agua', region: 'pantanal', bonus: { hp_pct: 13 } },
  queixada:       { name: 'Bando de Queixadas', el: 'mata', region: 'pantanal', bonus: { atk_pct: 11 } },
  jacare_pantanal:{ name: 'Jacaré-do-Pantanal', el: 'agua', region: 'pantanal', bonus: { def_pct: 13 } },
  piranha_vermelha:{ name: 'Piranha-vermelha', el: 'fogo', region: 'pantanal', bonus: { crit: 7 } },
  minhocao_pari:  { name: 'Minhocão do Pari', el: 'agua', region: 'pantanal', bonus: { hp_pct: 16, def_pct: 10 }, boss: true },
};
for (const s of Object.values(STICKERS)) s.region = s.region || 'sertao';

export const ALBUM_PAGES = [
  { id: 'sertao', name: 'Sertão' }, { id: 'cerrado', name: 'Cerrado e Chapadas' }, { id: 'rios', name: 'Rios e Várzeas' },
  { id: 'metropole', name: 'Metrópole' }, { id: 'pampa', name: 'Pampa' },
];
export const ALBUM_PER_STICKER = { hp_pct: 1 };      // cada figurinha colada: +1% de vida para todos
export const ALBUM_PAGE_BONUS = { atk_pct: 3 };      // cada página completa: +3% de ataque para todos

export function albumBonus(stickerRows) {
  const pastedKeys = new Set(stickerRows.filter(s => s.in_album).map(s => s.sticker_key));
  const pages = ALBUM_PAGES.map(pg => {
    const keys = Object.keys(STICKERS).filter(k => STICKERS[k].region === pg.id);
    const got = keys.filter(k => pastedKeys.has(k)).length;
    return { id: pg.id, name: pg.name, pasted: got, total: keys.length, complete: got === keys.length };
  });
  const done = pages.filter(p => p.complete).length;
  const out = { hp_pct: pastedKeys.size * ALBUM_PER_STICKER.hp_pct };
  if (done) out.atk_pct = done * ALBUM_PAGE_BONUS.atk_pct;
  const total = Object.keys(STICKERS).length;
  return { bonus: out, pasted: pastedKeys.size, total, complete: pastedKeys.size === total, pages, pagesDone: done };
}

// ---------- Cálculo final de atributos ----------
// base: {hp, atk, def, spd} do herói; items: patuás e equipamentos do herói; album: bônus da conta.
export function fullStats(base, items, album = {}) {
  const flat = { hp: 0, atk: 0, def: 0, spd: 0, crit: 10, cdmg: 50 };
  const pct = { hp: 0, atk: 0, def: 0, spd: 0 };
  const add = (stat, v) => {
    if (stat.endsWith('_pct')) pct[stat.slice(0, -4)] += v;
    else flat[stat] += v;
  };
  const setCount = {};
  for (const it of items) {
    if (it.kind === 'patua') {
      add(it.main, patuaMainValue(it.main, it.rarity, it.level));
      for (const sub of it.subs) add(sub.s, sub.v);
      setCount[it.set_key] = (setCount[it.set_key] || 0) + 1;
    } else {
      for (const [k, v] of Object.entries(equipStats(it))) add(k, v);
    }
    if (it.sticker) for (const [k, v] of Object.entries(STICKERS[it.sticker].bonus)) add(k, v);
  }
  const activeSets = [];
  for (const [k, n] of Object.entries(setCount)) {
    const set = SETS[k];
    const times = Math.floor(n / set.pieces);
    for (let i = 0; i < times; i++) {
      activeSets.push(k);
      for (const [stat, v] of Object.entries(set.bonus)) add(stat, v);
    }
  }
  for (const [k, v] of Object.entries(album)) add(k, v);
  return {
    hp: Math.round(base.hp * (1 + pct.hp / 100) + flat.hp),
    atk: Math.round(base.atk * (1 + pct.atk / 100) + flat.atk),
    def: Math.round(base.def * (1 + pct.def / 100) + flat.def),
    spd: Math.round(base.spd * (1 + pct.spd / 100) + flat.spd),
    crit: Math.min(100, flat.crit),
    cdmg: flat.cdmg,
    sets: activeSets,
  };
}

// ---------- Masmorras ----------
// from/to = estágio da campanha que o andar 1 e o andar 10 equivalem em dificuldade.
export const DUNGEONS = {
  gruta: { name: 'Gruta do Mandacaru', region: 'sertao', sets: ['mandacaru', 'facao'],     el: 'mata', unlock: 5,
    from: 3, to: 30, mobs: ['calango', 'cascavel'], guardian: 'Guardião da Gruta' },
  serra: { name: 'Serra do Couro',     region: 'sertao', sets: ['couro', 'gaviao'],        el: 'fogo', unlock: 8,
    from: 3, to: 30, mobs: ['carcara', 'cascavel'], guardian: 'Vaqueiro Fantasma' },
  acude: { name: 'Açude da Lua',       region: 'sertao', sets: ['asabranca', 'luacheia'], el: 'lua',  unlock: 12,
    from: 3, to: 30, mobs: ['assombro', 'bode'], guardian: 'Mãe do Açude' },
  veredas: { name: 'Gruta das Veredas', region: 'cerrado', sets: ['pequi', 'gaviao'],     el: 'mata', unlock: 33,
    from: 33, to: 45, mobs: ['cupinzeiro', 'ema'], guardian: 'Guardião do Buritizal' },
  igapo:   { name: 'Igapó Escuro',      region: 'rios', sets: ['vitoria', 'mandacaru'],    el: 'agua', unlock: 43,
    from: 43, to: 55, mobs: ['piranha', 'jacare'], guardian: 'Mãe do Igapó' },
  tuneis:  { name: 'Túneis do Metrô',   region: 'metropole', sets: ['grafite', 'facao'],   el: 'lua',  unlock: 53,
    from: 53, to: 65, mobs: ['rato', 'metro'], guardian: 'Trem Fantasma' },
  salamanca: { name: 'Salamanca do Jarau', region: 'pampa', sets: ['chimarrao', 'luacheia'], el: 'fogo', unlock: 63,
    from: 63, to: 75, mobs: ['graxaim', 'touro'], guardian: 'Guardião da Salamanca' },
};
export const DUNGEON_FLOORS = 10;
export const ENERGY_MAX = 60;
export const ENERGY_REGEN_MS = 5 * 60 * 1000;
export const DUNGEON_COST = 6;
export const INVENTORY_MAX = 200;

// chance de cada raridade (1..5) por andar, interpolando do andar 1 ao 10
const DROP_F1 = [50, 35, 13, 2, 0];
const DROP_F10 = [0, 15, 40, 35, 10];
export function dungeonRarityWeights(floor) {
  const t = (floor - 1) / (DUNGEON_FLOORS - 1);
  return DROP_F1.map((a, i) => a + (DROP_F10[i] - a) * t);
}
export function rollRarity(weights, rand = secureRandom) {
  const total = weights.reduce((a, b) => a + b, 0);
  let r = rand() * total;
  for (let i = 0; i < weights.length; i++) { r -= weights[i]; if (r < 0) return i + 1; }
  return weights.length;
}

export function currentEnergy(p, now) {
  const gained = Math.floor((now - p.energy_at) / ENERGY_REGEN_MS);
  if (p.energy >= ENERGY_MAX) return { energy: p.energy, energy_at: now };
  const e = Math.min(ENERGY_MAX, p.energy + gained);
  return { energy: e, energy_at: e >= ENERGY_MAX ? now : p.energy_at + gained * ENERGY_REGEN_MS };
}
