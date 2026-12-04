// Rotina do jogador: missões diárias, metas semanais e presente de login.
// O dia vira à meia-noite de Brasília (UTC-3, sem horário de verão). A semana vira na segunda-feira.
// Tudo é contado e pago no servidor; o cliente só mostra.
const BRT_MS = 3 * 3600 * 1000;
export const dayKey = now => new Date(now - BRT_MS).toISOString().slice(0, 10);
export const weekKey = now => Math.floor((Math.floor((now - BRT_MS) / 86400000) + 3) / 7); // 1970-01-01 foi quinta
export function nextResets(now) {
  const local = now - BRT_MS;
  const day = Math.floor(local / 86400000);
  const nextDay = (day + 1) * 86400000 + BRT_MS;
  const nextWeek = ((weekKey(now) + 1) * 7 - 3) * 86400000 + BRT_MS;
  return { day: nextDay, week: nextWeek };
}

// Recompensas: patacas, fitas, minerio, protecao e goldH (horas de ouro do idle no estágio de farm).
export const DAILY = [
  { id: 'claim', name: 'Coletar o idle 2 vezes', goal: 2, reward: { patacas: 10, goldH: 1 } },
  { id: 'fight', name: 'Vencer 5 lutas na campanha (pode repetir estágios)', goal: 5, reward: { patacas: 10, goldH: 1 } },
  { id: 'dungeon', name: 'Vencer 3 lutas em masmorras', goal: 3, reward: { patacas: 10, fitas: 5 } },
  { id: 'forge', name: 'Melhorar patuás ou refinar equipamentos 2 vezes', goal: 2, reward: { patacas: 10, minerio: 5 } },
  { id: 'summon', name: 'Invocar 1 vez', goal: 1, reward: { patacas: 10 } },
];
export const DAILY_ALL = { id: 'all', name: 'Completar todas as missões do dia', reward: { patacas: 50, fitas: 10 } };
export const WEEKLY = [
  { id: 'fight', name: 'Vencer 50 lutas na campanha', goal: 50, reward: { patacas: 60, goldH: 3 } },
  { id: 'dungeon', name: 'Vencer 30 lutas em masmorras', goal: 30, reward: { patacas: 60, fitas: 20 } },
  { id: 'claim', name: 'Coletar o idle 10 vezes', goal: 10, reward: { patacas: 40 } },
  { id: 'grow', name: 'Evoluir ou despertar um herói', goal: 1, reward: { patacas: 40, fitas: 20 } },
  { id: 'daily', name: 'Completar todas as missões do dia em 5 dias', goal: 5, reward: { patacas: 100, protecao: 1 } },
];
// Presente de login: um por dia, ciclo de 7 (não precisa ser seguido).
export const LOGIN = [
  { goldH: 2 }, { fitas: 10 }, { patacas: 30 }, { minerio: 20 }, { fitas: 20 }, { protecao: 1 }, { patacas: 150 },
];

// Garante que a rotina é do dia e da semana atuais (zera o que venceu).
export function freshRoutine(raw, now) {
  const r = { d: {}, dc: [], dAll: false, w: {}, wc: [], login: { last: null, n: 0 }, ...raw };
  const day = dayKey(now), week = weekKey(now);
  if (r.day !== day) Object.assign(r, { day, d: {}, dc: [], dAll: false });
  if (r.week !== week) Object.assign(r, { week, w: {}, wc: [] });
  return r;
}

// Conta um evento (lutas vencidas, coletas…) nas missões do dia e da semana.
export function track(p, event, n = 1, now = Date.now()) {
  if (!(n > 0)) return;
  const r = p.routine = freshRoutine(p.routine, now);
  r.d[event] = (r.d[event] || 0) + n;
  r.w[event] = (r.w[event] || 0) + n;
}

export function rewardValue(reward, goldPerMin) {
  const out = {};
  for (const [k, v] of Object.entries(reward)) {
    if (k === 'goldH') out.gold = (out.gold || 0) + Math.round(goldPerMin * 60 * v);
    else out[k] = (out[k] || 0) + v;
  }
  return out;
}

// O que o cliente vê (sem nada que permita reivindicar sozinho).
export function routineView(p, now, goldPerMin) {
  const r = freshRoutine(p.routine, now);
  const rv = rw => rewardValue(rw, goldPerMin);
  const dailyDone = DAILY.every(m => (r.d[m.id] || 0) >= m.goal);
  return {
    resets: nextResets(now),
    daily: DAILY.map(m => ({ id: m.id, name: m.name, goal: m.goal, have: Math.min(m.goal, r.d[m.id] || 0), reward: rv(m.reward), claimed: r.dc.includes(m.id) })),
    dailyAll: { name: DAILY_ALL.name, reward: rv(DAILY_ALL.reward), ready: dailyDone, claimed: r.dAll },
    weekly: WEEKLY.map(m => ({ id: m.id, name: m.name, goal: m.goal, have: Math.min(m.goal, r.w[m.id] || 0), reward: rv(m.reward), claimed: r.wc.includes(m.id) })),
    login: { available: r.login.last !== dayKey(now), next: r.login.n % LOGIN.length + 1, rewards: LOGIN.map(rv) },
  };
}

// Reivindica uma recompensa; devolve o que foi pago. Lança Error com mensagem amigável se não puder.
export function claimRoutine(p, kind, id, now, goldPerMin) {
  const r = p.routine = freshRoutine(p.routine, now);
  let reward;
  if (kind === 'daily') {
    const m = DAILY.find(x => x.id === id);
    if (!m) throw new Error('Missão inválida.');
    if (r.dc.includes(id)) throw new Error('Recompensa já recebida.');
    if ((r.d[id] || 0) < m.goal) throw new Error('Missão ainda não concluída.');
    r.dc.push(id); reward = m.reward;
  } else if (kind === 'dailyAll') {
    if (r.dAll) throw new Error('Recompensa já recebida.');
    if (!DAILY.every(m => (r.d[m.id] || 0) >= m.goal)) throw new Error('Complete todas as missões do dia primeiro.');
    r.dAll = true; reward = DAILY_ALL.reward;
    r.w.daily = (r.w.daily || 0) + 1;
  } else if (kind === 'weekly') {
    const m = WEEKLY.find(x => x.id === id);
    if (!m) throw new Error('Meta inválida.');
    if (r.wc.includes(id)) throw new Error('Recompensa já recebida.');
    if ((r.w[id] || 0) < m.goal) throw new Error('Meta ainda não concluída.');
    r.wc.push(id); reward = m.reward;
  } else if (kind === 'login') {
    const day = dayKey(now);
    if (r.login.last === day) throw new Error('O presente de hoje já foi recebido. Volte amanhã!');
    reward = LOGIN[r.login.n % LOGIN.length];
    r.login = { last: day, n: r.login.n + 1 };
  } else throw new Error('Pedido inválido.');
  const paid = rewardValue(reward, goldPerMin);
  for (const [k, v] of Object.entries(paid)) p[k] += v;
  return paid;
}
