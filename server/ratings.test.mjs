// node --test server/ratings.test.mjs   (needs Node.js 22.13 or newer)
import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { DatabaseSync } from 'node:sqlite';
import { Ratings } from './ratings.mjs';

const ANN = '11111111-1111-4111-8111-111111111111';
const BEN = '22222222-2222-4222-8222-222222222222';
const PASSWORD = 'a test password';
let db, now, site;

const open = (options) => new Ratings({
  sql: { exec: (query, ...values) => { const rows = db.prepare(query).all(...values); return { toArray: () => rows }; } },
  games: ['one', 'two'], password: PASSWORD, now: () => now, ...options,
});
beforeEach(() => {
  db = new DatabaseSync(':memory:');
  now = Date.UTC(2027, 0, 3);
  site = open();
});

async function ask(method, path, { player, password, body, address = '203.0.113.5', headers = {} } = {}) {
  const text = typeof body === 'string' ? body : JSON.stringify(body);
  const response = await site.handle(new Request(`https://site.test/api/${path}`, {
    method, body: text,
    headers: {
      ...(text && { 'Content-Length': String(Buffer.byteLength(text)) }), ...(player && { 'X-Player': player }),
      ...(password && { Authorization: `Bearer ${encodeURIComponent(password)}` }), ...headers,
    },
  }), address);
  return { status: response.status, ...(await response.json()) };
}
const rate = (player, stars, comment, more) => ask('PUT', 'ratings/one', { player, body: { stars, comment }, ...more });
const uuid = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

test('ratings are averaged, and a second one replaces the first', async () => {
  await rate(ANN, 2, 'Too hard');
  await rate(BEN, 5);
  now += 1000;
  const after = await rate(ANN, 4, 'Better now');
  assert.equal(after.count, 2);
  assert.equal(after.average, 4.5);
  assert.deepEqual(after.mine, { stars: 4, comment: 'Better now' });
  assert.deepEqual(after.comments, [{ stars: 4, comment: 'Better now', updated: now, mine: true }]);
  assert.deepEqual(await ask('GET', 'ratings'), { status: 200, one: { count: 2, average: 4.5 } });
  assert.equal((await ask('GET', 'ratings/two')).count, 0);
});

test('ratings outlive a restart', async () => {
  await rate(ANN, 3, 'Hello');
  site = open();
  const seen = await ask('GET', 'ratings/one', { player: ANN });
  assert.equal(seen.average, 3);
  assert.equal(seen.mine.comment, 'Hello');
});

test('nobody else learns a player id or gets to use one', async () => {
  await rate(ANN, 3, 'Hello');
  const seen = await ask('GET', 'ratings/one', { player: BEN });
  assert.equal(seen.mine, null);
  assert.equal(seen.comments[0].mine, false);
  assert.ok(!JSON.stringify(seen).includes(ANN));
  await ask('DELETE', 'ratings/one', { player: BEN });
  assert.equal((await ask('GET', 'ratings/one')).count, 1);
  assert.ok(!JSON.stringify(await ask('GET', 'owner', { password: PASSWORD })).includes(ANN));
});

test('players can take their rating back', async () => {
  await rate(ANN, 3, 'Hello');
  const after = await ask('DELETE', 'ratings/one', { player: ANN });
  assert.deepEqual([after.count, after.mine, after.comments], [0, null, []]);
});

test('bad ratings are refused', async () => {
  for (const stars of [0, 6, 2.5, '5', null, undefined]) assert.equal((await rate(ANN, stars)).status, 400, String(stars));
  assert.equal((await rate('nobody', 3)).status, 400);
  assert.equal((await rate(ANN, 3, 'x'.repeat(501))).status, 400);
  assert.equal((await rate(ANN, 3, { text: 'x' })).status, 400);
  for (const link of ['see HTTPS://spam.test', 'www.spam.test']) assert.equal((await rate(ANN, 3, link)).status, 400);
  for (const body of ['not json', 'null', '[]']) assert.equal((await ask('PUT', 'ratings/one', { player: ANN, body })).status, 400);
  assert.equal((await ask('PUT', 'ratings/one', { player: ANN, body: { stars: 3, comment: 'x'.repeat(20_000) } })).status, 413);
  assert.equal((await ask('PUT', 'ratings/three', { player: ANN, body: { stars: 3 } })).status, 404);
  for (const path of ['', 'ratings/', 'ratings/one/two', 'ratings/__proto__', 'nothing']) assert.equal((await ask('GET', path)).status, 404, path);
  assert.equal((await ask('GET', 'ratings')).one, undefined);
});

