// Arte provisória em SVG, no estilo de xilogravura: moldura, raios e um símbolo da classe.
// Tudo desenhado aqui, sem imagens de terceiros.

const EL = { fogo: '#e4572e', mata: '#3fa34d', agua: '#2e86de', sol: '#f2b705', lua: '#8e7cc3' };
const INK = '#1b1410';
const PAPER = '#f3e9d2';

const GLYPHS = {
  // chapéu de couro do vaqueiro
  vaqueiro: `<path d="M14 36 Q32 28 50 36 Q46 40 32 40 Q18 40 14 36Z" fill="${INK}"/><path d="M22 34 Q24 20 32 19 Q40 20 42 34Z" fill="${INK}"/><path d="M24 30 Q32 26 40 30" stroke="${PAPER}" stroke-width="1.6" fill="none"/><circle cx="32" cy="24" r="1.6" fill="${PAPER}"/>`,
  // viola do repentista
  repentista: `<g transform="rotate(-35 32 32)"><ellipse cx="32" cy="40" rx="8" ry="7" fill="${INK}"/><ellipse cx="32" cy="31" rx="6" ry="5" fill="${INK}"/><rect x="30.5" y="12" width="3" height="18" fill="${INK}"/><rect x="29" y="9" width="6" height="5" rx="1" fill="${INK}"/><circle cx="32" cy="37" r="2.4" fill="${PAPER}"/></g>`,
  // ramo de arruda da rezadeira
  rezadeira: `<path d="M32 50 Q31 32 34 14" stroke="${INK}" stroke-width="2.5" fill="none"/>${[18, 24, 30, 36, 42].map((y, i) => `<ellipse cx="${i % 2 ? 38 : 27}" cy="${y}" rx="5" ry="2.6" transform="rotate(${i % 2 ? -30 : 30} ${i % 2 ? 38 : 27} ${y})" fill="${INK}"/>`).join('')}`,
  // berimbau da capoeira
  capoeirista: `<path d="M20 12 Q12 32 20 52" stroke="${INK}" stroke-width="3.2" fill="none"/><line x1="20" y1="12" x2="20" y2="52" stroke="${INK}" stroke-width="1.3"/><circle cx="25" cy="42" r="6" fill="${INK}"/><path d="M36 20 L46 30 M36 30 L46 20" stroke="${INK}" stroke-width="3"/><path d="M34 44 Q42 36 48 44" stroke="${INK}" stroke-width="3" fill="none"/>`,
  // peixe do pescador
  pescador: `<path d="M14 32 Q28 18 44 32 Q28 46 14 32Z" fill="${INK}"/><path d="M44 32 L54 24 L52 32 L54 40Z" fill="${INK}"/><circle cx="22" cy="30" r="2" fill="${PAPER}"/><path d="M28 26 Q32 32 28 38 M34 26 Q38 32 34 38" stroke="${PAPER}" stroke-width="1.4" fill="none"/>`,
  // pandeiro do sambista
  sambista: `<circle cx="32" cy="32" r="14" fill="none" stroke="${INK}" stroke-width="4"/>${[0, 60, 120, 180, 240, 300].map(a => `<rect x="30" y="15" width="4" height="5" rx="1" fill="${INK}" transform="rotate(${a} 32 32)"/>`).join('')}<circle cx="32" cy="32" r="9" fill="${INK}" opacity=".15"/>`,
  // microfone do MC
  mc: `<rect x="26" y="12" width="12" height="18" rx="6" fill="${INK}"/><path d="M22 26 Q22 38 32 38 Q42 38 42 26" stroke="${INK}" stroke-width="3" fill="none"/><path d="M32 38 V48 M25 49 H39" stroke="${INK}" stroke-width="3.5"/><path d="M28 17 H36 M28 21 H36 M28 25 H36" stroke="${PAPER}" stroke-width="1.3"/>`,
  // lata de spray do grafiteiro
  // gorro do trapaceiro (gorro do Saci) e redemoinho
  trapaceiro: `<path d="M20 30 Q30 8 44 22 Q38 24 36 30Z" fill="${INK}"/><path d="M18 40 q14 -6 28 0 M22 46 q10 -4 20 0 M27 51 q5 -2 10 0" stroke="${INK}" stroke-width="2.4" fill="none"/>`,
  // folha e pegada invertida do protetor da mata
  protetor: `<path d="M32 12 Q50 24 32 52 Q14 24 32 12Z" fill="${INK}"/><path d="M32 18 V48 M32 28 l-7 -5 M32 36 l7 -5" stroke="${PAPER}" stroke-width="1.8" fill="none"/>`,
  // ondas das águas
  aguas: `${[22, 32, 42].map(y => `<path d="M12 ${y} q5 -6 10 0 t10 0 t10 0 t10 0" stroke="${INK}" stroke-width="3" fill="none"/>`).join('')}`,
  // chama do fogo encantado
  fogo: `<path d="M32 10 Q44 24 40 36 Q46 32 44 26 Q52 38 44 48 Q38 54 32 54 Q20 54 18 42 Q16 32 26 24 Q24 32 28 34 Q26 20 32 10Z" fill="${INK}"/><path d="M32 34 Q38 42 34 50 Q28 50 28 44 Q28 38 32 34Z" fill="${PAPER}"/>`,
  // escudo do guardião
  guardiao: `<path d="M32 10 L50 18 V32 Q50 46 32 54 Q14 46 14 32 V18Z" fill="${INK}"/><path d="M22 26 L32 34 L42 26 M22 36 L32 44 L42 36" stroke="${PAPER}" stroke-width="2.6" fill="none"/>`,
  // chapéu pontudo de bruxa com lua
  bruxa: `<path d="M32 10 L44 38 H20Z" fill="${INK}"/><path d="M12 40 Q32 34 52 40 Q32 46 12 40Z" fill="${INK}"/><path d="M30 24 a4 4 0 1 0 5 5 a3 3 0 1 1 -5 -5Z" fill="${PAPER}"/>`,
  grafiteiro: `<rect x="24" y="22" width="14" height="26" rx="3" fill="${INK}"/><rect x="28" y="16" width="6" height="7" fill="${INK}"/><circle cx="44" cy="15" r="2" fill="${INK}"/><circle cx="48" cy="20" r="1.6" fill="${INK}"/><circle cx="45" cy="24" r="1.3" fill="${INK}"/><path d="M26 32 H36" stroke="${PAPER}" stroke-width="2"/>`,
  // chapéu de fitas do brincante
  brincante: `<path d="M18 30 Q32 14 46 30Z" fill="${INK}"/><rect x="16" y="29" width="32" height="4" rx="2" fill="${INK}"/>${[20, 26, 32, 38, 44].map((x, i) => `<path d="M${x} 33 q${i % 2 ? 3 : -3} 8 0 16" stroke="${INK}" stroke-width="2" fill="none"/>`).join('')}`,
  // mandacaru do mateiro
  mateiro: `<rect x="28" y="14" width="8" height="38" rx="4" fill="${INK}"/><path d="M28 36 H22 Q18 36 18 32 V22" stroke="${INK}" stroke-width="7" stroke-linecap="round" fill="none"/><path d="M36 30 H42 Q46 30 46 26 V18" stroke="${INK}" stroke-width="7" stroke-linecap="round" fill="none"/><path d="M32 18 V48" stroke="${PAPER}" stroke-width="1.2" stroke-dasharray="2 3"/>`,
};

