const { matchedData } = require('express-validator');
const {
  HostingPlan,
  DomainExtension,
  Subscription,
  StagingEnvironment,
  DeploymentLog,
  Ticket,
} = require('../models');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/response');
const { splitDomain } = require('../utils/domain');
const { checkAvailability } = require('../utils/domainAvailability');
const { MAX_BACKUPS_PER_SUBSCRIPTION } = require('../config/constants');

const DAY = 86400000;

const addMonths = (date, months) => {
  const d = new Date(date);
  d.setMonth(d.getMonth() + months);
  return d;
};

/**
 * Loads a subscription the current user may act on (owner, or any admin).
 */
const getOwnedSubscription = async (id, user, { requireActive = false, requireHosting = false } = {}) => {
  const filter = { _id: id };
  if (user.role !== 'admin') filter.userId = user._id;

  const sub = await Subscription.findOne(filter);
  if (!sub) throw ApiError.notFound('Subscription not found');
  if (requireHosting && sub.type !== 'hosting') {
    throw ApiError.badRequest('This action is only available for hosting subscriptions');
  }
  if (requireActive && sub.status !== 'active') {
    throw ApiError.badRequest(`Subscription is ${sub.status}. This action requires an active subscription.`);
  }
  return sub;
};

/** Attaches a lightweight `staging` summary to each hosting subscription. */
const withStaging = async (subs) => {
  const ids = subs.filter((s) => s.type === 'hosting').map((s) => s._id);
  const envs = await StagingEnvironment.find({ subscriptionId: { $in: ids } })
    .select('subscriptionId stagingDomain status progressPercent currentAction lastClonedAt lastDeployedAt')
    .lean();
  const bySub = new Map(envs.map((e) => [e.subscriptionId.toString(), e]));
  return subs.map((s) => ({
    ...s.toJSON(),
    staging: bySub.get(s._id.toString()) || null,
  }));
};

/* ───────────────────────────── Dashboard ───────────────────────────── */

/**
 * @route   GET /api/client/dashboard
 * @access  Private
 */
const getDashboard = asyncHandler(async (req, res) => {
  const userId = req.user._id;
  const soon = new Date(Date.now() + 30 * DAY);

  const [subs, stagingCount, recentDeployments, openTickets] = await Promise.all([
    Subscription.find({ userId }).populate('planId', 'name slug category').sort({ createdAt: -1 }),
    StagingEnvironment.countDocuments({ userId }),
    DeploymentLog.find({ userId }).select('-logs').sort({ createdAt: -1 }).limit(5).lean(),
    Ticket.find({ userId, status: { $ne: 'closed' } }).sort({ lastReplyAt: -1 }).limit(20).lean(),
  ]);

  const stats = {
    activeHosting: subs.filter((s) => s.type === 'hosting' && s.status === 'active').length,
    activeDomains: subs.filter((s) => s.type === 'domain' && s.status === 'active').length,
    suspended: subs.filter((s) => s.status === 'suspended').length,
    expiringSoon: subs.filter((s) => s.status === 'active' && s.expiresAt <= soon).length,
    stagingEnvironments: stagingCount,
    openTickets: openTickets.length,
  };

  return sendSuccess(res, {
    data: { stats, subscriptions: await withStaging(subs), recentDeployments, openTickets },
  });
});

/* ──────────────────────────── Subscriptions ─────────────────────────── */

/**
 * Mock checkout: payment is assumed successful and the service is activated.
 * @route   POST /api/client/subscriptions
 * @body    { type?: 'hosting'|'domain', planId?, domainName, billingCycle?, years?, autoRenew? }
 * @access  Private
 */
