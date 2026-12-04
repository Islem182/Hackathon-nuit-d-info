/**
 * Ocean Watch — accounts, sessions and the AI human check.
 *
 * Sign up / sign in never complete on their own: each one opens a "challenge", a real
 * BYTE / DETECTIVE interrogation (server/verification, reused unchanged from the
 * BYTE_DETECTIVE module). Only when that interrogation ends with a human verdict does the
 * server create the account (sign up) and open a session (both), set as an HttpOnly cookie.
 *
 * The interrogation is bound to the challenge on the server: the browser never chooses
 * which investigation counts, and the raw investigation API is not exposed.
 *
 * Routes (also under /api):
 *   POST /auth/signup                { name, email, password, language }  -> 201 { challenge, session }
 *   POST /auth/signin                { email, password, language }        -> 200 { challenge, session }
 *   GET  /auth/challenge/:id                                              -> { challenge, session }
 *   POST /auth/challenge/:id/answer  { answer }  -> { session } while questioning,
 *                                                   then { session, result } (200 passed / 403 failed)
 *   POST /auth/challenge/:id/cancel
 *   GET  /auth/me                    -> { user } or 401
 *   POST /auth/signout
 *   GET  /verification/health        -> which AI engine is active
 *
 * Settings (optional): VERIFICATION_MAX_SCORE (default 63), TRUST_PROXY=1 behind a proxy (Render).
 */
import crypto from 'node:crypto';
import { promisify } from 'node:util';
import { createInvestigation, getInvestigation, submitVisitorAnswer } from './verification/conversationService.js';
import { getAiModeLabel } from './verification/aiService.js';

const scrypt = promisify(crypto.scrypt);

const COOKIE = 'ow_session';
const SESSION_TTL = 7 * 24 * 3600e3; // 7 days
const CHALLENGE_TTL = 30 * 60e3; // time allowed to finish the interrogation
const MAX_CHALLENGES = 2000;
const SCRYPT = { N: 16384, r: 8, p: 1, keylen: 64 };
const TRUST_PROXY = /^(1|true|yes)$/i.test(process.env.TRUST_PROXY || '');

const intEnv = (v, def, min, max) => {
  const n = Number.parseInt(v, 10);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : def;
};
// Detective BYTE scores 0 (human) … 100 (AI). Its own classes: ≤36 "likely human",
// 37–63 "mixed", ≥64 "likely AI". By default only a "likely AI" verdict is refused.
export const VERIFICATION_MAX_SCORE = intEnv(process.env.VERIFICATION_MAX_SCORE, 63, 0, 100);

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/* ---------- small helpers ---------- */

function httpError(status, message, extra) {
  return Object.assign(new Error(message), { status, ...extra });
}

const sha256 = (s) => crypto.createHash('sha256').update(s).digest('hex');
const randomToken = (bytes = 32) => crypto.randomBytes(bytes).toString('base64url');

async function hashPassword(password) {
  const salt = crypto.randomBytes(16);
  const key = await scrypt(password, salt, SCRYPT.keylen, { N: SCRYPT.N, r: SCRYPT.r, p: SCRYPT.p });
  return `scrypt$${SCRYPT.N}$${SCRYPT.r}$${SCRYPT.p}$${salt.toString('base64')}$${key.toString('base64')}`;
}

async function verifyPassword(password, stored) {
  const [algo, N, r, p, saltB64, keyB64] = String(stored || '').split('$');
  if (algo !== 'scrypt' || !saltB64 || !keyB64) return false;
  const expected = Buffer.from(keyB64, 'base64');
  const key = await scrypt(password, Buffer.from(saltB64, 'base64'), expected.length, { N: Number(N), r: Number(r), p: Number(p) });
  return key.length === expected.length && crypto.timingSafeEqual(key, expected);
}

// compared against when the email is unknown, so both cases take the same time
const DUMMY_HASH = await hashPassword(randomToken());

