// Contas e sessões.
// - Senhas: PBKDF2-SHA256 com sal aleatório por conta (WebCrypto nativo do Cloudflare).
// - Sessões: token aleatório de 256 bits; no banco fica só o hash. Cookie __Host- (só HTTPS, só este site),
//   HttpOnly (JavaScript não lê) e SameSite=Strict (não vai em pedidos de outros sites).
// - Verificação em 2 etapas (TOTP, app autenticador) para contas ADM.

const ITERATIONS = 100000; // limite máximo do PBKDF2 no Cloudflare Workers
const SESSION_DAYS = 30;
const MAX_SESSIONS = 10; // aparelhos logados ao mesmo tempo por conta
export const COOKIE = '__Host-sid';
// Pausa TEMPORÁRIA da verificação em 2 etapas do ADM, a pedido do dono (sem o celular em 04/12/2026).
// Volta sozinha no fim do prazo. Para voltar antes, ponha 0 aqui e publique.
export const MFA_PAUSED_UNTIL = Date.parse('2026-12-08T03:00:00Z'); // segunda, 08/12, 00h de Brasília
export const MFA_PAUSE_USER = 'cirok4'; // só a conta do dono
export const mfaPaused = (now = Date.now()) => now < MFA_PAUSED_UNTIL;
export const MFA_TTL_MS = 12 * 60 * 60 * 1000; // ADM confirma o código a cada 12 h
const enc = new TextEncoder();

export function toHex(buf) {
  return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
}
function fromHex(hex) {
  return new Uint8Array(hex.match(/.{2}/g).map(h => parseInt(h, 16)));
}
export function randomBytes(n) {
  const a = new Uint8Array(n);
  crypto.getRandomValues(a);
  return a;
}
export function randomHex(bytes) { return toHex(randomBytes(bytes)); }

export async function hashPassword(password, saltHex) {
  const key = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt: fromHex(saltHex), iterations: ITERATIONS }, key, 256);
  return toHex(bits);
}

// Comparação em tempo constante, para não vazar informação pelo tempo de resposta.
export function safeEqual(a, b) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export async function sha256Hex(text) {
  return toHex(await crypto.subtle.digest('SHA-256', enc.encode(text)));
}

// IP vira um apelido (hash) antes de ir para o banco: serve para limitar abuso sem guardar o IP.
export async function ipTag(request) {
  const ip = request.headers.get('CF-Connecting-IP') || 'local';
  return (await sha256Hex(`lendas-ip:${ip}`)).slice(0, 24);
}

// ---------- Senhas ----------
const WEAK = new Set(['12345678', '123456789', '1234567890', '87654321', '11111111', '00000000', 'password', 'password1',
  'senha123', 'senha1234', 'qwerty123', 'qwertyui', 'abcdefgh', 'abc12345', 'iloveyou', 'brasil123', 'flamengo',
  'corinthians', 'palmeiras', 'saopaulo', 'vasco123', 'gremio123', 'internacional', 'admin123', 'administrador',
  'lendas123', 'mudar123', 'teste123', 'q1w2e3r4', '1q2w3e4r', 'asdfghjk', 'zxcvbnm1']);

export function passwordProblem(password, username) {
  if (typeof password !== 'string' || password.length < 8 || password.length > 128) return 'Senha: de 8 a 128 caracteres.';
  const low = password.toLowerCase();
  if (WEAK.has(low)) return 'Essa senha é muito comum. Escolha outra.';
  if (/^(.)\1+$/.test(password)) return 'Senha fraca: não repita o mesmo caractere.';
  if (username && low.includes(username.toLowerCase())) return 'A senha não pode conter seu nome de jogador.';
  return null;
}

// ---------- Sessões ----------
export async function createSession(db, userId) {
  const token = randomHex(32);
  const now = Date.now();
  await db.batch([
    db.prepare('INSERT INTO sessions (token_hash, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)')
      .bind(await sha256Hex(token), userId, now, now + SESSION_DAYS * 86400000),
    // mantém só as sessões mais novas e apaga as vencidas desta conta
    db.prepare(`DELETE FROM sessions WHERE user_id = ? AND (expires_at < ? OR token_hash NOT IN
      (SELECT token_hash FROM sessions WHERE user_id = ? ORDER BY created_at DESC LIMIT ?))`).bind(userId, now, userId, MAX_SESSIONS),
  ]);
  return token;
}

export function sessionCookie(token) {
  const maxAge = token ? SESSION_DAYS * 86400 : 0;
  return `${COOKIE}=${token || ''}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${maxAge}`;
}

export function readCookie(request, name) {
  const raw = request.headers.get('Cookie') || '';
  for (const part of raw.split(';')) {
    const [k, ...v] = part.trim().split('=');
    if (k === name) return v.join('=');
  }
  return null;
}

