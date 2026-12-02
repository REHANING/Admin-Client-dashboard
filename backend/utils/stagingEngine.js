/**
 * Staging Pipeline Engine
 * ───────────────────────
 * Runs provisioning / cloning / deploy / reset / delete pipelines in the
 * background, step by step, persisting progress to StagingEnvironment and a
 * timestamped trail to DeploymentLog so the frontend can poll for live status.
 *
 * Each step's work is done by an infrastructure provider (staging/providers):
 *   STAGING_PROVIDER=simulated  timed steps only (default, for demos/tests)
 *   STAGING_PROVIDER=docker     real WordPress staging on the Docker hosting stack
 * The controllers and models don't change between providers.
 *
 * Concurrency: a staging env can only run one operation at a time. The lock is
 * the `currentAction` field, acquired atomically with findOneAndUpdate.
 */
const crypto = require('crypto');
const { StagingEnvironment, DeploymentLog, Subscription } = require('../models');
const { staging: cfg } = require('../config/env');
const { MAX_BACKUPS_PER_SUBSCRIPTION } = require('../config/constants');
const { getProvider } = require('../staging/providers');

const logEntry = (message, level = 'info', extra = {}) => ({ timestamp: new Date(), level, message, ...extra });

/** Generates e.g. "staging-k3x9q2.pkhosting.com" (unique-checked). */
const generateStagingDomain = async () => {
  for (let i = 0; i < 5; i += 1) {
    const id = crypto.randomBytes(4).toString('base64url').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 6);
    const domain = `staging-${id.padEnd(6, '0')}.${cfg.baseDomain}`;
    // eslint-disable-next-line no-await-in-loop
    const exists = await StagingEnvironment.exists({ stagingDomain: domain });
    if (!exists) return domain;
  }
  throw new Error('Could not generate a unique staging domain');
};

/* ────────────────────────── Pipeline definitions ────────────────────────── */

/**
 * Every step carries:
 *   key   - what the infrastructure provider executes (staging/providers/*)
 *   phase - for the UI's phase tracker (allocate → files → database → config → done)
 */
const tag = (phase, steps) => steps.map((s) => ({ phase, ...s }));

const cloneSteps = (env) => ({
  files: tag('files', [
    { key: 'files.snapshot', message: `Creating point-in-time snapshot of ${env.productionDomain}`, status: 'cloning' },
    { key: 'files.sync', message: 'Copying files production → staging' },
    { key: 'files.media', message: 'Including media uploads & static assets' },
  ]),
  database: tag('database', [
    { key: 'db.export', message: 'Exporting production database (single-transaction dump, no locks on live)' },
    { key: 'db.import', message: 'Importing snapshot into an isolated staging database' },
    { key: 'db.sanitize', message: 'Sanitizing staging copy: anonymising customer emails, disabling outgoing email, blocking search engines' },
    { key: 'db.rewrite', message: `Rewriting URLs ${env.productionDomain} → ${env.stagingDomain}` },
  ]),
  config: tag('config', [
    { key: 'config.env', message: 'Starting staging site with its own database credentials (WP_ENVIRONMENT_TYPE=staging)' },
    {
      key: 'config.protect',
      message: env.passwordProtected ? 'Enabling HTTP password protection' : 'Password protection off (noindex still applied)',
    },
    { key: 'config.cache', message: 'Flushing caches & running staging health check' },
  ]),
});

const PIPELINES = {
  provision: (env) => {
    const c = cloneSteps(env);
    return [
      ...tag('allocate', [
        { key: 'allocate.container', message: `Allocating isolated resources for ${env.stagingDomain}`, status: 'provisioning' },
        { key: 'allocate.route', message: `Routing ${env.stagingDomain}` },
      ]),
      ...c.files,
      ...c.database,
      ...tag('config', [
        { key: 'config.ssl', message: `SSL certificate for ${env.stagingDomain}` },
        { key: 'config.runtime', message: `Configuring runtime: PHP ${env.phpVersion}, Node.js ${env.nodeVersion}` },
      ]),
      ...c.config,
    ];
  },

  clone: (env) => {
    const c = cloneSteps(env);
    return [...c.files, ...c.database, ...c.config];
  },

  reset: (env) => {
    const c = cloneSteps(env);
    return [
      ...tag('files', [{ key: 'reset.wipe', message: 'Wiping staging files and database', status: 'cloning' }]),
      ...c.files,
      ...c.database,
      ...c.config,
    ];
  },

  /** opts: { createBackup = true, scope = 'full' | 'files' } */
  deploy_to_live: (env, opts = {}) => [
    ...tag('preflight', [
      { key: 'deploy.preflight', message: 'Running pre-flight checks (live, staging and database reachable)', status: 'deploying' },
      { key: 'deploy.scope', message: `Deploy scope: ${opts.scope === 'files' ? 'files only' : 'files + database'}` },
    ]),
    ...(opts.createBackup !== false
      ? tag('backup', [{ key: 'deploy.backup', message: `Creating pre-deploy backup of ${env.productionDomain}`, effect: createPreDeployBackup }])
      : tag('preflight', [{ key: 'deploy.scope', message: 'Pre-deploy backup skipped by user', level: 'warn' }])),
    ...tag('files', [
      { key: 'deploy.maintenance_on', message: 'Enabling maintenance mode on production' },
      { key: 'deploy.files', message: 'Syncing files staging → production' },
    ]),
    ...(opts.scope === 'files'
      ? tag('files', [{ key: 'deploy.skip_db', message: 'Production database left untouched (files-only deploy)', level: 'warn' }])
      : tag('database', [
          { key: 'deploy.db', message: 'Merging database changes into production' },
          { key: 'deploy.rewrite', message: `Rewriting URLs ${env.stagingDomain} → ${env.productionDomain}` },
        ])),
    ...tag('live', [
      { key: 'deploy.purge', message: 'Purging caches' },
      { key: 'deploy.maintenance_off', message: 'Disabling maintenance mode' },
      { key: 'deploy.health', message: `Post-deploy health check of ${env.productionDomain}` },
    ]),
  ],

  delete: (env) =>
    tag('teardown', [
      { key: 'delete.stop', message: 'Stopping staging services' },
      { key: 'delete.files', message: 'Removing staging files' },
      { key: 'delete.db', message: 'Dropping staging database' },
      { key: 'delete.route', message: `Removing route for ${env.stagingDomain}` },
      { key: 'delete.ssl', message: 'Revoking SSL certificate' },
    ]),
};

