const crypto = require('crypto');
const { matchedData } = require('express-validator');
const { StagingEnvironment, DeploymentLog, Subscription } = require('../models');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/response');
const { getPagination, buildMeta } = require('../utils/paginate');
const engine = require('../utils/stagingEngine');
const { getProvider } = require('../staging/providers');
const { getOwnedSubscription } = require('./clientController');

const ownerFilter = (user) => (user.role === 'admin' ? {} : { userId: user._id });
const generatePassword = () => crypto.randomBytes(9).toString('base64url');

/** Who triggered a pipeline, for the audit log (admins acting on a customer's env are named). */
const actor = (req, env) => ({
  triggeredBy: req.user._id,
  actorLabel: req.user.role === 'admin' && String(env.userId) !== String(req.user._id) ? `admin ${req.user.email}` : 'user',
});

const findOwnedStaging = async (id, user, select = '') => {
  const env = await StagingEnvironment.findOne({ _id: id, ...ownerFilter(user) }).select(select);
  if (!env) throw ApiError.notFound('Staging environment not found');
  return env;
};

/**
 * Acquires the operation lock or throws a precise 404/409 explaining why not.
 */
const lockOrThrow = async (id, user, action, allowedStatuses, extraFilter = {}) => {
  const locked = await engine.acquireLock(id, action, allowedStatuses, { ...ownerFilter(user), ...extraFilter });
  if (locked) return locked;

  const env = await findOwnedStaging(id, user); // throws 404 if missing / not owned
  if (env.currentAction) {
    throw ApiError.conflict(
      `Another operation (${env.currentAction.replace(/_/g, ' ')}) is already running. Please wait for it to finish.`
    );
  }
  if (!allowedStatuses.includes(env.status)) {
    throw ApiError.conflict(
      `Cannot ${action.replace(/_/g, ' ')} while staging is "${env.status}". Allowed when: ${allowedStatuses.join(', ')}.`
    );
  }
  throw ApiError.conflict(`Cannot ${action.replace(/_/g, ' ')} this staging environment right now`);
};

const accepted = (res, message, staging, log, extra = {}) =>
  sendSuccess(res, {
    statusCode: 202,
    message,
    data: { staging, deploymentLogId: log._id, ...extra },
  });

/* ─────────────────────────── 1-click provision ─────────────────────────── */

/**
 * Creates a staging env and clones production into it (one click).
 * @route   POST /api/staging
 * @body    { subscriptionId, phpVersion?, nodeVersion?, passwordProtected?, stagingPassword? }
 * @access  Private
 */
const provisionStaging = asyncHandler(async (req, res) => {
  const data = matchedData(req, { locations: ['body'] });
  const sub = await getOwnedSubscription(data.subscriptionId, req.user, {
    requireActive: true,
    requireHosting: true,
  });

  const existing = await StagingEnvironment.findOne({ subscriptionId: sub._id }).select('_id status');
  if (existing) {
    throw ApiError.conflict('A staging environment already exists for this site. Reset or delete it instead.', {
      stagingId: existing._id,
      status: existing.status,
    });
  }

  const passwordProtected = data.passwordProtected ?? true;
  const generatedPassword = passwordProtected && !data.stagingPassword ? generatePassword() : null;

  const env = new StagingEnvironment({
    subscriptionId: sub._id,
    userId: sub.userId,
    productionDomain: sub.domainName,
    stagingDomain: await engine.generateStagingDomain(),
    status: 'provisioning',
    currentAction: 'provision', // lock from birth
    progressPercent: 0,
    phpVersion: data.phpVersion,
    nodeVersion: data.nodeVersion,
    passwordProtected,
    stagingPassword: data.stagingPassword || generatedPassword || undefined,
  });
  await env.save(); // unique index on subscriptionId guards against double-clicks (-> 409)

  // The plaintext password is handed to the provider in memory only (to write the
  // server's password file); the database keeps just the bcrypt hash.
  const log = await engine.launch(env, 'provision', { ...actor(req, env), stagingPassword: data.stagingPassword || generatedPassword || undefined });

  return accepted(res, 'Staging provisioning started', env, log, {
    // Shown once — only the bcrypt hash is stored.
    // password is null when the user supplied their own.
    credentials: passwordProtected ? { username: env.stagingUsername, password: generatedPassword } : null,
  });
});

