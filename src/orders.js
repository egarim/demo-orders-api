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

  total(id) {
    const o = this.get(id);
    if (!o) return null;
    return o.lines.reduce((sum, l) => sum + l.quantity * l.price, 0);
  }
}