const SUCCESS_MESSAGES = {
  provision: 'Staging environment is ready 🎉',
  clone: 'Staging re-synced from production',
  reset: 'Staging environment reset to a fresh copy of production',
  deploy_to_live: 'Staging successfully deployed to production 🚀',
  delete: 'Staging environment deleted',
};

/* ─────────────────────────────── Effects ─────────────────────────────── */

async function createPreDeployBackup(env) {
  const sub = await Subscription.findById(env.subscriptionId).select('resourceUsage');
  const sizeMB = Math.round((sub?.resourceUsage?.storageUsedGB || 0.5) * 1024);
  await Subscription.updateOne(
    { _id: env.subscriptionId },
    {
      $push: {
        backups: {
          $each: [
            {
              label: `Pre-deploy backup · ${new Date().toISOString().slice(0, 16).replace('T', ' ')}`,
              type: 'pre_deploy',
              sizeMB,
              createdAt: new Date(),
            },
          ],
          $slice: -MAX_BACKUPS_PER_SUBSCRIPTION,
        },
      },
    }
  );
}

/** What to persist on the staging env when a pipeline succeeds. */
async function onSuccess(action, env) {
  const now = new Date();
  if (action === 'delete') {
    await StagingEnvironment.deleteOne({ _id: env._id });
    return;
  }

  const update = { status: 'ready', currentAction: null, progressPercent: 100, errorMessage: null };
  if (['provision', 'clone', 'reset'].includes(action)) {
    update.lastClonedAt = now;
    const sub = await Subscription.findById(env.subscriptionId).select('resourceUsage');
    update.diskUsageMB = Math.round((sub?.resourceUsage?.storageUsedGB || 0.5) * 1024);
  }
  if (action === 'deploy_to_live') update.lastDeployedAt = now;

  await StagingEnvironment.updateOne({ _id: env._id }, { $set: update });
}

/* ─────────────────────────────── Runner ─────────────────────────────── */

/**
 * Runs one step on the configured infrastructure provider (STAGING_PROVIDER).
 * Providers report real output through ctx.log(); those lines are written to the
 * deployment log right after the step's own line.
 */
async function runStep(step, ctx) {
  ctx.details = [];
  await ctx.provider.run(step.key, ctx);
  if (step.effect) await step.effect(ctx.env);
}

const makeContext = (env, opts) => ({
  provider: getProvider(),
  env,
  opts: opts || {},
  state: {}, // shared between steps of one run (ports, dump paths, credentials…)
  details: [],
  async log(message, level = 'info') {
    this.details.push({ message, level });
  },
  async update(fields) {
    Object.assign(this.env, fields);
    await StagingEnvironment.updateOne({ _id: this.env._id }, { $set: fields });
  },
});

