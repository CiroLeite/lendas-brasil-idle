// Cliente do jogo: só mostra o que o servidor manda e envia pedidos.
// Nenhuma regra de jogo (chance, dano, recompensa) é decidida aqui.
import { heroSvg, enemySvg, ICONS } from './art.js';

const S = { catalog: null, state: null, fetchedAt: 0, tab: 'base', selStage: null, stageInfo: null,
  partyEdit: null, summon: null, busy: false };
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
const elTag = el => h('span', { class: `el-tag el-${el}` }, S.catalog.elements[el].name);
const bar = (pct, cls = '') => h('div', { class: `bar ${cls}` }, h('span', { width: `${Math.max(0, Math.min(100, pct))}%` }));
const token = (cls, el, rarity, size) => h('span', { class: 'token', html: heroSvg(cls, el, rarity, size) });

let toastTimer;
function toast(msg) {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), 2600);
}

async function api(method, path, body) {
  const res = await fetch(path, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : {},
    body: body ? JSON.stringify(body) : undefined,
    credentials: 'same-origin',
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || 'Falha de conexão.');
    err.status = res.status;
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
    toast(e.message);
  } finally { S.busy = false; }
}

function setState(st) { S.state = st; S.fetchedAt = Date.now(); }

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
      h('span', { class: 'token', html: heroSvg('capoeirista', 'lua', 5, 96) }),
      h('h1', {}, 'Lendas do Brasil'),
      h('p', {}, 'Capítulo I — O Sertão')),
    form));
  user.focus();
}

// ---------- casca do jogo ----------
function render() {
  const st = S.state;
  const tabs = [['base', 'Base'], ['campanha', 'Campanha'], ['herois', 'Heróis'], ['invocar', 'Invocar']];
  const main = h('main');
  ({ base: viewBase, campanha: viewCampanha, herois: viewHerois, invocar: viewInvocar })[S.tab](main);
  app.replaceChildren(
    h('header', { class: 'topbar' },
      h('div', { class: 'brand' }, 'Lendas do Brasil', h('small', {}, st.user.name)),
      h('span', { class: 'coin gold', title: 'Ouro' }, h('i'), fmt(st.gold)),
      h('span', { class: 'coin pataca', title: 'Patacas' }, h('i'), fmt(st.patacas))),
    main,
    h('nav', { class: 'tabs' }, h('div', { class: 'inner' }, tabs.map(([k, label]) =>
      h('button', { class: S.tab === k ? 'on' : '', onclick: () => { S.tab = k; S.partyEdit = null; render(); window.scrollTo(0, 0); } },
        h('span', { html: ICONS[k] }), label)))),
  );
}

// ---------- Base ----------
let idleTick;
function idleEstimate() {
  const st = S.state;
  const elapsed = Math.min(st.idle.elapsed + (Date.now() - S.fetchedAt), st.idle.capMs);
  const minutes = st.stageMax ? Math.floor(elapsed / 60000) : 0;
  return { elapsed, minutes, gold: minutes * st.idle.rate.gold, xp: minutes * st.idle.rate.xp };
}

