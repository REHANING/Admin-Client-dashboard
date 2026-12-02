/**
 * End-to-end lifecycle test of the Docker staging provider: 25 checks.
 *
 * IMPORTANT: this is a DEMO ON LOCAL DOCKER, NOT CONNECTED TO PKHOSTING.
 * It drives this project's own backend API (backend/, running on localhost),
 * which uses the Docker provider (backend/staging/providers/docker.js) to clone
 * and deploy a WordPress site that runs in Docker containers on this computer.
 * No PKHosting server, account or API is touched.
 *
 * Prerequisites (from backend/):
 *   1. Docker running, MongoDB running, `npm run seed` done once
 *   2. npm run demo:site -- demo-store.pk 8090      # the demo "live" WordPress site
 *   3. STAGING_PROVIDER=docker npm start             # this project's backend API
 *   4. npm run test:staging:docker                   # this script
 *
 * Environment overrides: STAGING_E2E_API (default http://localhost:5000/api),
 * STAGING_E2E_PROD (default http://localhost:8090), STAGING_E2E_DOMAIN (default demo-store.pk;
 * the seeded hosting subscription with this domain is used),
 * STAGING_DOCKER_DB_ROOT_PASSWORD (default pkh-local-root).
 *
 * Writes results to docs/staging-task/test-results/docker-lifecycle-results.json
 */
const { execFileSync } = require('child_process');
const http = require('http');
const fs = require('fs');
const path = require('path');

const API = process.env.STAGING_E2E_API || 'http://localhost:5000/api';
const PROD = process.env.STAGING_E2E_PROD || 'http://localhost:8090';
const DB_ROOT = process.env.STAGING_DOCKER_DB_ROOT_PASSWORD || 'pkh-local-root';
const DOMAIN = process.env.STAGING_E2E_DOMAIN || 'demo-store.pk';
const BACKEND_DIR = path.resolve(__dirname, '..', '..');
const DATA_DIR = path.resolve(BACKEND_DIR, process.env.STAGING_DOCKER_DATA || '.staging-data');
const BACKUP_DIR = path.join(DATA_DIR, 'backups');
const RESULTS_DIR = path.resolve(BACKEND_DIR, '..', 'docs', 'staging-task', 'test-results');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let pass = 0;
let fail = 0;
const results = [];
const check = (name, ok, detail) => {
  results.push({ name, ok: Boolean(ok) });
  if (ok) pass++;
  else fail++;
  console.log(ok ? '  PASS' : '  FAIL', name, ok ? '' : JSON.stringify(detail ?? ''));
};

