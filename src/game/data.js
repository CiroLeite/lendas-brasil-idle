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
  sambista:    { name: 'Sambista',    role: 'Suporte',  hp: 1050, atk: 82,  def: 62, spd: 112,
    skill: { id: 'roda', name: 'Roda de Samba', cd: 3, desc: 'Acelera a party por 2 turnos e cura um pouco todo mundo.' } },
  mc:          { name: 'MC',          role: 'Dano em área', hp: 1000, atk: 112, def: 55, spd: 108,
    skill: { id: 'rima', name: 'Rima Pesada', cd: 3, desc: 'Ritmo que acerta todos os inimigos; acerta mais forte quem já está ferido.' } },
  grafiteiro:  { name: 'Grafiteiro',  role: 'Debuffs', hp: 1050, atk: 98,  def: 58, spd: 106,
    skill: { id: 'marca', name: 'Marca no Muro', cd: 3, desc: 'Marca o alvo por 3 turnos: ele recebe 25% a mais de dano de todo mundo.' } },
  brincante:   { name: 'Brincante',   role: 'Suporte de grupo', hp: 1100, atk: 85, def: 65, spd: 110,
    skill: { id: 'cortejo', name: 'Cortejo', cd: 4, desc: 'A brincadeira passa pela party: aumenta ataque e velocidade de todos por 2 turnos.' } },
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
  // Cerrado e Chapadas
  catireiro: { name: 'Catireiro Joaquim', short: 'Joaquim', cls: 'sambista', el: 'sol', rarity: 3, region: 'cerrado',
    bio: 'Bate palma e bate pé na catira até a poeira da vereda subir.' },
  raizeira:  { name: 'Raizeira do Cerrado', short: 'Raizeira', cls: 'rezadeira', el: 'mata', rarity: 4, region: 'cerrado',
    bio: 'Sabe o nome e o uso de cada raiz do cerrado; garrafada dela levanta qualquer um.' },
  // Rios e Várzeas
  raimundo:  { name: 'Raimundo da Várzea', short: 'Raimundo', cls: 'pescador', el: 'agua', rarity: 3, region: 'rios',
    bio: 'Ribeirinho que lê a subida do rio pela cor da água.' },
  toada:     { name: 'Levantador de Toada', short: 'Toada', cls: 'repentista', el: 'sol', rarity: 4, region: 'rios',
    bio: 'A voz que puxa a galera no festival; quando ele canta, a arena inteira responde.' },
  // Metrópole
  mc:        { name: 'MC da Quebrada', short: 'MC', cls: 'mc', el: 'fogo', rarity: 5, region: 'metropole',
    bio: 'Rima no metrô, na laje e na batalha da praça; a quebrada inteira sabe as letras dela.' },
  nina:      { name: 'Grafiteira Nina', short: 'Nina', cls: 'grafiteiro', el: 'lua', rarity: 4, region: 'metropole',
    bio: 'Transforma muro cinza em painel colorido numa madrugada só.' },
  velha_guarda: { name: 'Sambista da Velha Guarda', short: 'Seu Nelson', cls: 'sambista', el: 'sol', rarity: 3, region: 'metropole',
    bio: 'Quarenta carnavais na avenida e ainda é o primeiro a chegar no ensaio.' },
  // Pampa
  payador:   { name: 'Payador Antônio', short: 'Antônio', cls: 'repentista', el: 'lua', rarity: 4, region: 'pampa',
    bio: 'Payada de improviso ao pé do fogo de chão, com a cuia na mão.' },
  peao:      { name: 'Peão de Estância', short: 'Peão', cls: 'vaqueiro', el: 'fogo', rarity: 3, region: 'pampa',
    bio: 'Laça o touro mais xucro da coxilha e ainda volta a tempo do chimarrão.' },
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

// ---------- Mundo: regiões e campanha ----------
// Numeração contínua de estágios. O Sertão tem 3 mapas (1–30); cada região nova tem 1 mapa de 10 estágios.
export const REGIONS = [
  { id: 'sertao',    name: 'Sertão',             macro: 'Nordeste',     from: 1,  to: 30 },
  { id: 'cerrado',   name: 'Cerrado e Chapadas', macro: 'Centro-Oeste', from: 31, to: 40 },
  { id: 'rios',      name: 'Rios e Várzeas',     macro: 'Norte',        from: 41, to: 50 },
  { id: 'metropole', name: 'Metrópole',          macro: 'Sudeste',      from: 51, to: 60 },
  { id: 'pampa',     name: 'Pampa',              macro: 'Sul',          from: 61, to: 70 },
];