function viewBase(main) {
  const st = S.state;
  const partyHeroes = st.party.map(k => st.heroes.find(x => x.key === k));
  const goldEl = h('b'), xpEl = h('b'), timeEl = h('span', { class: 'muted' });
  const idleBar = bar(0, 'idle');
  const claimBtn = h('button', { class: 'btn red block', onclick: () => act(async () => {
    const r = await api('POST', '/api/claim');
    setState(r.state);
    let msg = `+${fmt(r.claimed.gold)} ouro, +${fmt(r.claimed.xp)} XP`;
    if (r.levelUps.length) msg += ` · ${r.levelUps.length} herói(s) subiram de nível!`;
    toast(msg);
    render();
  }) }, 'Coletar');

  function tick() {
    const e = idleEstimate();
    goldEl.textContent = fmt(e.gold);
    xpEl.textContent = fmt(e.xp);
    const hrs = Math.floor(e.elapsed / 3600000), mins = Math.floor((e.elapsed % 3600000) / 60000);
    timeEl.textContent = e.elapsed >= st.idle.capMs ? 'Limite de 12 h atingido — colete!' : `${hrs} h ${mins} min acumulados de 12 h`;
    idleBar.firstChild.style.width = `${(e.elapsed / st.idle.capMs) * 100}%`;
    claimBtn.disabled = e.minutes < 1;
  }
  clearInterval(idleTick);
  idleTick = setInterval(() => { if (document.body.contains(goldEl)) tick(); else clearInterval(idleTick); }, 1000);

  main.append(
    h('section', { class: 'card' },
      h('div', { class: 'row spread' }, h('h2', {}, 'Sua party'), h('span', { class: 'muted' }, `Poder ${fmt(st.power)}`)),
      h('div', { class: 'party' }, [0, 1, 2, 3].map(i => {
        const hero = partyHeroes[i];
        if (!hero) return h('div', { class: 'slot' }, h('div', { class: 'slot empty' }, '+'));
        return h('div', { class: 'slot' }, token(hero.cls, hero.el, hero.rarity, 64),
          h('div', { class: 'lv' }, `Nv ${hero.level}`), h('div', {}, hero.short));
      })),
      h('button', { class: 'btn ghost small', onclick: () => { S.tab = 'herois'; S.partyEdit = [...st.party]; render(); } }, 'Trocar party')),
    h('section', { class: 'card' },
      h('div', { class: 'banner-ribbon' }, st.stageMax ? `Farmando no estágio ${Math.min(st.farmStage, st.stageMax)}` : 'Party parada'),
      st.stageMax
        ? h('p', { class: 'muted' }, `A party luta sozinha, mesmo com o jogo fechado: ${fmt(st.idle.rate.gold)} ouro e ${fmt(st.idle.rate.xp)} XP por minuto.`)
        : h('p', {}, 'Vença o estágio 1 na Campanha para a party começar a farmar sozinha.'),
      h('div', { class: 'idle-box' }, h('div', {}, h('span', { class: 'muted' }, 'Ouro'), goldEl), h('div', {}, h('span', { class: 'muted' }, 'XP p/ cada herói'), xpEl)),
      idleBar, h('p', {}, timeEl), claimBtn),
    st.stageMax < st.maxStage ? h('section', { class: 'card row' },
      h('div', { class: 'grow' }, h('h3', {}, `Próximo: estágio ${st.stageMax + 1}`), h('span', { class: 'muted' }, 'Avançar libera ganhos maiores.')),
      h('button', { class: 'btn', onclick: () => openStage(st.stageMax + 1) }, 'Ir')) : null,
    h('p', { class: 'center' }, h('button', { class: 'switch-link', onclick: () => act(async () => { await api('POST', '/api/logout'); renderLogin(); }) }, 'Sair da conta')),
  );
  tick();
}

// ---------- Campanha ----------
function openStage(n) {
  S.tab = 'campanha';
  S.selStage = n;
  S.stageInfo = null;
  render();
  act(async () => { S.stageInfo = await api('GET', `/api/stage?n=${n}`); if (S.tab === 'campanha' && S.selStage === n) render(); });
}

function viewCampanha(main) {
  const st = S.state;
  for (const m of S.catalog.maps) {
    main.append(h('section', { class: 'card' },
      h('h2', {}, m.name),
      h('div', { class: 'stage-grid' }, Array.from({ length: m.to - m.from + 1 }, (_, i) => {
        const n = m.from + i;
        const cls = ['stage', n % 10 === 0 && 'boss', n <= st.stageMax && 'done', n === st.stageMax + 1 && 'next',
          n > st.stageMax + 1 && 'lock', n === st.farmStage && st.stageMax && 'farm', n === S.selStage && 'sel'].filter(Boolean).join(' ');
        return h('button', { class: cls, disabled: n > st.stageMax + 1, onclick: () => openStage(n), 'aria-label': `Estágio ${n}` }, n);
      })),
      S.selStage >= m.from && S.selStage <= m.to ? stagePanel() : null));
  }
}

