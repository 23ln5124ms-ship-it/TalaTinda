const { setup } = require('./helpers');
const inv = require('../services/inventory.service');
const sales = require('../services/sales.service');

describe('products and stock', () => {
  test('low-stock products are flagged at or below the threshold', () => {
    const { db, rice, soap } = setup();
    expect(inv.getProduct(db, rice.id).low_stock).toBe(false);
    expect(inv.getProduct(db, soap.id).low_stock).toBe(true);
    expect(inv.listProducts(db, { lowOnly: true })).toHaveLength(1);
  });

  test('stock-in increases stock and is logged', () => {
    const { db, owner, rice } = setup();
    const p = inv.adjustStock(db, { productId: rice.id, type: 'stock_in', quantity: 5, userId: owner.id });
    expect(p.stock).toBe(15);
    const log = inv.listMovements(db, { productId: rice.id });
    expect(log[0].type).toBe('stock_in');
    expect(log[0].stock_after).toBe(15);
  });

  test('adjustments need a note and cannot make stock negative', () => {
    const { db, owner, rice } = setup();
    expect(() => inv.adjustStock(db, { productId: rice.id, type: 'adjustment', quantity: -1, userId: owner.id })).toThrow(/note/i);
    expect(() => inv.adjustStock(db, { productId: rice.id, type: 'adjustment', quantity: -99, note: 'oops', userId: owner.id })).toThrow(/below zero/);
  });

  test('products with history are archived, not deleted', () => {
    const { db, owner, rice } = setup();
    sales.createSale(db, { userId: owner.id, paymentType: 'cash', items: [{ product_id: rice.id, quantity: 1 }] });
    expect(inv.removeProduct(db, rice.id)).toEqual({ archived: true, deleted: false });
    expect(inv.listProducts(db)).toHaveLength(1);
  });
});
