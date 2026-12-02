/**
 * Local "hosting server" made of Docker containers on this computer.
 * DEMO ON LOCAL DOCKER, NOT CONNECTED TO PKHOSTING. It lets the staging
 * pipeline do real file copies, database dumps and WP-CLI runs locally:
 *
 *   pkh-net                 private network (like the server's localhost)
 *   pkh-mysql               MariaDB server holding every site's database
 *   pkh-site-<slug>         one Apache + PHP + WordPress container per site
 *   pkh-files-<slug>        that site's document root (volume)
 *   pkh-auth-<slug>         staging basic-auth password file (volume)
 *
 * On a PKHosting hosting node (not connected; needs access) the same operations would map to the control panel / SSH
 * (see the task report's "Production mapping" table).
 */
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const { docker, exists, isRunning, hostPort, httpGet, waitFor } = require('./dockerCli');

const NET = 'pkh-net';
const DB = 'pkh-mysql';
const DB_ROOT_PW = process.env.STAGING_DOCKER_DB_ROOT_PASSWORD || 'pkh-local-root';
const IMG = {
  db: 'mariadb:11',
  wp: 'wordpress:6-php8.2-apache',
  cli: 'wordpress:cli-php8.2',
  tools: 'alpine:3.20',
};
const DATA_DIR = path.resolve(process.env.STAGING_DOCKER_DATA || path.join(__dirname, '..', '..', '.staging-data'));
const BACKUP_DIR = path.join(DATA_DIR, 'backups');
const TMP_DIR = path.join(DATA_DIR, 'tmp');
const STAGING_PORTS = [8100, 8199];

const slugOf = (domain) => domain.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40);
const dbNameOf = (slug) => `wp_${slug.replace(/-/g, '_')}`.slice(0, 60);
const names = (domain) => {
  const slug = slugOf(domain);
  return { slug, container: `pkh-site-${slug}`, files: `pkh-files-${slug}`, auth: `pkh-auth-${slug}`, db: dbNameOf(slug), dbUser: `u_${slug.replace(/-/g, '_')}`.slice(0, 32) };
};

const ensureDirs = () => [DATA_DIR, BACKUP_DIR, TMP_DIR].forEach((d) => fs.mkdirSync(d, { recursive: true }));

/** SQL as root on the shared MariaDB server. */
const sql = (statement, { db } = {}) => docker(['exec', '-i', DB, 'mariadb', '-uroot', `-p${DB_ROOT_PW}`, ...(db ? [db] : []), '-N', '-e', statement]);

const ensureNetwork = async () => {
  if (!(await exists('network', NET))) await docker(['network', 'create', NET]);
};

const ensureDatabaseServer = async () => {
  await ensureNetwork();
  if (!(await exists('container', DB))) {
    await docker(['run', '-d', '--name', DB, '--network', NET, '--restart', 'unless-stopped', '-e', `MARIADB_ROOT_PASSWORD=${DB_ROOT_PW}`, '-v', 'pkh-mysql-data:/var/lib/mysql', '--label', 'pkh.managed=true', IMG.db]);
  } else if (!(await isRunning(DB))) {
    await docker(['start', DB]);
  }
  // `mariadb-admin ping` reports "alive" even during first-run initialisation (and even when
  // auth fails), so wait for a real authenticated query to succeed twice, a few seconds apart.
  const canQuery = async () => { try { await sql('SELECT 1'); return true; } catch { return false; } };
  await waitFor(async () => (await canQuery()) && (await new Promise((r) => setTimeout(r, 3000)), canQuery()), { tries: 90, what: 'MariaDB to accept authenticated connections' });
};

/** Create (or recreate) a database + dedicated user; returns the generated password. */
const createDatabase = async ({ db, dbUser }, { drop = false } = {}) => {
  const pw = crypto.randomBytes(12).toString('base64url');
  await sql(`${drop ? `DROP DATABASE IF EXISTS \`${db}\`; ` : ''}CREATE DATABASE IF NOT EXISTS \`${db}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci; DROP USER IF EXISTS '${dbUser}'@'%'; CREATE USER '${dbUser}'@'%' IDENTIFIED BY '${pw}'; GRANT ALL PRIVILEGES ON \`${db}\`.* TO '${dbUser}'@'%'; FLUSH PRIVILEGES;`);
  return pw;
};

const dropDatabase = ({ db, dbUser }) => sql(`DROP DATABASE IF EXISTS \`${db}\`; DROP USER IF EXISTS '${dbUser}'@'%'; FLUSH PRIVILEGES;`);

