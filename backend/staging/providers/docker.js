/**
 * REAL staging provider: provisions, clones, deploys, resets and deletes staging
 * copies of a WordPress site on the local Docker "hosting server" (see ../docker/stack.js).
 *
 * Each pipeline step key (see utils/stagingEngine.js) maps to a function that does
 * the actual work and writes its real output to the deployment log via ctx.log().
 *
 * Safety rules:
 *   - Production files/DB are only READ during provision/clone/reset.
 *   - Deploy takes a full backup (DB dump + files tarball) before touching production.
 *   - Deploy never copies wp-config.php, the staging .htaccess or the staging
 *     safety plugin to production, and never overwrites live user accounts
 *     (wp_users / wp_usermeta), because staging copies are anonymised.
 */
const fs = require('fs');
const path = require('path');
const S = require('../docker/stack');

const STAGING_MU_PLUGIN = `<?php
/**
 * Plugin Name: PKHosting staging safety
 * Description: Added automatically to staging copies. Blocks outgoing email and labels the site as staging.
 */
add_filter('pre_wp_mail', '__return_false'); // never email real customers from staging
add_action('wp_body_open', function () {
  echo '<div style="background:#f59e0b;color:#111827;text-align:center;padding:8px 12px;font:600 14px/1.4 system-ui,sans-serif;position:relative;z-index:99999">STAGING SITE &middot; changes here are not live &middot; emails disabled &middot; hidden from search engines</div>';
});
add_action('admin_notices', function () {
  echo '<div class="notice notice-warning"><p><strong>PKHosting staging copy.</strong> Outgoing email is disabled. Deploy to live from your PKHosting dashboard.</p></div>';
});
`;

const AUTH_BLOCK_START = '# BEGIN PKHosting staging protection';
const AUTH_BLOCK_END = '# END PKHosting staging protection';
const AUTH_BLOCK = `${AUTH_BLOCK_START}\nAuthType Basic\nAuthName "PKHosting staging"\nAuthUserFile /etc/pkh-auth/.htpasswd\nRequire valid-user\n${AUTH_BLOCK_END}\n`;

