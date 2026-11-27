import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Orders } from '../src/orders.js';

test('an order is added and read back with its total', () => {
  const o = new Orders();
  const a = o.add({ customer: 'Northwind', lines: [{ product: 'Tea', quantity: 2, price: 3.5 }, { product: 'Cups', quantity: 1, price: 4 }] });
  assert.equal(o.get(a.id).customer, 'Northwind');
  assert.equal(o.total(a.id), 11);
});

test('an order without lines is refused', () => {
  assert.throws(() => new Orders().add({ customer: 'Northwind', lines: [] }), /at least one line/);
});

test('a line with no quantity is refused', () => {
  assert.throws(() => new Orders().add({ customer: 'Northwind', lines: [{ product: 'Tea', quantity: 0, price: 1 }] }), /quantity/);
});