/** Run a shell script in a throwaway Alpine container with the given volume mounts. */
const tools = (script, mounts = [], { input, env = {} } = {}) =>
  docker(['run', '--rm', '-i', ...mounts.flatMap((m) => ['-v', m]), ...Object.entries(env).flatMap(([k, v]) => ['-e', `${k}=${v}`]), IMG.tools, 'sh', '-c', script], { input });

/** Run WP-CLI against a site's files + database (runs as www-data uid 33, like Apache). */
const wp = (site, args, { dbPassword, dbUser } = {}) =>
  docker(['run', '--rm', '--network', NET, '--user', '33:33', '-e', 'HOME=/tmp', '-v', `${site.files}:/var/www/html`,
    '-e', `WORDPRESS_DB_HOST=${DB}`, '-e', `WORDPRESS_DB_USER=${dbUser || 'root'}`, '-e', `WORDPRESS_DB_PASSWORD=${dbPassword || DB_ROOT_PW}`, '-e', `WORDPRESS_DB_NAME=${site.db}`,
    IMG.cli, 'wp', ...args]);

/** Start an Apache/WordPress container for a site. */
const startSite = async (site, { port, dbPassword, environment = 'production', authVolume } = {}) => {
  if (await exists('container', site.container)) await docker(['rm', '-f', site.container]);
  await docker(['run', '-d', '--name', site.container, '--network', NET, '--restart', 'unless-stopped', '-p', `${port}:80`,
    '-v', `${site.files}:/var/www/html`, ...(authVolume ? ['-v', `${authVolume}:/etc/pkh-auth:ro`] : []),
    '-e', `WORDPRESS_DB_HOST=${DB}`, '-e', `WORDPRESS_DB_USER=${site.dbUser}`, '-e', `WORDPRESS_DB_PASSWORD=${dbPassword}`, '-e', `WORDPRESS_DB_NAME=${site.db}`,
    '-e', `WORDPRESS_CONFIG_EXTRA=define('WP_ENVIRONMENT_TYPE','${environment}');`,
    '--label', 'pkh.managed=true', '--label', `pkh.role=${environment}`, IMG.wp]);
  await waitFor(async () => (await httpGet(`http://localhost:${port}/`)).status > 0, { tries: 90, what: `${site.container} to answer HTTP` });
};

const removeSite = async (site, { volumes = true } = {}) => {
  if (await exists('container', site.container)) await docker(['rm', '-f', site.container]);
  if (volumes) {
    for (const v of [site.files, site.auth]) {
      // eslint-disable-next-line no-await-in-loop
      if (await exists('volume', v)) await docker(['volume', 'rm', '-f', v]);
    }
  }
};

/** Pick a free host port for a new staging site. */
const allocatePort = async () => {
  const out = await docker(['ps', '-a', '--filter', 'label=pkh.managed=true', '--format', '{{.Ports}}']);
  const used = new Set([...out.matchAll(/:(\d+)->80/g)].map((m) => Number(m[1])));
  for (let p = STAGING_PORTS[0]; p <= STAGING_PORTS[1]; p += 1) if (!used.has(p)) return p;
  throw new Error('No free staging port on this host');
};

const dumpDatabase = (db, file, { ignoreTables = [] } = {}) =>
  docker(['exec', DB, 'mariadb-dump', '-uroot', `-p${DB_ROOT_PW}`, '--single-transaction', '--skip-lock-tables', ...ignoreTables.map((t) => `--ignore-table=${db}.${t}`), db], { stdoutFile: file });

const importDatabase = (db, file) => docker(['exec', '-i', DB, 'mariadb', '-uroot', `-p${DB_ROOT_PW}`, db], { input: fs.createReadStream(file) });

const tableCount = async (db) => Number(await sql(`SELECT COUNT(*) FROM information_schema.tables WHERE table_schema='${db}'`));

const siteUrl = async (site) => (await sql("SELECT option_value FROM wp_options WHERE option_name='siteurl'", { db: site.db })).trim();

module.exports = {
  docker, NET, DB, DB_ROOT_PW, IMG, DATA_DIR, BACKUP_DIR, TMP_DIR,
  names, ensureDirs, ensureNetwork, ensureDatabaseServer, createDatabase, dropDatabase, sql, tools, wp,
  startSite, removeSite, allocatePort, dumpDatabase, importDatabase, tableCount, siteUrl, hostPort, isRunning, exists, httpGet, waitFor,
};
