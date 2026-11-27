/**
 * Staging Pipeline Engine
 * ───────────────────────
 * Runs provisioning / cloning / deploy / reset / delete pipelines in the
 * background, step by step, persisting progress to StagingEnvironment and a
 * timestamped trail to DeploymentLog so the frontend can poll for live status.
 *
 * The steps are simulated (timed delays). To make it real, replace the body of
 * `runStep` with calls to your infrastructure (cPanel/WHM API, Docker, rsync,
 * mysqldump, Cloudflare DNS, etc.) — the controllers and models don't change.
 *
 * Concurrency: a staging env can only run one operation at a time. The lock is
 * the `currentAction` field, acquired atomically with findOneAndUpdate.
 */
const crypto = require('crypto');
const { StagingEnvironment, DeploymentLog, Subscription } = require('../models');
const { staging: cfg } = require('../config/env');
const { MAX_BACKUPS_PER_SUBSCRIPTION } = require('../config/constants');

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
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
 * Every step carries a `phase` so the UI can render a phase-level progress
 * tracker (allocate → files → database → config → done) on top of the raw log.
 */
const tag = (phase, steps) => steps.map((s) => ({ phase, ...s }));

const cloneSteps = (env) => ({
  files: tag('files', [
    { message: `Creating point-in-time snapshot of ${env.productionDomain}`, status: 'cloning' },
    { message: 'Syncing files production → staging (rsync, incremental)' },
    { message: 'Copying media uploads & static assets' },
  ]),
  database: tag('database', [
    { message: 'Exporting production database (mysqldump --single-transaction)' },
    { message: 'Sanitizing snapshot: anonymising customer PII, disabling outgoing email & live payment gateways' },
    { message: 'Importing snapshot into isolated staging database' },
    { message: `Rewriting URLs ${env.productionDomain} → ${env.stagingDomain}` },
  ]),
  config: tag('config', [
    { message: 'Writing staging environment variables (.env / wp-config.php, WP_ENVIRONMENT_TYPE=staging)' },
    {
      message: env.passwordProtected
        ? 'Enabling HTTP password protection & X-Robots-Tag: noindex'
        : 'Enabling X-Robots-Tag: noindex (search engines blocked)',
    },
    { message: 'Flushing staging object & page caches' },
  ]),
});

const PIPELINES = {
  provision: (env) => {
    const c = cloneSteps(env);
    return [
      ...tag('allocate', [
        { message: `Allocating isolated container for ${env.stagingDomain}`, status: 'provisioning' },
        { message: `Creating DNS record ${env.stagingDomain} → edge cluster` },
      ]),
      ...c.files,
      ...c.database,
      ...tag('config', [
        { message: `Issuing Let's Encrypt SSL certificate for ${env.stagingDomain}` },
        { message: `Configuring runtime: PHP ${env.phpVersion}, Node.js ${env.nodeVersion}` },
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
      ...tag('files', [{ message: 'Wiping staging files and database', status: 'cloning' }]),
      ...c.files,
      ...c.database,
      ...c.config,
    ];
  },

  /** opts: { createBackup = true, scope = 'full' | 'files' } */
  deploy_to_live: (env, opts = {}) => [
    ...tag('preflight', [
      { message: 'Running pre-flight checks (disk space, DB connectivity, PHP lint)', status: 'deploying' },
      { message: `Deploy scope: ${opts.scope === 'files' ? 'files only' : 'files + database'}` },
    ]),
    ...(opts.createBackup !== false
      ? tag('backup', [{ message: `Creating pre-deploy backup of ${env.productionDomain}`, effect: createPreDeployBackup }])
      : tag('preflight', [{ message: 'Pre-deploy backup skipped by user', level: 'warn' }])),
    ...tag('files', [
      { message: 'Enabling maintenance mode on production' },
      { message: 'Syncing files staging → production (atomic swap)' },
    ]),
    ...(opts.scope === 'files'
      ? tag('files', [{ message: 'Production database left untouched (files-only deploy)', level: 'warn' }])
      : tag('database', [
          { message: 'Merging database changes into production' },
          { message: `Rewriting URLs ${env.stagingDomain} → ${env.productionDomain}` },
        ])),
    ...tag('live', [
      { message: 'Purging CDN & server caches' },
      { message: 'Disabling maintenance mode' },
      { message: `Post-deploy health check: https://${env.productionDomain} → HTTP 200` },
    ]),
  ],

  delete: (env) =>
    tag('teardown', [
      { message: 'Stopping staging services' },
      { message: 'Removing staging files' },
      { message: 'Dropping staging database' },
      { message: `Removing DNS record ${env.stagingDomain}` },
      { message: 'Revoking SSL certificate' },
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

/** Hook point for real infrastructure calls. */
async function runStep(step, env) {
  await sleep(cfg.stepDelayMs);
  if (cfg.failureRate > 0 && Math.random() < cfg.failureRate) {
    throw new Error(`Step failed: ${step.message}`);
  }
  if (step.effect) await step.effect(env);
}

async function execute(env, logId, action, opts) {
  const steps = PIPELINES[action](env, opts);
  const startedAt = Date.now();
  let currentPhase = steps[0]?.phase || null;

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
      await runStep(step, env);

      const progressPercent = Math.min(Math.round(((i + 1) / steps.length) * 100), action === 'delete' ? 100 : 99);

      // eslint-disable-next-line no-await-in-loop
      await Promise.all([
        StagingEnvironment.updateOne({ _id: env._id }, { $set: { progressPercent } }),
        DeploymentLog.updateOne(
          { _id: logId },
          { $push: { logs: logEntry(step.message, step.level || 'info', { phase: step.phase, step: i + 1 }) } }
        ),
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
