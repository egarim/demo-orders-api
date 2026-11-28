import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { Orders, parsePaging } from '../src/orders.js';
import { createApp } from '../src/server.js';

let app;
let base;

before(async () => {
  const orders = new Orders();
  for (let i = 1; i <= 15; i++) orders.add({ customer: `Customer ${i}`, lines: [{ product: 'Tea', quantity: 1, price: 1 }] });
  app = createApp(orders);
  await new Promise((resolve) => app.listen(0, resolve));
  base = `http://127.0.0.1:${app.address().port}`;
});

after(() => new Promise((resolve) => app.close(resolve)));

async function get(path) {
  const res = await fetch(base + path);
  return { status: res.status, body: await res.json() };
}

const ids = (list) => list.map((o) => o.id);
const range = (from, to) => Array.from({ length: to - from + 1 }, (_, i) => from + i);

test('GET /orders defaults to page 1 with 10 orders', async () => {
  const { status, body } = await get('/orders');
  assert.equal(status, 200);
  assert.ok(Array.isArray(body));
  assert.equal(body.length, 10);
  assert.deepEqual(ids(body), range(1, 10));
});

test('GET /orders?page=2&pageSize=10 returns orders 11-15', async () => {
  const { status, body } = await get('/orders?page=2&pageSize=10');
  assert.equal(status, 200);
  assert.ok(Array.isArray(body));
  assert.equal(body.length, 5);
  assert.deepEqual(ids(body), range(11, 15));
});

test('GET /orders?page=2 uses the default page size', async () => {
  const explicit = await get('/orders?page=2&pageSize=10');
  const { status, body } = await get('/orders?page=2');
  assert.equal(status, 200);
  assert.deepEqual(body, explicit.body);
});

test('GET /orders?pageSize=5 uses the default page', async () => {
  const { status, body } = await get('/orders?pageSize=5');
  assert.equal(status, 200);
  assert.deepEqual(ids(body), range(1, 5));
});

test('pageSize=100 is allowed and returns all 15 orders', async () => {
  const { status, body } = await get('/orders?page=1&pageSize=100');
  assert.equal(status, 200);
  assert.deepEqual(ids(body), range(1, 15));
});

test('pageSize=101 is refused with 400 and a message', async () => {
  const { status, body } = await get('/orders?page=1&pageSize=101');
  assert.equal(status, 400);
  assert.equal(typeof body.message, 'string');
  assert.ok(body.message.length > 0);
});

for (const value of ['0', '-1', '1.5', 'abc']) {
  test(`page=${value} is refused with 400 and a message`, async () => {
    const { status, body } = await get(`/orders?page=${encodeURIComponent(value)}`);
    assert.equal(status, 400);
    assert.equal(typeof body.message, 'string');
    assert.ok(body.message.length > 0);
  });

  test(`pageSize=${value} is refused with 400 and a message`, async () => {
    const { status, body } = await get(`/orders?pageSize=${encodeURIComponent(value)}`);
    assert.equal(status, 400);
    assert.equal(typeof body.message, 'string');
    assert.ok(body.message.length > 0);
  });
}

test('a page beyond the last one is an empty array, not an error', async () => {
  const { status, body } = await get('/orders?page=99&pageSize=10');
  assert.equal(status, 200);
  assert.deepEqual(body, []);
});

test('parsePaging applies defaults and limits', () => {
  assert.deepEqual(parsePaging(), { page: 1, pageSize: 10 });
  assert.deepEqual(parsePaging({ page: '3', pageSize: '100' }), { page: 3, pageSize: 100 });
  assert.throws(() => parsePaging({ pageSize: '101' }), /at most 100/);
  assert.throws(() => parsePaging({ page: '' }), /positive whole number/);
});

test('Orders.page slices in insertion order', () => {
  const o = new Orders();
  for (let i = 0; i < 3; i++) o.add({ customer: 'C', lines: [{ product: 'Tea', quantity: 1, price: 1 }] });
  assert.deepEqual(o.page({ page: 2, pageSize: 2 }).map((x) => x.id), [3]);
  assert.deepEqual(o.page({ page: 3, pageSize: 2 }), []);
});
