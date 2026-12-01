import { createServer } from 'node:http';
import { Orders, parsePaging } from './orders.js';

function send(res, status, body) {
  res.writeHead(status, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(body));
}

// Builds the HTTP server around an orders store, so tests can hand in their own.
export function createApp(orders = new Orders()) {
  return createServer(async (req, res) => {
    const url = new URL(req.url, 'http://localhost');
    if (req.method === 'GET' && url.pathname === '/orders') {
      let paging;
      try { paging = parsePaging({ page: url.searchParams.get('page'), pageSize: url.searchParams.get('pageSize') }); }
      catch (e) { return send(res, 400, { error: e.message, message: e.message }); }
      return send(res, 200, orders.page(paging));
    }
    const one = url.pathname.match(/^\/orders\/(\d+)$/);
    if (req.method === 'GET' && one) {
      const o = orders.get(one[1]);
      return o ? send(res, 200, { ...o, total: orders.total(o.id) }) : send(res, 404, { error: 'not found' });
    }
    if (req.method === 'POST' && url.pathname === '/orders') {
      let raw = '';
      for await (const chunk of req) raw += chunk;
      try { return send(res, 201, orders.add(JSON.parse(raw || '{}'))); }
      catch (e) { return send(res, 400, { error: e.message, message: e.message }); }
    }
    send(res, 404, { error: 'not found' });
  });
}

export const server = createApp();

if (import.meta.url === `file://${process.argv[1]}`) server.listen(process.env.PORT ?? 3000);
