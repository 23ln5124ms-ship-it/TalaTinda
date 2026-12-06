const { HttpError } = require('../utils/errors');
const { str, num, int } = require('../utils/validate');
const { now } = require('../utils/time');
const { transaction } = require('../config/database');
const images = require('../utils/imageStore');

function listCategories(db) {
  return db.prepare('SELECT * FROM categories ORDER BY name COLLATE NOCASE').all();
}

function createCategory(db, name) {
  name = str(name, 'Category name', { max: 60 });
  if (db.prepare('SELECT 1 FROM categories WHERE lower(name) = lower(?)').get(name)) throw new HttpError(409, 'Category already exists');
  const info = db.prepare('INSERT INTO categories (name) VALUES (?)').run(name);
  return { id: Number(info.lastInsertRowid), name };
}

function listProducts(db, { search, categoryId, includeArchived = false, lowOnly = false } = {}) {
  let sql = `SELECT p.*, c.name AS category_name FROM products p
             LEFT JOIN categories c ON c.id = p.category_id WHERE 1=1`;
  const params = [];
  if (!includeArchived) sql += ' AND p.archived = 0';
  if (search) { sql += ' AND p.name LIKE ?'; params.push(`%${search}%`); }
  if (categoryId) { sql += ' AND p.category_id = ?'; params.push(categoryId); }
  if (lowOnly) sql += ' AND p.stock <= p.low_stock_threshold';
  sql += ' ORDER BY p.name COLLATE NOCASE';
  return db.prepare(sql).all(...params).map(decorate);
}

const decorate = (p) => ({
  ...p, archived: !!p.archived, low_stock: p.stock <= p.low_stock_threshold,
  image_url: p.image ? `/uploads/${p.image}` : null,
});

function getProduct(db, id) {
  const p = db.prepare(`SELECT p.*, c.name AS category_name FROM products p
                        LEFT JOIN categories c ON c.id = p.category_id WHERE p.id = ?`).get(id);
  if (!p) throw new HttpError(404, 'Product not found');
  return decorate(p);
}

function checkCategory(db, categoryId) {
  if (categoryId === null || categoryId === undefined || categoryId === '') return null;
  const id = int(categoryId, 'Category');
  if (!db.prepare('SELECT 1 FROM categories WHERE id = ?').get(id)) throw new HttpError(400, 'Category does not exist');
  return id;
}

function recordMovement(db, { productId, type, change, stockAfter, note, userId }) {
  db.prepare(`INSERT INTO stock_movements (product_id, type, quantity_change, stock_after, note, user_id, created_at)
              VALUES (?,?,?,?,?,?,?)`).run(productId, type, change, stockAfter, note || null, userId || null, now());
}

function createProduct(db, body, userId) {
  const name = str(body.name, 'Product name');
  const cost = num(body.cost_price ?? 0, 'Cost price');
  const price = num(body.selling_price, 'Selling price');
  const threshold = int(body.low_stock_threshold ?? 5, 'Low-stock threshold');
  const initial = int(body.initial_stock ?? 0, 'Initial stock');
  const categoryId = checkCategory(db, body.category_id);
  const photo = body.image ? images.parseDataUrl(body.image) : null; // validate before saving anything
  const created = transaction(db, () => {
    const info = db.prepare(`INSERT INTO products (name, category_id, cost_price, selling_price, stock, low_stock_threshold, created_at)
                             VALUES (?,?,?,?,?,?,?)`).run(name, categoryId, cost, price, initial, threshold, now());
    const id = Number(info.lastInsertRowid);
    if (initial > 0) recordMovement(db, { productId: id, type: 'stock_in', change: initial, stockAfter: initial, note: 'Initial stock', userId });
    return getProduct(db, id);
  });
  if (!photo) return created;
  const file = images.saveImage(created.id, photo);
  db.prepare('UPDATE products SET image = ? WHERE id = ?').run(file, created.id);
  return getProduct(db, created.id);
}

