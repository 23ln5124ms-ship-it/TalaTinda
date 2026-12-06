const express = require('express');

const router = express.Router();
router.use(require('./auth.routes'));
router.use(require('./product.routes'));
router.use(require('./customer.routes'));
router.use(require('./sales.routes'));
router.use(require('./credit.routes'));
router.use(require('./report.routes'));
router.use((req, res) => res.status(404).json({ error: 'Not found' }));

module.exports = router;
