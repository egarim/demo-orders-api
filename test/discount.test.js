import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { Orders } from '../src/orders.js';
import { createApp } from '../src/server.js';

let app;
let base;

before(async () => {
  app = createApp(new Orders());
  await new Promise((resolve) => app.listen(0, resolve));
  base = `http://127.0.0.1:${app.address().port}`;
});

after(() => new Promise((resolve) => app.close(resolve)));

async function request(method, path, body) {
  const res = await fetch(base + path, {
    method,
    headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return { status: res.status, body: await res.json() };
}

const postOrder = (body) => request('POST', '/orders', body);
const getOrder = (id) => request('GET', `/orders/${id}`);
async function orderCount() {
  const { status, body } = await request('GET', '/orders?pageSize=100');
  assert.equal(status, 200);
  return body.length;
}

test('a line discount is applied to the order total', async () => {
  const created = await postOrder({ lines: [{ quantity: 2, unitPrice: 10, discount: 5 }] });
  assert.equal(created.status, 201);
  const { status, body } = await getOrder(created.body.id);
  assert.equal(status, 200);
  assert.equal(body.total, 15);
});

test('discounts are applied to every line of an order', async () => {
  const created = await postOrder({ lines: [{ quantity: 1, unitPrice: 20 }, { quantity: 2, unitPrice: 9.99, discount: 1.99 }] });
  assert.equal(created.status, 201);
  const { status, body } = await getOrder(created.body.id);
  assert.equal(status, 200);
  assert.equal(body.total, 37.99);
});

test('a discount equal to the line amount makes the order total 0', async () => {
  const created = await postOrder({ lines: [{ quantity: 1, unitPrice: 10, discount: 10 }] });
  assert.equal(created.status, 201);
  const { status, body } = await getOrder(created.body.id);
  assert.equal(status, 200);
  assert.equal(body.total, 0);
});

test('a total is rounded to 2 decimals without floating-point noise', async () => {
  const created = await postOrder({ lines: [{ quantity: 1, unitPrice: 0.1, discount: 0 }, { quantity: 1, unitPrice: 0.2, discount: 0 }] });
  assert.equal(created.status, 201);
  const { status, body } = await getOrder(created.body.id);
  assert.equal(status, 200);
  assert.equal(body.total, 0.3);
});

test('a total with an extra decimal is rounded to 2 decimals', async () => {
  const created = await postOrder({ lines: [{ quantity: 2, unitPrice: 10, discount: 1.999 }] });
  assert.equal(created.status, 201);
  const { status, body } = await getOrder(created.body.id);
  assert.equal(status, 200);
  assert.equal(body.total, 18);
});

for (const [name, discount] of [['negative', -1], ['above the line amount', 11], ['not a number', 'abc']]) {
  test(`a discount that is ${name} is refused and adds no order`, async () => {
    const before = await orderCount();
    const { status, body } = await postOrder({ lines: [{ quantity: 1, unitPrice: 10, discount }] });
    assert.equal(status, 400);
    assert.equal(typeof body.message, 'string');
    assert.ok(body.message.length > 0);
    assert.equal(await orderCount(), before);
  });
}

test('Orders validates discounts in the store', () => {
  const orders = new Orders();
  assert.throws(() => orders.add({ lines: [{ quantity: 1, unitPrice: 10, discount: -1 }] }), /non-negative finite number/);
  assert.throws(() => orders.add({ lines: [{ quantity: 1, unitPrice: 10, discount: 11 }] }), /not exceed/);
  assert.throws(() => orders.add({ lines: [{ quantity: 1, unitPrice: 10, discount: 'abc' }] }), /non-negative finite number/);
  assert.throws(() => orders.add({ lines: [{ quantity: 1, unitPrice: 10, discount: Infinity }] }), /non-negative finite number/);
  assert.equal(orders.list().length, 0);
});
