import test from 'node:test';
import assert from 'node:assert/strict';
import { setup, code } from './helpers.js';

const wrong = (accounts, username, address = '1.1.1.1') => accounts.login({ username, password: 'nope', address });

test('one address cannot guess across many usernames', async () => {
  const { accounts } = setup();
  const results = await Promise.allSettled(Array.from({ length: 60 }, (_, i) => wrong(accounts, `u${i}`)));
  assert.ok(results.some((r) => r.reason.code === 'too_many_tries'));
});

test('the server owner can reset a forgotten admin password', async () => {
  const { accounts } = setup();
  await accounts.create({ username: 'owner', name: 'O', role: 'admin', password: 'forgotten-one' });
  await accounts.resetPassword('owner', 'brand-new-pass');
  assert.equal((await accounts.login({ username: 'owner', password: 'brand-new-pass', address: 'x' })).user.role, 'admin');
  await assert.rejects(accounts.resetPassword('nobody', 'brand-new-pass'), code('not_found'));
});

test('signing in correctly many times never locks the shared address', async () => {
  const { accounts } = setup();
  await accounts.create({ username: 'busy', name: 'B', role: 'cashier', password: 'right-password' });
  for (let i = 0; i < 35; i++) await accounts.login({ username: 'busy', password: 'right-password', address: 'x' });
});
