const express = require('express');
const auth = require('../middleware/auth');
const { requireRole } = require('../middleware/role');
const inv = require('../services/inventory.service');
const { id } = require('../utils/validate');

const router = express.Router();
router.use(auth);

// Helpers never see cost prices.
const hide = (req, p) => {
  if (req.user.role === 'owner') return p;
  const { cost_price, ...rest } = p;
  return rest;
};

router.get('/categories', (req, res) => res.json(inv.listCategories(req.app.locals.db)));
router.post('/categories', requireRole('owner'), (req, res) =>
  res.status(201).json(inv.createCategory(req.app.locals.db, req.body.name)));

router.get('/products', (req, res) => {
  const owner = req.user.role === 'owner';
  const list = inv.listProducts(req.app.locals.db, {
    search: req.query.search,
    categoryId: req.query.category_id ? id(req.query.category_id) : undefined,
    includeArchived: owner && req.query.include_archived === '1',
    lowOnly: req.query.low === '1',
  });
  res.json(list.map((p) => hide(req, p)));
});

router.post('/products', requireRole('owner'), (req, res) =>
  res.status(201).json(inv.createProduct(req.app.locals.db, req.body, req.user.id)));
router.put('/products/:id', requireRole('owner'), (req, res) =>
  res.json(inv.updateProduct(req.app.locals.db, id(req.params.id), req.body)));
router.delete('/products/:id', requireRole('owner'), (req, res) =>
  res.json(inv.removeProduct(req.app.locals.db, id(req.params.id))));

// Stock-in and adjustments (always logged in stock_movements)
router.post('/products/:id/stock', requireRole('owner'), (req, res) =>
  res.json(inv.adjustStock(req.app.locals.db, {
    productId: id(req.params.id), type: req.body.type, quantity: req.body.quantity, note: req.body.note, userId: req.user.id,
  })));
router.get('/stock-movements', requireRole('owner'), (req, res) =>
  res.json(inv.listMovements(req.app.locals.db, {
    productId: req.query.product_id ? id(req.query.product_id) : undefined, limit: req.query.limit,
  })));

module.exports = router;
