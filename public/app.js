// Cliente do jogo: só mostra o que o servidor manda e envia pedidos.
// Nenhuma regra de jogo (chance, dano, recompensa) é decidida aqui.
import { heroSvg, enemySvg, patuaSvg, equipSvg, stickerSvg } from './art.js';
import { qrSvg } from './qr.js';
import { HERO_SPRITE_KEYS, ENEMY_SPRITE_KEYS, MAP_SIZE, MAP_NODES, BR_SIZE, BR_CENTERS } from './sprites/index.js';
const espr = k => (k && ENEMY_SPRITE_KEYS.has(k) ? k : null);

// Mensagens do jogo (canto do Mundo): o que aconteceu, guardado só neste navegador.
const LOG_KEY = 'brasilenda-log', LOG_MAX = 40;
function loadLog() { try { const v = JSON.parse(localStorage.getItem(LOG_KEY) || '[]'); return Array.isArray(v) ? v.slice(-LOG_MAX) : []; } catch { return []; } }
function logEvent(text, kind = 'info') {
  if (!text) return;
  S.log = [...(S.log || loadLog()), { t: Date.now(), text: String(text).slice(0, 220), kind }].slice(-LOG_MAX);
  try { localStorage.setItem(LOG_KEY, JSON.stringify(S.log)); } catch { /* só nesta sessão */ }
  const box = document.querySelector('.hud-log .log-lines');
  if (box) { box.replaceChildren(...logLines()); box.scrollTop = box.scrollHeight; }
}
function logLines() {
  const hhmm = t => new Date(t).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  return (S.log || []).map(e => h('div', { class: `log-line ${e.kind}` }, h('small', {}, hhmm(e.t)), ' ', e.text));
}

const S = {
  catalog: null, state: null, fetchedAt: 0, tab: 'mundo', busy: false,
  campView: 'campanha', selStage: null, stageInfo: null,
  dungeon: { id: 'gruta', floor: 1, runs: 1 },
  partyEdit: null, heroDetail: null, picker: null,
  bagView: 'patua', itemDetail: null, sellArmed: null, protect: false,
  summon: null,
  speed: loadSpeed(),
};

// Velocidade da batalha fica salva neste navegador (preferência visual, não afeta o resultado).
function loadSpeed() {
  try { const v = Number(localStorage.getItem('battleSpeed')); return [1, 2, 3].includes(v) ? v : 1; } catch { return 1; }
}
// Campanha em mapa (padrão) ou em lista; lembrado neste navegador.
function loadLayout() { try { return localStorage.getItem('campLayout') === 'lista' ? 'lista' : 'mapa'; } catch { return 'mapa'; } }
function saveLayout(v) { S.campLayout = v; try { localStorage.setItem('campLayout', v); } catch { /* só nesta sessão */ } }
function saveSpeed(v) {
  S.speed = v;
  try { localStorage.setItem('battleSpeed', String(v)); } catch { /* sem armazenamento: vale só nesta sessão */ }
}
const app = document.getElementById('app');

// ---------- utilitários ----------
function h(tag, attrs = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === false || v == null) continue;
    if (k === 'class') el.className = v;
    else if (k === 'html') el.innerHTML = v;           // usado só com SVG gerado por nós
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'width') el.style.width = v;         // via CSSOM, permitido pela CSP
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const kid of kids.flat()) if (kid != null && kid !== false) el.append(kid.nodeType ? kid : String(kid));
  return el;
}
const fmt = n => Math.floor(n).toLocaleString('pt-BR');
const stars = r => h('span', { class: 'stars' }, '★'.repeat(r));
// Estrelas de um herói do jogador: as ganhas por evolução aparecem em outra cor; despertar como selo.
const heroStars = hero => h('span', { class: 'stars' }, '★'.repeat(hero.rarity),
  hero.stars > hero.rarity ? h('span', { class: 'evo' }, '★'.repeat(Math.min(hero.stars, 6) - hero.rarity)) : null,
  hero.stars >= 7 ? h('span', { class: 'asc', title: 'Ascendido' }, '★') : null,
  hero.awaken ? h('span', { class: 'awk', title: `Desperto ${hero.awaken}/5` }, `D${hero.awaken}`) : null);
const elTag = el => h('span', { class: `el-tag el-${el}` }, S.catalog.elements[el].name);
const bar = (pct, cls = '') => h('div', { class: `bar ${cls}` }, h('span', { width: `${Math.max(0, Math.min(100, pct))}%` }));
const token = (cls, el, rarity, size, key) => h('span', { class: 'token', html: heroSvg(cls, el, rarity, size, HERO_SPRITE_KEYS.has(key) ? key : null) });
const svg = html => h('span', { class: 'token', html });
const pct = x => `${Math.round(x * 100)}%`;
function statLine(s, v) {
  const st = S.catalog.stats[s];
  return `${st.name} +${fmt(v)}${st.pct ? '%' : ''}`;
}
function itemArt(it, size = 56) {
  return svg(it.kind === 'patua' ? patuaSvg(it.set, it.rarity, it.slot, size) : equipSvg(it.slot, it.rarity, size));
}
function itemTitle(it) {
  return it.kind === 'patua' ? `Patuá ${it.setName} · encaixe ${it.slot}` : it.name;
}
function heroName(key) { return S.catalog.heroes[key]?.short || key; }
const fmtK = n => n >= 1000 ? `${(n / 1000).toFixed(1).replace('.', ',')}k` : String(n);

// Comparação de poder (estimativa rápida) e veredito pela chance simulada no servidor (mais precisa).
function byPower(rec) {
  const r = S.state.power / rec;
  if (r >= 1.15) return { label: 'Fácil', cls: 'd-easy' };
  if (r >= 0.95) return { label: 'Possível', cls: 'd-ok' };
  if (r >= 0.8) return { label: 'Difícil', cls: 'd-hard' };
  return { label: 'Muito difícil', cls: 'd-vhard' };
}
function byChance(c) {
  if (c >= 0.9) return { label: 'Fácil', cls: 'd-easy' };
  if (c >= 0.6) return { label: 'Possível', cls: 'd-ok' };
  if (c >= 0.25) return { label: 'Difícil', cls: 'd-hard' };
  return { label: 'Muito difícil', cls: 'd-vhard' };
}
function powerBox(rec, chance) {
  const v = chance == null ? byPower(rec) : byChance(chance);
  return h('div', { class: 'power-box' },
    h('div', {}, h('span', { class: 'muted' }, 'Recomendado'), h('b', {}, fmt(rec))),
    h('div', {}, h('span', { class: 'muted' }, 'Seu time'), h('b', {}, fmt(S.state.power))),
    h('div', {}, h('span', { class: 'muted' }, 'Vitória'), h('b', {}, chance == null ? '…' : pct(chance))),
    h('div', { class: `verdict ${v.cls}` }, v.label));
}
function teamPower() {
  return h('div', { class: 'team-power' }, h('span', {}, 'Poder do time'), h('b', {}, fmt(S.state.power)),
    h('small', { class: 'muted' }, 'Verde: fácil · amarelo: possível · vermelho: difícil'));
}

let toastTimer;
function toast(msg) {
  logEvent(msg);
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), 3200);
}

async function api(method, path, body) {
  const post = method === 'POST';
  const res = await fetch(path, {
    method,
    headers: post ? { 'Content-Type': 'application/json' } : {},
    body: post ? JSON.stringify(body ?? {}) : undefined,
    credentials: 'same-origin',
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || 'Falha de conexão.');
    err.status = res.status;
    err.code = data.code;
    throw err;
  }
  return data;
}

async function act(fn) {
  if (S.busy) return;
  S.busy = true;
  try { await fn(); }
  catch (e) {
    if (e.status === 401) { S.state = null; renderLogin(); }
    if (e.code === 'mfa_required') { adminView = null; mfaUI.status = null; if (S.tab === 'admin') render(); }
    toast(e.message);
  } finally { S.busy = false; }
}

function setState(st) { S.state = st; S.fetchedAt = Date.now(); }
function go(tab, extra = {}) { Object.assign(S, { tab, partyEdit: null, heroDetail: null, picker: null, itemDetail: null, sellArmed: null, guideHero: null, stickerSel: null, challenge: null, ranking: null }, extra); render(); window.scrollTo(0, 0); }

function describeDrops(drops) {
  const parts = [];
  const items = drops.filter(d => d.type === 'item').length;
  if (items) parts.push(`${items} item${items > 1 ? 's' : ''}`);
  const st = drops.filter(d => d.type === 'sticker');
  if (st.length) parts.push(`${st.length} figurinha${st.length > 1 ? 's' : ''}`);
  const min = drops.filter(d => d.type === 'minerio').reduce((a, d) => a + d.v, 0);
  if (min) parts.push(`${min} minério`);
  const prot = drops.filter(d => d.type === 'protecao').reduce((a, d) => a + d.v, 0);
  if (prot) parts.push(`${prot} Pedra de Proteção`);
  const fit = drops.filter(d => d.type === 'fitas').reduce((a, d) => a + d.v, 0);
  if (fit) parts.push(`${fit} Fitas`);
  return parts;
}

// ---------- início ----------
async function boot() {
  try {
    S.catalog = await api('GET', '/api/catalog');
  } catch {
    app.replaceChildren(h('div', { class: 'splash' }, 'Sem conexão com o servidor.'));
    return;
  }
  try {
    setState(await api('GET', '/api/state'));
    render();
  } catch {
    renderLogin();
  }
}

// ---------- login ----------
function renderLogin(mode = 'login') {
  document.getElementById('world')?.remove(); clearInterval(worldLoop); document.body.classList.remove('in-world');
  const err = h('div', { class: 'err' });
  const user = h('input', { name: 'username', autocomplete: 'username', maxlength: 20, required: true });
  const pass = h('input', { name: 'password', type: 'password', autocomplete: mode === 'login' ? 'current-password' : 'new-password', maxlength: 128, required: true });
  const form = h('form', { class: 'card', onsubmit: e => {
    e.preventDefault();
    err.textContent = '';
    act(async () => {
      try {
        await api('POST', mode === 'login' ? '/api/login' : '/api/register', { username: user.value.trim(), password: pass.value });
        setState(await api('GET', '/api/state'));
        render();
      } catch (e2) { err.textContent = e2.message; }
    });
  } },
    h('h2', {}, mode === 'login' ? 'Entrar' : 'Criar conta'),
    h('label', { class: 'field' }, h('span', {}, 'Nome de jogador'), user),
    h('label', { class: 'field' }, h('span', {}, 'Senha'), pass),
    mode === 'register' ? h('p', { class: 'muted' }, 'Mínimo de 8 caracteres. Sua senha é guardada só como hash no servidor.') : null,
    err,
    h('button', { class: 'btn red block', type: 'submit' }, mode === 'login' ? 'Entrar' : 'Começar a jornada'),
    h('button', { class: 'switch-link', type: 'button', onclick: () => renderLogin(mode === 'login' ? 'register' : 'login') },
      mode === 'login' ? 'Ainda não tem conta? Criar agora' : 'Já tenho conta'),
  );
  app.replaceChildren(h('div', { class: 'login' },
    h('div', { class: 'hero-title' },
      h('span', { class: 'token', html: heroSvg('vaqueiro', 'sol', 5, 96) }),
      h('h1', {}, 'Brasilenda'),
      h('p', {}, 'Lendas do Brasil inteiro')),
    form));
  user.focus();
}

// ---------- casca do jogo ----------
// Telas: o Mundo é a tela principal (a party farmando no mapa, com o HUD por cima);
// as outras abrem como painéis com moldura por cima do mundo.
const PANEL_TITLES = { base: 'Acampamento', campanha: 'Lutar', herois: 'Heróis', mochila: 'Mochila', invocar: 'Invocar', admin: 'Painel ADM', guia: 'Guia do jogo', missoes: 'Missões' };
const NAV = [['mundo', 'Mundo'], ['campanha', 'Lutar'], ['herois', 'Heróis'], ['mochila', 'Mochila'], ['invocar', 'Invocar']];

document.addEventListener('keydown', e => {
  if (e.key !== 'Escape' || !S.state || S.tab === 'mundo' || document.querySelector('.battle, .modal')) return;
  go('mundo');
});

function render() {
  const st = S.state;
  ensureWorld();
  const nav = h('nav', { class: 'tabs' }, h('div', { class: 'inner' }, NAV.map(([k, label]) =>
    h('button', { class: S.tab === k ? 'on' : '', onclick: () => go(k) }, h('img', { class: 'tab-ico', src: `/sprites/i/tab-${k}.png`, alt: '' }), label))));
  document.body.classList.toggle('in-world', S.tab === 'mundo');
  if (S.tab === 'mundo') {
    app.replaceChildren(hud(), nav);
    return;
  }
  const main = h('main', { class: 'panel' });
  // as telas usam `cond ? h(...) : null`; aqui o null/false é ignorado em vez de virar o texto "null"
  main.append = (...kids) => Element.prototype.append.call(main, ...kids.flat().filter(k => k != null && k !== false));
  ({ base: viewBase, campanha: viewCampanha, herois: viewHerois, mochila: viewMochila, invocar: viewInvocar, admin: viewAdminLoader, guia: viewGuia, missoes: viewMissoes })[S.tab](main);
  const tip = tutorialTip();
  if (tip) main.prepend(tip);
  app.replaceChildren(
    h('header', { class: 'topbar' },
      h('button', { class: 'panel-close', onclick: () => go('mundo'), 'aria-label': 'Voltar ao mundo' }, '✕'),
      h('div', { class: 'brand' }, PANEL_TITLES[S.tab] || 'Brasilenda', h('small', {}, st.user.name, st.user.free ? h('span', { class: 'free-badge' }, 'modo livre') : null)),
      h('span', { class: 'coin', title: 'Ouro' }, ico('ouro'), fmt(st.gold)),
      h('span', { class: 'coin', title: 'Patacas' }, ico('patacas'), fmt(st.patacas))),
    main, nav);
}