/* ──────────────────────────────── Read ──────────────────────────────── */

/**
 * @route   GET /api/staging
 * @access  Private
 */
const getMyStagingEnvironments = asyncHandler(async (req, res) => {
  const envs = await StagingEnvironment.find({ userId: req.user._id })
    .populate('subscriptionId', 'domainName status planSnapshot.name')
    .sort({ createdAt: -1 });
  return sendSuccess(res, { data: envs, meta: { count: envs.length } });
});

/**
 * Live status for polling: env + the currently running (or last) pipeline log.
 * @route   GET /api/staging/:id
 * @access  Private
 */
const getStagingStatus = asyncHandler(async (req, res) => {
  const env = await findOwnedStaging(req.params.id, req.user);
  await env.populate('subscriptionId', 'domainName status planSnapshot.name');

  const latestLog = await DeploymentLog.findOne({ stagingId: env._id }).sort({ createdAt: -1 });

  return sendSuccess(res, { data: { staging: env, latestLog } });
});

/* ─────────────────────────────── Settings ─────────────────────────────── */

/**
 * @route   PATCH /api/staging/:id/settings
 * @body    { phpVersion?, nodeVersion?, passwordProtected?, stagingPassword? }
 * @access  Private
 */
const updateStagingSettings = asyncHandler(async (req, res) => {
  const data = matchedData(req, { locations: ['body'] });
  const env = await findOwnedStaging(req.params.id, req.user, '+stagingPassword');
  if (env.currentAction) throw ApiError.conflict('Cannot change settings while an operation is running');

  ['phpVersion', 'nodeVersion', 'passwordProtected'].forEach((field) => {
    if (data[field] !== undefined) env[field] = data[field];
  });

  let generatedPassword = null;
  if (data.stagingPassword) {
    env.stagingPassword = data.stagingPassword;
  } else if (env.passwordProtected && !env.stagingPassword) {
    generatedPassword = generatePassword();
    env.stagingPassword = generatedPassword;
  }

  await env.save();

  // Apply password protection on the real infrastructure, if the provider supports it.
  const provider = getProvider();
  if (provider.applySettings && (data.passwordProtected !== undefined || data.stagingPassword || generatedPassword)) {
    await provider.applySettings(env, { passwordProtected: env.passwordProtected, password: data.stagingPassword || generatedPassword });
  }

  return sendSuccess(res, {
    message: 'Staging settings updated',
    data: {
      staging: env,
      credentials: generatedPassword ? { username: env.stagingUsername, password: generatedPassword } : undefined,
    },
  });
});

/* ───────────────────────────── Pipelines ───────────────────────────── */

/**
 * Re-sync staging from production (keeps settings).
 * @route   POST /api/staging/:id/clone
 * @access  Private
 */
const cloneStaging = asyncHandler(async (req, res) => {
  const env = await lockOrThrow(req.params.id, req.user, 'clone', ['ready']);
  const log = await engine.launch(env, 'clone', { ...actor(req, env) });
  return accepted(res, 'Re-sync from production started', env, log);
});

/**
 * Wipe staging and take a fresh copy of production. Also recovers failed envs.
 * @route   POST /api/staging/:id/reset
 * @access  Private
 */
const resetStaging = asyncHandler(async (req, res) => {
  const env = await lockOrThrow(req.params.id, req.user, 'reset', ['ready', 'failed']);
  const log = await engine.launch(env, 'reset', { ...actor(req, env) });
  return accepted(res, 'Staging reset started', env, log);
});

/**
 * 1-click push of staging to the live site.
 * @route   POST /api/staging/:id/deploy
 * @body    { confirm: true, createBackup?: boolean (default true) }
 * @access  Private
 */
