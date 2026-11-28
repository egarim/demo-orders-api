// The orders store: in memory, so the API runs with no database.
export class Orders {
  #items = new Map();
  #next = 1;

  add({ customer, lines }) {
    if (!customer || typeof customer !== 'string') throw new Error('customer is required');
    if (!Array.isArray(lines) || lines.length === 0) throw new Error('an order needs at least one line');
    for (const l of lines) {
      if (!l.product || !(l.quantity > 0) || !(l.price >= 0)) throw new Error('each line needs a product, a quantity above 0 and a price');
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

  total(id) {
    const o = this.get(id);
    if (!o) return null;
    return o.lines.reduce((sum, l) => sum + l.quantity * l.price, 0);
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
