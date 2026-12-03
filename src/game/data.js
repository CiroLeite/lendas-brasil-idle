// Dados do jogo. Ficam só no servidor; o cliente recebe a parte pública via /api/catalog.

export const ELEMENTS = {
  fogo: { name: 'Fogo', color: '#e4572e' },
  mata: { name: 'Mata', color: '#3fa34d' },
  agua: { name: 'Água', color: '#2e86de' },
  sol:  { name: 'Sol',  color: '#f2b705' },
  lua:  { name: 'Lua',  color: '#8e7cc3' },
};

// Fogo > Mata > Água > Fogo; Sol e Lua fortes um contra o outro.
export function elementMultiplier(atk, def) {
  const beats = { fogo: 'mata', mata: 'agua', agua: 'fogo' };
  if (beats[atk] === def) return 1.3;
  if (beats[def] === atk) return 0.85;
  if ((atk === 'sol' && def === 'lua') || (atk === 'lua' && def === 'sol')) return 1.3;
  return 1;
}

// Classe define atributos base e a habilidade.
export const CLASSES = {
  vaqueiro:    { name: 'Vaqueiro',    role: 'Tanque',  hp: 1500, atk: 70,  def: 90, spd: 95,
    skill: { id: 'aboio', name: 'Aboio', cd: 3, desc: 'Atrai os ataques inimigos por 2 turnos e aumenta a própria defesa.' } },
  repentista:  { name: 'Repentista',  role: 'Suporte', hp: 1050, atk: 85,  def: 60, spd: 110,
    skill: { id: 'desafio', name: 'Desafio de Viola', cd: 3, desc: 'Rima que aumenta o ataque da party e quebra a defesa do alvo por 2 turnos.' } },
  rezadeira:   { name: 'Rezadeira',   role: 'Cura',    hp: 1000, atk: 80,  def: 60, spd: 105,
    skill: { id: 'benzimento', name: 'Benzimento', cd: 2, desc: 'Cura o aliado mais ferido e tira os efeitos negativos dele.' } },
  capoeirista: { name: 'Capoeirista', role: 'Dano',    hp: 1100, atk: 120, def: 55, spd: 115,
    skill: { id: 'martelo', name: 'Martelo Rodado', cd: 3, desc: 'Dois golpes fortes no mesmo alvo.' } },
  pescador:    { name: 'Pescador',    role: 'Controle', hp: 1050, atk: 100, def: 60, spd: 100,
    skill: { id: 'tarrafa', name: 'Tarrafa', cd: 3, desc: 'Acerta todos os inimigos e deixa eles mais lentos.' } },
  mateiro:     { name: 'Mateiro',     role: 'Dano contínuo', hp: 1050, atk: 105, def: 60, spd: 100,
    skill: { id: 'arapuca', name: 'Arapuca', cd: 3, desc: 'Armadilha que causa dano por 3 turnos em todos os inimigos.' } },
};

const RARITY_MULT = { 3: 1.0, 4: 1.15, 5: 1.32 };
export const RARITY_MAX_LEVEL = { 3: 30, 4: 35, 5: 40 };

export const HEROES = {
  ze_gibao:  { name: 'Zé do Gibão', short: 'Zé',            cls: 'vaqueiro',    el: 'mata', rarity: 3, region: 'sertao',
    bio: 'Vaqueiro de gibão de couro que nunca deixou uma rês para trás na caatinga.' },
  toinha:    { name: 'Toinha da Viola', short: 'Toinha',        cls: 'repentista',  el: 'sol',  rarity: 3, region: 'sertao',
    bio: 'Ganhou todas as cantorias da feira de Caruaru rimando de improviso.' },
  benedita:  { name: 'Dona Benedita', short: 'Benedita',          cls: 'rezadeira',   el: 'agua', rarity: 3, region: 'sertao',
    bio: 'Benzedeira do interior; quem passa pela porta dela sai mais leve.' },
  severina:  { name: 'Severina do Velho Chico', short: 'Severina', cls: 'pescador',   el: 'agua', rarity: 4, region: 'sertao',
    bio: 'Pescadora das margens do São Francisco, joga a tarrafa como ninguém.' },
  tonho:     { name: 'Tonho da Caatinga', short: 'Tonho',      cls: 'mateiro',     el: 'fogo', rarity: 4, region: 'sertao',
    bio: 'Conhece cada trilha e cada espinho da caatinga; arma arapucas de olhos fechados.' },
  ventania:  { name: 'Mestre Ventania', short: 'Ventania',        cls: 'capoeirista', el: 'lua',  rarity: 5, region: 'sertao',
    bio: 'Mestre de capoeira que joga na roda de lua cheia; dizem que o vento para pra ver.' },
};

export const STARTER_HEROES = ['ze_gibao', 'toinha', 'benedita'];

