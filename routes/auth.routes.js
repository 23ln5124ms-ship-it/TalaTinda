const express = require('express');
const auth = require('../middleware/auth');
const { requireRole } = require('../middleware/role');
const svc = require('../services/auth.service');
const { id } = require('../utils/validate');

const router = express.Router();

// very small in-memory brute-force guard for login
const attempts = new Map();
function limited(ip) {
  const now = Date.now();
  const rec = (attempts.get(ip) || []).filter((t) => now - t < 15 * 60000);
  if (rec.length) attempts.set(ip, rec); else attempts.delete(ip); // do not grow forever
  return rec.length >= 20;
}
function recordFailure(ip) {
  const rec = attempts.get(ip) || [];
  rec.push(Date.now());
  attempts.set(ip, rec);
}

router.post('/auth/login', (req, res) => {
  const ip = req.ip;
  if (limited(ip)) return res.status(429).json({ error: 'Too many attempts. Try again in a few minutes.' });
  try {
    res.json(svc.login(req.app.locals.db, req.body.email, req.body.password));
  } catch (err) {
    if (err.status === 401) recordFailure(ip);
    throw err;
  }
});

router.get('/auth/me', auth, (req, res) => res.json({ user: req.user }));

router.get('/users', auth, requireRole('owner'), (req, res) => res.json(svc.listUsers(req.app.locals.db)));
router.post('/users', auth, requireRole('owner'), (req, res) =>
  res.status(201).json(svc.createUser(req.app.locals.db, { ...req.body, role: 'helper' })));
router.put('/users/:id', auth, requireRole('owner'), (req, res) =>
  res.json(svc.updateUser(req.app.locals.db, id(req.params.id), req.body, req.user.id)));

module.exports = router;