function stagePanel() {
  const st = S.state;
  const n = S.selStage;
  const info = S.stageInfo;
  const canFarm = n <= st.stageMax;
  return h('div', { class: 'card' },
    h('div', { class: 'row spread' }, h('h3', {}, `${info?.boss ? 'Chefe · ' : ''}Estágio ${n}`), info ? h('span', { class: 'muted' }, `${fmt(info.rate.gold)} ouro/min`) : null),
    info ? h('div', { class: 'enemy-list' }, info.enemies.map(e =>
      h('div', { class: 'e' }, h('span', { class: 'token', html: enemySvg(e.el, e.boss, 30) }), e.name, ' ', elTag(e.el)))) : h('p', { class: 'muted' }, 'Carregando…'),
    info && n > st.stageMax ? h('p', { class: 'muted' }, `Primeira vitória: ${fmt(info.firstClear.gold)} ouro e ${info.firstClear.patacas} patacas.`) : null,
    h('div', { class: 'row' },
      h('button', { class: 'btn red grow', onclick: () => fight(n) }, 'Lutar'),
      canFarm ? h('button', { class: 'btn ghost grow', disabled: st.farmStage === n, onclick: () => act(async () => {
        const r = await api('POST', '/api/farm', { stage: n });
        setState(r.state); toast(`A party agora farma no estágio ${n}.`); render();
      }) }, st.farmStage === n ? 'Farmando aqui' : 'Farmar aqui') : null));
}

function fight(n) {
  act(async () => {
    const r = await api('POST', '/api/fight', { stage: n });
    await playBattle(r, n);
    setState(r.state);
    if (r.win && r.rewards.firstClear && n < r.state.maxStage) S.selStage = n + 1, S.stageInfo = null;
    render();
    if (S.selStage && !S.stageInfo) S.stageInfo = await api('GET', `/api/stage?n=${S.selStage}`), render();
  });
}

