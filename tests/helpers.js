const { createDb } = require('../config/database');
const auth = require('../services/auth.service');
const inv = require('../services/inventory.service');

// Fresh in-memory database with an owner, a helper and a few products.
function setup() {
  const db = createDb(':memory:');
  const owner = auth.createUser(db, { name: 'Owner', email: 'o@test.local', password: 'password1', role: 'owner' });
  const helper = auth.createUser(db, { name: 'Helper', email: 'h@test.local', password: 'password2', role: 'helper' });
  const rice = inv.createProduct(db, { name: 'Rice', cost_price: 46, selling_price: 54, initial_stock: 10, low_stock_threshold: 3 }, owner.id);
  const soap = inv.createProduct(db, { name: 'Soap', cost_price: 22, selling_price: 28, initial_stock: 2, low_stock_threshold: 5 }, owner.id);
  return { db, owner, helper, rice, soap };
}
module.exports = { setup };