export function heroStats(heroKey, level) {
  const h = HEROES[heroKey];
  const c = CLASSES[h.cls];
  const r = RARITY_MULT[h.rarity];
  const lv = 1 + 0.09 * (level - 1);
  return {
    hp:  Math.round(c.hp * r * lv),
    atk: Math.round(c.atk * r * lv),
    def: Math.round(c.def * r * lv),
    spd: c.spd + Math.floor((h.rarity - 3) * 3),
  };
}

export function xpToNext(level) {
  return Math.round(60 * Math.pow(level, 1.6));
}

// ---------- Campanha do Sertão ----------
// 30 estágios em 3 mapas. Chefe a cada 10.
export const MAPS = [
  { id: 1, name: 'Caatinga',      from: 1,  to: 10 },
  { id: 2, name: 'Serra do Sertão', from: 11, to: 20 },
  { id: 3, name: 'Feira da Meia-Noite', from: 21, to: 30 },
];

export const MOBS = {
  calango:   { name: 'Calango Brabo',     el: 'mata', hp: 520, atk: 55, def: 30, spd: 95 },
  carcara:   { name: 'Carcará',           el: 'sol',  hp: 440, atk: 70, def: 25, spd: 120 },
  cascavel:  { name: 'Cascavel',          el: 'fogo', hp: 480, atk: 65, def: 35, spd: 105 },
  assombro:  { name: 'Assombração da Estrada', el: 'lua', hp: 560, atk: 62, def: 40, spd: 100 },
  bode:      { name: 'Bode Assombrado',   el: 'agua', hp: 650, atk: 58, def: 45, spd: 90 },
};
const BOSSES = {
  10: { key: 'cabra_cabriola', name: 'Cabra Cabriola', el: 'fogo', hp: 3200, atk: 95, def: 55, spd: 105, boss: true },
  20: { key: 'corpo_seco', name: 'Corpo-Seco',     el: 'mata', hp: 3800, atk: 105, def: 70, spd: 100, boss: true },
  30: { key: 'lobisomem', name: 'Lobisomem',      el: 'lua',  hp: 4600, atk: 120, def: 80, spd: 118, boss: true },
};
export const MAX_STAGE = 30;

export function stageScale(n) { return Math.pow(1 + 0.1 * (n - 1), 1.95); }

// Masmorra: andar f equivale ao estágio 3f da campanha, com um guardião no fim.
export function dungeonEnemies(d, floor) {
  const s = stageScale(floor * 3);
  const mobs = d.mobs.map(k => scaleMob({ ...MOBS[k], key: k, el: d.el }, s * 1.15));
  const guardian = scaleMob({ key: null, name: d.guardian, el: d.el, hp: 1900, atk: 85, def: 50, spd: 104, boss: true }, s * 0.75);
  return [mobs[0], guardian, mobs[1]];
}

export function stageInfo(n) {
  const map = MAPS.find(m => n >= m.from && n <= m.to);
  const scale = stageScale(n);
  let enemies;
  if (BOSSES[n]) {
    const b = BOSSES[n];
    enemies = [scaleMob(b, scale * 0.55), scaleMob({ ...MOBS.assombro, key: 'assombro' }, scale * 0.8), scaleMob({ ...MOBS.carcara, key: 'carcara' }, scale * 0.8)];
  } else {
    const pool = Object.keys(MOBS);
    const count = n < 4 ? 2 : n < 12 ? 3 : 4;
    enemies = [];
    for (let i = 0; i < count; i++) {
      const key = pool[(n * 7 + i * 3) % pool.length];
      enemies.push(scaleMob({ ...MOBS[key], key }, scale));
    }
  }
  return {
    n, map: map.name, boss: !!BOSSES[n],
    enemies,
    // ganhos por minuto quando a party farma aqui
    rate: { gold: Math.round(12 * Math.pow(1.11, n - 1)), xp: Math.round(10 * Math.pow(1.12, n - 1)), minerio: +(0.15 + 0.02 * n).toFixed(2) },
    firstClear: { patacas: BOSSES[n] ? 300 : 30, gold: Math.round(150 * scale) },
  };
}

function scaleMob(m, s) {
  return { key: m.key, name: m.name, el: m.el, boss: !!m.boss,
    hp: Math.round(m.hp * s * 1.5), atk: Math.round(m.atk * Math.pow(s, 0.75) * 1.3), def: Math.round(m.def * Math.sqrt(s)), spd: m.spd };
}

// ---------- Gacha ----------
export const SUMMON_COST = 100;      // patacas por invocação
export const SUMMON10_COST = 900;    // 10 por 9
export const NOVATO_COST = 50;       // banner de novato: preço reduzido
export const NOVATO_LIMIT = 30;
export const RATES = { 5: 0.02, 4: 0.10, 3: 0.88 };
export const PITY_5 = 70;
export const STARTING_PATACAS = 1500;
export const OFFLINE_CAP_MS = 12 * 60 * 60 * 1000;