// ---------- Batalha (só animação do resultado que veio do servidor) ----------
function playBattle(r, n) {
  return new Promise(resolve => {
    const nodes = {};
    let speed = 1, skip = false;
    const mk = u => {
      const hp = bar(100), g = bar(0, 'g');
      const el = h('div', { class: `bu ${u.side}` },
        h('span', { class: 'token', html: u.side === 'ally' ? heroSvg(u.cls, u.el, S.catalog.heroes[u.key]?.rarity || 3, 58) : enemySvg(u.el, u.boss, 58) }),
        h('div', { class: 'nm' }, u.name), hp, u.side === 'ally' ? g : null);
      nodes[u.id] = { el, hp, g, max: u.maxHp };
      return el;
    };
    const caption = h('div', { class: 'caption' }, `Estágio ${n}`);
    const allies = r.units.filter(u => u.side === 'ally').map(mk);
    const enemies = r.units.filter(u => u.side === 'enemy').map(mk);
    const speedBtn = h('button', { class: 'btn ghost small', onclick: () => { speed = speed === 1 ? 2.5 : 1; speedBtn.textContent = speed === 1 ? 'Velocidade 1×' : 'Velocidade 2,5×'; } }, 'Velocidade 1×');
    const skipBtn = h('button', { class: 'btn small', onclick: () => { skip = true; } }, 'Pular');
    const root = h('div', { class: 'battle' },
      h('div', { class: 'arena' }, h('div', { class: 'side' }, enemies), caption, h('div', { class: 'side' }, allies)),
      h('div', { class: 'controls' }, speedBtn, skipBtn));
    document.body.append(root);

    const setHp = (id, hp) => { const nd = nodes[id]; nd.hp.firstChild.style.width = `${(hp / nd.max) * 100}%`; if (hp <= 0) nd.el.classList.add('dead'); };
    const float = (id, text, cls) => {
      const f = h('div', { class: `float ${cls}` }, text);
      nodes[id].el.append(f);
      setTimeout(() => f.remove(), 900);
    };
    const wait = ms => new Promise(res => setTimeout(res, skip ? 0 : ms / speed));

    (async () => {
      for (const ev of r.log) {
        const actor = nodes[ev.a];
        if (!skip) {
          actor.el.classList.add('act');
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
        actor.el.classList.remove('act');
      }
      caption.textContent = '';
      const rw = r.rewards;
      root.append(h('div', { class: 'result' }, h('div', { class: 'card' },
        h('h2', {}, r.win ? 'Vitória!' : 'Derrota'),
        r.win
          ? h('p', {}, rw.firstClear ? `Primeira vitória! +${fmt(rw.gold)} ouro e +${rw.patacas} patacas.` : `+${fmt(rw.gold)} ouro.`)
          : h('p', {}, 'A party precisa ficar mais forte. Deixe ela farmando, colete o XP e tente de novo.'),
        h('button', { class: 'btn red block', onclick: () => { root.remove(); resolve(); } }, 'Continuar'))));
    })();
  });
}

// ---------- Heróis ----------
function viewHerois(main) {
  const st = S.state;
  const editing = S.partyEdit;
  const owned = new Set(st.heroes.map(x => x.key));
  if (editing) {
    main.append(h('section', { class: 'card' },
      h('h2', {}, 'Montar party'),
      h('p', { class: 'muted' }, `Toque nos heróis para escolher até 4 (${editing.length}/4). A ordem importa pouco por enquanto; o Vaqueiro sempre puxa os ataques.`),
      h('div', { class: 'row' },
        h('button', { class: 'btn ghost grow', onclick: () => { S.partyEdit = null; render(); } }, 'Cancelar'),
        h('button', { class: 'btn red grow', disabled: !editing.length, onclick: () => act(async () => {
          const r = await api('POST', '/api/party', { party: editing });
          setState(r.state); S.partyEdit = null; toast('Party salva!'); render();
        }) }, 'Salvar'))));
  } else {
    main.append(h('div', { class: 'row spread' }, h('h2', { class: 'title' }, `Coleção ${owned.size}/${Object.keys(S.catalog.heroes).length}`),
      h('button', { class: 'btn small', onclick: () => { S.partyEdit = [...st.party]; render(); } }, 'Montar party')));
  }
  const list = h('div', { class: 'hero-list' });
  for (const hero of st.heroes) {
    const inParty = (editing || st.party).includes(hero.key);
    const cls = S.catalog.classes[hero.cls];
    list.append(h('article', { class: `card hero-card ${inParty ? 'in-party' : ''}`, onclick: () => {
      if (!editing) { S.partyEdit = [...st.party]; }
      const e = S.partyEdit;
      const i = e.indexOf(hero.key);
      if (i >= 0) e.splice(i, 1);
      else if (e.length < 4) e.push(hero.key);
      else toast('A party já tem 4 heróis.');
      render();
    } },
      inParty ? h('span', { class: 'pill' }, 'Na party') : null,
      token(hero.cls, hero.el, hero.rarity, 72),
      h('div', { class: 'info' },
        h('div', { class: 'name' }, hero.name),
        h('div', { class: 'row' }, stars(hero.rarity), elTag(hero.el), h('span', { class: 'muted' }, `${hero.clsName} · ${hero.role}`)),
        h('div', { class: 'row muted' }, h('span', {}, `Nv ${hero.level}/${hero.maxLevel}`), h('div', { class: 'grow' }, bar(hero.level >= hero.maxLevel ? 100 : (hero.xp / hero.xpNext) * 100, 'xp')),
          hero.dupes ? h('span', {}, `+${hero.dupes} cópia${hero.dupes > 1 ? 's' : ''}`) : null),
        h('div', { class: 'stats' }, ['hp', 'atk', 'def', 'spd'].map(k => h('span', { class: 'muted' }, ({ hp: 'Vida', atk: 'Ataque', def: 'Defesa', spd: 'Veloc.' })[k], h('b', {}, fmt(hero.stats[k]))))),
        h('div', { class: 'muted' }, `Habilidade: ${cls.skill.name} — ${cls.skill.desc}`))));
  }
  for (const [key, d] of Object.entries(S.catalog.heroes)) {
    if (owned.has(key)) continue;
    list.append(h('article', { class: 'card hero-card locked' }, token(d.cls, d.el, d.rarity, 72),
      h('div', { class: 'info' }, h('div', { class: 'name' }, d.name), h('div', { class: 'row' }, stars(d.rarity), elTag(d.el)),
        h('div', { class: 'muted' }, 'Ainda não encontrado. Aparece na Invocação.'))));
  }
  main.append(list);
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
        const el = h('div', { class: `r r${x.rarity}` }, token(d.cls, d.el, d.rarity, 54), h('div', {}, d.short), stars(x.rarity),
          x.isNew ? h('div', { class: 'new' }, 'NOVO') : null);
        el.style.animationDelay = `${i * 90}ms`;
        return el;
      })),
      h('button', { class: 'btn block', onclick: () => { S.summon = null; render(); } }, 'OK')));
  }
  if (st.gacha.novatoOpen) {
    const left = st.gacha.novatoLimit - st.gacha.novatoPulls;
    main.append(h('section', { class: 'card summon-banner' },
      h('div', { class: 'banner-ribbon' }, 'Banner de novato'),
      h('h2', {}, 'Chegada no Sertão'),
      h('p', { class: 'muted' }, `Metade do preço. 5★ garantido até a ${g.novatoLimit}ª invocação — faltam ${left}. Acaba quando sair um 5★.`),
      h('div', { class: 'summon-actions' },
        h('button', { class: 'btn', disabled: st.patacas < g.novatoCost, onclick: () => doSummon('novato', 1) }, `1× · ${g.novatoCost}`),
        h('button', { class: 'btn red', disabled: st.patacas < g.novatoCost * 10 || left < 10, onclick: () => doSummon('novato', 10) }, `10× · ${g.novatoCost * 10}`))));
  }
  main.append(
    h('section', { class: 'card summon-banner' },
      h('div', { class: 'banner-ribbon' }, 'Banner padrão'),
      h('h2', {}, 'Lendas do Sertão'),
      h('p', { class: 'muted' }, `Garantia de 5★: ${st.gacha.pity5}/${st.gacha.pityMax}. A contagem não zera ao trocar de banner. 10× garante pelo menos um 4★.`),
      h('div', { class: 'summon-actions' },
        h('button', { class: 'btn', disabled: st.patacas < g.cost, onclick: () => doSummon('padrao', 1) }, `1× · ${g.cost}`),
        h('button', { class: 'btn red', disabled: st.patacas < g.cost10, onclick: () => doSummon('padrao', 10) }, `10× · ${g.cost10}`))),
    h('section', { class: 'card' },
      h('h3', {}, 'Chances (públicas)'),
      h('table', { class: 'rates' }, [5, 4, 3].map(r => h('tr', {}, h('td', {}, stars(r)), h('td', { class: 'center' }, `${(g.rates[r] * 100).toFixed(0)}%`),
        h('td', { class: 'muted' }, Object.values(S.catalog.heroes).filter(x => x.rarity === r).map(x => x.name).join(', '))))),
      h('p', { class: 'muted' }, 'Cópias repetidas viram fragmentos para subir habilidades (em breve). Patacas também vêm de vencer estágios pela primeira vez.')));
}

boot();
