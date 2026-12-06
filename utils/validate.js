const { HttpError } = require('./errors');
const bad = (m) => new HttpError(400, m);

function str(v, name, { required = true, max = 120 } = {}) {
  if (v === undefined || v === null || String(v).trim() === '') {
    if (required) throw bad(`${name} is required`);
    return null;
  }
  const s = String(v).trim();
  if (s.length > max) throw bad(`${name} is too long`);
  return s;
}

// Only real numbers or numeric strings are accepted (not true, [2], {} ...).
const isRaw = (v) => typeof v === 'number' || (typeof v === 'string' && v.trim() !== '');

function num(v, name, { min = 0, max = 10000000 } = {}) {
  const n = isRaw(v) ? Number(v) : NaN;
  if (!Number.isFinite(n)) throw bad(`${name} must be a number`);
  if (n < min) throw bad(`${name} must be at least ${min}`);
  if (n > max) throw bad(`${name} is too large (max ${max})`);
  return Math.round(n * 100) / 100;
}

function int(v, name, { min = 0, max = 1000000 } = {}) {
  const n = isRaw(v) ? Number(v) : NaN;
  if (!Number.isInteger(n)) throw bad(`${name} must be a whole number`);
  if (n < min) throw bad(`${name} must be at least ${min}`);
  if (n > max) throw bad(`${name} is too large (max ${max})`);
  return n;
}

function id(v, name = 'id') {
  return int(v, name, { min: 1, max: Number.MAX_SAFE_INTEGER });
}

const round2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;

module.exports = { str, num, int, id, round2 };