function parseCookies(req) {
  const out = {};
  for (const part of (req.headers.cookie || '').split(';')) {
    const i = part.indexOf('=');
    if (i > 0) {
      try { out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim()); } catch { /* ignore malformed */ }
    }
  }
  return out;
}

const isSecure = (req) => Boolean(req.socket.encrypted) || (TRUST_PROXY && /^https/i.test(String(req.headers['x-forwarded-proto'] || '')));

function setSessionCookie(req, res, token, maxAgeMs) {
  res.setHeader('Set-Cookie',
    `${COOKIE}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${Math.floor(maxAgeMs / 1000)}${isSecure(req) ? '; Secure' : ''}`);
}

function clientIp(req) {
  if (TRUST_PROXY) {
    const fwd = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
    if (fwd) return fwd;
  }
  return req.socket.remoteAddress || 'unknown';
}

const publicUser = (u) => ({ id: u.id, name: u.name, email: u.email, createdAt: u.createdAt });

function validateCredentials({ name, email, password }, { signup }) {
  const fields = {};
  const cleanEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
  if (!cleanEmail) fields.email = 'Enter your email address.';
  else if (cleanEmail.length > 254 || !EMAIL_RE.test(cleanEmail)) fields.email = 'Enter a valid email address.';

  const pwd = typeof password === 'string' ? password : '';
  if (!pwd) fields.password = 'Enter your password.';
  else if (signup) {
    if (pwd.length < 8) fields.password = 'Use at least 8 characters.';
    else if (pwd.length > 128) fields.password = 'Use at most 128 characters.';
    else if (!/[a-z]/i.test(pwd) || !/\d/.test(pwd)) fields.password = 'Use at least one letter and one number.';
    else if (pwd.toLowerCase() === cleanEmail) fields.password = 'Your password must differ from your email.';
  } else if (pwd.length > 128) fields.password = 'Invalid password.';

  let cleanName = '';
  if (signup) {
    cleanName = typeof name === 'string' ? name.trim().replace(/\s+/g, ' ') : '';
    if (cleanName.length < 2) fields.name = 'Enter your name (at least 2 characters).';
    else if (cleanName.length > 60) fields.name = 'Use at most 60 characters.';
  }

  if (Object.keys(fields).length) throw httpError(422, 'Please fix the highlighted fields.', { fields });
  return { name: cleanName, email: cleanEmail, password: pwd };
}

/* ---------- factory: uses the server's JSON storage and HTTP helpers ---------- */