async function execute(env, logId, action, opts) {
  const steps = PIPELINES[action](env, opts);
  const startedAt = Date.now();
  let currentPhase = steps[0]?.phase || null;
  const ctx = makeContext(env, opts);

  try {
    for (let i = 0; i < steps.length; i += 1) {
      const step = steps[i];
      currentPhase = step.phase;

      // Announce the step BEFORE it runs so the UI can show it as "running".
      // eslint-disable-next-line no-await-in-loop
      await Promise.all([
        DeploymentLog.updateOne(
          { _id: logId },
          { $set: { currentStep: i + 1, currentPhase: step.phase, currentMessage: step.message } }
        ),
        step.status ? StagingEnvironment.updateOne({ _id: env._id }, { $set: { status: step.status } }) : null,
      ]);

      // eslint-disable-next-line no-await-in-loop
      await runStep(step, ctx);

      const progressPercent = Math.min(Math.round(((i + 1) / steps.length) * 100), action === 'delete' ? 100 : 99);
      const entries = [
        logEntry(step.message, step.level || 'info', { phase: step.phase, step: i + 1 }),
        ...ctx.details.map((d) => logEntry(`  ↳ ${d.message}`, d.level, { phase: step.phase })),
      ];

      // eslint-disable-next-line no-await-in-loop
      await Promise.all([
        StagingEnvironment.updateOne({ _id: env._id }, { $set: { progressPercent } }),
        DeploymentLog.updateOne({ _id: logId }, { $push: { logs: { $each: entries } } }),
      ]);
    }

    // Finalise the log BEFORE releasing the env lock: a poller that sees the
    // env idle is then guaranteed to also see the final log status.
    await DeploymentLog.updateOne(
      { _id: logId },
      {
        $set: {
          status: 'success',
          completedAt: new Date(),
          durationSeconds: Math.round((Date.now() - startedAt) / 1000),
          currentPhase: 'done',
          currentMessage: null,
        },
        $push: { logs: logEntry(SUCCESS_MESSAGES[action], 'success', { phase: 'done' }) },
      }
    );
    await onSuccess(action, env);
  } catch (err) {
    console.error(`✖ Staging ${action} failed for ${env.stagingDomain}:`, err.message);
    // Same ordering rule: log first, then release the env.
    await DeploymentLog.updateOne(
      { _id: logId },
      {
        $set: {
          status: 'failed',
          completedAt: new Date(),
          durationSeconds: Math.round((Date.now() - startedAt) / 1000),
          currentMessage: null,
        },
        $push: { logs: logEntry(err.message, 'error', { phase: currentPhase }) },
      }
    ).catch(() => {});
    await StagingEnvironment.updateOne(
      { _id: env._id },
      { $set: { status: 'failed', currentAction: null, errorMessage: err.message } }
    ).catch(() => {});
  }
}

/**
 * Atomically locks a staging env for `action`. Returns the locked document, or
 * null if it is busy or not in one of `allowedStatuses`.
 */
async function acquireLock(stagingId, action, allowedStatuses, extraFilter = {}) {
  return StagingEnvironment.findOneAndUpdate(
    { _id: stagingId, currentAction: null, status: { $in: allowedStatuses }, ...extraFilter },
    { $set: { currentAction: action, progressPercent: 0, errorMessage: null } },
    { new: true }
  );
}

/**
 * Creates the DeploymentLog and starts the pipeline in the background.
 * The staging env MUST already be locked (currentAction === action).
 * Returns the log immediately so the API can respond with 202 Accepted.
 */
async function launch(env, action, { triggeredBy, actorLabel, ...opts } = {}) {
  if (!PIPELINES[action]) throw new Error(`Unknown staging action: ${action}`);
  const steps = PIPELINES[action](env, opts);

  const log = await DeploymentLog.create({
    totalSteps: steps.length,
    currentStep: 0,
    currentPhase: 'queued',
    options: action === 'deploy_to_live' ? { scope: opts.scope || 'full', createBackup: opts.createBackup !== false } : undefined,
    stagingId: env._id,
    subscriptionId: env.subscriptionId,
    userId: env.userId,
    triggeredBy: triggeredBy || env.userId,
    action,
    status: 'in_progress',
    productionDomain: env.productionDomain,
    stagingDomain: env.stagingDomain,
    logs: [logEntry(`${action.replace(/_/g, ' ')} queued by ${actorLabel || (triggeredBy ? 'user' : 'system')}`, 'info', { phase: 'queued' })],
  });

  // Fire and forget — progress is persisted to the DB as it runs.
  setImmediate(() => {
    execute(env, log._id, action, opts).catch((err) => console.error('Staging engine crashed:', err));
  });

  return log;
}

/**
 * On boot, any pipeline that was mid-flight when the process died can never
 * finish. Mark them failed so users can retry.
 * NOTE: for multi-instance deployments, move pipelines to a job queue
 * (BullMQ/Agenda) instead of in-process execution.
 */
async function recoverInterruptedOperations() {
  const message = 'Operation interrupted by a server restart. Please retry.';
  const [envs, logs] = await Promise.all([
    StagingEnvironment.updateMany(
      { currentAction: { $ne: null } },
      { $set: { currentAction: null, status: 'failed', errorMessage: message } }
    ),
    DeploymentLog.updateMany(
      { status: 'in_progress' },
      { $set: { status: 'failed', completedAt: new Date() }, $push: { logs: logEntry(message, 'error') } }
    ),
  ]);
  if (envs.modifiedCount || logs.modifiedCount) {
    console.warn(`⚠ Recovered ${envs.modifiedCount} interrupted staging env(s), ${logs.modifiedCount} log(s)`);
  }
}

module.exports = {
  generateStagingDomain,
  acquireLock,
  launch,
  recoverInterruptedOperations,
  logEntry,
  PIPELINES,
};
