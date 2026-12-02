/**
 * Thin, promise-based wrapper around the `docker` CLI (no extra dependencies).
 * Used by the real Docker staging provider and the demo-site script.
 */
const { spawn } = require('child_process');
const fs = require('fs');
const http = require('http');

const DOCKER = process.env.DOCKER_BIN || 'docker';

/** Run `docker <args>`; resolves stdout (trimmed). `input` may be a string/Buffer or a readable stream. */
const docker = (args, { input, timeout = 10 * 60 * 1000, stdoutFile } = {}) =>
  new Promise((resolve, reject) => {
    const p = spawn(DOCKER, args, { windowsHide: true });
    let out = '';
    let err = '';
    const timer = setTimeout(() => { p.kill(); reject(new Error(`docker ${args.slice(0, 2).join(' ')} timed out`)); }, timeout);
    if (stdoutFile) p.stdout.pipe(fs.createWriteStream(stdoutFile));
    else p.stdout.on('data', (d) => { out += d; });
    p.stderr.on('data', (d) => { err += d; });
    p.on('error', (e) => { clearTimeout(timer); reject(new Error(`Cannot run docker: ${e.message}. Is Docker installed and running?`)); });
    p.on('close', (code) => {
      clearTimeout(timer);
      if (code === 0) return resolve(out.trim());
      const msg = (err || out).trim().split('\n').filter(Boolean).slice(-3).join(' | ');
      return reject(new Error(`docker ${args[0]} failed: ${msg || `exit ${code}`}`));
    });
    if (input && typeof input.pipe === 'function') input.pipe(p.stdin);
    else p.stdin.end(input || undefined);
  });

const exists = async (kind, name) => {
  try {
    await docker([kind, 'inspect', name]);
    return true;
  } catch {
    return false;
  }
};

const isRunning = async (container) => {
  try {
    return (await docker(['inspect', '-f', '{{.State.Running}}', container])) === 'true';
  } catch {
    return false;
  }
};

/** Host port mapped to a container's port 80 (e.g. "8081"), or null. */
const hostPort = async (container) => {
  try {
    const out = await docker(['port', container, '80/tcp']);
    const m = /:(\d+)\s*$/m.exec(out);
    return m ? Number(m[1]) : null;
  } catch {
    return null;
  }
};

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** GET a local URL; resolves { status, body }. */
const httpGet = (url, { auth, timeout = 15000 } = {}) =>
  new Promise((resolve) => {
    const headers = auth ? { Authorization: `Basic ${Buffer.from(auth).toString('base64')}` } : {};
    const req = http.get(url, { headers, timeout }, (res) => {
      let body = '';
      res.setEncoding('utf8');
      res.on('data', (c) => { if (body.length < 200000) body += c; });
      res.on('end', () => resolve({ status: res.statusCode, body, location: res.headers.location }));
    });
    req.on('timeout', () => { req.destroy(); resolve({ status: 0, body: '' }); });
    req.on('error', () => resolve({ status: 0, body: '' }));
  });

/** Poll until fn() is truthy (or throw after `tries`). */
const waitFor = async (fn, { tries = 60, delay = 1000, what = 'condition' } = {}) => {
  for (let i = 0; i < tries; i += 1) {
    // eslint-disable-next-line no-await-in-loop
    if (await fn()) return true;
    // eslint-disable-next-line no-await-in-loop
    await sleep(delay);
  }
  throw new Error(`Timed out waiting for ${what}`);
};

module.exports = { docker, exists, isRunning, hostPort, httpGet, waitFor, sleep };