// ---------- Mundo: a party em pixel art farmando no chão da região, com inimigos de lá ----------
let worldLoop = null;
function farmPlace(st) {
  const n = Math.max(1, Math.min(st.farmStage || 1, Math.max(st.stageMax, 1)));
  const region = S.catalog.regions.find(r => n >= r.from && n <= r.to) || S.catalog.regions[0];
  const map = S.catalog.maps.find(m => n >= m.from && n <= m.to) || S.catalog.maps[0];
  return { n, region, map };
}
function ensureWorld() {
  const st = S.state;
  let w = document.getElementById('world');
  const key = `${st.farmStage}|${st.stageMax}|${st.party.join(',')}`;
  if (w && w.dataset.key === key) return;
  if (!w) { w = h('div', { id: 'world', 'aria-hidden': 'true' }); document.body.prepend(w); }
  w.dataset.key = key;
  const { region, map } = farmPlace(st);
  w.className = `world sc-${SCENE_REGIONS.has(region.id) ? region.id : 'sertao'}${map.id === 3 ? ' night' : ''}`;
  const unit = (side, name, src, el, extra = '') => {
    const hp = h('i');
    const u = h('div', { class: `wu ${side} elc-${el} ${extra}` },
      h('div', { class: 'wu-name' }, name), h('div', { class: 'wu-hp' }, hp), h('span', { class: 'wu-spr' }, h('img', { src, alt: '' })));
    u.hp = 100; u.hpEl = hp;
    return u;
  };
  const heroes = st.party.map(k => st.heroes.find(x => x.key === k)).filter(x => x && HERO_SPRITE_KEYS.has(x.key));
  const party = h('div', { class: 'w-party' }, heroes.map((hr, i) => unit('hero', hr.short, `/sprites/h2/${hr.key}.png`, hr.el, `p${i}`)));
  const mobs = Object.entries(G().mobs).filter(([k, m]) => m.region === region.id && ENEMY_SPRITE_KEYS.has(k));
  const foes = h('div', { class: 'w-foes' });
  const fx = h('div', { class: 'w-fx' });
  w.replaceChildren(party, foes, fx);
  clearInterval(worldLoop);
  if (!heroes.length || !mobs.length || !st.stageMax) return;
  let k = 0, turn = 0;
  const spawn = () => {
    const [key, m] = mobs[k++ % mobs.length];
    const u = unit('foe', m.name, `/sprites/e2/${key}.png`, m.el, 'enter');
    foes.append(u); setTimeout(() => u.classList.remove('enter'), 50);
  };
  for (let i = 0; i < 3; i++) spawn();
  const float = (text, u, cls = '') => {
    const r = u.getBoundingClientRect(), wr = w.getBoundingClientRect();
    const f = h('span', { class: `w-float ${cls}` }, text);
    f.style.left = `${r.left - wr.left + r.width / 2}px`; f.style.top = `${r.top - wr.top}px`;
    fx.append(f); setTimeout(() => f.remove(), 1100);
  };
  const hit = (u, dmg) => {
    u.hp = Math.max(0, u.hp - dmg); u.hpEl.style.width = `${u.hp}%`;
    u.classList.remove('hit'); void u.offsetWidth; u.classList.add('hit');
    if (u.hp <= 0 && !u.classList.contains('dead')) {
      u.classList.add('dead'); float('+ouro', u, 'gold');
      if (Math.random() < 0.3) setTimeout(() => float('+XP', u, 'xp'), 250);
      setTimeout(() => { u.remove(); spawn(); }, 700);
    }
  };
  const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  if (reduce) return;
  worldLoop = setInterval(() => {
    if (document.hidden || !document.body.contains(w) || !document.body.classList.contains('in-world')) return;
    const hs = [...party.children], alive = [...foes.children].filter(u => !u.classList.contains('dead'));
    if (!alive.length) return;
    const a = hs[turn++ % hs.length];
    const skill = turn % 7 === 0;
    a.classList.remove('atk', 'cast'); void a.offsetWidth; a.classList.add(skill ? 'cast' : 'atk');
    setTimeout(() => {
      if (skill) { alive.forEach(u => hit(u, 22 + Math.random() * 12)); float('Técnica!', a, 'skill'); }
      else hit(alive[0], 14 + Math.random() * 18);
    }, 220);
  }, 650);
}

// HUD do mundo: jogador e lugar no alto, atalhos à direita, farm embaixo.
function hud() {
  const st = S.state, { n, region, map } = farmPlace(st);
  const leader = st.heroes.find(x => x.key === st.party[0]);
  const rt = st.routine;
  const ready = rt.daily.filter(m => m.have >= m.goal && !m.claimed).length + rt.weekly.filter(m => m.have >= m.goal && !m.claimed).length
    + (rt.dailyAll.ready && !rt.dailyAll.claimed ? 1 : 0);
  const side = (icon, label, onclick, badge) => h('button', { class: 'hud-btn', onclick, title: label },
    h('img', { src: `/sprites/i/${icon}.png`, alt: '' }), h('span', {}, label), badge ? h('b', { class: 'badge' }, badge) : null);
  const festa = st.festas.active[0];
  const tip = tutorialTip();
  return h('div', { class: 'hud' },
    h('div', { class: 'hud-top' },
      h('button', { class: 'hud-player', onclick: () => go('base') },
        leader ? token(leader.cls, leader.el, leader.rarity, 46, leader.key) : null,
        h('div', { class: 'hud-who' },
          h('b', { class: 'hud-name' }, st.user.name),
          h('small', {}, `Estágio ${st.stageMax} · Poder ${fmtK(st.power)}`),
          h('div', { class: 'hud-coins' }, h('span', {}, ico('ouro'), fmt(st.gold)), h('span', {}, ico('patacas'), fmt(st.patacas))))),
      h('button', { class: 'hud-loc', onclick: () => go('campanha') },
        h('b', {}, map.name), h('small', {}, `${region.name} · estágio ${n}`),
        st.idle.rate.festa ? h('span', { class: 'hud-festa' }, `Festa: idle +${Math.round(st.idle.rate.festa * 100)}%`) : null),
      tip ? h('div', { class: 'hud-tip' }, tip) : null),
    h('div', { class: 'hud-side' },
      rt.login.available ? side('side-presente', 'Presente', () => claimRoutineBtn('login'), '!') : null,
      side('side-missoes', 'Missões', () => go('missoes'), ready || null),
      festa ? side('side-festa', 'Festa', () => go('base')) : null,
      side('side-desafios', 'Desafios', () => go('campanha', { campView: 'desafios' })),
      side('side-guia', 'Guia', () => go('guia', { guideView: S.guideView || 'herois' })),
      st.user.admin ? side('side-adm', 'ADM', () => go('admin')) : null),
    h('div', { class: 'hud-bottom' }, logPanel(), idlePanel()));
}

function logPanel() {
  const st = S.state;
  S.log = S.log || loadLog();
  if (!S.logSeeded) {
    S.logSeeded = true;
    if (!S.log.length) logEvent(`Bem-vindo a Brasilenda, ${st.user.name}! Sua party está pronta.`, 'sys');
    for (const f of st.festas.active) {
      const msg = `Festa agora: ${f.name}. Heróis em destaque na Invocação: ${f.featured.map(heroName).join(', ')}.`;
      if (!S.log.some(e => e.text === msg && Date.now() - e.t < 12 * 3600000)) logEvent(msg, 'festa');
    }
  }
  const lines = h('div', { class: 'log-lines' }, logLines());
  const box = h('section', { class: `card hud-log ${S.logOpen ? 'open' : ''}` },
    h('button', { class: 'log-head', onclick: () => { S.logOpen = !S.logOpen; box.classList.toggle('open', S.logOpen); lines.scrollTop = lines.scrollHeight; } },
      h('b', {}, 'Mensagens'), h('small', { class: 'muted' }, S.logOpen ? 'recolher ▾' : 'abrir ▴')),
    lines);
  setTimeout(() => { lines.scrollTop = lines.scrollHeight; }, 0);
  return box;
}

function idlePanel() {
  const st = S.state;
  if (!st.stageMax) return h('section', { class: 'card hud-idle' },
    h('b', {}, 'Sua party está parada.'), h('p', {}, 'Vença o estágio 1 para ela começar a farmar sozinha, mesmo com o jogo fechado.'),
    h('button', { class: 'btn red block', onclick: () => openStage(1) }, 'Lutar no estágio 1'));
  const goldEl = h('b'), xpEl = h('b'), minEl = h('b'), timeEl = h('small', { class: 'muted' });
  const idleBar = bar(0, 'idle');
  const claimBtn = h('button', { class: 'btn red', onclick: () => act(async () => {
    const r = await api('POST', '/api/claim');
    setState(r.state);
    let msg = `+${fmt(r.claimed.gold)} ouro, +${fmt(r.claimed.xp)} XP, +${fmt(r.claimed.minerio)} minério, +${fmt(r.claimed.fitas)} Fitas`;
    const nst = r.claimed.stickers.reduce((a, s) => a + s.n, 0);
    if (nst) msg += `, ${nst} figurinha${nst > 1 ? 's' : ''}`;
    if (r.levelUps.length) msg += ` · ${r.levelUps.length} herói(s) subiram de nível!`;
    toast(msg);
    render();
  }) }, 'Coletar');
  function tick() {
    const e = idleEstimate();
    goldEl.textContent = fmt(e.gold); xpEl.textContent = fmt(e.xp); minEl.textContent = fmt(e.minerio);
    const hrs = Math.floor(e.elapsed / 3600000), mins = Math.floor((e.elapsed % 3600000) / 60000);
    timeEl.textContent = e.elapsed >= st.idle.capMs ? 'Limite de 12 h: colete!' : `${hrs} h ${mins} min de 12 h`;
    idleBar.firstChild.style.width = `${(e.elapsed / st.idle.capMs) * 100}%`;
    claimBtn.disabled = e.minutes < 1;
  }
  clearInterval(idleTick);
  idleTick = setInterval(() => { if (document.body.contains(goldEl)) tick(); else clearInterval(idleTick); }, 1000);
  const panel = h('section', { class: 'card hud-idle' },
    h('div', { class: 'row spread' }, h('b', { class: 'hud-idle-title' }, 'Farmando'), timeEl),
    h('div', { class: 'hud-gains' },
      h('span', {}, ico('ouro'), goldEl), h('span', {}, h('small', {}, 'XP'), xpEl), h('span', {}, ico('minerio'), minEl)),
    h('div', { class: 'row' }, h('div', { class: 'grow' }, idleBar), claimBtn));
  tick();
  return panel;
}

// ---------- Tutorial: uma dica por vez, liberada pelo progresso ----------
const TUTORIAL = [
  { when: st => true, tab: 'base', title: 'Bem-vindo a Brasilenda!',
    text: 'Você comanda uma party de até 4 heróis do folclore e da cultura brasileira. Comece pela aba Lutar e vença o estágio 1.', go: 'campanha', btn: 'Ir lutar' },
  { when: st => st.stageMax >= 1, tab: 'base', title: 'A party luta sozinha',
    text: 'Depois de vencer um estágio, sua party fica farmando nele, mesmo com o jogo fechado (até 12 h). Volte ao Mundo e toque em Coletar para pegar ouro, XP, minério e Fitas.', go: 'mundo' },
  { when: st => st.stageMax >= 2, tab: 'invocar', title: 'Invoque heróis',
    text: 'Você começou com 1.500 patacas. O banner de novato é mais barato e garante um herói 5★ em até 30 invocações. Patacas vêm das primeiras vitórias, missões e presentes.', go: 'invocar', btn: 'Ir invocar' },
  { when: st => st.heroes.length >= 4, tab: 'herois', title: 'Monte a party e escolha o líder',
    text: 'Em Heróis → Montar party, escolha até 4. O primeiro é o líder: a Liderança dele vale para o time. Heróis da mesma região ou do mesmo elemento juntos ganham sinergias. Veja os Times recomendados no Guia.', go: 'herois', btn: 'Ver heróis' },
  { when: st => st.stageMax >= 5, tab: 'campanha', title: 'Masmorras e patuás',
    text: 'Em Lutar → Masmorras caem os patuás: 6 por herói, em conjuntos que dão bônus. Cada luta gasta Fôlego, que volta sozinho. No detalhe de cada herói há a build recomendada.', go: 'campanha', btn: 'Ver masmorras', extra: { campView: 'masmorras' } },
  { when: st => st.stageMax >= 8, tab: 'base', title: 'Missões do dia',
    text: 'Todo dia há missões, metas da semana e um presente de login. É a maior fonte de patacas de graça. O botão Missões fica à direita, no Mundo.', go: 'missoes', btn: 'Ver missões' },
  { when: st => st.stageMax >= 10, tab: 'mochila', title: 'Ferreiro, álbum e evolução',
    text: 'Na Mochila: o Ferreiro refina equipamentos até +20 e o Álbum guarda figurinhas (cada uma dá vida para todos). No detalhe do herói, a Evolução leva qualquer herói até 6★ (e, depois do estágio 70, à Ascensão 7★). Dúvidas? O Guia do jogo explica tudo.', go: 'mochila', btn: 'Ver mochila' },
];
function tutorialTip() {
  const st = S.state;
  const i = st.tutorial;
  const t = TUTORIAL[i];
  if (!t || !t.when(st) || (S.tab !== t.tab && S.tab !== 'mundo' && S.tab !== 'base')) return null;
  const done = () => act(async () => { await api('POST', '/api/tutorial', { step: i + 1 }); st.tutorial = i + 1; render(); });
  return h('section', { class: 'card tip' },
    h('div', { class: 'row spread' }, h('b', {}, `Dica ${i + 1}/${TUTORIAL.length} · ${t.title}`), h('button', { class: 'switch-link inline', onclick: () => act(async () => { await api('POST', '/api/tutorial', { step: TUTORIAL.length }); st.tutorial = TUTORIAL.length; render(); }) }, 'Pular dicas')),
    h('p', {}, t.text),
    h('div', { class: 'row' },
      t.btn && S.tab !== t.go ? h('button', { class: 'btn small', onclick: () => { done(); go(t.go, t.extra || {}); } }, t.btn) : null,
      h('button', { class: 'btn ghost small', onclick: done }, 'Entendi')));
}

function segmented(options, current, onpick) {
  return h('div', { class: 'seg' }, options.map(([k, label]) =>
    h('button', { class: k === current ? 'on' : '', onclick: () => onpick(k) }, label)));
}

// ---------- Base ----------
let idleTick;
function idleEstimate() {
  const st = S.state;
  const elapsed = Math.min(st.idle.elapsed + (Date.now() - S.fetchedAt), st.idle.capMs);
  const minutes = st.stageMax ? Math.floor(elapsed / 60000) : 0;
  return { elapsed, minutes, gold: minutes * st.idle.rate.gold, xp: minutes * st.idle.rate.xp, minerio: Math.floor(minutes * st.idle.rate.minerio) };
}

// Ícone em pixel art (16×16) de moeda ou recurso.
const ico = k => h('img', { class: 'pi', src: `/sprites/i/${k}.png`, alt: '' });
const REWARD_NAMES = { patacas: 'patacas', gold: 'ouro', fitas: 'Fitas', minerio: 'minério', protecao: 'Pedra de Proteção' };
const rewardText = rw => Object.entries(rw).map(([k, v]) => `${fmt(v)} ${REWARD_NAMES[k] || k}`).join(' · ');
function claimRoutineBtn(kind, id) {
  return act(async () => {
    const r = await api('POST', '/api/routine/claim', id ? { kind, id } : { kind });
    setState(r.state); toast(`Recebido: ${rewardText(r.paid)}`); render();
  });
}
function timeLeft(at) {
  const ms = Math.max(0, at - Date.now()), d = Math.floor(ms / 86400000), hh = Math.floor((ms % 86400000) / 3600000), mm = Math.floor((ms % 3600000) / 60000);
  return d ? `${d} d ${hh} h` : `${hh} h ${mm} min`;
}

function viewMissoes(main) {
  const rt = S.state.routine;
  const row = (m, kind) => h('div', { class: `mission ${m.claimed ? 'done' : ''}` },
    h('div', { class: 'grow' }, h('b', {}, m.name), h('small', { class: 'muted' }, rewardText(m.reward)),
      m.goal ? h('div', { class: 'row' }, h('div', { class: 'grow' }, bar((m.have / m.goal) * 100, 'xp')), h('small', {}, `${m.have}/${m.goal}`)) : null),
    m.claimed ? h('span', { class: 'tag' }, 'Recebido')
      : h('button', { class: 'btn small', disabled: !(m.ready ?? m.have >= m.goal), onclick: () => claimRoutineBtn(kind, m.id) }, 'Receber'));
  main.append(    h('h2', { class: 'title' }, 'Missões'),
    h('section', { class: 'card' }, h('div', { class: 'row spread' }, h('h3', {}, 'Do dia'), h('small', { class: 'muted' }, `renova em ${timeLeft(rt.resets.day)}`)),
      ...rt.daily.map(m => row(m, 'daily')), row({ ...rt.dailyAll, id: undefined }, 'dailyAll')),
    h('section', { class: 'card' }, h('div', { class: 'row spread' }, h('h3', {}, 'Da semana'), h('small', { class: 'muted' }, `renova em ${timeLeft(rt.resets.week)}`)),
      ...rt.weekly.map(m => row(m, 'weekly'))),
    h('section', { class: 'card' }, h('h3', {}, 'Presente de login'),
      h('p', { class: 'muted' }, 'Um presente por dia, em ciclo de 7. Não precisa ser seguido: perdeu um dia, continua de onde parou.'),
      h('div', { class: 'login-days' }, rt.login.rewards.map((rw, i) => h('div', { class: `login-day ${i + 1 === rt.login.next ? 'next' : ''}` },
        h('b', {}, `Dia ${i + 1}`), h('small', {}, rewardText(rw))))),
      rt.login.available ? h('button', { class: 'btn red block', onclick: () => claimRoutineBtn('login') }, 'Receber presente de hoje') : h('p', {}, 'Presente de hoje já recebido. Volte amanhã!')),
    h('p', { class: 'muted center' }, 'O dia vira à meia-noite (horário de Brasília); a semana, na segunda-feira.'));
}