function rays(color, n = 16) {
  let s = '';
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const x1 = 32 + Math.cos(a) * 22, y1 = 32 + Math.sin(a) * 22;
    const x2 = 32 + Math.cos(a) * 30, y2 = 32 + Math.sin(a) * 30;
    s += `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="${color}" stroke-width="2.2"/>`;
  }
  return s;
}

let clipSeq = 0;
// sprite: chave do herói com pixel art pronta (public/sprites/h/<chave>.png, 2 quadros de 32×32 lado a lado).
export function heroSvg(cls, el, rarity = 3, size = 64, sprite = null) {
  const c = EL[el] || '#999';
  const ring = rarity >= 5 ? '#e9a23b' : rarity === 4 ? '#c8361f' : INK;
  const id = `hc${++clipSeq}`;
  // o sprite (32 px) é desenhado em 40 px dentro do anel; a animação troca os 2 quadros (respiração)
  const inner = sprite
    ? `<clipPath id="${id}"><circle cx="32" cy="32" r="23"/></clipPath>
       <g clip-path="url(#${id})"><image href="/sprites/h/${sprite}.png" x="8" y="5" width="96" height="48" preserveAspectRatio="none" image-rendering="pixelated">
         <animate attributeName="x" values="8;-40" dur="1s" calcMode="discrete" repeatCount="indefinite"/></image></g>`
    : (GLYPHS[cls] || '');
  const [r1, r2] = sprite ? [26.5, 23] : [22, 18];
  return `<svg width="${size}" height="${size}" viewBox="0 0 64 64" aria-hidden="true">
    ${rays(rarity >= 4 ? ring : INK, rarity >= 5 ? 24 : 16)}
    <circle cx="32" cy="32" r="${r1}" fill="${c}" stroke="${ring}" stroke-width="3.5"/>
    <circle cx="32" cy="32" r="${r2}" fill="${PAPER}" stroke="${INK}" stroke-width="1.5"/>
    ${inner}
  </svg>`;
}

