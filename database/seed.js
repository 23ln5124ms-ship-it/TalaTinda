// Creates demo accounts and sample data.  Run:  npm run seed
require('dotenv').config();
const { getDb } = require('../config/database');
const auth = require('../services/auth.service');
const inv = require('../services/inventory.service');
const credit = require('../services/credit.service');
const sales = require('../services/sales.service');

function seed(db) {
  if (db.prepare('SELECT COUNT(*) AS n FROM users').get().n > 0) {
    console.log('Database already has users, seed skipped. Delete data/tindahan.db to start fresh.');
    return;
  }
  if (process.env.NODE_ENV === 'production') {
    console.log('Refusing to seed demo data when NODE_ENV=production.');
    return;
  }

  const owner = auth.createUser(db, { name: 'Aling Nena (Owner)', email: 'owner@tindahan.local', password: 'owner1234', role: 'owner' });
  const helper = auth.createUser(db, { name: 'Jun (Helper)', email: 'helper@tindahan.local', password: 'helper1234', role: 'helper' });

  const cats = {};
  for (const n of ['Canned Goods', 'Noodles', 'Drinks', 'Snacks', 'Toiletries', 'Condiments', 'Rice & Grains']) {
    cats[n] = inv.createCategory(db, n).id;
  }

  const products = [
    ['Sardines 155g', 'Canned Goods', 18, 22, 40, 10], ['Corned Beef 150g', 'Canned Goods', 38, 45, 24, 6],
    ['Instant Noodles Pack', 'Noodles', 9, 12, 60, 15], ['Pancit Canton', 'Noodles', 12, 15, 50, 12],
    ['Bottled Water 500ml', 'Drinks', 8, 12, 36, 10], ['Softdrink Mismo', 'Drinks', 13, 18, 30, 8],
    ['3-in-1 Coffee Sachet', 'Drinks', 3.5, 5, 100, 25], ['Chichirya (Small)', 'Snacks', 6, 8, 45, 10],
    ['Biscuit Pack', 'Snacks', 5, 7, 40, 10], ['Bar Soap', 'Toiletries', 22, 28, 20, 5],
    ['Shampoo Sachet', 'Toiletries', 2.5, 4, 120, 30], ['Toothpaste Small', 'Toiletries', 28, 35, 12, 4],
    ['Soy Sauce 200ml', 'Condiments', 14, 18, 18, 5], ['Vinegar 200ml', 'Condiments', 12, 16, 3, 5],
    ['Rice (per kilo)', 'Rice & Grains', 46, 54, 50, 15], ['Cooking Oil Sachet', 'Condiments', 11, 14, 4, 10],
  ].map(([name, cat, cost, price, stock, thr]) =>
    inv.createProduct(db, { name, category_id: cats[cat], cost_price: cost, selling_price: price, initial_stock: stock, low_stock_threshold: thr }, owner.id));

  const pid = (name) => products.find((p) => p.name === name).id;
  const maria = credit.createCustomer(db, { name: 'Maria Santos', phone: '0917 123 4567', address: 'Purok 2' });
  const pedro = credit.createCustomer(db, { name: 'Pedro Reyes', phone: '0928 555 0101', address: 'Purok 4' });
  credit.createCustomer(db, { name: 'Lola Remedios', address: 'Near the chapel' });

  sales.createSale(db, { userId: helper.id, paymentType: 'cash', items: [
    { product_id: pid('Instant Noodles Pack'), quantity: 3 }, { product_id: pid('Bottled Water 500ml'), quantity: 2 } ] });
  sales.createSale(db, { userId: owner.id, paymentType: 'cash', items: [
    { product_id: pid('Sardines 155g'), quantity: 2 }, { product_id: pid('Rice (per kilo)'), quantity: 2 } ] });
  sales.createSale(db, { userId: helper.id, paymentType: 'credit', customerId: maria.id, items: [
    { product_id: pid('Rice (per kilo)'), quantity: 5 }, { product_id: pid('Cooking Oil Sachet'), quantity: 2 } ] });
  sales.createSale(db, { userId: helper.id, paymentType: 'credit', customerId: pedro.id, items: [
    { product_id: pid('Corned Beef 150g'), quantity: 2 }, { product_id: pid('Softdrink Mismo'), quantity: 3 } ] });
  credit.recordPayment(db, { customerId: maria.id, amount: 100, note: 'Partial payment', userId: owner.id });

  console.log('Seeded demo data.');
  console.log('  Owner : owner@tindahan.local  / owner1234');
  console.log('  Helper: helper@tindahan.local / helper1234');
  console.log('Change these passwords (or delete these accounts) before deploying.');
}

if (require.main === module) seed(getDb());
module.exports = { seed };
