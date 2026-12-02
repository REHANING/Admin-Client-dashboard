/**
 * Creates a demo "production" WordPress site on the local Docker stack (demo on
 * this computer, not connected to PKHosting),
 * so the staging pipeline has a live site to clone and deploy to.
 *
 *   npm run demo:site -- demo-store.pk 8081     create (idempotent)
 *   npm run demo:site -- --down                 remove every pkh-* container/volume/database
 */
const S = require('./stack');

const ADMIN_USER = 'admin';
const ADMIN_PASSWORD = process.env.DEMO_WP_ADMIN_PASSWORD || 'DemoAdmin@123';

const createSite = async (domain, port) => {
  const site = S.names(domain);
  console.log(`▶ Hosting stack: network ${S.NET}, database server ${S.DB}`);
  await S.ensureDatabaseServer();

  if (await S.isRunning(site.container)) {
    console.log(`✔ ${domain} already running at http://localhost:${await S.hostPort(site.container)}`);
    return;
  }

  console.log(`▶ Database ${site.db} (user ${site.dbUser})`);
  const dbPassword = await S.createDatabase(site, { drop: true });
  if (!(await S.exists('volume', site.files))) await S.docker(['volume', 'create', '--label', 'pkh.managed=true', site.files]);

  console.log(`▶ Starting ${site.container} on port ${port}`);
  await S.startSite(site, { port, dbPassword, environment: 'production' });
  await S.waitFor(async () => { try { await S.docker(['exec', site.container, 'test', '-f', '/var/www/html/wp-config.php']); return true; } catch { return false; } }, { what: 'WordPress files' });

  const wp = (args) => S.wp(site, args, { dbUser: site.dbUser, dbPassword });
  const url = `http://localhost:${port}`;
  console.log('▶ Installing WordPress');
  await wp(['core', 'install', `--url=${url}`, '--title=Demo Store', `--admin_user=${ADMIN_USER}`, `--admin_password=${ADMIN_PASSWORD}`, `--admin_email=admin@${domain}`, '--skip-email']);
  await wp(['option', 'update', 'blogdescription', 'Handmade fashion from Lahore']);
  await wp(['rewrite', 'structure', '/%postname%/']);

  console.log('▶ Adding content');
  const home = await wp(['post', 'create', '--post_type=page', '--post_status=publish', '--post_title=Welcome to Demo Store', '--porcelain',
    '--post_content=<!-- wp:paragraph --><p>Handmade kurtas and shawls, delivered across Pakistan.</p><!-- /wp:paragraph --><!-- wp:heading --><h2>Eid Sale: 20% off everything</h2><!-- /wp:heading --><!-- wp:paragraph --><p>Free delivery on orders over Rs 5,000.</p><!-- /wp:paragraph -->']);
  await wp(['option', 'update', 'show_on_front', 'page']);
  await wp(['option', 'update', 'page_on_front', home.trim()]);
  await wp(['post', 'create', '--post_status=publish', '--post_title=New winter collection is here', '--post_content=Warm shawls in 12 colours.']);
  for (const [user, email] of [['ayesha', 'ayesha@example.com'], ['hamza', 'hamza@example.com']]) {
    // eslint-disable-next-line no-await-in-loop
    await wp(['user', 'create', user, email, '--role=customer', '--porcelain']).catch(() => wp(['user', 'create', user, email, '--role=subscriber', '--porcelain']));
  }

  console.log(`\n✔ Production site ready: ${url}`);
  console.log(`  WordPress admin: ${url}/wp-admin  (${ADMIN_USER} / ${ADMIN_PASSWORD})`);
};

const down = async () => {
  const ids = await S.docker(['ps', '-aq', '--filter', 'label=pkh.managed=true']);
  if (ids) await S.docker(['rm', '-f', ...ids.split(/\s+/)]);
  const vols = await S.docker(['volume', 'ls', '-q', '--filter', 'label=pkh.managed=true']);
  if (vols) await S.docker(['volume', 'rm', '-f', ...vols.split(/\s+/)]);
  if (await S.exists('volume', 'pkh-mysql-data')) await S.docker(['volume', 'rm', '-f', 'pkh-mysql-data']);
  if (await S.exists('network', S.NET)) await S.docker(['network', 'rm', S.NET]);
  console.log('✔ Removed all pkh-* containers, volumes and the network');
};

const [arg1, arg2] = process.argv.slice(2);
(arg1 === '--down' ? down() : createSite(arg1 || 'demo-store.pk', Number(arg2) || 8081)).catch((e) => {
  console.error('✖', e.message);
  process.exit(1);
});