// Inimigos: rosto de assombração com olhos acesos; chefes ganham chifres e coroa de raios.
export function enemySvg(el, boss = false, size = 64, sprite = null) {
  const c = EL[el] || '#999';
  if (sprite) {
    const id = `ec${++clipSeq}`;
    return `<svg width="${size}" height="${size}" viewBox="0 0 64 64" aria-hidden="true">
    ${boss ? rays('#c8361f', 20) : ''}
    <circle cx="32" cy="32" r="${boss ? 27 : 26}" fill="${INK}" stroke="${c}" stroke-width="3"/>
    <clipPath id="${id}"><circle cx="32" cy="32" r="24.5"/></clipPath>
    <g clip-path="url(#${id})"><circle cx="32" cy="32" r="25" fill="#d9ccb0"/>
      <image href="/sprites/e/${sprite}.png" x="8" y="5" width="96" height="48" preserveAspectRatio="none" image-rendering="pixelated">
      <animate attributeName="x" values="8;-40" dur="1.2s" calcMode="discrete" repeatCount="indefinite"/></image></g>
  </svg>`;
  }
  return `<svg width="${size}" height="${size}" viewBox="0 0 64 64" aria-hidden="true">
    ${boss ? rays('#c8361f', 20) : ''}
    ${boss ? `<path d="M16 20 L12 4 L24 16Z M48 20 L52 4 L40 16Z" fill="${INK}"/>` : ''}
    <path d="M10 34 Q10 10 32 10 Q54 10 54 34 L54 54 L47 48 L40 54 L32 48 L24 54 L17 48 L10 54Z" fill="${INK}" stroke="${c}" stroke-width="3"/>
    <ellipse cx="24" cy="30" rx="5" ry="6" fill="${c}"/><ellipse cx="40" cy="30" rx="5" ry="6" fill="${c}"/>
    <circle cx="25" cy="31" r="2" fill="${INK}"/><circle cx="41" cy="31" r="2" fill="${INK}"/>
    <path d="M24 42 L28 39 L32 42 L36 39 L40 42" stroke="${c}" stroke-width="2.2" fill="none"/>
  </svg>`;
}

export const ICONS = {
  base: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 11 L12 4 L21 11 V20 H3Z"/><path d="M10 20 V14 H14 V20"/></svg>',
  campanha: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 5 L9 3 L15 5 L20 3 V19 L15 21 L9 19 L4 21Z"/><path d="M9 3 V19 M15 5 V21"/></svg>',
  herois: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20 Q9 12 15.5 20"/><circle cx="17" cy="9" r="2.5"/><path d="M15 14 Q19 13 22 18"/></svg>',
  mochila: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 8 H18 L19 21 H5Z"/><path d="M9 8 V6 Q12 2 15 6 V8"/><path d="M9 13 H15"/></svg>',
  invocar: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 2 L14.5 9 L22 9 L16 13.5 L18.5 21 L12 16.5 L5.5 21 L8 13.5 L2 9 L9.5 9Z"/></svg>',
};

// ---------- Itens ----------
export const RARITY_COLOR = { 1: '#8a7f72', 2: '#3f7a3a', 3: '#2e86de', 4: '#8e44ad', 5: '#e9a23b' };
export const SET_COLOR = { mandacaru: '#3f7a3a', couro: '#8b5a2b', facao: '#7d8a96', gaviao: '#e9a23b', asabranca: '#dfe8ef', luacheia: '#8e7cc3' };

const SET_MARK = {
  mandacaru: `<rect x="30" y="34" width="4" height="14" rx="2" fill="${INK}"/><path d="M30 42 h-4 v-5 M34 39 h4 v-5" stroke="${INK}" stroke-width="3" fill="none" stroke-linecap="round"/>`,
  couro: `<path d="M26 36 h12 l-2 12 h-8z" fill="${INK}"/><path d="M28 40 h8" stroke="${PAPER}" stroke-width="1.2"/>`,
  facao: `<path d="M24 46 L38 34 L41 36 L28 48z" fill="${INK}"/><rect x="21" y="45" width="6" height="3" transform="rotate(-40 24 46)" fill="${INK}"/>`,
  gaviao: `<path d="M22 40 Q32 32 42 40 Q36 38 32 44 Q28 38 22 40z" fill="${INK}"/>`,
  asabranca: `<path d="M21 42 Q27 33 32 40 Q37 33 43 42 Q37 39 32 45 Q27 39 21 42z" fill="${INK}"/>`,
  luacheia: `<circle cx="32" cy="41" r="7" fill="${INK}"/><circle cx="35" cy="39" r="6" fill="${PAPER}"/>`,
};

