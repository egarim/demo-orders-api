import { createServer } from 'node:http';
import { Orders } from './orders.js';

const orders = new Orders();

function send(res, status, body) {
  res.writeHead(status, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(body));
}

export const server = createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  if (req.method === 'GET' && url.pathname === '/orders') return send(res, 200, orders.list());
  const one = url.pathname.match(/^\/orders\/(\d+)$/);
  if (req.method === 'GET' && one) {
    const o = orders.get(one[1]);
    return o ? send(res, 200, { ...o, total: orders.total(o.id) }) : send(res, 404, { error: 'not found' });
  }
  if (req.method === 'POST' && url.pathname === '/orders') {
    let raw = '';
    for await (const chunk of req) raw += chunk;
    try { return send(res, 201, orders.add(JSON.parse(raw || '{}'))); }
    catch (e) { return send(res, 400, { error: e.message }); }
  }
  send(res, 404, { error: 'not found' });
});

if (import.meta.url === `file://${process.argv[1]}`) server.listen(process.env.PORT ?? 3000);
