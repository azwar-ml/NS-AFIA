/*
 * A stand-in for PSX during tests. It serves kse100.html (invented test data) and counts how often it is asked.
 *   GET /kse100       the invented page; each request adds one to the count
 *   GET /count        how many times /kse100 was requested
 *   GET /fail/on      from now on /kse100 answers 503, so a failed reading can be tested
 *   GET /fail/off     back to normal
 *   GET /kse100-broken  a page whose table fails the checks (never counted)
 * Listens on 127.0.0.1 only. PSX_FIXTURE_PORT changes the port (default 3298).
 */
const http = require('http');
const fs = require('fs');
const path = require('path');

const port = Number(process.env.PSX_FIXTURE_PORT || 3298);
const page = fs.readFileSync(path.join(__dirname, 'kse100.html'));
let count = 0;
let failing = false;

const text = (response, status, body) => {
  response.writeHead(status, { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' });
  response.end(body);
};

http
  .createServer((request, response) => {
    const { pathname } = new URL(request.url || '/', `http://127.0.0.1:${port}`);
    if (pathname === '/count') return text(response, 200, String(count));
    if (pathname === '/fail/on' || pathname === '/fail/off') {
      failing = pathname === '/fail/on';
      return text(response, 200, failing ? 'failing' : 'working');
    }
    if (pathname === '/kse100') {
      count += 1;
      if (failing) return text(response, 503, 'unavailable');
      response.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' });
      return response.end(page);
    }
    if (pathname === '/kse100-broken') {
      response.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' });
      return response.end('<table><thead><tr><th>SYMBOL</th></tr></thead><tbody></tbody></table>');
    }
    return text(response, 404, 'not found');
  })
  .listen(port, '127.0.0.1', () => console.log(`PSX fixture server on http://127.0.0.1:${port}`));
