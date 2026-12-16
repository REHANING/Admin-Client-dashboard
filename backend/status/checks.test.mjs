import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import http from 'node:http';

process.env.MONGO_URI ||= 'mongodb://127.0.0.1:27017/unused-in-this-test';
process.env.JWT_SECRET ||= 'test-only';
process.env.STATUS_CHECK_TIMEOUT_MS = '300';
const { httpCheck, publicReason } = await import('./checks.js');

let server;
let base;
beforeAll(async () => {
  server = http.createServer((req, res) => {
    if (req.url === '/slow') return setTimeout(() => res.end('late'), 1000);
    res.statusCode = req.url === '/broken' ? 503 : 200;
    res.end('x');
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${server.address().port}`;
});
afterAll(() => new Promise((r) => server.close(r)));

describe('httpCheck', () => {
  it('passes on 200', async () => {
    expect(await httpCheck(`${base}/ok`)()).toMatchObject({ ok: true, reason: null });
  });
  it('fails with the HTTP status on 5xx', async () => {
    expect(await httpCheck(`${base}/broken`)()).toMatchObject({ ok: false, reason: 'HTTP 503' });
  });
  it('fails with "timed out" when the answer is too slow', async () => {
    expect(await httpCheck(`${base}/slow`)()).toMatchObject({ ok: false, reason: 'timed out' });
  });
  it('fails with "connection refused" when nothing listens', async () => {
    // A port that was just freed. Windows retries a refused connect for ~2 s, so allow more time here.
    const tmp = http.createServer();
    await new Promise((r) => tmp.listen(0, '127.0.0.1', r));
    const { port } = tmp.address();
    await new Promise((r) => tmp.close(r));
    expect(await httpCheck(`http://127.0.0.1:${port}/`, { timeoutMs: 8000 })()).toMatchObject({ ok: false, reason: 'connection refused' });
  }, 15000);
  it('reports a timeout as "timed out"', () => {
    expect(publicReason(new DOMException('The operation was aborted due to timeout', 'TimeoutError'))).toBe('timed out');
  });
});

describe('publicReason', () => {
  it('never leaks hosts or messages', () => {
    expect(publicReason(new Error('getaddrinfo ENOTFOUND secret.internal'))).toBe('host not found');
    expect(publicReason(new Error('something odd at /var/app/x.js:10'))).toBe('check failed');
  });
});