const call = async (method, p, { token, body } = {}) => {
  const r = await fetch(API + p, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  return { status: r.status, json: await r.json().catch(() => null) };
};
const get1 = (url, auth) =>
  new Promise((resolve) => {
    http
      .get(url, { headers: auth ? { Authorization: `Basic ${Buffer.from(auth).toString('base64')}` } : {} }, (res) => {
        let b = '';
        res.setEncoding('utf8');
        res.on('data', (c) => (b += c));
        res.on('end', () => resolve({ status: res.statusCode, body: b }));
      })
      .on('error', () => resolve({ status: 0, body: '' }));
  });
const get = async (url, auth) => {
  for (let i = 0; i < 3; i++) {
    const r = await get1(url, auth);
    if (r.status) return r;
    await sleep(1000);
  }
  return { status: 0, body: '' };
};
const docker = (args) => execFileSync('docker', args, { encoding: 'utf8' }).trim();
const sql = (db, q) => docker(['exec', 'pkh-mysql', 'mariadb', '-uroot', `-p${DB_ROOT}`, '-N', ...(db ? [db] : []), '-e', q]);
const sqlProd = (q) => sql(require('../docker/stack').names(DOMAIN).db, q);

const waitIdle = async (token, id, label) => {
  const t0 = Date.now();
  for (let i = 0; i < 600; i++) {
    await sleep(1000);
    const r = await call('GET', `/staging/${id}`, { token });
    if (r.status === 404) return { deleted: true, secs: Math.round((Date.now() - t0) / 1000) };
    const { staging, latestLog } = r.json.data;
    if (!staging.currentAction) return { staging, log: latestLog, secs: Math.round((Date.now() - t0) / 1000) };
  }
  throw new Error(`${label} did not finish`);
};
const printLog = (log) => log.logs.forEach((l) => console.log(`      ${l.level === 'error' ? 'x' : '-'} ${l.message}`));

(async () => {
  for (let i = 0; i < 40; i++) {
    try {
      await fetch(API + '/health');
      break;
    } catch {
      await sleep(500);
    }
  }
  const login = await call('POST', '/auth/login', { body: { email: 'user@pkhosting.com', password: 'User@123' } });
  const token = login.json.data.token;

  const info = (await call('GET', '/staging/provider', { token })).json.data;
  console.log(`\nEnvironment: ${info.label} (provider "${info.name}", API ${API}, live demo site ${PROD})`);
  if (info.name !== 'docker') throw new Error('Start the backend with STAGING_PROVIDER=docker');

  const subs = (await call('GET', '/client/subscriptions', { token })).json.data;
  const hosting = subs.find((s) => s.domainName === DOMAIN && s.type === 'hosting');

  console.log('\n[0. remove seeded (simulated) staging records]');
  for (const e of (await call('GET', '/staging', { token })).json.data) {
    await call('DELETE', `/staging/${e._id}`, { token });
    await waitIdle(token, e._id, 'delete');
  }
  check('starting clean', (await call('GET', '/staging', { token })).json.data.length === 0);

  console.log('\n[1. provision: clone the demo "live" WordPress site]');
  const before = await get(PROD + '/');
  check('production site is live (HTTP 200) with "Eid Sale: 20% off"', before.status === 200 && before.body.includes('Eid Sale: 20% off'), before.status);
  const prov = await call('POST', '/staging/provision', { token, body: { subscriptionId: hosting._id, stagingPassword: 'Staging@12345' } });
  check('provision accepted (202)', prov.status === 202, prov.json);
  const id = prov.json.data.staging._id;
  let r = await waitIdle(token, id, 'provision');
  printLog(r.log);
  check(`provision finished: status ready (${r.secs}s)`, r.staging.status === 'ready' && r.log.status === 'success', r.staging.errorMessage);
  const STG = r.staging.previewUrl;
  check('staging got its own URL', /^http:\/\/localhost:81\d\d$/.test(STG), STG);
  check('staging is password protected (HTTP 401 without password)', (await get(STG + '/')).status === 401);
  const authed = await get(STG + '/', 'staging:Staging@12345');
  check('with password: HTTP 200, cloned content + STAGING banner', authed.status === 200 && authed.body.includes('Eid Sale: 20% off') && authed.body.includes('STAGING SITE'), authed.status);
  check('staging links point at staging URL (search-replace worked)', authed.body.includes(STG) && !authed.body.includes(PROD));
  const stgSlug = r.staging.stagingDomain.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40);
  const stgDbName = `wp_${stgSlug.replace(/-/g, '_')}`.slice(0, 60);
  const stgEmails = sql(stgDbName, 'SELECT GROUP_CONCAT(user_email) FROM wp_users');
  check('customer emails anonymised on staging', /user\d+@staging\.invalid/.test(stgEmails) && !stgEmails.includes('ayesha@example.com'), stgEmails);
  check('production emails untouched', sqlProd('SELECT GROUP_CONCAT(user_email) FROM wp_users').includes('ayesha@example.com'));

  console.log('\n[2. developer changes staging; live is unaffected]');
  const wpStg = (...a) =>
    docker(['run', '--rm', '--network', 'pkh-net', '--user', '33:33', '-e', 'HOME=/tmp', '-v', `pkh-files-${stgSlug}:/var/www/html`,
      '-e', 'WORDPRESS_DB_HOST=pkh-mysql', '-e', 'WORDPRESS_DB_USER=root', '-e', `WORDPRESS_DB_PASSWORD=${DB_ROOT}`, '-e', `WORDPRESS_DB_NAME=${stgDbName}`,
      'wordpress:cli-php8.2', 'wp', ...a]);
  const frontId = wpStg('option', 'get', 'page_on_front');
  wpStg('post', 'update', frontId, '--post_content=<!-- wp:paragraph --><p>Handmade kurtas and shawls, delivered across Pakistan.</p><!-- /wp:paragraph --><!-- wp:heading --><h2>Eid Sale: 30% off everything</h2><!-- /wp:heading --><!-- wp:paragraph --><p>New: same-day delivery in Lahore.</p><!-- /wp:paragraph -->');
  wpStg('option', 'update', 'blogname', 'Demo Store — Eid Collection');
  check('staging shows the new content (30% off)', (await get(STG + '/', 'staging:Staging@12345')).body.includes('Eid Sale: 30% off'));
  const prodMid = await get(PROD + '/');
  check('live site still shows the old content (20% off)', prodMid.body.includes('Eid Sale: 20% off') && !prodMid.body.includes('30% off'));

  console.log('\n[3. 1-click deploy to live (files + database, with backup)]');
  const backupsBefore = fs.existsSync(BACKUP_DIR) ? fs.readdirSync(BACKUP_DIR).length : 0;
  const dep = await call('POST', `/staging/${id}/deploy`, { token, body: { confirm: true, scope: 'full', createBackup: true } });
  check('deploy accepted (202)', dep.status === 202, dep.json);
  r = await waitIdle(token, id, 'deploy');
  printLog(r.log);
  check(`deploy finished successfully (${r.secs}s)`, r.log.status === 'success', r.staging.errorMessage);
  const prodAfter = await get(PROD + '/');
  check('LIVE site now shows the staging change (30% off, new title)', prodAfter.status === 200 && prodAfter.body.includes('Eid Sale: 30% off') && prodAfter.body.includes('Eid Collection'), prodAfter.status);
  check('live has no staging banner and no staging URLs', !prodAfter.body.includes('STAGING SITE') && !prodAfter.body.includes(STG));
  check('live user accounts preserved (real emails, not anonymised)', sqlProd('SELECT GROUP_CONCAT(user_email) FROM wp_users').includes('ayesha@example.com'));
  check('live is indexable again (blog_public=1)', sqlProd("SELECT option_value FROM wp_options WHERE option_name='blog_public'") === '1');
  const backupsAfter = fs.existsSync(BACKUP_DIR) ? fs.readdirSync(BACKUP_DIR) : [];
  check('pre-deploy backup written (SQL dump + files tarball)', backupsAfter.length === backupsBefore + 2 && backupsAfter.some((f) => f.endsWith('.sql')) && backupsAfter.some((f) => f.endsWith('-files.tar.gz')), backupsAfter);

  console.log('\n[4. settings: password protection on/off]');
  let s = await call('PATCH', `/staging/${id}/settings`, { token, body: { passwordProtected: false } });
  check('turn protection off -> staging opens without password', s.status === 200 && (await get(STG + '/')).status === 200);
  await call('PATCH', `/staging/${id}/settings`, { token, body: { passwordProtected: true, stagingPassword: 'NewPass@2026' } });
  check('turn on with new password -> 401 without, 200 with new password', (await get(STG + '/')).status === 401 && (await get(STG + '/', 'staging:NewPass@2026')).status === 200);

  console.log('\n[5. re-clone from live and reset]');
  wpStg('option', 'update', 'blogname', 'Temporary staging experiment');
  await call('POST', `/staging/${id}/clone`, { token });
  r = await waitIdle(token, id, 'clone');
  const afterClone = await get(STG + '/', 'staging:NewPass@2026');
  check(`re-clone refreshed staging from live (${r.secs}s)`, r.log.status === 'success' && afterClone.body.includes('Eid Collection') && !afterClone.body.includes('Temporary staging experiment'), r.staging.errorMessage);
  await call('POST', `/staging/${id}/reset`, { token });
  r = await waitIdle(token, id, 'reset');
  check(`reset rebuilt staging (${r.secs}s)`, r.log.status === 'success' && (await get(STG + '/', 'staging:NewPass@2026')).status === 200, r.staging.errorMessage);

  console.log('\n[6. destroy]');
  await call('DELETE', `/staging/${id}`, { token });
  r = await waitIdle(token, id, 'delete');
  const leftovers = docker(['ps', '-a', '--filter', `name=pkh-site-${stgSlug}`, '--format', '{{.Names}}']);
  const vols = docker(['volume', 'ls', '-q', '--filter', `name=pkh-files-${stgSlug}`]);
  const dbs = sql(null, `SHOW DATABASES LIKE '${stgDbName}'`);
  check('staging container, files volume and database removed', r.deleted && !leftovers && !vols && !dbs, { leftovers, vols, dbs });
  check('live site still up after staging deletion', (await get(PROD + '/')).status === 200);

  fs.mkdirSync(RESULTS_DIR, { recursive: true });
  fs.writeFileSync(
    path.join(RESULTS_DIR, 'docker-lifecycle-results.json'),
    JSON.stringify({ environment: info.label, ranAt: new Date().toISOString(), api: API, liveDemoSite: PROD, passed: pass, failed: fail, results }, null, 2),
  );
  console.log(`\n${pass} passed, ${fail} failed  (${info.label})`);
  process.exit(fail ? 1 : 0);
})().catch((e) => {
  console.error('FATAL', e);
  process.exit(1);
});
