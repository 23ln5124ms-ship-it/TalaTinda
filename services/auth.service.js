const crypto = require('crypto');
const { HttpError } = require('../utils/errors');
const { str } = require('../utils/validate');
const { now } = require('../utils/time');

// Values that ship in the repo / .env.example are public, so they are not secrets.
const PLACEHOLDER_SECRETS = ['change-me-to-a-long-random-string', 'dev-only-secret-change-me'];
let warnedWeakSecret = false;

function secret() {
  const s = process.env.AUTH_SECRET;
  const weak = !s || s.length < 16 || PLACEHOLDER_SECRETS.includes(s);
  if (process.env.NODE_ENV === 'production') {
    if (weak) throw new Error('AUTH_SECRET must be set to a long random value in production (not the example value)');
    return s;
  }
  if (weak && !warnedWeakSecret && process.env.NODE_ENV !== 'test') {
    warnedWeakSecret = true;
    console.warn('[security] AUTH_SECRET is missing or still the example value, so anyone could forge a login token.');
    console.warn("           Set a long random value in .env, e.g.: node -e \"console.log(require('crypto').randomBytes(32).toString('hex'))\"");
  }
  return s || 'dev-only-secret-change-me';
}

// Called once at start-up so a bad production config fails immediately, not on the first login.
function checkConfig() { secret(); }

// Fingerprint of the current password hash. Tokens carry it, so a password change/reset
// invalidates every token issued before it.
function fingerprint(user) {
  return crypto.createHash('sha256').update(String(user.password_hash || '')).digest('base64url').slice(0, 12);
}
function tokenMatchesUser(data, user) {
  return !!data && !!user && data.h === fingerprint(user);
}

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `scrypt$${salt}$${hash}`;
}

function verifyPassword(password, stored) {
  const [alg, salt, hash] = String(stored).split('$');
  if (alg !== 'scrypt' || !salt || !hash) return false;
  const expected = Buffer.from(hash, 'hex');
  const actual = crypto.scryptSync(password, salt, expected.length);
  return crypto.timingSafeEqual(actual, expected);
}

function sign(payload) {
  return crypto.createHmac('sha256', secret()).update(payload).digest('base64url');
}

function signToken(user, ttlHours = 12) {
  const payload = Buffer.from(JSON.stringify({ id: user.id, exp: Date.now() + ttlHours * 3600000, h: fingerprint(user) })).toString('base64url');
  return `${payload}.${sign(payload)}`;
}

function verifyToken(token) {
  const [payload, sig] = String(token).split('.');
  if (!payload || !sig) return null;
  const a = Buffer.from(sig);
  const b = Buffer.from(sign(payload));
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString());
    return data.exp > Date.now() ? data : null;
  } catch (_) {
    return null;
  }
}

const publicUser = (u) => ({ id: u.id, name: u.name, email: u.email, role: u.role, active: !!u.active });

function login(db, email, password) {
  const user = db.prepare('SELECT * FROM users WHERE lower(email) = lower(?)').get(String(email || '').trim());
  if (!user || !user.active || !verifyPassword(String(password || ''), user.password_hash)) {
    throw new HttpError(401, 'Invalid email or password');
  }
  return { token: signToken(user), user: publicUser(user) };
}

function checkPassword(pw) {
  if (typeof pw !== 'string' || pw.length < 8) throw new HttpError(400, 'Password must be at least 8 characters');
}

function createUser(db, { name, email, password, role }) {
  name = str(name, 'Name');
  email = str(email, 'Email').toLowerCase();
  if (!/^[^\s@]+@[^\s@]+$/.test(email)) throw new HttpError(400, 'Enter a valid email address');
  if (!['owner', 'helper'].includes(role)) throw new HttpError(400, 'Role must be owner or helper');
  checkPassword(password);
  if (db.prepare('SELECT 1 FROM users WHERE lower(email) = ?').get(email)) throw new HttpError(409, 'Email is already used');
  const info = db
    .prepare('INSERT INTO users (name, email, password_hash, role, active, created_at) VALUES (?,?,?,?,1,?)')
    .run(name, email, hashPassword(password), role, now());
  return publicUser(db.prepare('SELECT * FROM users WHERE id = ?').get(Number(info.lastInsertRowid)));
}

function listUsers(db) {
  return db.prepare('SELECT id, name, email, role, active, created_at FROM users ORDER BY role, name').all()
    .map((u) => ({ ...u, active: !!u.active }));
}

function updateUser(db, id, body, actingUserId) {
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(id);
  if (!user) throw new HttpError(404, 'User not found');
  const name = body.name !== undefined ? str(body.name, 'Name') : user.name;
  let active = user.active;
  if (body.active !== undefined) {
    active = body.active ? 1 : 0;
    if (!active && id === actingUserId) throw new HttpError(400, 'You cannot deactivate your own account');
  }
  let hash = user.password_hash;
  if (body.password) {
    checkPassword(body.password);
    hash = hashPassword(body.password);
  }
  db.prepare('UPDATE users SET name = ?, active = ?, password_hash = ? WHERE id = ?').run(name, active, hash, id);
  return publicUser(db.prepare('SELECT * FROM users WHERE id = ?').get(id));
}

module.exports = { checkConfig, tokenMatchesUser, hashPassword, verifyPassword, signToken, verifyToken, login, createUser, listUsers, updateUser, publicUser };