export const MAPS = [
  { id: 1, region: 'sertao',    name: 'Caatinga',             from: 1,  to: 10 },
  { id: 2, region: 'sertao',    name: 'Serra do Sertão',      from: 11, to: 20 },
  { id: 3, region: 'sertao',    name: 'Feira da Meia-Noite',  from: 21, to: 30 },
  { id: 4, region: 'cerrado',   name: 'Veredas e Chapadas',   from: 31, to: 40 },
  { id: 5, region: 'rios',      name: 'Rio e Igapó',          from: 41, to: 50 },
  { id: 6, region: 'metropole', name: 'Centro e Quebrada',    from: 51, to: 60 },
  { id: 7, region: 'pampa',     name: 'Coxilhas do Pampa',    from: 61, to: 70 },
];

export const MOBS = {
  // Sertão
  calango:   { name: 'Calango Brabo',     el: 'mata', hp: 520, atk: 55, def: 30, spd: 95,  region: 'sertao' },
  carcara:   { name: 'Carcará',           el: 'sol',  hp: 440, atk: 70, def: 25, spd: 120, region: 'sertao' },
  cascavel:  { name: 'Cascavel',          el: 'fogo', hp: 480, atk: 65, def: 35, spd: 105, region: 'sertao' },
  assombro:  { name: 'Assombração da Estrada', el: 'lua', hp: 560, atk: 62, def: 40, spd: 100, region: 'sertao' },
  bode:      { name: 'Bode Assombrado',   el: 'agua', hp: 650, atk: 58, def: 45, spd: 90,  region: 'sertao' },
  // Cerrado e Chapadas
  ema:       { name: 'Ema Brava',         el: 'sol',  hp: 520, atk: 64, def: 32, spd: 118, region: 'cerrado' },
  cupinzeiro:{ name: 'Cupinzeiro Vivo',   el: 'mata', hp: 720, atk: 52, def: 55, spd: 85,  region: 'cerrado' },
  seriema:   { name: 'Seriema',           el: 'fogo', hp: 470, atk: 70, def: 30, spd: 112, region: 'cerrado' },
  vereda:    { name: 'Assombração da Vereda', el: 'lua', hp: 560, atk: 63, def: 40, spd: 100, region: 'cerrado' },
  romaozinho:{ name: 'Romãozinho',        el: 'fogo', hp: 450, atk: 66, def: 30, spd: 125, region: 'cerrado' },
  // Rios e Várzeas
  piranha:   { name: 'Piranha-preta',     el: 'agua', hp: 430, atk: 72, def: 25, spd: 122, region: 'rios' },
  jacare:    { name: 'Jacaré-açu',        el: 'mata', hp: 760, atk: 60, def: 55, spd: 85,  region: 'rios' },
  poraque:   { name: 'Poraquê',           el: 'sol',  hp: 500, atk: 68, def: 32, spd: 105, region: 'rios' },
  boto:      { name: 'Boto Travesso',     el: 'lua',  hp: 560, atk: 60, def: 40, spd: 110, region: 'rios' },
  // Metrópole
  pombo:     { name: 'Pombo do Centro',   el: 'sol',  hp: 420, atk: 64, def: 25, spd: 124, region: 'metropole' },
  rato:      { name: 'Rato de Bueiro',    el: 'agua', hp: 500, atk: 66, def: 30, spd: 115, region: 'metropole' },
  metro:     { name: 'Assombração do Metrô', el: 'lua', hp: 600, atk: 64, def: 42, spd: 100, region: 'metropole' },
  onibus:    { name: 'Ônibus Assombrado', el: 'fogo', hp: 820, atk: 58, def: 60, spd: 80,  region: 'metropole' },
  // Pampa
  queroquero:{ name: 'Quero-quero Brabo', el: 'sol',  hp: 440, atk: 70, def: 26, spd: 124, region: 'pampa' },
  graxaim:   { name: 'Graxaim',           el: 'mata', hp: 520, atk: 66, def: 34, spd: 112, region: 'pampa' },
  touro:     { name: 'Touro Xucro',       el: 'fogo', hp: 820, atk: 62, def: 58, spd: 82,  region: 'pampa' },
  minuano:   { name: 'Vento Minuano',     el: 'agua', hp: 540, atk: 64, def: 38, spd: 118, region: 'pampa' },
};

