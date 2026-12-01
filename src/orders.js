// The unit price of a line: unitPrice is the current name, price is kept for existing callers.
export function lineUnitPrice(line) {
  return line.unitPrice ?? line.price;
}

// Rounds a money amount to 2 decimals; adding EPSILON keeps values such as 0.1 + 0.2 from
// leaving floating-point noise behind after rounding.
export function roundMoney(amount) {
  return Math.round((amount + Number.EPSILON) * 100) / 100;
}

// The orders store: in memory, so the API runs with no database.
export class Orders {
  #items = new Map();
  #next = 1;

  add({ customer, lines } = {}) {
    if (customer !== undefined && customer !== null && (typeof customer !== 'string' || customer.length === 0)) {
      throw new Error('customer must be a non-empty string');
    }
    if (!Array.isArray(lines) || lines.length === 0) throw new Error('an order needs at least one line');
    for (const l of lines) {
      if (l.product !== undefined && l.product !== null && (typeof l.product !== 'string' || l.product.length === 0)) {
        throw new Error('a line product must be a non-empty string');
      }
      if (!(l.quantity > 0) || !(lineUnitPrice(l) >= 0)) throw new Error('each line needs a quantity above 0 and a price');
      if (l.discount !== undefined) {
        if (typeof l.discount !== 'number' || !Number.isFinite(l.discount) || l.discount < 0) {
          throw new Error('a line discount must be a non-negative finite number');
        }
        if (l.discount > l.quantity * lineUnitPrice(l)) {
          throw new Error('a line discount must not exceed the line amount');
        }
      }
    }
    const id = this.#next++;
    const order = { id, customer, lines, createdAt: new Date().toISOString() };
    this.#items.set(id, order);
    return order;
  }

  get(id) { return this.#items.get(Number(id)) ?? null; }

  list() { return [...this.#items.values()]; }

  // One page of orders, in the order they were added; a page past the end is empty.
  page({ page, pageSize }) {
    const start = (page - 1) * pageSize;
    return this.list().slice(start, start + pageSize);
  }

  // The order total: each line's quantity × unit price less its discount, rounded to 2 decimals.
  total(id) {
    const o = this.get(id);
    if (!o) return null;
    const sum = o.lines.reduce((acc, l) => acc + l.quantity * lineUnitPrice(l) - (l.discount ?? 0), 0);
    return roundMoney(sum);
  }
}

export const DEFAULT_PAGE = 1;
export const DEFAULT_PAGE_SIZE = 10;
export const MAX_PAGE_SIZE = 100;

// Reads page and pageSize from query parameters (strings or null when absent).
// Throws with a message when a value is not a positive whole number or pageSize is above the maximum.
export function parsePaging({ page = null, pageSize = null } = {}) {
  const read = (name, raw, fallback) => {
    if (raw === null) return fallback;
    if (!/^\d+$/.test(raw) || Number(raw) < 1) throw new Error(`${name} must be a positive whole number`);
    return Number(raw);
  };
  const result = { page: read('page', page, DEFAULT_PAGE), pageSize: read('pageSize', pageSize, DEFAULT_PAGE_SIZE) };
  if (result.pageSize > MAX_PAGE_SIZE) throw new Error(`pageSize must be at most ${MAX_PAGE_SIZE}`);
  return result;
}