function updateProduct(db, id, body) {
  const cur = getProduct(db, id);
  const name = body.name !== undefined ? str(body.name, 'Product name') : cur.name;
  const cost = body.cost_price !== undefined ? num(body.cost_price, 'Cost price') : cur.cost_price;
  const price = body.selling_price !== undefined ? num(body.selling_price, 'Selling price') : cur.selling_price;
  const threshold = body.low_stock_threshold !== undefined ? int(body.low_stock_threshold, 'Low-stock threshold') : cur.low_stock_threshold;
  const categoryId = body.category_id !== undefined ? checkCategory(db, body.category_id) : cur.category_id;
  const archived = body.archived !== undefined ? (body.archived ? 1 : 0) : (cur.archived ? 1 : 0);
  let image = cur.image;
  if (body.image) image = images.saveImage(id, images.parseDataUrl(body.image));
  else if (body.remove_image) image = null;
  db.prepare(`UPDATE products SET name=?, category_id=?, cost_price=?, selling_price=?, low_stock_threshold=?, archived=?, image=? WHERE id=?`)
    .run(name, categoryId, cost, price, threshold, archived, image, id);
  if (cur.image && cur.image !== image) images.deleteImage(cur.image);
  return getProduct(db, id);
}

// Products with history are archived (kept for reports); unused ones are removed.
function removeProduct(db, id) {
  getProduct(db, id);
  const used = db.prepare('SELECT 1 FROM sale_items WHERE product_id = ? LIMIT 1').get(id)
    || db.prepare('SELECT 1 FROM stock_movements WHERE product_id = ? LIMIT 1').get(id);
  if (used) {
    db.prepare('UPDATE products SET archived = 1 WHERE id = ?').run(id);
    return { archived: true, deleted: false };
  }
  const cur = getProduct(db, id);
  db.prepare('DELETE FROM products WHERE id = ?').run(id);
  images.deleteImage(cur.image);
  return { archived: false, deleted: true };
}

// type: 'stock_in' (quantity > 0) or 'adjustment' (signed change, e.g. -2 for damaged goods)
function adjustStock(db, { productId, type, quantity, note, userId }) {
  if (!['stock_in', 'adjustment'].includes(type)) throw new HttpError(400, 'Type must be stock_in or adjustment');
  const qty = int(quantity, 'Quantity', { min: Number.MIN_SAFE_INTEGER });
  if (qty === 0) throw new HttpError(400, 'Quantity cannot be zero');
  if (type === 'stock_in' && qty < 0) throw new HttpError(400, 'Stock-in quantity must be positive');
  if (type === 'adjustment' && !String(note || '').trim()) throw new HttpError(400, 'A note is required for adjustments');
  return transaction(db, () => {
    const p = getProduct(db, productId);
    const after = p.stock + qty;
    if (after < 0) throw new HttpError(409, `Stock cannot go below zero (current stock: ${p.stock})`);
    db.prepare('UPDATE products SET stock = ? WHERE id = ?').run(after, productId);
    recordMovement(db, { productId, type, change: qty, stockAfter: after, note, userId });
    return getProduct(db, productId);
  });
}

function listMovements(db, { productId, limit = 200 } = {}) {
  const lim = Math.min(Math.max(parseInt(limit, 10) || 200, 1), 1000);
  const base = `SELECT m.*, p.name AS product_name, u.name AS user_name FROM stock_movements m
                JOIN products p ON p.id = m.product_id LEFT JOIN users u ON u.id = m.user_id`;
  if (productId) return db.prepare(`${base} WHERE m.product_id = ? ORDER BY m.id DESC LIMIT ?`).all(productId, lim);
  return db.prepare(`${base} ORDER BY m.id DESC LIMIT ?`).all(lim);
}

module.exports = {
  listCategories, createCategory, listProducts, getProduct, createProduct, updateProduct,
  removeProduct, adjustStock, listMovements, recordMovement,
};