// guardian: true = guardiã da natureza ou encantada; a luta é uma "prova", não uma caçada.
export const BOSSES = {
  10: { key: 'cabra_cabriola', name: 'Cabra Cabriola', el: 'fogo', hp: 3200, atk: 95,  def: 55, spd: 105, boss: true },
  20: { key: 'corpo_seco',     name: 'Corpo-Seco',     el: 'mata', hp: 3800, atk: 105, def: 70, spd: 100, boss: true },
  30: { key: 'lobisomem',      name: 'Lobisomem',      el: 'lua',  hp: 4600, atk: 120, def: 80, spd: 118, boss: true },
  40: { key: 'pe_de_garrafa',  name: 'Pé de Garrafa',  el: 'mata', hp: 4600, atk: 120, def: 80, spd: 110, boss: true },
  50: { key: 'cobra_grande',   name: 'Cobra Grande',   el: 'agua', hp: 5000, atk: 115, def: 85, spd: 100, boss: true, guardian: true },
  60: { key: 'loira',          name: 'Loira do Banheiro', el: 'lua', hp: 4600, atk: 125, def: 75, spd: 120, boss: true },
  70: { key: 'teiniagua',      name: 'Teiniaguá',      el: 'fogo', hp: 5000, atk: 125, def: 80, spd: 115, boss: true, guardian: true },
};
export const MAX_STAGE = 70;

export function regionOf(n) { return REGIONS.find(r => n >= r.from && n <= r.to); }

// Até o estágio 30 a curva é a do Sertão; depois cresce mais devagar,
// calibrada para um time no máximo (nível, refino +20, patuás +12) vencer o estágio 70.
export let LATE_GROWTH = 10.46; // quanto o estágio 70 é mais forte que o 30 (calibrado por scripts/calibrate.mjs)
export function _setLateGrowthForCalibration(v) { LATE_GROWTH = v; }
export function stageScale(n) {
  if (n <= 30) return Math.pow(1 + 0.1 * (n - 1), 1.95);
  return Math.pow(1 + 0.1 * 29, 1.95) * Math.pow(LATE_GROWTH, (n - 30) / 40);
}

function mobsOf(region) { return Object.keys(MOBS).filter(k => MOBS[k].region === region); }

// Masmorra: o andar 1 equivale ao estágio `from`, o andar 10 ao estágio `to`, com um guardião no meio.
export function dungeonEnemies(d, floor) {
  const eq = d.from + ((d.to - d.from) * (floor - 1)) / 9;
  const s = stageScale(eq);
  const mobs = d.mobs.map(k => scaleMob({ ...MOBS[k], key: k, el: d.el }, s * 1.15));
  const guardian = scaleMob({ key: null, name: d.guardian, el: d.el, hp: 1900, atk: 85, def: 50, spd: 104, boss: true }, s * 0.75);
  return [mobs[0], guardian, mobs[1]];
}

export function stageInfo(n) {
  const map = MAPS.find(m => n >= m.from && n <= m.to);
  const region = regionOf(n);
  const scale = stageScale(n);
  const pool = mobsOf(region.id);
  let enemies;
  if (BOSSES[n]) {
    const b = BOSSES[n];
    // dois inimigos da própria região acompanham o chefe
    const escort = region.id === 'sertao' ? ['assombro', 'carcara'] : pool.slice(-2);
    // chefes das regiões novas um pouco mais leves: a curva já sobe mais rápido depois do 30
    const bm = n <= 30 ? 0.55 : 0.32, em = n <= 30 ? 0.8 : 0.6;
    enemies = [scaleMob(b, scale * bm), ...escort.map(k => scaleMob({ ...MOBS[k], key: k }, scale * em))];
  } else {
    const count = n < 4 ? 2 : n < 12 ? 3 : 4;
    enemies = [];
    for (let i = 0; i < count; i++) {
      const key = pool[(n * 7 + i * 3) % pool.length];
      enemies.push(scaleMob({ ...MOBS[key], key }, scale));
    }
  }
  const late = Math.max(0, n - 30);
  return {
    n, map: map.name, region: region.id, regionName: region.name, boss: !!BOSSES[n], guardian: !!BOSSES[n]?.guardian,
    enemies,
    // ganhos por minuto quando a party farma aqui
    rate: {
      gold: Math.round(12 * Math.pow(1.11, Math.min(n, 30) - 1) * Math.pow(1.05, late)),
      xp: Math.round(10 * Math.pow(1.12, Math.min(n, 30) - 1) * Math.pow(1.05, late)),
      minerio: +(0.15 + 0.02 * n).toFixed(2),
    },
    firstClear: { patacas: BOSSES[n] ? 300 : 30, gold: Math.round(150 * scale) },
  };
}

function scaleMob(m, s) {
  return { key: m.key, name: m.name, el: m.el, boss: !!m.boss, guardian: !!m.guardian,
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
