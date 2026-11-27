# Demo Orders API

A small orders API (Node.js 20, no dependencies) used to try the Vivarium factory on an **existing** repository.

- `npm test` runs the tests (`node --test`, which finds `test/*.test.js`).
- `npm start` serves `GET /orders`, `GET /orders/:id` (with its total) and `POST /orders` on port 3000.

Orders are kept in memory. Ideas for first tasks: paging on `GET /orders`, a discount per line, an export of orders as CSV.
