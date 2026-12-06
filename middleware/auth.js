const { verifyToken, tokenMatchesUser } = require('../services/auth.service');

// Requires a valid login token; loads the current user from the database on every request
// so deactivated accounts lose access immediately.
function auth(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  const data = token && verifyToken(token);
  if (!data) return res.status(401).json({ error: 'Authentication required' });
  const user = req.app.locals.db.prepare('SELECT id, name, email, role, active, password_hash FROM users WHERE id = ?').get(data.id);
  if (!user || !user.active) return res.status(401).json({ error: 'Account is not active' });
  // Password changed/reset since this token was issued -> force a fresh login.
  if (!tokenMatchesUser(data, user)) return res.status(401).json({ error: 'Your session is no longer valid. Please log in again.' });
  req.user = { id: user.id, name: user.name, email: user.email, role: user.role };
  next();
}

module.exports = auth;