const purchaseSubscription = asyncHandler(async (req, res) => {
  const data = matchedData(req, { locations: ['body'] });
  const type = data.type || 'hosting';
  const now = new Date();

  const extensions = await DomainExtension.find({ isActive: true }).lean();
  const { sld, tld } = splitDomain(data.domainName, extensions.map((e) => e.tld));

  let payload;

  if (type === 'hosting') {
    const plan = await HostingPlan.findOne({ _id: data.planId, isActive: true });
    if (!plan) throw ApiError.notFound('Hosting plan not found or no longer available');

    const billingCycle = data.billingCycle || 'yearly';
    const isYearly = billingCycle === 'yearly';

    payload = {
      type,
      planId: plan._id,
      planSnapshot: { name: plan.name, category: plan.category, specs: plan.specs.toObject() },
      billingCycle,
      pricePaidPKR: isYearly ? plan.yearlyPricePKR : plan.monthlyPricePKR,
      expiresAt: addMonths(now, isYearly ? 12 : 1),
      sslActive: Boolean(plan.specs.freeSSL),
      sslExpiresAt: plan.specs.freeSSL ? new Date(now.getTime() + 90 * DAY) : undefined,
    };
  } else {
    const ext = extensions.find((e) => e.tld === tld);
    if (!ext) {
      throw ApiError.badRequest(`Extension "${tld}" is not available. Supported: ${extensions.map((e) => e.tld).join(', ')}`);
    }
    const [result] = await checkAvailability(sld, [ext]);
    if (!result.available) throw ApiError.conflict(`${data.domainName} is already registered`);

    // Price is per billing cycle (e.g. .pk is sold in 2-year blocks).
    const years = data.years || ext.billingCycleYears;
    const cycles = Math.ceil(years / ext.billingCycleYears);
    const totalYears = cycles * ext.billingCycleYears;

    payload = {
      type,
      domainExtensionId: ext._id,
      planSnapshot: { name: `${ext.tld} Domain Registration`, category: 'domain' },
      billingCycle: 'yearly',
      pricePaidPKR: cycles * ext.registerPricePKR,
      expiresAt: addMonths(now, totalYears * 12),
    };
  }

  const subscription = await Subscription.create({
    ...payload,
    userId: req.user._id,
    domainName: data.domainName,
    status: 'active',
    autoRenew: data.autoRenew ?? true,
    startedAt: now,
  });

  return sendSuccess(res, {
    statusCode: 201,
    message: `${type === 'hosting' ? 'Hosting' : 'Domain'} for ${subscription.domainName} activated successfully`,
    data: subscription,
  });
});

/**
 * @route   GET /api/client/subscriptions?type=hosting&status=active
 * @access  Private
 */
const getMySubscriptions = asyncHandler(async (req, res) => {
  const filter = { userId: req.user._id };
  if (['hosting', 'domain'].includes(req.query.type)) filter.type = req.query.type;
  if (['active', 'suspended', 'pending'].includes(req.query.status)) filter.status = req.query.status;

  const subs = await Subscription.find(filter)
    .select('-backups')
    .populate('planId', 'name slug category')
    .populate('domainExtensionId', 'tld')
    .sort({ createdAt: -1 });

  return sendSuccess(res, { data: await withStaging(subs), meta: { count: subs.length } });
});

/**
 * @route   GET /api/client/subscriptions/:id
 * @access  Private (owner or admin)
 */
const getSubscription = asyncHandler(async (req, res) => {
  const sub = await getOwnedSubscription(req.params.id, req.user);
  await sub.populate([
    { path: 'planId', select: 'name slug category specs features' },
    { path: 'domainExtensionId', select: 'tld registerPricePKR renewPricePKR billingCycleYears' },
  ]);
  const [result] = await withStaging([sub]);
  return sendSuccess(res, { data: result });
});

/* ──────────────────────────────── SSL ──────────────────────────────── */

/**
 * @route   PATCH /api/client/subscriptions/:id/ssl   { enabled: boolean }
 * @access  Private
 */
const toggleSsl = asyncHandler(async (req, res) => {
  const { enabled } = matchedData(req, { locations: ['body'] });
  const sub = await getOwnedSubscription(req.params.id, req.user, { requireActive: true, requireHosting: true });

  sub.sslActive = enabled;
  sub.sslExpiresAt = enabled ? new Date(Date.now() + 90 * DAY) : undefined;
  await sub.save();

  return sendSuccess(res, {
    message: enabled ? `Free SSL issued for ${sub.domainName}` : `SSL disabled for ${sub.domainName}`,
    data: { sslActive: sub.sslActive, sslExpiresAt: sub.sslExpiresAt },
  });
});