const deployToProduction = asyncHandler(async (req, res) => {
  const { createBackup, scope = 'full' } = matchedData(req, { locations: ['body'] });

  // Verify the live subscription is still active before locking.
  const current = await findOwnedStaging(req.params.id, req.user);
  const sub = await Subscription.findById(current.subscriptionId).select('status');
  if (!sub || sub.status !== 'active') {
    throw ApiError.badRequest('The production hosting account must be active to deploy');
  }

  // A previously failed deploy can be retried, as long as staging has content.
  const env = await lockOrThrow(req.params.id, req.user, 'deploy_to_live', ['ready', 'failed'], {
    lastClonedAt: { $ne: null },
  });
  const log = await engine.launch(env, 'deploy_to_live', { ...actor(req, env), createBackup, scope });
  return accepted(
    res,
    `Deploying ${scope === 'files' ? 'files' : 'files + database'}: ${env.stagingDomain} → ${env.productionDomain}`,
    env,
    log
  );
});

/**
 * @route   DELETE /api/staging/:id
 * @access  Private
 */
const deleteStaging = asyncHandler(async (req, res) => {
  const env = await lockOrThrow(req.params.id, req.user, 'delete', ['ready', 'failed']);
  const log = await engine.launch(env, 'delete', { ...actor(req, env) });
  return accepted(res, 'Staging deletion started', env, log);
});

/* ─────────────────────────────── Logs ─────────────────────────────── */

/**
 * Full logs for one staging env (still available after deletion).
 * @route   GET /api/staging/:id/logs?page=&limit=
 * @access  Private
 */
const getStagingLogs = asyncHandler(async (req, res) => {
  const pg = getPagination(req.query, { defaultLimit: 10, maxLimit: 50 });
  const filter = { stagingId: req.params.id, ...ownerFilter(req.user) };

  const [logs, total] = await Promise.all([
    DeploymentLog.find(filter).sort({ createdAt: -1 }).skip(pg.skip).limit(pg.limit),
    DeploymentLog.countDocuments(filter),
  ]);
  return sendSuccess(res, { data: logs, meta: buildMeta(pg, total) });
});

/**
 * All of my deployment history (summary, no step lines).
 * @route   GET /api/staging/deployments?subscriptionId=&action=&status=
 * @access  Private
 */
const getMyDeployments = asyncHandler(async (req, res) => {
  const pg = getPagination(req.query);
  const filter = { userId: req.user._id };
  ['subscriptionId', 'stagingId'].forEach((f) => {
    if (typeof req.query[f] === 'string' && /^[a-f\d]{24}$/i.test(req.query[f])) filter[f] = req.query[f];
  });
  if (req.query.action) filter.action = String(req.query.action);
  if (req.query.status) filter.status = String(req.query.status);

  const [logs, total] = await Promise.all([
    DeploymentLog.find(filter).select('-logs').sort({ createdAt: -1 }).skip(pg.skip).limit(pg.limit),
    DeploymentLog.countDocuments(filter),
  ]);
  return sendSuccess(res, { data: logs, meta: buildMeta(pg, total) });
});

/**
 * One deployment log with every step (poll this while a pipeline runs).
 * @route   GET /api/staging/deployments/:logId
 * @access  Private
 */
const getDeploymentLog = asyncHandler(async (req, res) => {
  const log = await DeploymentLog.findOne({ _id: req.params.logId, ...ownerFilter(req.user) });
  if (!log) throw ApiError.notFound('Deployment log not found');
  return sendSuccess(res, { data: log });
});

/**
 * GET /api/staging/provider: which infrastructure this install runs on, so the
 * UI can label it honestly. No provider for PKHosting's own servers exists yet.
 */
const PROVIDER_LABELS = {
  docker: 'Demo on local Docker, not connected to PKHosting',
  simulated: 'Simulated demo, not connected to PKHosting',
};
const getProviderInfo = asyncHandler(async (_req, res) => {
  const { name } = getProvider();
  return sendSuccess(res, {
    data: { name, connectedToPKHosting: false, label: PROVIDER_LABELS[name] || `Demo (${name}), not connected to PKHosting` },
  });
});

module.exports = {
  getProviderInfo,
  provisionStaging,
  getMyStagingEnvironments,
  getStagingStatus,
  updateStagingSettings,
  cloneStaging,
  resetStaging,
  deployToProduction,
  deleteStaging,
  getStagingLogs,
  getMyDeployments,
  getDeploymentLog,
};