export function sessionToken(request) {
  const token = readCookie(request, COOKIE);
  return token && /^[0-9a-f]{64}$/.test(token) ? token : null;
}

export async function getSessionUser(db, request) {
  const token = sessionToken(request);
  if (!token) return null;
  const tokenHash = await sha256Hex(token);
  const row = await db.prepare(
    `SELECT u.id, u.username, u.is_admin, u.free_mode, u.totp_secret, s.expires_at, s.mfa_at
     FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ?`
  ).bind(tokenHash).first();
  if (!row || row.expires_at < Date.now()) return null;
  const isAdmin = !!row.is_admin;
  const mfa = isAdmin && ((!!row.totp_secret && row.mfa_at > Date.now() - MFA_TTL_MS) || (mfaPaused() && row.username === MFA_PAUSE_USER));
  return {
    id: row.id, username: row.username, is_admin: isAdmin, tokenHash,
    mfaConfigured: !!row.totp_secret, mfa,
    // modo livre só vale para ADM com a verificação em 2 etapas em dia, conferido aqui no servidor
    free: isAdmin && mfa && !!row.free_mode,
  };
}

// ---------- Limite de tentativas (no banco, atômico) ----------
// Soma 1 e devolve se ainda está dentro do limite. Um único comando: dois pedidos ao mesmo tempo não escapam.
export async function hit(db, key, max, windowMs) {
  const now = Date.now();
  const row = await db.prepare(
    `INSERT INTO rate_limits (key, count, window_start) VALUES (?, 1, ?)
     ON CONFLICT(key) DO UPDATE SET
       count = CASE WHEN ? - window_start > ? THEN 1 ELSE count + 1 END,
       window_start = CASE WHEN ? - window_start > ? THEN ? ELSE window_start END
     RETURNING count`
  ).bind(key, now, now, windowMs, now, windowMs, now).first();
  return row.count <= max;
}

// Só consulta, sem somar (para bloquear antes de tentar a senha).
export async function isBlocked(db, key, max, windowMs) {
  const row = await db.prepare('SELECT count, window_start FROM rate_limits WHERE key = ?').bind(key).first();
  return !!row && Date.now() - row.window_start <= windowMs && row.count >= max;
}

export async function clearLimit(db, key) {
  await db.prepare('DELETE FROM rate_limits WHERE key = ?').bind(key).run();
}

// ---------- TOTP (RFC 6238), compatível com Google Authenticator, Authy, Microsoft Authenticator ----------
const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
export function base32Encode(bytes) {
  let bits = 0, value = 0, out = '';
  for (const b of bytes) {
    value = (value << 8) | b; bits += 8;
    while (bits >= 5) { out += B32[(value >>> (bits - 5)) & 31]; bits -= 5; }
  }
  if (bits > 0) out += B32[(value << (5 - bits)) & 31];
  return out;
}
function base32Decode(str) {
  let bits = 0, value = 0;
  const out = [];
  for (const c of str.replace(/=+$/, '')) {
    const i = B32.indexOf(c);
    if (i < 0) throw new Error('base32');
    value = (value << 5) | i; bits += 5;
    if (bits >= 8) { out.push((value >>> (bits - 8)) & 255); bits -= 8; }
  }
  return new Uint8Array(out);
}

export async function totpAt(secretB32, counter) {
  const key = await crypto.subtle.importKey('raw', base32Decode(secretB32), { name: 'HMAC', hash: 'SHA-1' }, false, ['sign']);
  const msg = new ArrayBuffer(8);
  const view = new DataView(msg);
  view.setUint32(0, Math.floor(counter / 2 ** 32));
  view.setUint32(4, counter >>> 0);
  const mac = new Uint8Array(await crypto.subtle.sign('HMAC', key, msg));
  const off = mac[mac.length - 1] & 15;
  const code = ((mac[off] & 127) << 24 | mac[off + 1] << 16 | mac[off + 2] << 8 | mac[off + 3]) % 1e6;
  return String(code).padStart(6, '0');
}

// Aceita o código atual e os vizinhos (relógio do celular adiantado/atrasado até 60 s).
// Devolve o contador usado, para impedir reaproveitar o mesmo código.
export async function verifyTotp(secretB32, code, lastCounter = 0, now = Date.now()) {
  if (typeof code !== 'string' || !/^\d{6}$/.test(code)) return null;
  const cur = Math.floor(now / 30000);
  for (const c of [cur - 2, cur - 1, cur, cur + 1, cur + 2]) {
    if (c <= lastCounter) continue;
    if (safeEqual(await totpAt(secretB32, c), code)) return c;
  }
  return null;
}
