const fs = require('fs');
const os = require('os');
const path = require('path');
process.env.UPLOAD_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'tt-img-'));
const { setup } = require('./helpers');
const inv = require('../services/inventory.service');

// 1x1 transparent PNG
const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=';

describe('product photos', () => {
  test('a photo can be added, replaced and removed (files cleaned up)', () => {
    const { db, rice } = setup();
    const p = inv.updateProduct(db, rice.id, { image: PNG });
    expect(p.image_url.startsWith('/uploads/p')).toBe(true);
    const file = path.join(process.env.UPLOAD_DIR, p.image);
    expect(fs.existsSync(file)).toBe(true);
    const q = inv.updateProduct(db, rice.id, { remove_image: true });
    expect(q.image_url).toBe(null);
    expect(fs.existsSync(file)).toBe(false);
  });

  test('non-images and oversized files are rejected', () => {
    const { db, rice } = setup();
    expect(() => inv.updateProduct(db, rice.id, { image: 'data:image/png;base64,' + Buffer.from('not a png').toString('base64') })).toThrow(/valid image/);
    expect(() => inv.updateProduct(db, rice.id, { image: 'data:text/html;base64,PGI+' })).toThrow(/JPEG, PNG or WebP/);
    const big = 'data:image/png;base64,' + Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47]), Buffer.alloc(700 * 1024)]).toString('base64');
    expect(() => inv.updateProduct(db, rice.id, { image: big })).toThrow(/too large/);
  });

  test('a product can be created with a photo', () => {
    const { db, owner } = setup();
    const p = inv.createProduct(db, { name: 'Candy', selling_price: 1, image: PNG }, owner.id);
    expect(p.image_url === null).toBe(false);
  });
});