// Táticas da party (salvas no servidor e usadas em todas as lutas)
function tacticsCard() {
  const st = S.state, t = st.tactics;
  const save = patch => act(async () => { const r = await api('POST', '/api/tactics', { ...t, ...patch }); setState(r.state); render(); });
  const opt = (label, cur, list, key) => h('div', { class: 'tac-row' }, h('b', {}, label),
    segmented(list, cur, v => save({ [key]: v })));
  return h('section', { class: 'card tactics' }, h('h3', {}, 'Táticas da party'),
    opt('Alvo preferido', t.target, [['fraco', 'Mais fraco'], ['forte', 'Mais forte'], ['chefe', 'Chefe primeiro']], 'target'),
    h('p', { class: 'muted' }, 'Mais fraco termina inimigos rápido (bom para farmar). Mais forte desgasta o perigo maior. Chefe primeiro ignora a escolta.'),
    opt('Golpe de Ginga', t.ginga, [['logo', 'Assim que encher'], ['esperta', 'Na hora certa']], 'ginga'),
    h('p', { class: 'muted' }, 'Na hora certa: curas esperam alguém ficar ferido e golpes em área esperam ter 2+ inimigos (no máximo 3 turnos de espera).'),
    h('div', { class: 'tac-row' }, h('b', {}, 'Retaguarda (até 2)'),
      h('div', { class: 'comp-team' }, st.party.map(k => {
        const d = S.catalog.heroes[k], on = t.back.includes(k);
        return h('button', { class: `comp-hero ${on ? 'focus' : ''}`, onclick: () => save({ back: on ? t.back.filter(x => x !== k) : [...t.back, k].slice(-2) }) },
          token(d.cls, d.el, d.rarity, 40, d.key), h('small', {}, d.short), h('small', { class: 'muted' }, on ? 'atrás' : 'na frente'));
      }))),
    h('p', { class: 'muted' }, 'Quem fica atrás é atacado bem menos vezes. Deixe curas e atacantes frágeis atrás; tanques sempre na frente.'));
}

function viewBase(main) {
  const st = S.state;
  const partyHeroes = st.party.map(k => st.heroes.find(x => x.key === k));
  const goldEl = h('b'), xpEl = h('b'), minEl = h('b'), timeEl = h('span', { class: 'muted' });
  const idleBar = bar(0, 'idle');
  const claimBtn = h('button', { class: 'btn red block', onclick: () => act(async () => {
    const r = await api('POST', '/api/claim');
    setState(r.state);
    let msg = `+${fmt(r.claimed.gold)} ouro, +${fmt(r.claimed.xp)} XP, +${fmt(r.claimed.minerio)} minério, +${fmt(r.claimed.fitas)} Fitas`;
    const nst = r.claimed.stickers.reduce((a, s) => a + s.n, 0);
    if (nst) msg += `, ${nst} figurinha${nst > 1 ? 's' : ''}`;
    if (r.levelUps.length) msg += ` · ${r.levelUps.length} herói(s) subiram de nível!`;
    toast(msg);
    render();
  }) }, 'Coletar');

  function tick() {
    const e = idleEstimate();
    goldEl.textContent = fmt(e.gold);
    xpEl.textContent = fmt(e.xp);
    minEl.textContent = fmt(e.minerio);
    const hrs = Math.floor(e.elapsed / 3600000), mins = Math.floor((e.elapsed % 3600000) / 60000);
    timeEl.textContent = e.elapsed >= st.idle.capMs ? 'Limite de 12 h atingido — colete!' : `${hrs} h ${mins} min acumulados de 12 h`;
    idleBar.firstChild.style.width = `${(e.elapsed / st.idle.capMs) * 100}%`;
    claimBtn.disabled = e.minutes < 1;
  }
  clearInterval(idleTick);
  idleTick = setInterval(() => { if (document.body.contains(goldEl)) tick(); else clearInterval(idleTick); }, 1000);

  const rt = st.routine;
  const ready = rt.daily.filter(m => m.have >= m.goal && !m.claimed).length + rt.weekly.filter(m => m.have >= m.goal && !m.claimed).length
    + (rt.dailyAll.ready && !rt.dailyAll.claimed ? 1 : 0);
  main.append(
    rt.login.available ? h('section', { class: 'card gift' },
      h('div', { class: 'grow' }, h('h3', {}, `Presente do dia ${rt.login.next} de 7`), h('span', {}, rewardText(rt.login.rewards[rt.login.next - 1]))),
      h('button', { class: 'btn red', onclick: () => claimRoutineBtn('login') }, 'Receber')) : null,
    ...st.festas.active.map(f => h('section', { class: 'card festa-card' },
      h('div', { class: 'banner-ribbon' }, `Festa agora: ${f.name}`),
      h('p', {}, f.desc),
      h('small', { class: 'muted' }, `Até ${f.to.split('-').reverse().slice(0, 2).join('/')} · heróis em destaque na Invocação: ${f.featured.map(heroName).join(', ')}`))),
    ...(!st.festas.active.length && st.festas.next ? [h('p', { class: 'muted center' }, `Próxima festa: ${st.festas.next.name}, a partir de ${st.festas.next.from.split('-').reverse().slice(0, 2).join('/')}.`)] : []),
    h('button', { class: `btn block missions-btn ${ready ? 'has' : ''}`, onclick: () => go('missoes') },
      `Missões do dia e da semana${ready ? ` · ${ready} para receber` : ''}`),
    h('section', { class: 'card' },
      h('div', { class: 'row spread' }, h('h2', {}, 'Sua party'), h('span', { class: 'muted' }, `Poder ${fmt(st.power)}`)),
      h('div', { class: 'party' }, [0, 1, 2, 3].map(i => {
        const hero = partyHeroes[i];
        if (!hero) return h('div', { class: 'slot' }, h('div', { class: 'slot empty' }, '+'));
        return h('button', { class: `slot plain ${i === 0 ? 'lead' : ''}`, onclick: () => go('herois', { heroDetail: hero.key }) }, i === 0 ? h('span', { class: 'crown' }, 'Líder') : null, token(hero.cls, hero.el, hero.rarity, 64, hero.key),
          h('div', { class: 'lv' }, `Nv ${hero.level}`), h('div', {}, hero.short), h('div', { class: 'pw' }, `⚔ ${fmt(hero.power)}`));
      })),
      st.team.leader ? teamInfo(st.team.leader, st.team.synergies) : null,
      h('div', { class: 'row' }, h('button', { class: 'btn ghost small', onclick: () => go('herois', { partyEdit: [...st.party] }) }, 'Trocar party'),
        h('button', { class: 'btn ghost small', onclick: () => { S.showTactics = !S.showTactics; render(); } }, S.showTactics ? 'Fechar táticas' : 'Táticas'))),
    S.showTactics ? tacticsCard() : null,
    h('section', { class: 'card' },
      st.stageMax ? farmScene() : null,
      h('div', { class: 'banner-ribbon' }, st.stageMax ? `Farmando no estágio ${Math.min(st.farmStage, st.stageMax)}${st.idle.rate.festa ? ` · festa +${Math.round(st.idle.rate.festa * 100)}%` : ''}` : 'Party parada'),
      st.stageMax
        ? h('p', { class: 'muted' }, `A party luta sozinha, mesmo com o jogo fechado. Também acha figurinhas de vez em quando.`)
        : h('p', {}, 'Vença o estágio 1 na aba Lutar para a party começar a farmar sozinha.'),
      h('div', { class: 'idle-box three' },
        h('div', {}, h('span', { class: 'muted' }, 'Ouro'), goldEl),
        h('div', {}, h('span', { class: 'muted' }, 'XP/herói'), xpEl),
        h('div', {}, h('span', { class: 'muted' }, 'Minério'), minEl)),
      idleBar, h('p', {}, timeEl), claimBtn),
    st.stageMax < st.maxStage ? h('section', { class: 'card row' },
      h('div', { class: 'grow' }, h('h3', {}, `Próximo: estágio ${st.stageMax + 1}`), h('span', { class: 'muted' }, 'Avançar libera ganhos maiores.')),
      h('button', { class: 'btn', onclick: () => openStage(st.stageMax + 1) }, 'Ir')) : null,
    h('button', { class: 'btn block guide-btn', onclick: () => go('guia', { guideView: S.guideView || 'herois' }) }, 'Guia do jogo: heróis, inimigos, patuás e onde achar cada coisa'),
    st.user.admin ? h('button', { class: 'btn ghost block', onclick: () => go('admin') }, 'Painel ADM') : null,
    h('p', { class: 'center' }, h('button', { class: 'switch-link', onclick: () => act(async () => { await api('POST', '/api/logout'); renderLogin(); }) }, 'Sair da conta'),
      ' · ', h('button', { class: 'switch-link inline', onclick: () => act(async () => { await api('POST', '/api/logout-all'); renderLogin(); toast('Você saiu de todos os aparelhos.'); }) }, 'Sair de todos os aparelhos')),
  );
  tick();
}

// ---------- Lutar: campanha e masmorras ----------
function openStage(n) {
  go('campanha', { campView: 'campanha', selStage: n, stageInfo: null });
  act(async () => { S.stageInfo = await api('GET', `/api/stage?n=${n}`); if (S.tab === 'campanha' && S.selStage === n) render(); });
}

function viewCampanha(main) {
  main.append(segmented([['campanha', 'Campanha'], ['masmorras', 'Masmorras'], ['desafios', 'Desafios']], S.campView, k => { S.campView = k; render(); }));
  main.append(teamPower());
  if (S.campView === 'masmorras') return viewMasmorras(main);
  if (S.campView === 'desafios') return viewDesafios(main);
  const st = S.state;
  S.campLayout = S.campLayout || loadLayout();
  main.append(h('div', { class: 'row layout-toggle' }, h('span', { class: 'muted grow' }, 'Ver a campanha em'),
    h('div', { class: 'chips' }, [['mapa', 'Mapa'], ['lista', 'Lista']].map(([k, label]) =>
      h('button', { class: `chip ${S.campLayout === k ? 'on' : ''}`, onclick: () => { saveLayout(k); render(); } }, label)))));
  main.append(brasilMap());
  for (const r of S.catalog.regions) {
    const open = st.stageMax + 1 >= r.from && (!r.expansion || st.ascended);
    const done = st.stageMax >= r.to;
    if (!open && r.expansion) {
      main.append(h('section', { class: 'card region locked-region expansion', id: `reg-${r.id}` },
        h('div', { class: 'row spread' }, h('h2', {}, r.name), h('span', { class: 'macro' }, `Expansão · ${r.macro}`)),
        h('p', { class: 'muted lore' }, G().regions[r.id]),
        h('p', {}, h('b', {}, 'Abre com um herói ascendido (7★). '),
          st.stageMax >= st.ascendNeedStage ? 'A Ascensão já está liberada: no detalhe de um herói 6★ nível 45, em Evolução.' : `A Ascensão libera depois de vencer o estágio ${st.ascendNeedStage}.`),
        h('p', { class: 'muted' }, `Poder recomendado: ${fmtK(S.catalog.power.stages[r.from])} a ${fmtK(S.catalog.power.stages[r.to])}.`)));
      continue;
    }
    if (!open) {
      main.append(h('section', { class: 'card region locked-region', id: `reg-${r.id}` },
        h('div', { class: 'row spread' }, h('h2', {}, r.name), h('span', { class: 'macro' }, r.macro)),
        h('p', { class: 'muted' }, `Abre ao vencer o estágio ${r.from - 1}. Poder recomendado: ${fmtK(S.catalog.power.stages[r.from])} a ${fmtK(S.catalog.power.stages[r.to])}.`)));
      continue;
    }
    const sec = h('section', { class: 'card region', id: `reg-${r.id}` },
      h('div', { class: 'row spread' }, h('h2', {}, r.name, done ? ' ✓' : ''), h('span', { class: 'macro' }, r.expansion ? `Expansão · ${r.macro}` : r.macro)),
      h('p', { class: 'muted lore' }, G().regions[r.id]),
      h('button', { class: 'btn ghost small', onclick: () => go('guia', { guideView: 'regioes', guideRegion: r.id }) }, 'Cultura, lugares e festas'));
    for (const m of S.catalog.maps.filter(x => x.region === r.id)) {
      sec.append(h('h3', { class: 'map-name' }, m.name), h('p', { class: 'muted lore' }, G().maps[m.id]),
        S.campLayout !== 'lista' && MAP_NODES[m.id] ? stageMap(m) : h('div', { class: 'stage-grid' }, Array.from({ length: m.to - m.from + 1 }, (_, i) => {
          const n = m.from + i;
          const rec = S.catalog.power.stages[n];
          const cls = ['stage', n % 10 === 0 && 'boss', n <= st.stageMax && 'done', n === st.stageMax + 1 && 'next',
            n > st.stageMax + 1 && 'lock', n === st.farmStage && st.stageMax && 'farm', n === S.selStage && 'sel', byPower(rec).cls].filter(Boolean).join(' ');
          return h('button', { class: cls, disabled: n > st.stageMax + 1, onclick: () => openStage(n), 'aria-label': `Estágio ${n}, poder recomendado ${rec}` },
            h('span', {}, n), h('small', {}, fmtK(rec)));
        })),
        ...(S.selStage >= m.from && S.selStage <= m.to ? [stagePanel()] : []));
    }
    main.append(sec);
  }
}

