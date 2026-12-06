const { setup } = require('./helpers');
const auth = require('../services/auth.service');

describe('authentication', () => {
  test('login works with the right password only', () => {
    const { db } = setup();
    const r = auth.login(db, 'o@test.local', 'password1');
    expect(r.user.role).toBe('owner');
    expect(auth.verifyToken(r.token).id).toBe(r.user.id);
    expect(() => auth.login(db, 'o@test.local', 'wrong')).toThrow(/Invalid/);
  });

  test('passwords are stored hashed, tampered tokens are rejected', () => {
    const { db } = setup();
    const row = db.prepare('SELECT password_hash FROM users WHERE email = ?').get('o@test.local');
    expect(row.password_hash.startsWith('scrypt$')).toBe(true);
    expect(row.password_hash.includes('password1')).toBe(false);
    const { token } = auth.login(db, 'o@test.local', 'password1');
    expect(auth.verifyToken(token + 'x')).toBe(null);
  });

  test('deactivated users cannot log in', () => {
    const { db, helper, owner } = setup();
    auth.updateUser(db, helper.id, { active: false }, owner.id);
    expect(() => auth.login(db, 'h@test.local', 'password2')).toThrow(/Invalid/);
  });
});