// Patuá: bolsinha de amuleto amarrada num cordão, com o símbolo do conjunto.
export function patuaSvg(set, rarity, slot, size = 56) {
  const c = SET_COLOR[set] || '#999';
  const r = RARITY_COLOR[rarity];
  return `<svg width="${size}" height="${size}" viewBox="0 0 64 64" aria-hidden="true">
    <path d="M32 4 Q20 12 24 24" stroke="${INK}" stroke-width="2" fill="none"/><path d="M32 4 Q44 12 40 24" stroke="${INK}" stroke-width="2" fill="none"/>
    <path d="M18 26 Q32 20 46 26 L50 54 Q32 62 14 54 Z" fill="${c}" stroke="${r}" stroke-width="3.5"/>
    <path d="M20 28 Q32 24 44 28" stroke="${INK}" stroke-width="2" fill="none" stroke-dasharray="3 2"/>
    <ellipse cx="32" cy="42" rx="12" ry="10" fill="${PAPER}" stroke="${INK}" stroke-width="1.5"/>
    ${SET_MARK[set] || ''}
    ${slot ? `<circle cx="52" cy="14" r="9" fill="${INK}"/><text x="52" y="18" text-anchor="middle" font-size="12" font-weight="800" fill="${PAPER}" font-family="sans-serif">${Number(slot)}</text>` : ''}
  </svg>`;
}

const EQUIP_GLYPH = {
  arma: `<path d="M18 50 L46 14" stroke="${INK}" stroke-width="6" stroke-linecap="round"/><path d="M40 14 l8 -2 l-2 8" stroke="${INK}" stroke-width="3" fill="none"/><path d="M22 44 l6 6" stroke="${PAPER}" stroke-width="1.5"/>`,
  armadura: `<path d="M20 16 L28 12 Q32 18 36 12 L44 16 L48 28 L42 30 L42 52 L22 52 L22 30 L16 28Z" fill="${INK}"/><path d="M32 20 V50 M26 34 h12 M26 42 h12" stroke="${PAPER}" stroke-width="1.4"/>`,
  acessorio: GLYPHS.vaqueiro,
};

export function equipSvg(slot, rarity, size = 56) {
  const r = RARITY_COLOR[rarity];
  return `<svg width="${size}" height="${size}" viewBox="0 0 64 64" aria-hidden="true">
    <rect x="4" y="4" width="56" height="56" rx="10" fill="${PAPER}" stroke="${r}" stroke-width="4"/>
    <rect x="9" y="9" width="46" height="46" rx="6" fill="none" stroke="${INK}" stroke-width="1" stroke-dasharray="2 3"/>
    ${EQUIP_GLYPH[slot] || ''}
  </svg>`;
}

// Figurinha: rosto da criatura numa moldura de álbum. Não colada = silhueta.
export function stickerSvg(el, boss, owned, size = 64, sprite = null) {
  const inner = (owned && sprite
    ? `<svg x="0" y="0" width="64" height="64" viewBox="0 0 32 32"><image href="/sprites/e/${sprite}.png" width="64" height="32" image-rendering="pixelated"/></svg>`
    : enemySvg(owned ? el : 'none', boss, 48).replace(/<svg[^>]*>|<\/svg>/g, ''));
  return `<svg width="${size}" height="${Math.round(size * 1.25)}" viewBox="0 0 64 80" aria-hidden="true">
    <rect x="2" y="2" width="60" height="76" rx="5" fill="${owned ? PAPER : '#d9ccb0'}" stroke="${INK}" stroke-width="2.5"/>
    <rect x="7" y="7" width="50" height="50" rx="3" fill="${owned ? (EL[el] || '#999') : '#bfb196'}" opacity="${owned ? 0.25 : 0.6}"/>
    <g transform="translate(8 8) scale(0.75)" opacity="${owned ? 1 : 0.35}">${inner}</g>
    ${boss ? `<path d="M10 66 h44" stroke="#c8361f" stroke-width="5"/>` : `<path d="M10 66 h44" stroke="${INK}" stroke-width="2" stroke-dasharray="3 3"/>`}
  </svg>`;
}