const fmtBytes = (n) => (n > 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.round(n / 1024)} KB`);
const stamp = () => new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);

const prodOf = (env) => S.names(env.productionDomain);
const stgOf = (env) => S.names(env.stagingDomain);

/** Staging host port: from this run, the saved preview URL, the running container, or a new allocation. */
const ensurePort = async (ctx) => {
  if (!ctx.state.port) {
    const saved = Number(String(ctx.env.previewUrl || '').split(':').pop());
    ctx.state.port = saved || (await S.hostPort(stgOf(ctx.env).container)) || (await S.allocatePort());
  }
  return ctx.state.port;
};

/** Remove + optionally re-add the basic-auth block at the top of the staging .htaccess. */
const setProtection = async (stg, enabled) => {
  const script = `cd /dst && touch .htaccess && awk '/${AUTH_BLOCK_START}/{skip=1} !skip{print} /${AUTH_BLOCK_END}/{skip=0}' .htaccess > .h.tmp && ${enabled ? 'cat /dev/stdin .h.tmp > .htaccess' : 'mv .h.tmp .htaccess'}; rm -f .h.tmp; chown 33:33 .htaccess`;
  await S.tools(script, [`${stg.files}:/dst`], { input: enabled ? AUTH_BLOCK : '' });
};

const writePasswordFile = (stg, username, password) =>
  S.tools('printf "%s:%s\\n" "$U" "$(cryptpw -m sha512 "$P")" > /auth/.htpasswd && chmod 644 /auth/.htpasswd', [`${stg.auth}:/auth`], { env: { U: username, P: password } });

/** Clone production files into staging (wipes staging docroot first). */
const copyFiles = async (from, to) => {
  const out = await S.tools('rm -rf /dst/* /dst/.[!.]* 2>/dev/null; cp -a /src/. /dst/ && echo "$(find /dst -type f | wc -l) $(du -sb /dst | cut -f1)"', [`${from.files}:/src:ro`, `${to.files}:/dst`]);
  const [files, bytes] = out.trim().split(/\s+/).map(Number);
  return { files, bytes };
};

const STEPS = {
  /* ── allocate ── */
  'allocate.container': async (ctx) => {
    S.ensureDirs();
    await S.ensureDatabaseServer();
    const prod = prodOf(ctx.env);
    if (!(await S.isRunning(prod.container))) {
      throw new Error(`Production site ${ctx.env.productionDomain} is not running on this host (container ${prod.container}). Run: npm run demo:site -- ${ctx.env.productionDomain}`);
    }
    const stg = stgOf(ctx.env);
    for (const v of [stg.files, stg.auth]) {
      // eslint-disable-next-line no-await-in-loop
      if (!(await S.exists('volume', v))) await S.docker(['volume', 'create', '--label', 'pkh.managed=true', v]);
    }
    ctx.state.port = ctx.state.port || (await S.allocatePort());
    await ctx.log(`Created isolated volumes ${stg.files}, ${stg.auth} in local Docker (demo, not PKHosting)`);
  },
  'allocate.route': async (ctx) => {
    const prodPort = await S.hostPort(prodOf(ctx.env).container);
    await ctx.update({ previewUrl: `http://localhost:${ctx.state.port}`, productionPreviewUrl: `http://localhost:${prodPort}`, providerName: 'docker' });
    await ctx.log(`Route ${ctx.env.stagingDomain} → http://localhost:${ctx.state.port} (local stand-in for the DNS record)`);
  },

  /* ── files ── */
  'files.snapshot': async (ctx) => {
    const prod = prodOf(ctx.env);
    ctx.state.prodUrl = await S.siteUrl(prod);
    const size = await S.tools('du -sh /src | cut -f1', [`${prod.files}:/src:ro`]);
    await ctx.log(`Production docroot ${prod.files}: ${size} · site URL ${ctx.state.prodUrl}`);
  },
  'files.sync': async (ctx) => {
    const { files, bytes } = await copyFiles(prodOf(ctx.env), stgOf(ctx.env));
    await ctx.log(`Copied ${files.toLocaleString()} files (${fmtBytes(bytes)}) production → staging`);
  },
  'files.media': async (ctx) => {
    const n = await S.tools('find /dst/wp-content/uploads -type f 2>/dev/null | wc -l', [`${stgOf(ctx.env).files}:/dst:ro`]);
    await ctx.log(`Media library: ${Number(n)} uploaded file(s) included`);
  },
  'reset.wipe': async (ctx) => {
    const stg = stgOf(ctx.env);
    if (await S.exists('container', stg.container)) await S.docker(['rm', '-f', stg.container]);
    await S.dropDatabase(stg).catch(() => {});
    await S.tools('rm -rf /dst/* /dst/.[!.]* 2>/dev/null; true', [`${stg.files}:/dst`]);
    await ensurePort(ctx);
    await ctx.log('Staging container, database and files removed');
  },

  /* ── database ── */
  'db.export': async (ctx) => {
    const prod = prodOf(ctx.env);
    ctx.state.dump = path.join(S.TMP_DIR, `${prod.slug}-${stamp()}.sql`);
    await S.dumpDatabase(prod.db, ctx.state.dump);
    await ctx.log(`Exported ${prod.db}: ${await S.tableCount(prod.db)} tables, ${fmtBytes(fs.statSync(ctx.state.dump).size)}`);
  },
  'db.import': async (ctx) => {
    const stg = stgOf(ctx.env);
    ctx.state.dbPassword = await S.createDatabase(stg, { drop: true });
    await S.importDatabase(stg.db, ctx.state.dump);
    fs.rmSync(ctx.state.dump, { force: true });
    await ctx.log(`Imported into isolated database ${stg.db} (${await S.tableCount(stg.db)} tables, dedicated DB user ${stg.dbUser})`);
  },
  'db.sanitize': async (ctx) => {
    const stg = stgOf(ctx.env);
    const n = await S.sql("UPDATE wp_users SET user_email = CONCAT('user', ID, '@staging.invalid') WHERE ID <> 1; SELECT ROW_COUNT();", { db: stg.db });
    await S.sql("UPDATE wp_options SET option_value='0' WHERE option_name='blog_public'", { db: stg.db });
    await S.tools('mkdir -p /dst/wp-content/mu-plugins && cat > /dst/wp-content/mu-plugins/pkh-staging.php && chown -R 33:33 /dst/wp-content/mu-plugins', [`${stg.files}:/dst`], { input: STAGING_MU_PLUGIN });
    await ctx.log(`Sanitised: ${Number(n) || 0} customer email(s) anonymised, outgoing email disabled (mu-plugin), search engines blocked`);
  },
  'db.rewrite': async (ctx) => {
    const stg = stgOf(ctx.env);
    const to = `http://localhost:${await ensurePort(ctx)}`;
    const out = await S.wp(stg, ['search-replace', ctx.state.prodUrl, to, '--all-tables', '--skip-columns=guid', '--report-changed-only'], { dbUser: stg.dbUser, dbPassword: ctx.state.dbPassword });
    const m = /Made (\d+) replacements?/i.exec(out) || /Success: (\d+)/i.exec(out);
    await ctx.log(`WP-CLI search-replace ${ctx.state.prodUrl} → ${to}: ${m ? m[1] : '?'} replacement(s)`);
  },

  /* ── config ── */
  'config.ssl': async (ctx) => ctx.log('Local stand-in serves HTTP. On a real hosting server this step would request the staging SSL certificate (AutoSSL / Let’s Encrypt).', 'warn'),
  'config.runtime': async (ctx) => {
    const phpNote = ctx.env.phpVersion === '8.2' ? 'PHP 8.2' : `requested PHP ${ctx.env.phpVersion}; the local image runs PHP 8.2`;
    await ctx.log(`Runtime: Apache + ${phpNote}`);
  },
  // (Re)start the staging container with the database credentials created in this run.
  'config.env': async (ctx) => {
    const stg = stgOf(ctx.env);
    const port = await ensurePort(ctx);
    await S.startSite(stg, { port, dbPassword: ctx.state.dbPassword, environment: 'staging', authVolume: stg.auth });
    await ctx.log(`Started ${stg.container} on port ${port} with its own DB user (credentials injected as env vars, WP_ENVIRONMENT_TYPE=staging)`);
  },
  'config.protect': async (ctx) => {
    const stg = stgOf(ctx.env);
    if (ctx.opts.stagingPassword) await writePasswordFile(stg, ctx.env.stagingUsername || 'staging', ctx.opts.stagingPassword);
    await setProtection(stg, Boolean(ctx.env.passwordProtected));
    await ctx.log(ctx.env.passwordProtected ? 'HTTP Basic Auth enabled (password stored as SHA-512 crypt hash)' : 'Password protection off (site is still hidden from search engines)');
  },
  'config.cache': async (ctx) => {
    const stg = stgOf(ctx.env);
    await S.wp(stg, ['cache', 'flush'], { dbUser: stg.dbUser, dbPassword: ctx.state.dbPassword }).catch(() => {});
    const auth = ctx.env.passwordProtected && ctx.opts.stagingPassword ? `${ctx.env.stagingUsername || 'staging'}:${ctx.opts.stagingPassword}` : undefined;
    const url = `http://localhost:${await ensurePort(ctx)}/`;
    const anon = await S.httpGet(url);
    const res = auth ? await S.httpGet(url, { auth }) : anon;
    // When protected and we don't hold the plaintext password (re-clone/reset), a 401 proves
    // the site is up AND the password wall is active.
    const healthy = [200, 301, 302].includes(res.status) || (ctx.env.passwordProtected && !auth && res.status === 401);
    if (!healthy) throw new Error(`Staging health check failed: ${url} → HTTP ${res.status}`);
    const detail = auth ? ` (without password: HTTP ${anon.status})` : ctx.env.passwordProtected ? ' (password wall active)' : '';
    await ctx.log(`Health check ${url} → HTTP ${res.status}${detail}`, 'success');
  },

  /* ── deploy ── */
  'deploy.preflight': async (ctx) => {
    const prod = prodOf(ctx.env);
    const stg = stgOf(ctx.env);
    for (const c of [prod.container, stg.container, S.DB]) {
      // eslint-disable-next-line no-await-in-loop
      if (!(await S.isRunning(c))) throw new Error(`Pre-flight failed: ${c} is not running`);
    }
    ctx.state.prodUrl = await S.siteUrl(prod);
    ctx.state.stgUrl = await S.siteUrl(stg);
    await ctx.log(`Production ${ctx.state.prodUrl} and staging ${ctx.state.stgUrl} are running · database server reachable`);
  },
  'deploy.scope': async () => {},
  'deploy.backup': async (ctx) => {
    S.ensureDirs();
    const prod = prodOf(ctx.env);
    const base = path.join(S.BACKUP_DIR, `${prod.slug}-pre-deploy-${stamp()}`);
    await S.dumpDatabase(prod.db, `${base}.sql`);
    await S.docker(['run', '--rm', '-v', `${prod.files}:/src:ro`, '-v', `${S.BACKUP_DIR}:/backup`, S.IMG.tools, 'tar', 'czf', `/backup/${path.basename(base)}-files.tar.gz`, '-C', '/src', '.']);
    const size = fs.statSync(`${base}.sql`).size + fs.statSync(`${base}-files.tar.gz`).size;
    ctx.state.backup = path.basename(base);
    await ctx.log(`Backup saved: ${path.basename(base)}.sql + -files.tar.gz (${fmtBytes(size)}). Restorable if anything goes wrong.`);
  },
  'deploy.maintenance_on': async (ctx) => {
    await S.tools('echo "<?php \\$upgrading = time(); ?>" > /dst/.maintenance && chown 33:33 /dst/.maintenance', [`${prodOf(ctx.env).files}:/dst`]);
    await ctx.log('Production maintenance mode ON (.maintenance)');
  },
  'deploy.files': async (ctx) => {
    const out = await S.tools(
      "cd /src && tar cf - --exclude=./wp-config.php --exclude=./.htaccess --exclude=./.maintenance --exclude=./wp-content/mu-plugins/pkh-staging.php . | (cd /dst && tar xf -) && find /src -type f | wc -l",
      [`${stgOf(ctx.env).files}:/src:ro`, `${prodOf(ctx.env).files}:/dst`]
    );
    await ctx.log(`Synced ${Number(out).toLocaleString()} files staging → production (kept live wp-config.php and .htaccess; staging safety plugin not copied)`);
  },
  'deploy.skip_db': async () => {},
  'deploy.db': async (ctx) => {
    const prod = prodOf(ctx.env);
    const stg = stgOf(ctx.env);
    const file = path.join(S.TMP_DIR, `${stg.slug}-deploy-${stamp()}.sql`);
    await S.dumpDatabase(stg.db, file, { ignoreTables: ['wp_users', 'wp_usermeta'] });
    await S.importDatabase(prod.db, file);
    fs.rmSync(file, { force: true });
    await S.sql("UPDATE wp_options SET option_value='1' WHERE option_name='blog_public'", { db: prod.db });
    await ctx.log('Merged staging content & settings into production (live user accounts preserved: wp_users / wp_usermeta not overwritten)');
  },
  'deploy.rewrite': async (ctx) => {
    const prod = prodOf(ctx.env);
    const out = await S.wp(prod, ['search-replace', ctx.state.stgUrl, ctx.state.prodUrl, '--all-tables', '--skip-columns=guid', '--report-changed-only']);
    const m = /Made (\d+) replacements?/i.exec(out) || /Success: (\d+)/i.exec(out);
    await ctx.log(`WP-CLI search-replace ${ctx.state.stgUrl} → ${ctx.state.prodUrl}: ${m ? m[1] : '?'} replacement(s)`);
  },
  'deploy.purge': async (ctx) => {
    await S.wp(prodOf(ctx.env), ['cache', 'flush']).catch(() => {});
    await ctx.log('WordPress object cache flushed');
  },
  'deploy.maintenance_off': async (ctx) => {
    await S.tools('rm -f /dst/.maintenance', [`${prodOf(ctx.env).files}:/dst`]);
    await ctx.log('Production maintenance mode OFF');
  },
  'deploy.health': async (ctx) => {
    const url = `${ctx.state.prodUrl}/`;
    const res = await S.httpGet(url);
    if (![200, 301, 302].includes(res.status)) throw new Error(`Post-deploy health check failed: ${url} → HTTP ${res.status}. Restore from backup ${ctx.state.backup}.`);
    await ctx.log(`Health check ${url} → HTTP ${res.status}`, 'success');
  },

  /* ── delete ── */
  'delete.stop': async (ctx) => {
    const stg = stgOf(ctx.env);
    if (await S.exists('container', stg.container)) await S.docker(['rm', '-f', stg.container]);
    await ctx.log(`Stopped and removed ${stg.container}`);
  },
  'delete.files': async (ctx) => {
    const stg = stgOf(ctx.env);
    await S.removeSite(stg, { volumes: true });
    await ctx.log(`Removed volumes ${stg.files}, ${stg.auth}`);
  },
  'delete.db': async (ctx) => {
    const stg = stgOf(ctx.env);
    await S.dropDatabase(stg);
    await ctx.log(`Dropped database ${stg.db} and user ${stg.dbUser}`);
  },
  'delete.route': async (ctx) => ctx.log(`Released route for ${ctx.env.stagingDomain}`),
  'delete.ssl': async () => {},
};

module.exports = {
  name: 'docker',
  async run(stepKey, ctx) {
    const fn = STEPS[stepKey];
    if (!fn) throw new Error(`Docker provider has no implementation for step "${stepKey}"`);
    await fn(ctx);
  },
  /** Called when the client changes password protection / password in staging settings. */
  async applySettings(env, { passwordProtected, password }) {
    const stg = stgOf(env);
    if (!(await S.exists('volume', stg.files))) return;
    if (password) await writePasswordFile(stg, env.stagingUsername || 'staging', password);
    await setProtection(stg, Boolean(passwordProtected));
  },
};
