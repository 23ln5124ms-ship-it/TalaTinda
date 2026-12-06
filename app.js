require('dotenv').config();
const express = require('express');
const path = require('path');
const { getDb } = require('./config/database');
const routes = require('./routes');
const { uploadDir } = require('./utils/imageStore');

function createApp(db) {
  const app = express();
  app.locals.db = db;
  app.disable('x-powered-by');
  // Behind a host's proxy (Render, Railway, Nginx...) req.ip would be the proxy for everyone,
  // which makes the login rate limit lock out all users at once. Set TRUST_PROXY=1 there.
  if (process.env.TRUST_PROXY) app.set('trust proxy', /^\d+$/.test(process.env.TRUST_PROXY) ? Number(process.env.TRUST_PROXY) : process.env.TRUST_PROXY);
  app.use(express.json({ limit: '1mb' }));
  app.use((req, res, next) => {
    res.set({ 'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY', 'Referrer-Policy': 'same-origin' });
    next();
  });

  app.use('/api', routes);
  app.use('/uploads', express.static(uploadDir(), { maxAge: '7d', fallthrough: false }));
  app.use(express.static(path.join(__dirname, 'public')));

  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, next) => {
    const status = err.status || (err.type === 'entity.parse.failed' ? 400 : 500);
    if (status >= 500) console.error(err);
    const message = status >= 500 ? 'Something went wrong on the server' : err.message;
    if (res.headersSent) return;
    res.status(status).json({ error: message });
  });
  return app;
}

if (require.main === module) {
  require('./services/auth.service').checkConfig();
  const port = process.env.PORT || 3000;
  createApp(getDb()).listen(port, () => {
    console.log(`TalaTinda running at http://localhost:${port}`);
  });
}

module.exports = { createApp };