test('comments are tidied but otherwise kept as written', async () => {
  const text = async (comment) => (await rate(ANN, 3, comment)).mine.comment;
  assert.equal(await text('  a\r\n\r\n\r\n\r\nb\u0000\u202e  '), 'a\n\nb');
  assert.equal(await text('<img src=x onerror=alert(1)>'), '<img src=x onerror=alert(1)>');
  assert.equal(await text('好玩 👨‍👩‍👧'), '好玩 👨‍👩‍👧');
  assert.equal(await text('\u200b \u200b'), '');
});

test('comments come in pages, newest first', async () => {
  for (let i = 0; i < 45; i++) await rate(uuid(i), 3, `no. ${i}`, { address: `198.51.100.${i}` }); // all at the same moment
  const seen = [];
  let before = '';
  do {
    const page = await ask('GET', `ratings/one?before=${before}`);
    seen.push(...page.comments.map((c) => c.comment));
    before = page.next;
  } while (before);
  assert.deepEqual(seen, Array.from({ length: 45 }, (_, i) => `no. ${44 - i}`));
  assert.equal((await ask('GET', 'ratings/one?before=x')).status, 400);
});

test('one network can only make so many changes a day', async () => {
  const from = (address) => rate(ANN, 3, '', { address });
  for (let i = 0; i < 60; i++) assert.equal((await from('2001:db8:1:2::1')).status, 200);
  assert.equal((await from('2001:0db8:0001:0002:ffff::9')).status, 429, 'same home, other address');
  assert.equal((await from('2001:db8:1:3::1')).status, 200);
  site = open();
  assert.equal((await from('2001:db8:1:2::1')).status, 429, 'after a restart');
  now += 86_400_000;
  assert.equal((await from('2001:db8:1:2::1')).status, 200, 'the next day');
  assert.ok(!JSON.stringify(db.prepare('SELECT * FROM used').all()).includes('2001'));
});

test('only the owner sees and deletes everything', async () => {
  await rate(ANN, 1, 'Rude');
  await rate(BEN, 5);
  for (const password of [undefined, 'a wrong password']) {
    assert.equal((await ask('GET', 'owner', { password })).status, 401);
    assert.equal((await ask('DELETE', 'owner/1', { password })).status, 401);
  }
  const all = await ask('GET', 'owner', { password: PASSWORD });
  assert.deepEqual(all.games.one, { count: 2, comments: 1, sum: 6, stars: [1, 0, 0, 0, 1] });
  assert.equal(all.ratings.length, 2);
  assert.equal((await ask('GET', 'owner?game=two', { password: PASSWORD })).ratings.length, 0);

  const { id } = all.ratings.find((r) => r.comment);
  await ask('DELETE', `owner/${id}?only=comment`, { password: PASSWORD });
  let seen = await ask('GET', 'ratings/one');
  assert.deepEqual([seen.count, seen.comments], [2, []]);
  await ask('DELETE', `owner/${id}`, { password: PASSWORD });
  seen = await ask('GET', 'ratings/one');
  assert.deepEqual([seen.count, seen.average], [1, 5]);
});

test('the owner page stays shut without a good password, and when guessing', async () => {
  for (const password of [undefined, '', 'short']) {
    site = open({ password });
    assert.equal((await ask('GET', 'owner', { password })).status, 503);
  }
  site = open({ password: 'pässwörd 好玩 long' });
  assert.equal((await ask('GET', 'owner', { password: 'pässwörd 好玩 long' })).status, 200);
  for (let i = 0; i < 20; i++) assert.equal((await ask('GET', 'owner', { password: `guess ${i}` })).status, 401);
  assert.equal((await ask('GET', 'owner', { password: 'pässwörd 好玩 long' })).status, 429);
  assert.equal((await ask('GET', 'owner', { password: 'pässwörd 好玩 long', address: '192.0.2.1' })).status, 200);
});