// Mapa do Brasil (sprites/brasil): cada região acende quando abre; tocar leva até ela na campanha.
function brasilMap() {
  const st = S.state, N = BR_SIZE;
  const isOpen = r => st.stageMax + 1 >= r.from && (!r.expansion || st.ascended);
  const farmRegion = S.catalog.regions.find(r => st.farmStage >= r.from && st.farmStage <= r.to);
  const wrap = h('div', { class: 'brasil-map' }, h('img', { class: 'br-layer', src: '/sprites/brasil/base.png', alt: 'Mapa do Brasil' }));
  const place = (el, [x, y]) => { el.style.left = `${(x / N) * 100}%`; el.style.top = `${(y / N) * 100}%`; return el; };
  for (const r of S.catalog.regions) {
    const open = isOpen(r), done = st.stageMax >= r.to;
    if (open) wrap.append(h('img', { class: 'br-layer over', src: `/sprites/brasil/${r.id}.png`, alt: '' }));
    if (!BR_CENTERS[r.id]) continue;
    wrap.append(place(h('button', { class: `br-label ${open ? '' : 'lock'} ${done ? 'done' : ''} ${r.expansion ? 'exp' : ''}`,
      onclick: () => document.getElementById(`reg-${r.id}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' }) },
      r.name.split(' ')[0], done ? ' ✓' : open ? '' : ' 🔒'), BR_CENTERS[r.id]));
  }
  const leader = st.party?.[0];
  if (farmRegion && st.stageMax && leader && HERO_SPRITE_KEYS.has(leader) && BR_CENTERS[farmRegion.id]) {
    const [x, y] = BR_CENTERS[farmRegion.id];
    wrap.append(place(h('span', { class: 'party-mark small', title: 'Sua party está aqui' }, h('img', { src: `/sprites/h/${leader}.png`, alt: '' })), [x, y - 6]));
  }
  return h('section', { class: 'card brasil-card' },
    h('div', { class: 'row spread' }, h('h2', {}, 'Mapa do Brasil'), h('span', { class: 'muted' }, `Estágio ${Math.min(st.stageMax + 1, st.maxStage)} de ${st.maxStage}`)),
    wrap,
    h('p', { class: 'muted' }, 'Cada região acende quando abre. Toque numa região para ir até ela.'));
}

// Cena da Base: a party em pixel art no trecho do mapa onde ela farma, batendo num inimigo da região.
function farmScene() {
  const st = S.state;
  const n = Math.min(st.farmStage, st.stageMax);
  const m = S.catalog.maps.find(x => n >= x.from && n <= x.to);
  if (!m || !MAP_NODES[m.id]) return null;
  const [x, y] = MAP_NODES[m.id][n - m.from];
  const Z = 3;
  const bg = h('div', { class: 'fs-map' }, h('img', { src: `/sprites/map/${m.id}.png`, alt: '' }));
  bg.style.left = `calc(50% - ${x * Z}px)`;
  bg.style.top = `calc(50% - ${y * Z}px)`;
  const heroes = st.party.filter(k => HERO_SPRITE_KEYS.has(k));
  const mobs = Object.entries(G().mobs).filter(([k, mob]) => mob.region === m.region && ENEMY_SPRITE_KEYS.has(k)).map(([k]) => k);
  const foe = mobs.length ? mobs[n % mobs.length] : null;
  const sprite = (src, cls) => h('span', { class: `fs-sprite ${cls}` }, h('img', { src, alt: '' }));
  return h('div', { class: 'farm-scene' }, bg,
    h('div', { class: 'fs-party' }, heroes.map((k, i) => sprite(`/sprites/h2/${k}.png`, `hero h${i}`))),
    foe ? sprite(`/sprites/e2/${foe}.png`, 'foe') : null,
    h('span', { class: 'fs-float' }, '+ouro'));
}

// Mapa em pixel art (sprites/map) com os estágios por cima, na trilha. Posições vêm de MAP_NODES.
function stageMap(m) {
  const st = S.state, [W, H] = MAP_SIZE;
  const wrap = h('div', { class: 'stage-map' }, h('img', { class: 'map-img', src: `/sprites/map/${m.id}.png`, alt: `Mapa ${m.name}`, draggable: 'false' }));
  const place = (el, x, y) => { el.style.left = `${(x / W) * 100}%`; el.style.top = `${(y / H) * 100}%`; return el; };
  MAP_NODES[m.id].forEach(([x, y], i) => {
    const n = m.from + i;
    if (n > m.to) return;
    const rec = S.catalog.power.stages[n];
    const cls = ['mnode', n % 10 === 0 && 'boss', n <= st.stageMax && 'done', n === st.stageMax + 1 && 'next',
      n > st.stageMax + 1 && 'lock', n === S.selStage && 'sel', byPower(rec).cls].filter(Boolean).join(' ');
    wrap.append(place(h('button', { class: cls, disabled: n > st.stageMax + 1, onclick: () => openStage(n), 'aria-label': `Estágio ${n}, poder recomendado ${rec}` },
      h('b', {}, n), n === st.stageMax + 1 ? h('small', {}, fmtK(rec)) : null), x, y));
    const leader = st.party?.[0];
    if (n === st.farmStage && st.stageMax && leader && HERO_SPRITE_KEYS.has(leader)) {
      wrap.append(place(h('span', { class: 'party-mark', title: 'Sua party farma aqui' }, h('img', { src: `/sprites/h/${leader}.png`, alt: '' })), x, y));
    }
  });
  return wrap;
}

function stagePanel() {
  const st = S.state;
  const n = S.selStage;
  const info = S.stageInfo;
  const canFarm = n <= st.stageMax;
  return h('div', { class: 'card' },
    h('div', { class: 'row spread' }, h('h3', {}, `${info?.guardian ? 'Prova · ' : info?.boss ? 'Chefe · ' : ''}Estágio ${n}`), info ? h('span', { class: 'muted' }, `${fmt(info.rate.gold)} ouro/min`) : null),
    info?.boss ? h('p', { class: 'boss-lore' }, G().bosses[info.enemies[0].key]?.lore || '') : null,
    info?.guardian ? h('p', { class: 'guardian-note' }, 'Guardiã da natureza: aqui não é caçada. Vencer a prova faz ela reconhecer a party e passar a proteger o mapa.') : null,
    info ? h('div', { class: 'enemy-list' }, info.enemies.map(e =>
      h('div', { class: 'e' }, h('span', { class: 'token', html: enemySvg(e.el, e.boss, 30, espr(e.key)) }), e.name, ' ', elTag(e.el)))) : h('p', { class: 'muted' }, 'Carregando…'),
    info ? powerBox(info.recPower, info.winChance) : powerBox(S.catalog.power.stages[n], null),
    info && n > st.stageMax ? h('p', { class: 'muted' }, `Primeira vitória: ${fmt(info.firstClear.gold)} ouro e ${info.firstClear.patacas} patacas${n % 3 === 0 ? ' + equipamento' : ''}${info.boss ? ' + Pedra de Proteção + figurinha do chefe' : ''}.`) : null,
    h('div', { class: 'row' },
      h('button', { class: 'btn red grow', onclick: () => fight(n) }, 'Lutar'),
      canFarm ? h('button', { class: 'btn ghost grow', disabled: st.farmStage === n, onclick: () => act(async () => {
        const r = await api('POST', '/api/farm', { stage: n });
        setState(r.state); toast(`A party agora farma no estágio ${n}.`); render();
      }) }, st.farmStage === n ? 'Farmando aqui' : 'Farmar aqui') : null));
}

// ---------- Desafios: Serra do Roncador, Chefe da Semana e rankings ----------
async function loadChallenges() {
  const [tower, boss] = await Promise.all([api('GET', '/api/tower'), api('GET', '/api/boss')]);
  S.challenge = { tower, boss };
  if (S.tab === 'campanha' && S.campView === 'desafios') render();
}
function viewDesafios(main) {
  if (!S.challenge) { main.append(h('p', { class: 'muted center' }, 'Carregando…')); act(loadChallenges); return; }
  const { tower: t, boss: b } = S.challenge;
  const days = at => { const ms = at - Date.now(); return ms > 86400000 ? `${Math.floor(ms / 86400000)} d` : `${Math.floor(ms / 3600000)} h`; };
  main.append(
    h('section', { class: 'card' },
      h('div', { class: 'row spread' }, h('h2', {}, t.name), h('span', { class: 'tag' }, `Recorde do mês: ${t.best}`)),
      h('p', { class: 'muted lore' }, t.desc),
      !t.unlocked ? h('p', {}, h('b', {}, 'Abre depois do estágio 30 da campanha.')) : [
        h('h3', {}, `Patamar ${t.floor}${t.boss ? ' · chefe' : ''}`),
        h('div', { class: 'enemy-row' }, t.enemies.map(e => h('div', { class: 'enemy' }, svg(enemySvg(e.el, e.boss, 46, espr(e.key))), h('small', {}, e.name)))),
        powerBox(t.recPower, t.winChance),
        h('p', {}, h('b', {}, 'Primeira vitória: '), rewardText(Object.fromEntries(Object.entries(t.reward).filter(([, v]) => v)))),
        h('button', { class: 'btn red block', onclick: () => act(async () => {
          const r = await api('POST', '/api/tower', { floor: t.floor });
          await playBattle(r, `${t.name} · patamar ${t.floor}`, r.win ? `Recompensa: ${rewardText(Object.fromEntries(Object.entries(r.reward).filter(([, v]) => v)))}` : null,
            { region: ((rs) => rs[Math.floor((t.floor - 1) / 10) % rs.length].id)(S.catalog.regions.filter(g => !g.expansion)), mode: 'night' });
          setState(r.state); S.challenge = null; render();
        }) }, `Subir para o patamar ${t.floor}`)],
      h('p', { class: 'muted' }, `A subida recomeça em ${days(t.resetsAt)} (dia 1º de cada mês) e as recompensas podem ser ganhas de novo.`),
      h('button', { class: 'btn ghost small', onclick: () => showRanking('tower') }, 'Ranking da Serra')),
    h('section', { class: 'card' },
      h('div', { class: 'row spread' }, h('h2', {}, `Chefe da Semana: ${b.name}`), elTag(b.el)),
      h('p', { class: 'muted lore' }, b.lore),
      h('p', {}, 'Ele não cai: o objetivo é causar o máximo de dano antes da party ser derrotada (ou a luta acabar). Cada tentativa rende ouro e Fitas, e os marcos de dano da semana pagam patacas.'),
      !b.unlocked ? h('p', {}, h('b', {}, 'Abre depois do estágio 20 da campanha.')) : [
        h('div', { class: 'row spread' }, h('span', {}, h('b', {}, 'Seu melhor: '), fmt(b.best)), h('span', { class: 'muted' }, `Tentativas hoje: ${b.triesLeft}/${b.triesPerDay}`)),
        h('div', { class: 'tiers' }, b.tiers.map(x => h('div', { class: `tier ${x.got ? 'got' : ''}` }, h('b', {}, fmt(x.dmg)), h('small', {}, rewardText(x.reward))))),
        h('button', { class: 'btn red block', disabled: b.triesLeft < 1, onclick: () => act(async () => {
          const r = await api('POST', '/api/boss');
          await playBattle(r, `Chefe da Semana · ${b.name}`, `Dano causado: ${fmt(r.damage)}${r.tiers.length ? ` · ${r.tiers.length} marco(s) alcançado(s)!` : ''} · ${rewardText(r.paid)}`, { region: b.region, mode: 'night' });
          setState(r.state); S.challenge = null; render();
        }) }, b.triesLeft ? 'Enfrentar' : 'Volte amanhã')],
      h('p', { class: 'muted' }, `Novo chefe e ranking zerado em ${days(b.resets.week)} (segunda-feira).`),
      h('button', { class: 'btn ghost small', onclick: () => showRanking('boss') }, 'Ranking do Chefe')),
    ...(S.ranking ? [rankingCard(S.ranking)] : []));
}
function showRanking(type) {
  act(async () => { S.ranking = await api('GET', `/api/ranking?type=${type}`); render(); });
}
function rankingCard(rk) {
  const unit = rk.type === 'tower' ? 'patamar' : 'dano';
  return h('section', { class: 'card ranking' },
    h('div', { class: 'row spread' }, h('h3', {}, rk.type === 'tower' ? 'Ranking da Serra (mês)' : 'Ranking do Chefe (semana)'),
      h('button', { class: 'btn ghost tiny', onclick: () => { S.ranking = null; render(); } }, 'Fechar')),
    rk.top.length ? h('ol', {}, rk.top.map(r => h('li', { class: r.name === rk.you ? 'me' : '' }, h('span', {}, r.name), h('b', {}, fmt(r.score))))) : h('p', { class: 'muted' }, 'Ninguém pontuou ainda. Seja o primeiro!'),
    h('p', { class: 'muted' }, `Você: ${fmt(rk.me)} (${unit}). Contas de ADM ficam fora do ranking.`));
}

function fight(n) {
  act(async () => {
    const r = await api('POST', '/api/fight', { stage: n });
    await playBattle(r, `Estágio ${n}`, null, { region: S.catalog.regions.find(g => n >= g.from && n <= g.to)?.id });
    setState(r.state);
    if (r.win && r.rewards.firstClear && n < r.state.maxStage) { S.selStage = n + 1; S.stageInfo = null; }
    render();
    if (S.selStage && !S.stageInfo) { S.stageInfo = await api('GET', `/api/stage?n=${S.selStage}`); render(); }
  });
}

function viewMasmorras(main) {
  const st = S.state;
  const nextMs = st.energyNextMs - (Date.now() - S.fetchedAt);
  main.append(h('section', { class: 'card row spread' },
    h('div', {}, h('h3', {}, ico('folego'), ` Fôlego ${st.energy}/${st.energyMax}`),
      h('span', { class: 'muted' }, st.energy >= st.energyMax ? 'Cheio.' : `+1 em ${Math.max(0, Math.ceil(nextMs / 60000))} min. Cada luta gasta 6.`)),
    h('div', { class: 'grow' }, bar((st.energy / st.energyMax) * 100, 'xp'))));
  for (const [id, d] of Object.entries(S.catalog.dungeons)) {
    const open = st.stageMax >= d.unlock;
    const best = st.dungeonMax[id] || 0;
    const sel = S.dungeon.id === id;
    const card = h('section', { class: `card dungeon ${sel ? 'sel' : ''} ${open ? '' : 'locked'}`, onclick: () => { if (open && !sel) { S.dungeon = { id, floor: Math.min(best + 1, d.floors), runs: S.dungeon.runs }; render(); } } },
      h('div', { class: 'row' },
        h('div', { class: 'row tight' }, d.sets.map(s => svg(patuaSvg(s, 3, '', 44)))),
        h('div', { class: 'grow' }, h('h3', {}, d.name), elTag(d.el), ' ',
          h('span', { class: 'muted' }, open ? `Andar máximo: ${best}/${d.floors}` : `Abre no estágio ${d.unlock}`))),
      h('p', { class: 'muted lore' }, G().dungeons[id]),
      h('p', { class: 'muted' }, d.sets.map(s => `${S.catalog.sets[s].name} (${S.catalog.sets[s].desc})`).join(' · ')));
    if (sel && open) {
      const f = S.dungeon.floor;
      const w = d.drops[f - 1];
      card.append(
        h('div', { class: 'floors' }, Array.from({ length: d.floors }, (_, i) => i + 1).map(n =>
          h('button', { class: `chip floor ${byPower(S.catalog.power.dungeons[id][n]).cls} ${n === f ? 'on' : ''}`, disabled: n > best + 1, onclick: e => { e.stopPropagation(); S.dungeon.floor = n; render(); } },
            `A${n}`, h('small', {}, fmtK(S.catalog.power.dungeons[id][n]))))),
        dungeonPower(id, f),
        h('p', { class: 'muted' }, `Chance de raridade no andar ${f}: ` + w.map((x, i) => x ? `${['Comum', 'Bom', 'Raro', 'Épico', 'Lendário'][i]} ${x}%` : null).filter(Boolean).join(' · ')),
        h('div', { class: 'row' },
          h('span', { class: 'muted' }, 'Repetir:'),
          [1, 3, 5, 10].map(n => h('button', { class: `chip ${S.dungeon.runs === n ? 'on' : ''}`, onclick: e => { e.stopPropagation(); S.dungeon.runs = n; render(); } }, `${n}×`))),
        h('button', { class: 'btn red block', disabled: !st.user.free && st.energy < d.cost, onclick: e => { e.stopPropagation(); runDungeon(id, f, S.dungeon.runs); } },
          `Entrar · ${d.cost * S.dungeon.runs} fôlego`));
    }
    main.append(card);
  }
}

const checks = {};
function dungeonPower(id, f) {
  const key = `${id}:${f}:${S.fetchedAt}`;
  const box = h('div', {}, powerBox(S.catalog.power.dungeons[id][f], checks[key]?.winChance ?? null));
  if (!checks[key]) {
    checks[key] = { pending: true };
    api('GET', `/api/dungeon/check?id=${id}&floor=${f}`).then(r => {
      checks[key] = r;
      if (S.tab === 'campanha' && S.campView === 'masmorras' && S.dungeon.id === id && S.dungeon.floor === f) render();
    }).catch(() => { delete checks[key]; });
  }
  return box;
}

function runDungeon(id, floor, runs) {
  act(async () => {
    const r = await api('POST', '/api/dungeon', { id, floor, runs });
    const wins = r.results.filter(Boolean).length;
    await playBattle(r, `${S.catalog.dungeons[id].name} · A${floor}`, r.results.length > 1 ? `${wins} de ${r.results.length} vitórias` : null,
      { region: S.catalog.dungeons[id].region, mode: 'dark' });
    setState(r.state);
    if (r.win && floor === (r.state.dungeonMax[id] || 0) && floor < S.catalog.dungeons[id].floors) S.dungeon.floor = floor + 1;
    render();
  });
}

// ---------- Batalha (só animação do resultado que veio do servidor) ----------
// Cenário da luta: chão da região (dia), noite (Serra e Chefe) ou escuro (masmorras).
const SCENE_REGIONS = new Set(['sertao', 'cerrado', 'rios', 'metropole', 'pampa', 'pantanal']);
const sceneClass = scene => `battle sc-${SCENE_REGIONS.has(scene?.region) ? scene.region : 'sertao'} ${scene?.mode || 'day'}`;

function playBattle(r, title, summary, scene) {
  return new Promise(resolve => {
    const nodes = {};
    let skip = false;
    const mk = u => {
      const hp = bar(100), g = bar(0, 'g');
      // no mesmo estilo do Mundo: nome e barras em cima, sprite HD embaixo (cai no retrato se não houver sprite)
      const src = u.side === 'ally' ? (HERO_SPRITE_KEYS.has(u.key) ? `/sprites/h2/${u.key}.png` : null) : (espr(u.key) ? `/sprites/e2/${u.key}.png` : null);
      const look = src ? h('span', { class: 'bspr' }, h('img', { src, alt: '' }))
        : h('span', { class: 'token', html: u.side === 'ally' ? heroSvg(u.cls, u.el, S.catalog.heroes[u.key]?.rarity || 3, 58, null) : enemySvg(u.el, u.boss, u.boss ? 76 : 58, null) });
      const el = h('div', { class: `bu ${u.side} elc-${u.el} ${u.boss ? 'boss' : ''}` },
        h('div', { class: 'nm' }, u.name), hp, u.side === 'ally' ? g : null, look);
      nodes[u.id] = { el, hp, g, max: u.maxHp };
      return el;
    };
    const caption = h('div', { class: 'caption' }, title);
    const allies = r.units.filter(u => u.side === 'ally').map(mk);
    const enemies = r.units.filter(u => u.side === 'enemy').map(mk);
    const speedLabel = () => `Velocidade ${S.speed}×`;
    const speedBtn = h('button', { class: 'btn ghost small', onclick: () => { saveSpeed(S.speed === 3 ? 1 : S.speed + 1); speedBtn.textContent = speedLabel(); } }, speedLabel());
    const skipBtn = h('button', { class: 'btn small', onclick: () => { skip = true; } }, 'Pular');
    const root = h('div', { class: sceneClass(scene) },
      h('div', { class: 'arena' }, h('div', { class: 'side' }, enemies), caption, h('div', { class: 'side' }, allies)),
      h('div', { class: 'controls' }, speedBtn, skipBtn));
    document.body.append(root);

    const setHp = (id, hp) => { const nd = nodes[id]; nd.hp.firstChild.style.width = `${(hp / nd.max) * 100}%`; if (hp <= 0) nd.el.classList.add('dead'); };
    const float = (id, text, cls) => {
      const f = h('div', { class: `float ${cls}` }, text);
      nodes[id].el.append(f);
      setTimeout(() => f.remove(), 900);
    };
    const wait = ms => new Promise(res => setTimeout(res, skip ? 0 : ms / S.speed));

    (async () => {
      for (const ev of r.log) {
        const actor = nodes[ev.a];
        const fx = ev.kind === 'atk' ? 'lunge' : ev.kind === 'skill' ? 'cast' : ev.kind === 'ginga' ? 'ginga' : null;
        if (!skip) {
          actor.el.classList.add('act');
          if (fx) actor.el.classList.add(fx);
          if (ev.kind === 'ginga') {
            const flash = h('div', { class: `flash elc-${r.units.find(u => u.id === ev.a).el}` });
            root.append(flash); setTimeout(() => flash.remove(), 800);
          }
          caption.textContent = ev.kind === 'atk' || ev.kind === 'dot' ? '' : `${r.units.find(u => u.id === ev.a).name}: ${ev.name}!`;
        }
        if (ev.dot) { setHp(ev.a, ev.dot.hp); if (!skip) float(ev.a, `-${fmt(ev.dot.dmg)}`, 'dmg'); }
        for (const x of ev.hits) {
          setHp(x.t, x.hp);
          if (!skip) {
            nodes[x.t].el.classList.remove('hit'); void nodes[x.t].el.offsetWidth; nodes[x.t].el.classList.add('hit');
            float(x.t, `${x.crit ? 'Crítico! ' : ''}-${fmt(x.dmg)}`, x.crit ? 'crit' : x.adv > 0 ? 'adv' : 'dmg');
          }
        }
        for (const x of ev.heals) { setHp(x.t, x.hp); if (!skip) float(x.t, `+${fmt(x.v)}`, 'heal'); }
        if (actor.g) actor.g.firstChild.style.width = `${ev.g}%`;
        await wait(ev.kind === 'atk' ? 520 : 900);
        actor.el.classList.remove('act', 'lunge', 'cast', 'ginga');
      }
      caption.textContent = '';
      const rw = r.rewards;
      const drops = r.drops || [];
      const itemDrops = drops.filter(d => d.type === 'item');
      const stickerDrops = drops.filter(d => d.type === 'sticker');
      const other = describeDrops(drops.filter(d => d.type !== 'item' && d.type !== 'sticker'));
      const anyWin = r.win || (r.results && r.results.some(Boolean));
      logEvent(`${title}: ${r.damage != null ? `${fmt(r.damage)} de dano` : r.win ? 'vitória' : 'derrota'}${summary ? ` · ${summary}` : ''}${itemDrops.length ? ` · ${itemDrops.length} item(ns)` : ''}${stickerDrops.length ? ` · ${stickerDrops.length} figurinha(s)` : ''}`, anyWin || r.damage != null ? 'win' : 'loss');
      root.append(h('div', { class: 'result' }, h('div', { class: 'card' },
        h('h2', {}, r.damage != null ? 'Fim da luta' : r.win ? 'Vitória!' : 'Derrota'),
        summary ? h('p', {}, summary) : null,
        rw && r.win ? h('p', {}, rw.firstClear ? `Primeira vitória! +${fmt(rw.gold)} ouro e +${rw.patacas} patacas.` : `+${fmt(rw.gold)} ouro.`) : null,
        !anyWin && r.damage == null ? h('p', {}, 'A party precisa ficar mais forte: suba nível, equipe patuás e refine no ferreiro.') : null,
        itemDrops.length || stickerDrops.length ? h('div', { class: 'drops' },
          itemDrops.map(d => h('div', { class: 'drop' }, itemArt(d.item, 44), h('small', {}, d.item.kind === 'patua' ? d.item.rarityName : d.item.name.split(' ').slice(-1)[0]))),
          stickerDrops.map(d => { const c = S.catalog.stickers[d.key]; return h('div', { class: 'drop' }, svg(stickerSvg(c.el || 'sol', c.boss, true, 36, espr(d.key))), h('small', {}, 'Figurinha')); })) : null,
        other.length ? h('p', { class: 'muted' }, `Também: ${other.join(', ')}.`) : null,
        h('button', { class: 'btn red block', onclick: () => { root.remove(); resolve(); } }, 'Continuar'))));
    })();
  });
}

// ---------- Heróis ----------
function viewHerois(main) {
  if (S.picker) return viewPicker(main);
  if (S.heroDetail) return viewHeroDetail(main);
  const st = S.state;
  const editing = S.partyEdit;
  const owned = new Set(st.heroes.map(x => x.key));
  if (editing) {
    main.append(h('section', { class: 'card' },
      h('h2', {}, 'Montar party'),
      h('p', { class: 'muted' }, `Toque nos heróis para escolher até 4 (${editing.length}/4). O primeiro é o líder.`),
      editing.length ? h('div', { class: 'edit-order' }, editing.map((k, i) => {
        const d = S.catalog.heroes[k];
        return h('div', { class: `edit-slot ${i === 0 ? 'lead' : ''}` }, token(d.cls, d.el, d.rarity, 44, d.key), h('small', {}, d.short),
          i === 0 ? h('span', { class: 'tag' }, 'Líder')
            : h('button', { class: 'btn ghost tiny', onclick: () => { editing.splice(i, 1); editing.unshift(k); render(); } }, 'Fazer líder'));
      })) : null,
      editing.length ? teamPreview(editing) : null,
      h('div', { class: 'row' },
        h('button', { class: 'btn ghost grow', onclick: () => { S.partyEdit = null; render(); } }, 'Cancelar'),
        h('button', { class: 'btn red grow', disabled: !editing.length, onclick: () => act(async () => {
          const r = await api('POST', '/api/party', { party: editing });
          setState(r.state); S.partyEdit = null; toast('Party salva!'); render();
        }) }, 'Salvar'))));
  } else {
    main.append(h('div', { class: 'row spread' }, h('h2', { class: 'title' }, `Coleção ${owned.size}/${Object.keys(S.catalog.heroes).length}`),
      h('div', { class: 'row' }, h('button', { class: 'btn ghost small', onclick: () => go('guia', { guideView: 'herois' }) }, 'Guia'),
        h('button', { class: 'btn small', onclick: () => { S.partyEdit = [...st.party]; render(); } }, 'Montar party'))));
  }
  // ---- filtros da coleção (ficam guardados enquanto o jogo está aberto) ----
  const F = S.heroFilter ||= { q: '', rarity: 0, el: '', region: '', cls: '', sort: 'power' };
  const chip = (label, on, fn) => h('button', { class: `chip ${on ? 'on' : ''}`, onclick: fn }, label);
  const set = patch => { Object.assign(F, patch); render(); };
  const sel = (value, options, onpick, label) => {
    const el = h('select', { class: 'filter-select', 'aria-label': label, onchange: e => onpick(e.target.value) },
      options.map(([v, t]) => h('option', { value: v }, t)));
    el.value = value; return el;
  };
  const classesOwned = [...new Set(st.heroes.map(x => x.cls))].sort((a, b) => S.catalog.classes[a].name.localeCompare(S.catalog.classes[b].name));
  const search = h('input', { class: 'filter-search', type: 'search', placeholder: 'Buscar herói pelo nome', value: F.q, 'aria-label': 'Buscar herói' });
  main.append(h('section', { class: 'card filters' },
    search,
    h('div', { class: 'chips' }, chip('Todas', !F.rarity, () => set({ rarity: 0 })), ...[5, 4, 3].map(r => chip(`${r}★`, F.rarity === r, () => set({ rarity: F.rarity === r ? 0 : r })))),
    h('div', { class: 'chips' }, chip('Todos', !F.el, () => set({ el: '' })),
      ...Object.entries(S.catalog.elements).map(([k, e]) => chip(e.name, F.el === k, () => set({ el: F.el === k ? '' : k })))),
    h('div', { class: 'row filter-row' },
      sel(F.region, [['', 'Todas as regiões'], ...S.catalog.regions.filter(r => !r.expansion).map(r => [r.id, r.name])], v => set({ region: v }), 'Região'),
      sel(F.cls, [['', 'Todas as classes'], ...classesOwned.map(c => [c, S.catalog.classes[c].name])], v => set({ cls: v }), 'Classe')),
    h('div', { class: 'row filter-row' },
      sel(F.sort, [['power', 'Ordenar: poder'], ['level', 'Ordenar: nível'], ['rarity', 'Ordenar: estrelas'], ['name', 'Ordenar: nome']], v => set({ sort: v }), 'Ordenar'),
      (F.q || F.rarity || F.el || F.region || F.cls) ? h('button', { class: 'btn ghost small', onclick: () => set({ q: '', rarity: 0, el: '', region: '', cls: '' }) }, 'Limpar filtros') : null)));
  const norm = t => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const sorters = { power: (a, b) => b.power - a.power, level: (a, b) => b.level - a.level || b.power - a.power,
    rarity: (a, b) => b.stars - a.stars || b.rarity - a.rarity || b.power - a.power, name: (a, b) => a.name.localeCompare(b.name) };
  const shown = st.heroes.filter(x => (!F.rarity || x.rarity === F.rarity) && (!F.el || x.el === F.el)
    && (!F.region || S.catalog.heroes[x.key]?.region === F.region) && (!F.cls || x.cls === F.cls)).sort(sorters[F.sort]);
  const count = h('p', { class: 'muted filter-count' });
  main.append(count);
  const list = h('div', { class: 'hero-list' });
  const cards = [];
  // a busca por nome não redesenha a tela (para o teclado não fechar): só esconde os cartões
  const applySearch = () => {
    const q = norm(F.q.trim());
    let n = 0;
    for (const [el, hero] of cards) { const ok = !q || norm(hero.name).includes(q) || norm(hero.short || '').includes(q); el.hidden = !ok; if (ok) n++; }
    count.textContent = `Mostrando ${n} · você tem ${st.heroes.length} de ${Object.keys(S.catalog.heroes).length} heróis`;
  };
  search.addEventListener('input', () => { F.q = search.value; applySearch(); });
  for (const hero of shown) {
    const inParty = (editing || st.party).includes(hero.key);
    const gear = st.items.filter(i => i.hero === hero.key);
    const card = h('article', { class: `card hero-card ${inParty ? 'in-party' : ''}`, onclick: () => {
      if (!editing) { S.heroDetail = hero.key; render(); window.scrollTo(0, 0); return; }
      const i = editing.indexOf(hero.key);
      if (i >= 0) editing.splice(i, 1);
      else if (editing.length < 4) editing.push(hero.key);
      else toast('A party já tem 4 heróis.');
      render();
    } },
      inParty ? h('span', { class: 'pill' }, 'Na party') : null,
      token(hero.cls, hero.el, hero.rarity, 72, hero.key),
      h('div', { class: 'info' },
        h('div', { class: 'row spread' }, h('div', { class: 'name' }, hero.name), h('span', { class: 'pw big' }, `⚔ ${fmt(hero.power)}`)),
        h('div', { class: 'row' }, heroStars(hero), elTag(hero.el), h('span', { class: 'muted' }, `${hero.clsName} · ${hero.role}`)),
        h('div', { class: 'row muted' }, h('span', {}, `Nv ${hero.level}/${hero.maxLevel}`), h('div', { class: 'grow' }, bar(hero.level >= hero.maxLevel ? 100 : (hero.xp / hero.xpNext) * 100, 'xp'))),
        statGrid(hero.stats),
        h('div', { class: 'muted' }, `${gear.filter(g => g.kind === 'patua').length}/6 patuás · ${gear.filter(g => g.kind === 'equip').length}/3 equipamentos`)));
    list.append(card); cards.push([card, hero]);
  }
  const missing = editing ? [] : Object.entries(S.catalog.heroes).filter(([key, d]) => !owned.has(key) && !d.limited
    && (!F.rarity || d.rarity === F.rarity) && (!F.el || d.el === F.el) && (!F.region || d.region === F.region) && (!F.cls || d.cls === F.cls))
    .sort((a, b) => b[1].rarity - a[1].rarity);
  for (const [, d] of missing) {
    const card = h('article', { class: 'card hero-card locked', onclick: () => go('guia', { guideView: 'herois', guideHero: d.key }) }, token(d.cls, d.el, d.rarity, 72, d.key),
      h('div', { class: 'info' }, h('div', { class: 'name' }, d.name), h('div', { class: 'row' }, stars(d.rarity), elTag(d.el)),
        h('div', { class: 'muted' }, 'Ainda não encontrado. Aparece na Invocação. Toque para ver no Guia.')));
    list.append(card); cards.push([card, d]);
  }
  main.append(list);
  applySearch();
  if (!cards.length) list.append(h('p', { class: 'muted center' }, 'Nenhum herói com esses filtros.'));
}

function statGrid(s, base) {
  const rows = [['hp', 'Vida'], ['atk', 'Ataque'], ['def', 'Defesa'], ['spd', 'Veloc.'], ['crit', 'Crítico'], ['cdmg', 'Dano crít.']];
  return h('div', { class: 'stats six' }, rows.map(([k, label]) => {
    const extra = base && base[k] != null && s[k] > base[k] ? h('em', {}, ` +${fmt(s[k] - base[k])}`) : null;
    return h('span', { class: 'muted' }, label, h('b', {}, `${fmt(s[k])}${k === 'crit' || k === 'cdmg' ? '%' : ''}`, extra));
  }));
}

// ---------- Textos do guia (vêm do servidor) ----------
const G = () => S.catalog.guide;
const setLabel = k => S.catalog.sets[k].name;
const stickerName = k => S.catalog.stickers[k].name;
const statName = k => { const st = S.catalog.stats[k]; return st.name + (st.pct ? ' %' : ''); };
function setSourceText(k) {
  const f = G().sets[k].from;
  return f.length ? f.map(d => `${d.name} (abre no estágio ${d.unlock})`).join(' ou ') : 'ainda não cai em nenhuma masmorra.';
}
function compCard(id, focus) {
  const c = G().comps[id];
  const owned = new Set(S.state.heroes.map(x => x.key));
  return h('div', { class: 'comp' },
    h('div', { class: 'comp-head' }, h('b', {}, c.name), h('span', { class: 'tag' }, c.goal)),
    h('small', { class: 'muted' }, c.when),
    h('div', { class: 'comp-team' }, c.heroes.map(k => {
      const d = S.catalog.heroes[k];
      return h('button', { class: `plain comp-hero ${k === focus ? 'focus' : ''} ${owned.has(k) ? '' : 'missing'}`, title: d.name,
        onclick: () => go('guia', { guideView: 'herois', guideHero: k }) },
        token(d.cls, d.el, d.rarity, 44, d.key), h('small', {}, d.short));
    })),
    h('p', {}, c.why),
    c.swap ? h('p', { class: 'muted' }, h('b', {}, 'Trocas: '), c.swap) : null);
}

function heroKitSections(key) {
  const g = G().heroes[key];
  const d = S.catalog.heroes[key];
  const b = g.build;
  return [
    h('section', { class: 'card' }, h('h3', {}, 'História'), h('p', {}, g.lore),
      h('p', { class: 'muted' }, `Classe ${S.catalog.classes[d.cls].name}: ${G().classes[d.cls]}`)),
    h('section', { class: 'card' }, h('h3', {}, 'Habilidades'),
      h('div', { class: 'skills' }, [{ slot: 'Liderança', name: g.leader.name, desc: `${g.leader.desc} Vale quando ele é o primeiro da party.` }, ...g.skills].map(sk => h('div', { class: 'skill' },
        h('div', { class: 'skill-head' }, h('b', {}, sk.name), h('span', { class: 'tag' }, sk.slot + (sk.cd ? ` · recarga ${sk.cd} turnos` : ''))),
        h('p', {}, sk.desc))))),
    h('section', { class: 'card build' }, h('h3', {}, 'Build recomendada'),
      h('p', {}, h('b', {}, 'Papel: '), b.role),
      h('div', { class: 'build-sets' }, b.sets.map(k => h('div', { class: 'build-set' }, svg(patuaSvg(k, 3, '', 40)),
        h('div', {}, h('b', {}, setLabel(k)), h('small', { class: 'muted' }, S.catalog.sets[k].desc), h('small', {}, `Onde: ${setSourceText(k)}`))))),
      h('p', {}, h('b', {}, 'Atributo principal dos patuás: '), `encaixe 2 ${statName(b.mains[2])} · encaixe 4 ${statName(b.mains[4])} · encaixe 6 ${statName(b.mains[6])}.`),
      h('p', {}, h('b', {}, 'Secundários, do mais ao menos importante: '), b.subs.map(statName).join(' › '), '.'),
      h('p', {}, h('b', {}, 'Figurinhas no equipamento: '), b.stickers.map(stickerName).join(', '), '.'),
      h('p', { class: 'muted' }, b.tip)),
    h('section', { class: 'card' }, h('h3', {}, 'Times recomendados'),
      h('p', { class: 'muted' }, 'Heróis apagados são os que você ainda não tem. Toque num herói para ver o guia dele.'),
      ...g.comps.map(id => compCard(id, key))),
  ];
}

// Evolução (estrelas), despertar (cópias) e liberação de cópias em Fitas. Regras e custos vêm do servidor.
function evolutionCard(hero) {
  const st = S.state, free = st.user.free, pg = hero.progress;
  const cost = (label, have, need) => h('div', { class: `cost ${!free && have < need ? 'short' : ''}` }, h('span', { class: 'muted' }, label), h('b', {}, `${fmt(have)} / ${fmt(need)}`));
  const evo = pg.evolve;
  const evoBox = evo
    ? h('div', { class: 'evo-box' },
      h('div', { class: 'row spread' }, h('b', {}, evo.ascend ? 'Ascensão (7★)' : `Evoluir para ${evo.to}★`), h('small', { class: 'muted' }, `nível máximo ${hero.maxLevel} → ${evo.toMaxLevel}`)),
      h('p', { class: 'muted' }, evo.ascend
        ? `O herói ascende: atributos sobem cerca de 13%, a velocidade sobe e ele pode chegar ao nível ${evo.toMaxLevel}. Um herói ascendido abre as expansões do mapa (a primeira é o Pantanal).`
        : `Atributos sobem cerca de 15% e o herói pode subir mais ${evo.toMaxLevel - hero.maxLevel} níveis. O nível atual não se perde.`),
      h('div', { class: 'costs' }, evo.needStage ? cost('Estágio vencido', st.stageMax, evo.needStage) : null, cost('Nível', hero.level, evo.needLevel), cost('Fitas', st.fitas, evo.fitas), cost('Ouro', st.gold, evo.gold)),
      h('button', { class: 'btn red block', disabled: hero.level < evo.needLevel || st.stageMax < (evo.needStage || 0) || (!free && (st.fitas < evo.fitas || st.gold < evo.gold)),
        onclick: () => act(async () => { const r = await api('POST', '/api/hero/evolve', { hero: hero.key }); setState(r.state); toast(r.stars >= 7 ? `${hero.short} ascendeu! As expansões estão abertas.` : `${hero.short} agora tem ${r.stars}★!`); render(); }) },
        st.stageMax < (evo.needStage || 0) ? `Vença o estágio ${evo.needStage} para ascender` : hero.level < evo.needLevel ? `Chegue ao nível ${evo.needLevel} para evoluir` : evo.ascend ? 'Ascender' : `Evoluir para ${evo.to}★`))
    : h('p', {}, h('b', {}, 'Herói ascendido: estrelas no máximo (7★).'));
  const aw = pg.awaken;
  const awBox = h('div', { class: 'evo-box' },
    h('div', { class: 'row spread' }, h('b', {}, `Despertar ${hero.awaken}/5`), h('small', { class: 'muted' }, `${hero.dupes} cópia${hero.dupes === 1 ? '' : 's'} repetida${hero.dupes === 1 ? '' : 's'}`)),
    h('p', { class: 'muted' }, 'Cada nível dá +5% de vida, ataque e defesa. No 3, a habilidade própria recarga 1 turno mais rápido. No 5, o herói começa a luta com metade da barra de Ginga.'),
    aw ? [h('div', { class: 'costs' }, cost('Cópias', hero.dupes, aw.copies), cost('Ouro', st.gold, aw.gold)),
      h('button', { class: 'btn block', disabled: !free && (hero.dupes < aw.copies || st.gold < aw.gold),
        onclick: () => act(async () => { const r = await api('POST', '/api/hero/awaken', { hero: hero.key }); setState(r.state); toast(`${hero.short} despertou: nível ${r.awaken}!`); render(); }) },
        `Despertar (nível ${aw.to})`)] : h('p', {}, h('b', {}, 'Totalmente desperto.')),
    hero.dupes > 0 ? h('div', { class: 'row release' },
      h('small', { class: 'muted grow' }, `Não vai despertar? Libere cópias por ${pg.releaseFitas} Fitas cada.`),
      h('button', { class: 'btn ghost small', onclick: () => act(async () => {
        const r = await api('POST', '/api/hero/release', { hero: hero.key, count: 1 }); setState(r.state); toast(`+${r.fitas} Fitas`); render(); }) }, 'Liberar 1')) : null);
  return h('section', { class: 'card evolution' }, h('h3', {}, 'Evolução'),
    h('p', { class: 'muted' }, `Você tem ${fmt(st.fitas)} Fitas. Fitas vêm do idle, das masmorras e de cópias liberadas.`), evoBox, awBox);
}

// Prévia das regras de líder e sinergia (só para mostrar; quem aplica é o servidor).
function teamPreview(keys) {
  const H = S.catalog.heroes, G2 = G();
  const ds = keys.map(k => H[k]);
  const count = f => ds.reduce((m, d) => { m[f(d)] = (m[f(d)] || 0) + 1; return m; }, {});
  const top = m => Math.max(0, ...Object.values(m));
  const on = new Set();
  const reg = top(count(d => d.region));
  if (reg === 4) on.add('regiao4'); else if (reg === 3) on.add('regiao3');
  if (top(count(d => d.el)) >= 3) on.add('elemento');
  const cls = ds.map(d => d.cls);
  if (cls.includes('vaqueiro') && cls.includes('rezadeira')) on.add('frente');
  if (cls.filter(c => ['repentista', 'sambista', 'mc', 'brincante'].includes(c)).length >= 2) on.add('batucada');
  return teamInfo({ name: G2.heroes[keys[0]].leader.name, desc: G2.heroes[keys[0]].leader.desc, key: keys[0] }, G2.synergies.filter(x => on.has(x.id)));
}
function teamInfo(leader, syn) {
  return h('div', { class: 'team-info' },
    leader ? h('p', {}, h('b', {}, `Líder ${S.catalog.heroes[leader.key].short} · ${leader.name}: `), leader.desc.replace('Como líder: ', '')) : null,
    syn.length ? h('p', {}, h('b', {}, 'Sinergias: '), syn.map(x => `${x.name} (${x.desc})`).join(' · '))
      : h('p', { class: 'muted' }, 'Nenhuma sinergia ativa. Veja as combinações no Guia → Times.'));
}

function viewHeroDetail(main) {
  const st = S.state;
  const hero = st.heroes.find(x => x.key === S.heroDetail);
  const gear = st.items.filter(i => i.hero === hero.key);
  const slotBtn = (kind, slot) => {
    const it = gear.find(g => g.kind === kind && g.slot === slot);
    return h('button', { class: `gear-slot ${it ? 'full' : ''}`, onclick: () => { S.picker = { hero: hero.key, kind, slot }; render(); window.scrollTo(0, 0); } },
      it ? itemArt(it, 50) : h('span', { class: 'empty-slot' }, kind === 'patua' ? slot : '+'),
      h('small', {}, it ? `+${it.level}` : (kind === 'patua' ? 'Patuá' : S.catalog.equipSlots[slot])));
  };
  main.append(
    h('button', { class: 'btn ghost small back', onclick: () => { S.heroDetail = null; render(); } }, '← Heróis'),
    h('section', { class: 'card' },
      h('div', { class: 'row' }, token(hero.cls, hero.el, hero.rarity, 84, hero.key),
        h('div', { class: 'grow' }, h('h2', {}, hero.name), h('div', { class: 'row' }, heroStars(hero), elTag(hero.el)),
          h('div', { class: 'muted' }, `${hero.clsName} · ${hero.role} · Nv ${hero.level}/${hero.maxLevel}`),
          h('div', { class: 'pw big' }, `Poder ⚔ ${fmt(hero.power)}`))),
      h('p', { class: 'muted' }, S.catalog.heroes[hero.key].bio),
      statGrid(hero.stats, hero.base),
      hero.stats.sets.length ? h('p', {}, h('b', {}, 'Conjuntos ativos: '), hero.stats.sets.map(s => S.catalog.sets[s].name).join(', ')) : null),
    evolutionCard(hero),
    h('section', { class: 'card' },
      h('h3', {}, 'Equipamentos'),
      h('div', { class: 'gear-row' }, ['arma', 'armadura', 'acessorio'].map(s => slotBtn('equip', s)))),
    h('section', { class: 'card' },
      h('h3', {}, 'Patuás'),
      h('p', { class: 'muted' }, 'Encaixes 1, 3 e 5 têm atributo fixo (ataque, defesa, vida). 2, 4 e 6 variam.'),
      h('div', { class: 'gear-row six' }, ['1', '2', '3', '4', '5', '6'].map(s => slotBtn('patua', s)))),
    ...heroKitSections(hero.key),
  );
}

function viewPicker(main) {
  const st = S.state;
  const { hero, kind, slot } = S.picker;
  const current = st.items.find(i => i.hero === hero && i.kind === kind && i.slot === slot);
  const options = st.items.filter(i => i.kind === kind && i.slot === slot && i.id !== current?.id)
    .sort((a, b) => (a.hero ? 1 : 0) - (b.hero ? 1 : 0) || b.rarity - a.rarity || b.level - a.level);
  const label = kind === 'patua' ? `Patuá · encaixe ${slot}` : S.catalog.equipSlots[slot];
  main.append(
    h('button', { class: 'btn ghost small back', onclick: () => { S.picker = null; render(); } }, `← ${heroName(hero)}`),
    h('h2', { class: 'title' }, `${label} de ${heroName(hero)}`),
    current ? h('section', { class: 'card' }, h('h3', {}, 'Equipado agora'), itemRow(current),
      h('div', { class: 'row' },
        h('button', { class: 'btn ghost grow', onclick: () => act(async () => {
          const r = await api('POST', '/api/equip', { itemId: current.id, hero: null });
          setState(r.state); S.picker = null; render();
        }) }, 'Tirar'),
        h('button', { class: 'btn grow', onclick: () => go('mochila', { bagView: kind, itemDetail: current.id }) }, kind === 'patua' ? 'Melhorar' : 'Ferreiro'))) : null,
    options.length ? h('div', { class: 'item-list' }, options.map(it => h('article', { class: 'card item-card', onclick: () => act(async () => {
      const r = await api('POST', '/api/equip', { itemId: it.id, hero });
      setState(r.state); S.picker = null; toast('Equipado!'); render();
    }) }, itemRow(it))))
      : h('p', { class: 'card muted' }, kind === 'patua' ? 'Nenhum patuá para esse encaixe. Eles caem nas Masmorras (aba Lutar).' : 'Nenhum equipamento desse tipo. Eles caem na Campanha.'),
  );
}

function itemRow(it) {
  const lines = it.kind === 'patua'
    ? [h('b', {}, statLine(it.main.s, it.main.v)), ...it.subs.map(x => h('span', {}, statLine(x.s, x.v)))]
    : [...Object.entries(it.stats).map(([k, v]) => h('b', {}, statLine(k, v))),
      it.sticker ? h('span', {}, `Figurinha: ${S.catalog.stickers[it.sticker].name}`) : null];
  return h('div', { class: 'row item-row' }, itemArt(it, 54),
    h('div', { class: 'grow' },
      h('div', { class: 'name' }, `${itemTitle(it)} +${it.level}`),
      h('div', { class: 'muted' }, it.kind === 'patua' ? `${it.rarityName} · ${S.catalog.sets[it.set].desc}` : `Refino +${it.level}/20`,
        it.hero ? ` · em ${heroName(it.hero)}` : ''),
      h('div', { class: 'item-stats' }, lines)));
}

// ---------- Mochila ----------
function viewMochila(main) {
  const st = S.state;
  if (S.itemDetail) {
    const it = st.items.find(i => i.id === S.itemDetail);
    if (it) return viewItemDetail(main, it);
    S.itemDetail = null;
  }
  main.append(
    h('div', { class: 'row spread' }, h('h2', { class: 'title' }, 'Mochila'), h('span', { class: 'muted' }, `${st.items.length}/${st.bagMax} itens`)),
    h('div', { class: 'res-row' },
      h('span', {}, ico('minerio'), h('b', {}, fmt(st.minerio)), ' minério'),
      h('span', {}, ico('fitas'), h('b', {}, fmt(st.fitas)), ' Fitas'),
      h('span', {}, ico('protecao'), h('b', {}, fmt(st.protecao)), ' Pedra de Proteção')),
    segmented([['patua', 'Patuás'], ['equip', 'Ferreiro'], ['album', 'Álbum']], S.bagView, k => { S.bagView = k; S.sellArmed = null; render(); }));
  if (S.bagView === 'album') return viewAlbum(main);
  const items = st.items.filter(i => i.kind === S.bagView)
    .sort((a, b) => (a.kind === 'patua' ? Number(a.slot) - Number(b.slot) : a.slot.localeCompare(b.slot)) || b.rarity - a.rarity || b.level - a.level);
  if (!items.length) {
    main.append(h('p', { class: 'card muted' }, S.bagView === 'patua'
      ? 'Nenhum patuá ainda. Vença o estágio 5 e entre na Gruta do Mandacaru, na aba Lutar → Masmorras.'
      : 'Nenhum equipamento.'));
    return;
  }
  if (S.bagView === 'equip') main.append(h('p', { class: 'muted' }, 'Toque num equipamento para refinar no ferreiro. Até +10 é garantido; depois pode falhar e perder nível.'));
  main.append(h('div', { class: 'item-list' }, items.map(it =>
    h('article', { class: 'card item-card', onclick: () => { S.itemDetail = it.id; S.sellArmed = null; render(); window.scrollTo(0, 0); } }, itemRow(it)))));
}

function viewItemDetail(main, it) {
  const st = S.state;
  const back = h('button', { class: 'btn ghost small back', onclick: () => { S.itemDetail = null; S.sellArmed = null; render(); } }, '← Mochila');
  const card = h('section', { class: 'card' }, itemRow(it));
  const actions = h('section', { class: 'card' });
  if (it.kind === 'patua') {
    const next = it.level < 12 && (it.level + 1) % 3 === 0 ? 'No próximo nível ganha um atributo novo ou reforça um existente.' : '';
    actions.append(h('h3', {}, `Melhorar (+${it.level}/12)`),
      it.upgradeCost != null ? h('p', { class: 'muted' }, `Custo: ${fmt(it.upgradeCost)} ouro. Sempre dá certo. ${next}`) : h('p', { class: 'muted' }, 'No máximo.'),
      h('button', { class: 'btn red block', disabled: it.upgradeCost == null || (!st.user.free && st.gold < it.upgradeCost), onclick: () => act(async () => {
        const r = await api('POST', '/api/patua/upgrade', { itemId: it.id });
        setState(r.state);
        toast(r.changed ? `+${r.level}! ${r.changed.added ? 'Novo' : 'Reforço'}: ${statLine(r.changed.s, r.changed.v)}` : `Subiu para +${r.level}`);
        render();
      }) }, 'Melhorar'));
  } else {
    const rf = it.refine;
    if (rf) {
      const risky = rf.target > 10;
      const protectBox = h('input', { type: 'checkbox', id: 'protect', checked: S.protect || null, disabled: !risky || (!st.user.free && st.protecao < 1) || null, onchange: e => { S.protect = e.target.checked; } });
      actions.append(h('h3', {}, `Ferreiro: +${it.level} → +${rf.target}`),
        h('div', { class: 'refine-box' },
          h('div', {}, h('span', { class: 'muted' }, 'Chance'), h('b', {}, pct(rf.chance))),
          h('div', {}, h('span', { class: 'muted' }, 'Ouro'), h('b', {}, fmt(rf.cost.gold))),
          h('div', {}, h('span', { class: 'muted' }, 'Minério'), h('b', {}, fmt(rf.cost.minerio)))),
        risky ? h('p', { class: 'muted' }, `Se falhar, perde ${rf.loss} nível${rf.loss > 1 ? 'is' : ''}. A Pedra de Proteção evita a perda (você tem ${st.protecao}).`) : h('p', { class: 'muted' }, 'Até +10 nunca falha.'),
        risky ? h('label', { class: 'row check' }, protectBox, 'Usar Pedra de Proteção') : null,
        h('button', { class: 'btn red block', disabled: !st.user.free && (st.gold < rf.cost.gold || st.minerio < rf.cost.minerio), onclick: () => act(async () => {
          const r = await api('POST', '/api/refine', { itemId: it.id, protect: risky && S.protect });
          setState(r.state);
          toast(r.success ? `Sucesso! Agora +${r.after}.` : r.protected ? 'Falhou, mas a Pedra de Proteção segurou o nível.' : `Falhou… voltou para +${r.after}.`);
          render();
        }) }, 'Refinar'));
    } else actions.append(h('h3', {}, 'Refino máximo (+20)!'));
    const loose = st.stickers.filter(s => s.count > 0);
    actions.append(h('h3', { class: 'mt' }, 'Encaixar figurinha'),
      h('p', { class: 'muted' }, it.sticker ? `Tem ${S.catalog.stickers[it.sticker].name}. Encaixar outra substitui (a antiga se perde).` : 'Cada equipamento aceita uma figurinha, que dá um bônus.'),
      loose.length ? h('div', { class: 'sticker-pick' }, loose.map(s => {
        const c = S.catalog.stickers[s.key];
        return h('button', { class: 'plain sticker-opt', onclick: () => act(async () => {
          const r = await api('POST', '/api/sticker/socket', { key: s.key, itemId: it.id });
          setState(r.state); toast(`${c.name} encaixada!`); render();
        }) }, svg(stickerSvg(c.el || 'sol', c.boss, true, 40, espr(s.key))), h('small', {}, `${c.name} ×${s.count}`),
          h('small', { class: 'muted' }, Object.entries(c.bonus).map(([k, v]) => statLine(k, v)).join(', ')));
      })) : h('p', { class: 'muted' }, 'Nenhuma figurinha solta.'));
  }
  const heroBtns = h('div', { class: 'row wrap' }, st.heroes.map(hr => h('button', { class: `chip ${it.hero === hr.key ? 'on' : ''}`, onclick: () => act(async () => {
    const r = await api('POST', '/api/equip', { itemId: it.id, hero: it.hero === hr.key ? null : hr.key });
    setState(r.state); toast(it.hero === hr.key ? 'Retirado.' : `Equipado em ${hr.short}.`); render();
  }) }, hr.short)));
  const sellBtn = h('button', { class: `btn ${S.sellArmed === it.id ? 'red' : 'ghost'} block`, onclick: () => {
    if (S.sellArmed !== it.id) { S.sellArmed = it.id; render(); return; }
    act(async () => {
      const r = await api('POST', '/api/item/sell', { ids: [it.id] });
      setState(r.state); S.itemDetail = null; S.sellArmed = null; toast(`Vendido por ${fmt(r.gold)} ouro.`); render();
    });
  } }, S.sellArmed === it.id ? 'Toque de novo para confirmar a venda' : 'Vender');
  const about = it.kind === 'patua'
    ? h('section', { class: 'card' }, h('h3', {}, `Sobre o conjunto ${it.setName}`),
      h('p', {}, S.catalog.sets[it.set].desc, '. ', G().sets[it.set].tip),
      h('p', {}, h('b', {}, 'Onde conseguir: '), setSourceText(it.set)),
      G().sets[it.set].users.length ? h('p', {}, h('b', {}, 'Recomendado para: '), G().sets[it.set].users.map(heroName).join(', '), '.') : null)
    : h('section', { class: 'card' }, h('h3', {}, `Sobre: ${S.catalog.equipSlots[it.slot]}`),
      h('p', {}, G().equip.info[it.slot]), h('p', {}, h('b', {}, 'Onde conseguir: '), G().equip.source));
  main.append(back, card, actions, about, h('section', { class: 'card' }, h('h3', {}, 'Usar em'), heroBtns), sellBtn);
}

function stickerInfo(k) {
  const c = S.catalog.stickers[k];
  const lore = c.boss ? G().bosses[k]?.lore : G().mobs[k]?.lore;
  return h('div', { class: 'sticker-info' },
    h('b', {}, c.name), h('p', {}, lore || ''),
    h('p', {}, h('b', {}, 'Bônus no equipamento: '), Object.entries(c.bonus).map(([s, v]) => statLine(s, v)).join(', '), '.'),
    h('p', {}, h('b', {}, 'Onde conseguir: '), G().stickers[k]));
}

function viewAlbum(main) {
  const st = S.state;
  const al = st.album;
  main.append(h('section', { class: 'card' },
    h('div', { class: 'row spread' }, h('h2', {}, 'Álbum de Figurinhas'), h('span', { class: 'muted' }, `${al.pasted}/${al.total}`)),
    bar((al.pasted / al.total) * 100, 'xp'),
    h('p', { class: 'muted' }, `Cada figurinha colada: +1% de vida para todos os heróis. Cada página completa: +3% de ataque para todos. Bônus atual: ${Object.entries(al.bonus).filter(([, v]) => v).map(([k, v]) => statLine(k, v)).join(', ') || 'nenhum'}.`)),
    ...al.pages.map(pg => h('section', { class: `card album-page ${pg.complete ? 'complete' : ''}` },
      h('div', { class: 'row spread' }, h('h3', {}, pg.name, pg.complete ? ' ✓' : ''), h('span', { class: 'muted' }, `${pg.pasted}/${pg.total}`)),
      h('div', { class: 'album' }, st.stickers.filter(s => S.catalog.stickers[s.key].region === pg.id).map(s => {
        const c = S.catalog.stickers[s.key];
        return h('div', { class: `album-slot ${s.inAlbum ? 'pasted' : ''} ${S.stickerSel === s.key ? 'sel' : ''}`, onclick: () => { S.stickerSel = S.stickerSel === s.key ? null : s.key; render(); } },
          svg(stickerSvg(c.el || 'sol', c.boss, s.inAlbum || s.count > 0, 60, espr(s.key))),
          h('small', {}, s.inAlbum || s.count > 0 ? c.name : '???'),
          s.count ? h('small', { class: 'muted' }, `${s.count} solta${s.count > 1 ? 's' : ''}`) : null,
          !s.inAlbum && s.count > 0 ? h('button', { class: 'btn small', onclick: ev => { ev.stopPropagation(); act(async () => {
            const r = await api('POST', '/api/sticker/album', { key: s.key });
            setState(r.state); toast(`${c.name} colada no álbum!`); render();
          }); } }, 'Colar') : null);
      })),
      S.stickerSel && S.catalog.stickers[S.stickerSel].region === pg.id ? stickerInfo(S.stickerSel) : '')),
    h('p', { class: 'muted' }, 'Toque numa figurinha para ver a história, o bônus e onde ela cai. Figurinhas caem dos inimigos na campanha e enquanto a party farma; as dos chefes vêm na primeira vitória contra eles. Cópias extras podem ser encaixadas em equipamentos.'));
}

// ---------- Painel ADM ----------
// O código do painel não vem junto com o jogo: o servidor só entrega para a conta ADM
// depois que a sessão confirma o código do app autenticador (verificação em 2 etapas).
let adminView = null;
const mfaUI = { status: null, setup: null };
function viewAdminLoader(main) {
  if (adminView) return adminView(main);
  if (!mfaUI.status) {
    main.append(h('p', { class: 'muted' }, 'Carregando…'));
    api('GET', '/api/admin/mfa').then(r => { mfaUI.status = r; if (S.tab === 'admin') render(); })
      .catch(e => { toast(e.message); go('mundo'); });
    return;
  }
  if (mfaUI.status.verified) {
    main.append(h('p', { class: 'muted' }, 'Carregando painel…'));
    import('/api/admin/ui.js').then(m => { adminView = m.viewAdmin; if (S.tab === 'admin') render(); })
      .catch(() => { toast('Painel indisponível.'); mfaUI.status = null; go('mundo'); });
    return;
  }
  const code = h('input', { name: 'code', inputmode: 'numeric', autocomplete: 'one-time-code', maxlength: 7, placeholder: '000000', required: true });
  const form = h('form', { onsubmit: e => {
    e.preventDefault();
    act(async () => {
      await api('POST', '/api/admin/mfa/verify', { code: code.value.trim() });
      mfaUI.status = { configured: true, verified: true }; mfaUI.setup = null; toast('Código confirmado.'); render();
    });
  } }, h('label', { class: 'field' }, h('span', {}, 'Código de 6 dígitos do app'), code),
    h('button', { class: 'btn red block', type: 'submit' }, 'Confirmar'));
  main.append(h('h2', { class: 'title' }, 'Verificação em 2 etapas'));
  if (!mfaUI.status.configured) {
    if (!mfaUI.setup) {
      main.append(h('section', { class: 'card' },
        h('p', {}, 'Para proteger as ferramentas de ADM, o painel exige um código do seu celular, além da senha. Mesmo que alguém descubra sua senha, não entra no painel sem o seu celular.'),
        h('p', { class: 'muted' }, 'Instale um app autenticador gratuito: Google Authenticator, Microsoft Authenticator ou Aegis (Android, código aberto).'),
        h('button', { class: 'btn red block', onclick: () => act(async () => { mfaUI.setup = await api('POST', '/api/admin/mfa/setup'); render(); }) }, 'Gerar minha chave')));
      return;
    }
    const groups = mfaUI.setup.secret.match(/.{1,4}/g).join(' ');
    main.append(h('section', { class: 'card' },
      h('ol', { class: 'steps' },
        h('li', {}, 'No Microsoft Authenticator, toque em “+” → “Outra conta (Google, Facebook etc.)”.'),
        h('li', {}, 'Aponte a câmera do celular para este QR code:', h('div', { class: 'qr', html: qrSvg(mfaUI.setup.uri, 5) })),
        h('li', {}, 'Digite abaixo o código de 6 dígitos que o app mostrar para “Lendas do Brasil”.')),
      h('details', { class: 'manual' },
        h('summary', {}, 'Não consegue escanear? Digitar a chave'),
        h('p', { class: 'muted' }, 'No app, escolha “Ou inserir código manualmente”. A chave só tem letras de A a Z e números de 2 a 7 (não existe 0, 1, 8 nem 9: onde parecer 0 é a letra O, onde parecer 1 é a letra I).'),
        h('code', { class: 'secret' }, groups)),
      h('p', { class: 'muted' }, 'Se você já tinha cadastrado “Lendas do Brasil” no app antes, apague aquela entrada e escaneie de novo. Não mande este QR nem a chave para ninguém.'),
      form));
    return;
  }
  main.append(h('section', { class: 'card' },
    h('p', {}, 'Abra o app autenticador e digite o código de Lendas do Brasil. A confirmação vale por 12 horas neste aparelho.'),
    form));
  code.focus();
}

// ---------- Guia do jogo ----------
function viewGuia(main) {
  const view = S.guideView || 'herois';
  main.append(h('h2', { class: 'title' }, 'Guia do jogo'),
    segmented([['herois', 'Heróis'], ['regioes', 'Regiões'], ['times', 'Times'], ['inimigos', 'Vilões'], ['patuas', 'Patuás'], ['itens', 'Itens']], view, k => { S.guideView = k; S.guideHero = null; render(); }));
  if (view === 'herois') {
    if (S.guideHero) {
      const k = S.guideHero, d = S.catalog.heroes[k];
      const owned = S.state.heroes.find(x => x.key === k);
      main.append(h('button', { class: 'btn ghost small back', onclick: () => { S.guideHero = null; render(); } }, '← Todos os heróis'),
        h('section', { class: 'card' }, h('div', { class: 'row' }, token(d.cls, d.el, d.rarity, 84, d.key),
          h('div', { class: 'grow' }, h('h2', {}, d.name), h('div', { class: 'row' }, stars(d.rarity), elTag(d.el)),
            h('div', { class: 'muted' }, `${S.catalog.classes[d.cls].name} · ${S.catalog.regions.find(r => r.id === d.region)?.name || ''}`),
            d.limited ? h('div', {}, h('span', { class: 'tag limited' }, `Edição limitada · ${(S.catalog.gacha.limited[k].rate * 100).toLocaleString('pt-BR', { maximumFractionDigits: 4 })}% por invocação`)) : null,
            h('div', { class: 'muted' }, owned ? `Você tem: nível ${owned.level}` : 'Você ainda não tem: aparece na Invocação.')))),
        ...heroKitSections(k));
      return;
    }
    for (const r of S.catalog.regions) {
      const list = Object.entries(S.catalog.heroes).filter(([, d]) => d.region === r.id).sort((a, b) => b[1].rarity - a[1].rarity);
      if (!list.length) continue;
      main.append(h('section', { class: 'card' }, h('h3', {}, r.name),
        h('div', { class: 'guide-heroes' }, list.map(([k, d]) => h('button', { class: 'plain guide-hero', onclick: () => { S.guideHero = k; render(); window.scrollTo(0, 0); } },
          token(d.cls, d.el, d.rarity, 56, d.key), h('b', {}, d.short), h('small', { class: 'muted' }, S.catalog.classes[d.cls].name), stars(d.rarity))))));
    }
    return;
  }
  if (view === 'regioes') {
    const rid = S.guideRegion || 'sertao';
    main.append(h('div', { class: 'chips' }, S.catalog.regions.map(r => h('button', { class: `chip ${r.id === rid ? 'on' : ''}`, onclick: () => { S.guideRegion = r.id; render(); } }, r.name))));
    const r = S.catalog.regions.find(x => x.id === rid), c = S.catalog.culture[rid];
    const list = (title, items) => h('div', { class: 'culture-block' }, h('b', {}, title), h('ul', {}, items.map(x => h('li', {}, x))));
    const heroes = Object.entries(S.catalog.heroes).filter(([, d]) => d.region === rid).sort((a, b) => b[1].rarity - a[1].rarity);
    main.append(
      h('section', { class: 'card' }, h('div', { class: 'row spread' }, h('h2', {}, r.name), h('span', { class: 'macro' }, r.macro)),
        h('small', { class: 'muted' }, c.states), h('p', {}, c.intro), h('p', { class: 'muted lore' }, G().regions[rid])),
      h('section', { class: 'card' }, h('h3', {}, 'Lugares'), ...c.places.map(pl => h('p', {}, h('b', {}, pl.name, ': '), pl.desc))),
      h('section', { class: 'card culture' }, list('Festas', c.festas), list('Comidas', c.comidas), list('Música', c.musica),
        list('Dança', c.danca), list('Artes', c.artes), list('Jeito de falar', c.fala)),
      h('section', { class: 'card' }, h('h3', {}, 'Heróis desta região'),
        h('div', { class: 'guide-heroes' }, heroes.map(([k, d]) => h('button', { class: 'plain guide-hero', onclick: () => { S.guideView = 'herois'; S.guideHero = k; render(); window.scrollTo(0, 0); } },
          token(d.cls, d.el, d.rarity, 52, d.key), h('b', {}, d.short), stars(d.rarity))))),
      h('section', { class: 'card' }, h('h3', {}, 'Festas no calendário do jogo'),
        h('p', { class: 'muted' }, 'Durante cada festa, o idle rende mais na região dela (as nacionais valem em todas) e alguns heróis ficam em destaque na Invocação.'),
        ...S.catalog.festas.filter(f => !f.region || f.region === rid).map(f => h('p', {}, h('b', {}, f.name, ' '),
          h('span', { class: 'tag' }, `${f.dates[0].split('-').reverse().slice(0, 2).join('/')} a ${f.dates[1].split('-').reverse().slice(0, 2).join('/')}`), h('br'), f.desc))));
    return;
  }
  if (view === 'times') {
    main.append(h('p', { class: 'muted' }, 'Combinações de party pensadas para cada objetivo. Heróis apagados são os que você ainda não tem; toque num herói para ver o guia dele.'),
      h('section', { class: 'card' }, h('h3', {}, 'Líder e sinergias'),
        h('p', {}, 'O primeiro herói da party é o líder: a Liderança dele vale para o time (os de 4★ só ajudam heróis da mesma região, mas ajudam mais). Além disso, algumas combinações dão bônus:'),
        ...G().synergies.map(x => h('p', {}, h('b', {}, x.name, ': '), x.desc))));
    const byGoal = {};
    for (const [id, c] of Object.entries(G().comps)) (byGoal[c.goal] ||= []).push(id);
    for (const [goal, ids] of Object.entries(byGoal))
      main.append(h('section', { class: 'card' }, h('h3', {}, goal), ...ids.map(id => compCard(id))));
    return;
  }
  if (view === 'inimigos') {
    for (const r of S.catalog.regions) {
      const bosses = Object.entries(G().bosses).filter(([, b]) => b.region === r.id);
      const mobs = Object.entries(G().mobs).filter(([, m]) => m.region === r.id);
      main.append(h('section', { class: 'card' }, h('h3', {}, r.name), h('p', { class: 'muted lore' }, G().regions[r.id]),
        ...bosses.map(([k, b]) => h('div', { class: 'enemy-entry boss' }, svg(enemySvg(b.el, true, 52, espr(k))),
          h('div', {}, h('b', {}, b.name, ' '), elTag(b.el), h('span', { class: 'tag' }, b.guardian ? `Prova · estágio ${b.stage}` : `Chefe · estágio ${b.stage}`),
            h('p', {}, b.lore), h('small', { class: 'muted' }, `Figurinha: ${G().stickers[k]}`)))),
        ...mobs.map(([k, m]) => h('div', { class: 'enemy-entry' }, svg(enemySvg(m.el, false, 48, espr(k))),
          h('div', {}, h('b', {}, m.name, ' '), elTag(m.el), h('p', {}, m.lore),
            h('small', { class: 'muted' }, m.stages.length ? `Aparece nos estágios ${m.stages.join(', ')}.` : 'Aparece nas masmorras.'))))));
    }
    return;
  }
  if (view === 'patuas') {
    main.append(h('p', { class: 'muted' }, 'Patuás só caem nas masmorras (aba Lutar → Masmorras). Cada herói usa 6: os encaixes 1, 3 e 5 têm atributo fixo (ataque, defesa e vida) e os 2, 4 e 6 variam. Conjuntos de 2 peças podem ser combinados três vezes; os de 4 peças, com um de 2.'));
    for (const [k, set] of Object.entries(S.catalog.sets)) {
      const g = G().sets[k];
      main.append(h('section', { class: 'card set-entry' }, h('div', { class: 'row' }, svg(patuaSvg(k, 4, '', 52)),
        h('div', { class: 'grow' }, h('b', {}, set.name), h('p', {}, set.desc, '. ', g.tip))),
        h('p', {}, h('b', {}, 'Onde conseguir: '), setSourceText(k)),
        g.users.length ? h('p', {}, h('b', {}, 'Recomendado para: '), g.users.map(heroName).join(', '), '.') : null));
    }
    return;
  }
  // itens e recursos
  main.append(h('section', { class: 'card' }, h('h3', {}, 'Equipamentos'),
    ...['arma', 'armadura', 'acessorio'].map(k => h('div', { class: 'row item-row' }, svg(equipSvg(k, 3, 44)),
      h('div', {}, h('b', {}, S.catalog.equipSlots[k]), h('p', {}, G().equip.info[k])))),
    h('p', {}, h('b', {}, 'Onde conseguir: '), G().equip.source),
    h('p', { class: 'muted' }, 'No ferreiro (Mochila → Ferreiro) o equipamento sobe até +20. Até +10 nunca falha; depois a chance cai de 70% a 10% e a falha tira nível, a não ser que você use a Pedra de Proteção. Cada equipamento aceita uma figurinha.')),
    h('section', { class: 'card' }, h('h3', {}, 'Recursos'),
      ...Object.values(G().resources).map(r => h('div', { class: 'res-entry' }, h('b', {}, r.name), h('p', {}, r.desc), h('small', { class: 'muted' }, `Onde conseguir: ${r.source}`)))),
    h('section', { class: 'card' }, h('h3', {}, 'Evolução de heróis'),
      h('p', {}, 'Todo herói pode chegar a 6★, até os de 3★. Com o herói no nível máximo, gaste Fitas e ouro para ganhar uma estrela: os atributos sobem cerca de 15% e o nível máximo aumenta (3★ 30, 4★ 35, 5★ 40, 6★ 45). O nível atual não se perde. A raridade natural continua valendo: um 5★ de nascença tem 16% a mais que um 3★ evoluído até 5★, e kits mais fortes.'),
      h('p', {}, 'Ascensão (7★): depois de vencer o estágio 70, um herói 6★ no nível 45 pode ascender com 1.500 Fitas e 15 milhões de ouro. Ganha cerca de 13% de atributos, mais velocidade e nível máximo 50. Ter um herói ascendido abre as expansões do mapa, a começar pelo Pantanal (estágios 71 a 80).'),
      h('p', {}, 'Cópias repetidas da Invocação servem para Despertar o herói (até 5 níveis: +5% de vida, ataque e defesa por nível; no 3 a habilidade própria recarrega mais rápido; no 5 a luta começa com metade da Ginga) ou podem ser liberadas por Fitas.')),
    h('section', { class: 'card' }, h('h3', {}, 'Figurinhas'),
      h('p', {}, 'Cada inimigo e cada chefe tem uma figurinha. Colada no álbum, dá +1% de vida para todos os heróis, para sempre; cada página completa dá +3% de ataque. Cópias extras podem ser encaixadas no equipamento para um bônus maior. No álbum (Mochila → Álbum), toque numa figurinha para ver onde ela cai.')));
}

// ---------- Invocação ----------
function viewInvocar(main) {
  const st = S.state;
  const g = S.catalog.gacha;
  const doSummon = (banner, count) => act(async () => {
    const r = await api('POST', '/api/summon', { banner, count });
    setState(r.state);
    S.summon = r.results;
    render();
  });
  if (S.summon) {
    main.append(h('section', { class: 'card' },
      h('h2', {}, 'Resultado'),
      h('div', { class: 'results' }, S.summon.map((x, i) => {
        const d = S.catalog.heroes[x.hero_key];
        const el = h('div', { class: `r r${x.rarity}` }, token(d.cls, d.el, d.rarity, 54, d.key), h('div', {}, d.short), stars(x.rarity),
          x.isNew ? h('div', { class: 'new' }, 'NOVO') : null, x.limited ? h('div', { class: 'new limited' }, 'LIMITADA!') : null);
        el.style.animationDelay = `${i * 90}ms`;
        return el;
      })),
      h('button', { class: 'btn block', onclick: () => { S.summon = null; render(); } }, 'OK')));
  }
  const feat = [...new Set(st.festas.active.flatMap(f => f.featured))];
  if (feat.length) main.append(h('section', { class: 'card festa-card' },
    h('div', { class: 'banner-ribbon' }, `Em destaque: ${st.festas.active.map(f => f.name).join(' e ')}`),
    h('p', {}, 'Durante a festa, metade das vezes que sair uma raridade, vem um destes heróis (se houver da mesma raridade):'),
    h('div', { class: 'comp-team' }, feat.map(k => { const d = S.catalog.heroes[k]; return h('div', { class: 'comp-hero' }, token(d.cls, d.el, d.rarity, 44, d.key), h('small', {}, d.short), stars(d.rarity)); }))));
  if (st.gacha.novatoOpen) {
    const left = st.gacha.novatoLimit - st.gacha.novatoPulls;
    main.append(h('section', { class: 'card summon-banner' },
      h('div', { class: 'banner-ribbon' }, 'Banner de novato'),
      h('h2', {}, 'Chegada no Sertão'),
      h('p', { class: 'muted' }, `Metade do preço. 5★ garantido até a ${g.novatoLimit}ª invocação — faltam ${left}. Acaba quando sair um 5★.`),
      h('div', { class: 'summon-actions' },
        h('button', { class: 'btn', disabled: !st.user.free && st.patacas < g.novatoCost, onclick: () => doSummon('novato', 1) }, `1× · ${g.novatoCost}`),
        h('button', { class: 'btn red', disabled: (!st.user.free && st.patacas < g.novatoCost * 10) || left < 10, onclick: () => doSummon('novato', 10) }, `10× · ${g.novatoCost * 10}`))));
  }
  main.append(
    h('section', { class: 'card summon-banner' },
      h('div', { class: 'banner-ribbon' }, 'Banner padrão'),
      h('h2', {}, 'Lendas do Sertão'),
      h('p', { class: 'muted' }, `Garantia de 5★: ${st.gacha.pity5}/${st.gacha.pityMax}. A contagem não zera ao trocar de banner. 10× garante pelo menos um 4★.`),
      h('div', { class: 'summon-actions' },
        h('button', { class: 'btn', disabled: !st.user.free && st.patacas < g.cost, onclick: () => doSummon('padrao', 1) }, `1× · ${g.cost}`),
        h('button', { class: 'btn red', disabled: !st.user.free && st.patacas < g.cost10, onclick: () => doSummon('padrao', 10) }, `10× · ${g.cost10}`))),
    h('section', { class: 'card' },
      h('h3', {}, 'Chances (públicas)'),
      h('table', { class: 'rates' }, [5, 4, 3].map(r => h('tr', {}, h('td', {}, stars(r)), h('td', { class: 'center' }, `${(g.rates[r] * 100).toFixed(0)}%`),
        h('td', { class: 'muted' }, Object.values(S.catalog.heroes).filter(x => x.rarity === r && !x.limited).map(x => x.name).join(', ')))),
        ...Object.entries(g.limited).filter(([, l]) => l.active).map(([k, l]) => h('tr', { class: 'limited-row' }, h('td', {}, stars(5)),
          h('td', { class: 'center' }, `${(l.rate * 100).toLocaleString('pt-BR', { maximumFractionDigits: 4 })}%`),
          h('td', {}, h('b', {}, S.catalog.heroes[k].name), ' · edição limitada, sorteio à parte (não entra no garantido)')))),
      h('p', { class: 'muted' }, 'Patuás, equipamentos e figurinhas nunca saem na invocação: vêm só de jogar.')));
}

export { S, h, api, act, render, toast, go, fmt, heroName, setState };

boot();