export function createAuth({ load, save, send, readBody }) {
  const challenges = new Map();
  const buckets = new Map();

  /** Fixed-window rate limit. Returns seconds to wait when over the limit, else 0. */
  function hit(key, max, windowMs) {
    const now = Date.now();
    let b = buckets.get(key);
    if (!b || now > b.reset) { b = { count: 0, reset: now + windowMs }; buckets.set(key, b); }
    b.count += 1;
    return b.count > max ? Math.ceil((b.reset - now) / 1000) : 0;
  }
  function peek(key, max) {
    const b = buckets.get(key);
    return b && Date.now() <= b.reset && b.count >= max ? Math.ceil((b.reset - Date.now()) / 1000) : 0;
  }
  const tooMany = (wait, what = 'attempts') =>
    httpError(429, `Too many ${what}. Try again in ${Math.max(1, Math.ceil(wait / 60))} min.`, { retryAfter: wait });

  // housekeeping: expired challenges and rate-limit windows
  setInterval(() => {
    const now = Date.now();
    for (const [k, c] of challenges) if (c.expiresAt < now) challenges.delete(k);
    for (const [k, b] of buckets) if (b.reset < now) buckets.delete(k);
  }, 60e3).unref();

  /* ----- sessions ----- */

  async function createSession(userId) {
    const list = await load('auth-sessions');
    const now = Date.now();
    for (let i = list.length - 1; i >= 0; i--) if (Date.parse(list[i].expiresAt) < now) list.splice(i, 1);
    const token = randomToken();
    list.push({ tokenHash: sha256(token), userId, createdAt: new Date(now).toISOString(), expiresAt: new Date(now + SESSION_TTL).toISOString() });
    await save('auth-sessions');
    return token;
  }

  async function currentUser(req) {
    const token = parseCookies(req)[COOKIE];
    if (!token) return null;
    const hash = sha256(token);
    const sess = (await load('auth-sessions')).find((s) => s.tokenHash === hash);
    if (!sess || Date.parse(sess.expiresAt) < Date.now()) return null;
    return (await load('users')).find((u) => u.id === sess.userId) || null;
  }

  async function endSession(req) {
    const token = parseCookies(req)[COOKIE];
    if (!token) return;
    const list = await load('auth-sessions');
    const i = list.findIndex((s) => s.tokenHash === sha256(token));
    if (i >= 0) { list.splice(i, 1); await save('auth-sessions'); }
  }

  /* ----- challenges (pending sign up / sign in waiting for the human check) ----- */

  async function openChallenge(data, language) {
    if (challenges.size >= MAX_CHALLENGES) challenges.delete(challenges.keys().next().value);
    const investigation = await createInvestigation(language === 'fr' ? 'fr' : 'en');
    const id = randomToken(24);
    const challenge = { ...data, id, investigationId: investigation.id, expiresAt: Date.now() + CHALLENGE_TTL, busy: false };
    challenges.set(id, challenge);
    return { challenge: publicChallenge(challenge), session: investigation };
  }

  const publicChallenge = (c) => ({ id: c.id, kind: c.kind, expiresAt: new Date(c.expiresAt).toISOString(), maxScore: VERIFICATION_MAX_SCORE });

  function getChallenge(id) {
    const c = challenges.get(id);
    if (!c) return null;
    if (c.expiresAt < Date.now()) { challenges.delete(id); return null; }
    return c;
  }
  const expired = () => httpError(410, 'This verification has expired. Please fill in the form again.');

  async function requireJson(req) {
    if (!String(req.headers['content-type'] || '').toLowerCase().includes('application/json')) {
      throw httpError(415, 'Expected a JSON request.');
    }
    const body = await readBody(req);
    if (!body || typeof body !== 'object' || Array.isArray(body)) throw httpError(400, 'Expected a JSON object.');
    return body;
  }

  /* ----- route handlers ----- */

  async function signup(req, res) {
    const ip = clientIp(req);
    const wait = peek(`vfail:${ip}`, 5) || hit(`start:${ip}`, 20, 15 * 60e3);
    if (wait) throw tooMany(wait);
    const body = await requireJson(req);
    const { name, email, password } = validateCredentials(body, { signup: true });
    if ((await load('users')).some((u) => u.email === email)) {
      throw httpError(409, 'An account with this email already exists. Sign in instead.', { fields: { email: 'This email is already registered.' } });
    }
    const passwordHash = await hashPassword(password);
    const out = await openChallenge({ kind: 'signup', name, email, passwordHash, ip }, body.language);
    send(res, 201, out);
  }

  async function signin(req, res) {
    const ip = clientIp(req);
    const wait = peek(`vfail:${ip}`, 5) || hit(`start:${ip}`, 20, 15 * 60e3);
    if (wait) throw tooMany(wait);
    const body = await requireJson(req);
    const { email, password } = validateCredentials(body, { signup: false });
    const lock = peek(`badpw:${email}:${ip}`, 8);
    if (lock) throw tooMany(lock, 'failed sign-in attempts');
    const user = (await load('users')).find((u) => u.email === email);
    const ok = await verifyPassword(password, user ? user.passwordHash : DUMMY_HASH);
    if (!user || !ok) {
      hit(`badpw:${email}:${ip}`, 8, 15 * 60e3);
      throw httpError(401, 'Incorrect email or password.');
    }
    const out = await openChallenge({ kind: 'signin', userId: user.id, ip }, body.language);
    send(res, 200, out);
  }

  async function answer(req, res, id) {
    const c = getChallenge(id);
    if (!c) throw expired();
    const body = await requireJson(req);
    if (c.busy) throw httpError(409, 'Your previous answer is still being analysed.');
    c.busy = true;
    let session;
    try {
      session = await submitVisitorAnswer(c.investigationId, body.answer);
    } catch (err) {
      throw httpError(err.statusCode || err.status || 500, err.message);
    } finally {
      c.busy = false;
    }
    if (session.status !== 'completed' || !session.verdict) return send(res, 200, { session });

    // interrogation finished: decide
    challenges.delete(id);
    const v = session.verdict;
    const passed = Number.isFinite(v.score) && v.score <= VERIFICATION_MAX_SCORE;
    const result = { passed, score: v.score, verdictCode: v.verdictCode, maxScore: VERIFICATION_MAX_SCORE, engine: v.engine || getAiModeLabel() };
    if (!passed) {
      hit(`vfail:${clientIp(req)}`, 5, 60 * 60e3);
      return send(res, 403, { session, result, message: 'Human verification failed: your answers read as AI-generated.' });
    }

    const users = await load('users');
    const now = new Date().toISOString();
    const verification = { at: now, score: v.score, verdictCode: v.verdictCode, engine: result.engine };
    let user;
    if (c.kind === 'signup') {
      if (users.some((u) => u.email === c.email)) throw httpError(409, 'An account with this email was created meanwhile. Sign in instead.');
      user = { id: crypto.randomUUID(), name: c.name, email: c.email, passwordHash: c.passwordHash, createdAt: now, lastLoginAt: now, lastVerification: verification };
      users.push(user);
    } else {
      user = users.find((u) => u.id === c.userId);
      if (!user) throw httpError(404, 'This account no longer exists.');
      user.lastLoginAt = now;
      user.lastVerification = verification;
    }
    await save('users');
    setSessionCookie(req, res, await createSession(user.id), SESSION_TTL);
    send(res, 200, { session, result: { ...result, user: publicUser(user) } });
  }

  /** Returns true when the request was an auth route (and has been answered). */
  async function handle(req, res, name) {
    const m = req.method;
    if (m === 'GET' && name === 'verification/health') {
      return send(res, 200, { engine: getAiModeLabel(), maxScore: VERIFICATION_MAX_SCORE }), true;
    }
    if (!name.startsWith('auth/')) return false;
    const route = name.slice(5);

    if (m === 'GET' && route === 'me') {
      const user = await currentUser(req);
      return (user ? send(res, 200, { user: publicUser(user) }) : send(res, 401, { message: 'Not signed in.' })), true;
    }
    if (m === 'POST' && route === 'signup') return await signup(req, res), true;
    if (m === 'POST' && route === 'signin') return await signin(req, res), true;
    if (m === 'POST' && route === 'signout') {
      await requireJson(req);
      await endSession(req);
      setSessionCookie(req, res, '', 0);
      return send(res, 200, { ok: true }), true;
    }

    const cm = /^challenge\/([\w-]{16,64})(?:\/(answer|cancel))?$/.exec(route);
    if (cm) {
      const [, id, action] = cm;
      if (m === 'GET' && !action) {
        const c = getChallenge(id);
        const session = c && getInvestigation(c.investigationId);
        if (!c || !session) throw expired();
        return send(res, 200, { challenge: publicChallenge(c), session }), true;
      }
      if (m === 'POST' && action === 'answer') return await answer(req, res, id), true;
      if (m === 'POST' && action === 'cancel') {
        challenges.delete(id);
        return send(res, 200, { ok: true }), true;
      }
    }
    return send(res, 404, { message: 'Not found' }), true;
  }

  return { handle, currentUser };
}