/**
 * @route   PATCH /api/client/subscriptions/:id/auto-renew   { enabled: boolean }
 * @access  Private
 */
const toggleAutoRenew = asyncHandler(async (req, res) => {
  const { enabled } = matchedData(req, { locations: ['body'] });
  const sub = await getOwnedSubscription(req.params.id, req.user);

  sub.autoRenew = enabled;
  await sub.save();

  return sendSuccess(res, {
    message: `Auto-renew ${enabled ? 'enabled' : 'disabled'}`,
    data: { autoRenew: sub.autoRenew },
  });
});

/* ────────────────────────────── Backups ────────────────────────────── */

/**
 * @route   GET /api/client/subscriptions/:id/backups
 * @access  Private
 */
const listBackups = asyncHandler(async (req, res) => {
  const sub = await getOwnedSubscription(req.params.id, req.user, { requireHosting: true });
  const backups = [...sub.backups].sort((a, b) => b.createdAt - a.createdAt);
  return sendSuccess(res, {
    data: backups,
    meta: {
      count: backups.length,
      max: MAX_BACKUPS_PER_SUBSCRIPTION,
      retentionDays: sub.planSnapshot?.specs?.backupRetentionDays ?? null,
    },
  });
});

/**
 * @route   POST /api/client/subscriptions/:id/backups   { label? }
 * @access  Private
 */
const createBackup = asyncHandler(async (req, res) => {
  const { label } = matchedData(req, { locations: ['body'] });
  const sub = await getOwnedSubscription(req.params.id, req.user, { requireActive: true, requireHosting: true });

  if (sub.backups.length >= MAX_BACKUPS_PER_SUBSCRIPTION) {
    throw ApiError.conflict(`Backup limit reached (${MAX_BACKUPS_PER_SUBSCRIPTION}). Delete an old backup first.`);
  }

  sub.backups.push({
    label: label || `Manual backup · ${new Date().toISOString().slice(0, 16).replace('T', ' ')}`,
    type: 'manual',
    sizeMB: Math.round((sub.resourceUsage.storageUsedGB || 0.2) * 1024),
  });
  await sub.save();

  return sendSuccess(res, {
    statusCode: 201,
    message: 'Backup created',
    data: sub.backups[sub.backups.length - 1],
  });
});

/**
 * @route   POST /api/client/subscriptions/:id/backups/:backupId/restore
 * @access  Private
 */
const restoreBackup = asyncHandler(async (req, res) => {
  const sub = await getOwnedSubscription(req.params.id, req.user, { requireActive: true, requireHosting: true });
  const backup = sub.backups.id(req.params.backupId);
  if (!backup) throw ApiError.notFound('Backup not found');

  backup.lastRestoredAt = new Date();
  await sub.save();

  return sendSuccess(res, {
    message: `Restore of "${backup.label}" started. Your site will be restored within a few minutes.`,
    data: backup,
  });
});

/**
 * @route   DELETE /api/client/subscriptions/:id/backups/:backupId
 * @access  Private
 */
const deleteBackup = asyncHandler(async (req, res) => {
  const sub = await getOwnedSubscription(req.params.id, req.user, { requireHosting: true });
  const backup = sub.backups.id(req.params.backupId);
  if (!backup) throw ApiError.notFound('Backup not found');

  backup.deleteOne();
  await sub.save();

  return sendSuccess(res, { message: 'Backup deleted', data: { id: req.params.backupId } });
});

module.exports = {
  getDashboard,
  purchaseSubscription,
  getMySubscriptions,
  getSubscription,
  toggleSsl,
  toggleAutoRenew,
  listBackups,
  createBackup,
  restoreBackup,
  deleteBackup,
  getOwnedSubscription,
};
