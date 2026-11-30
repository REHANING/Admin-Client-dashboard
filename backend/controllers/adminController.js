const { matchedData } = require('express-validator');
const {
  User,
  HostingPlan,
  DomainExtension,
  Subscription,
  StagingEnvironment,
  DeploymentLog,
  SiteConfig,
  ConsentLog,
} = require('../models');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/response');
const { getPagination, buildMeta, escapeRegex } = require('../utils/paginate');
const crudFactory = require('./crudFactory');
const { SITE_DEFAULTS, SITE_DEFAULTS_BY_KEY } = require('../config/siteDefaults');

/* ───────────────────────────── Dashboard ───────────────────────────── */

/**
 * @route   GET /api/admin/stats
 */
const getStats = asyncHandler(async (_req, res) => {
  const startOfMonth = new Date();
  startOfMonth.setDate(1);
  startOfMonth.setHours(0, 0, 0, 0);

  const [
    totalUsers,
    newUsersThisMonth,
    subsByStatus,
    revenue,
    stagingByStatus,
    deploymentsByStatus,
    recentDeployments,
    activePlans,
    activeExtensions,
  ] = await Promise.all([
    User.countDocuments({ role: 'user' }),
    User.countDocuments({ role: 'user', createdAt: { $gte: startOfMonth } }),
    Subscription.aggregate([{ $group: { _id: { type: '$type', status: '$status' }, count: { $sum: 1 } } }]),
    Subscription.aggregate([
      {
        $group: {
          _id: null,
          total: { $sum: '$pricePaidPKR' },
          thisMonth: { $sum: { $cond: [{ $gte: ['$createdAt', startOfMonth] }, '$pricePaidPKR', 0] } },
        },
      },
    ]),
    StagingEnvironment.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
    DeploymentLog.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
    DeploymentLog.find()
      .select('-logs')
      .populate('userId', 'name email')
      .sort({ createdAt: -1 })
      .limit(10)
      .lean(),
    HostingPlan.countDocuments({ isActive: true }),
    DomainExtension.countDocuments({ isActive: true }),
  ]);

  const since30d = new Date(Date.now() - 30 * 86400000);
  const [activeCustomerIds, recentSubscriptions, runningStaging, totalStaging, totalDeployments, consentByAction] = await Promise.all([
    Subscription.distinct('userId', { status: 'active' }),
    Subscription.find()
      .select('-backups')
      .populate('userId', 'name email')
      .sort({ createdAt: -1 })
      .limit(8)
      .lean(),
    StagingEnvironment.countDocuments({ currentAction: { $ne: null } }),
    StagingEnvironment.countDocuments(),
    DeploymentLog.estimatedDocumentCount(),
    ConsentLog.aggregate([{ $match: { createdAt: { $gte: since30d } } }, { $group: { _id: '$action', count: { $sum: 1 } } }]),
  ]);

  const subscriptions = { hosting: {}, domain: {} };
  subsByStatus.forEach(({ _id, count }) => {
    subscriptions[_id.type] = subscriptions[_id.type] || {};
    subscriptions[_id.type][_id.status] = count;
  });
  const toMap = (rows) => Object.fromEntries(rows.map((r) => [r._id, r.count]));

  return sendSuccess(res, {
    data: {
      users: { total: totalUsers, newThisMonth: newUsersThisMonth, activeCustomers: activeCustomerIds.length },
      subscriptions,
      revenuePKR: { total: revenue[0]?.total || 0, thisMonth: revenue[0]?.thisMonth || 0 },
      staging: { ...toMap(stagingByStatus), running: runningStaging, total: totalStaging },
      deployments: { ...toMap(deploymentsByStatus), total: totalDeployments },
      catalog: { activePlans, activeExtensions },
      recentDeployments,
      recentSubscriptions,
      consent30d: toMap(consentByAction),
    },
  });
});

/* ──────────────────────── Hosting plans & domains ──────────────────────── */

/** Adds `subscriberCount` (how many subscriptions reference each doc). */
const withUsageCount = (field) => async (docs) => {
  const counts = await Subscription.aggregate([
    { $match: { [field]: { $in: docs.map((d) => d._id) } } },
    { $group: { _id: `$${field}`, count: { $sum: 1 }, active: { $sum: { $cond: [{ $eq: ['$status', 'active'] }, 1, 0] } } } },
  ]);
  const map = new Map(counts.map((c) => [c._id.toString(), c]));
  return docs.map((d) => ({
    ...d,
    subscriberCount: map.get(d._id.toString())?.count || 0,
    activeSubscriberCount: map.get(d._id.toString())?.active || 0,
  }));
};

const plans = crudFactory(HostingPlan, {
  label: 'Hosting plan',
  defaultSort: { category: 1, sortOrder: 1 },
  filterFields: ['category', 'isActive'],
  nestedMerge: ['specs'],
  nullableFields: ['originalPricePKR', 'discountBadge'],
  decorate: withUsageCount('planId'),
  beforeDelete: async (plan) => {
    const inUse = await Subscription.countDocuments({ planId: plan._id });
    if (inUse) {
      throw ApiError.conflict(
        `This plan is used by ${inUse} subscription(s) and cannot be deleted. Deactivate it instead to hide it from the store.`
      );
    }
  },
});

const domains = crudFactory(DomainExtension, {
  label: 'Domain extension',
  defaultSort: { sortOrder: 1, tld: 1 },
  filterFields: ['isActive'],
  nullableFields: ['originalPricePKR', 'renewPricePKR', 'promoBadge'],
  decorate: withUsageCount('domainExtensionId'),
  beforeDelete: async (ext) => {
    const inUse = await Subscription.countDocuments({ domainExtensionId: ext._id });
    if (inUse) {
      throw ApiError.conflict(
        `This extension is used by ${inUse} registered domain(s) and cannot be deleted. Deactivate it instead.`
      );
    }
  },
});

/* ───────────────────────────── Site config ───────────────────────────── */

/**
 * @route   GET /api/admin/site-config
 */
const listSiteConfig = asyncHandler(async (_req, res) => {
  const entries = await SiteConfig.find().sort({ section: 1, key: 1 });
  const sections = {};
  entries.forEach((e) => {
    sections[e.section] = sections[e.section] || [];
    sections[e.section].push(e);
  });
  return sendSuccess(res, { data: { entries, sections }, meta: { count: entries.length } });
});

const inferType = (value) => {
  if (typeof value === 'boolean') return 'boolean';
  if (typeof value === 'number') return 'number';
  if (value && typeof value === 'object') return 'json';
  return 'string';
};

/**
 * Create or update one key. Existing keys keep their type unless a new one is
 * given (and system keys can never change type).
 * @route   PUT /api/admin/site-config/:key
 */
const upsertSiteConfig = asyncHandler(async (req, res) => {
  const { key } = req.params;
  const data = matchedData(req, { locations: ['body'] });
  let entry = await SiteConfig.findOne({ key });
  const isNew = !entry;

  if (isNew) {
    entry = new SiteConfig({ key, type: data.type || inferType(data.value) });
  } else if (data.type && data.type !== entry.type) {
    if (entry.isSystem) throw ApiError.badRequest(`"${key}" is a system key; its type cannot be changed`);
    entry.type = data.type;
  }

  ['value', 'section', 'label', 'description', 'isPublic'].forEach((f) => {
    if (data[f] !== undefined) entry[f] = data[f];
  });
  await entry.save(); // model validates value against type

  return sendSuccess(res, {
    statusCode: isNew ? 201 : 200,
    message: `Setting "${key}" ${isNew ? 'created' : 'updated'}`,
    data: entry,
  });
});

/**
 * Update many existing keys at once. All-or-nothing: every value is validated
 * before anything is written.
 * @route   PUT /api/admin/site-config      { items: [{ key, value }] }
 */
const bulkUpdateSiteConfig = asyncHandler(async (req, res) => {
  const { items } = matchedData(req, { locations: ['body'] });
  const keys = items.map((i) => i.key);
  const existing = await SiteConfig.find({ key: { $in: keys } });
  const byKey = new Map(existing.map((e) => [e.key, e]));

  const errors = [];
  items.forEach(({ key, value }) => {
    // Unknown to this DB but a known default (e.g. a key added in a newer release): allowed.
    const def = byKey.get(key) || SITE_DEFAULTS_BY_KEY.get(key);
    if (!def) errors.push({ field: key, message: 'Unknown setting key' });
    else if (value !== null && !SiteConfig.isValidValue(def.type, value)) {
      errors.push({ field: key, message: `Value must be a valid "${def.type}"` });
    }
  });
  if (errors.length) throw ApiError.unprocessable('Some settings are invalid; nothing was saved', errors);

  await SiteConfig.bulkWrite(
    items.map(({ key, value }) => {
      if (byKey.has(key)) return { updateOne: { filter: { key }, update: { $set: { value } } } };
      const { value: _default, ...meta } = SITE_DEFAULTS_BY_KEY.get(key);
      return { updateOne: { filter: { key }, update: { $set: { ...meta, value } }, upsert: true } };
    })
  );
  const updated = await SiteConfig.find({ key: { $in: keys } });

  return sendSuccess(res, { message: `${updated.length} setting(s) updated`, data: updated });
});

/**
 * Restore default content. Custom (non-default) keys are left untouched.
 * @route   POST /api/admin/site-config/reset     { keys?: string[] } (omit = all defaults)
 */
const resetSiteConfig = asyncHandler(async (req, res) => {
  const requested = Array.isArray(req.body?.keys) ? req.body.keys.filter((k) => typeof k === 'string') : null;
  const defaults = requested ? SITE_DEFAULTS.filter((d) => requested.includes(d.key)) : SITE_DEFAULTS;
  if (requested && !defaults.length) throw ApiError.badRequest('None of the given keys have a default value');

  await SiteConfig.bulkWrite(
    defaults.map((d) => ({
      updateOne: { filter: { key: d.key }, update: { $set: { isPublic: true, isSystem: false, ...d } }, upsert: true },
    }))
  );
  const entries = await SiteConfig.find({ key: { $in: defaults.map((d) => d.key) } });
  return sendSuccess(res, { message: `${entries.length} setting(s) restored to default`, data: entries });
});

/**
 * @route   DELETE /api/admin/site-config/:key
 */
const deleteSiteConfig = asyncHandler(async (req, res) => {
  const entry = await SiteConfig.findOne({ key: req.params.key });
  if (!entry) throw ApiError.notFound('Setting not found');
  if (entry.isSystem) throw ApiError.badRequest(`"${entry.key}" is required by the website and cannot be deleted`);
  await entry.deleteOne();
  return sendSuccess(res, { message: `Setting "${entry.key}" deleted`, data: { key: entry.key } });
});

/* ──────────────────────────────── Users ──────────────────────────────── */

/**
 * @route   GET /api/admin/users?search=&role=&isActive=&page=&limit=
 */
const listUsers = asyncHandler(async (req, res) => {
  const pg = getPagination(req.query);
  const filter = {};
  if (req.query.role) filter.role = req.query.role;
  if (typeof req.query.isActive === 'boolean') filter.isActive = req.query.isActive;
  if (req.query.search) {
    const rx = new RegExp(escapeRegex(req.query.search), 'i');
    filter.$or = [{ name: rx }, { email: rx }, { phone: rx }];
  }

  const [users, total] = await Promise.all([
    User.find(filter).sort({ createdAt: -1 }).skip(pg.skip).limit(pg.limit).lean(),
    User.countDocuments(filter),
  ]);

  // Attach subscription counts in one query.
  const counts = await Subscription.aggregate([
    { $match: { userId: { $in: users.map((u) => u._id) } } },
    { $group: { _id: '$userId', count: { $sum: 1 } } },
  ]);
  const countMap = new Map(counts.map((c) => [c._id.toString(), c.count]));
  const data = users.map(({ password, passwordChangedAt, __v, ...u }) => ({
    ...u,
    subscriptionCount: countMap.get(u._id.toString()) || 0,
  }));

  return sendSuccess(res, { data, meta: buildMeta(pg, total) });
});

/**
 * @route   GET /api/admin/users/:id
 */
const getUser = asyncHandler(async (req, res) => {
  const user = await User.findById(req.params.id);
  if (!user) throw ApiError.notFound('User not found');

  const [subscriptions, staging] = await Promise.all([
    Subscription.find({ userId: user._id }).select('-backups').sort({ createdAt: -1 }),
    StagingEnvironment.find({ userId: user._id }).sort({ createdAt: -1 }),
  ]);
  return sendSuccess(res, { data: { user, subscriptions, staging } });
});

const assertNotSelf = (req, msg) => {
  if (req.params.id === req.user._id.toString()) throw ApiError.badRequest(msg);
};

/**
 * @route   PATCH /api/admin/users/:id/status   { isActive }
 */
const updateUserStatus = asyncHandler(async (req, res) => {
  assertNotSelf(req, 'You cannot suspend your own account');
  const { isActive } = matchedData(req, { locations: ['body'] });
  const user = await User.findByIdAndUpdate(req.params.id, { isActive }, { new: true });
  if (!user) throw ApiError.notFound('User not found');
  return sendSuccess(res, { message: `User ${isActive ? 'activated' : 'suspended'}`, data: user });
});

/**
 * @route   PATCH /api/admin/users/:id/role   { role }
 */
const updateUserRole = asyncHandler(async (req, res) => {
  assertNotSelf(req, 'You cannot change your own role');
  const { role } = matchedData(req, { locations: ['body'] });
  const user = await User.findByIdAndUpdate(req.params.id, { role }, { new: true, runValidators: true });
  if (!user) throw ApiError.notFound('User not found');
  return sendSuccess(res, { message: `Role changed to ${role}`, data: user });
});

/* ──────────────────────────── Subscriptions ──────────────────────────── */

/**
 * @route   GET /api/admin/subscriptions?status=&type=&userId=&search=&page=&limit=
 */
const listSubscriptions = asyncHandler(async (req, res) => {
  const pg = getPagination(req.query);
  const filter = {};
  ['status', 'type', 'userId'].forEach((f) => {
    if (req.query[f]) filter[f] = req.query[f];
  });
  if (req.query.search) filter.domainName = new RegExp(escapeRegex(req.query.search), 'i');

  const [subs, total] = await Promise.all([
    Subscription.find(filter)
      .select('-backups')
      .populate('userId', 'name email phone')
      .populate('planId', 'name category')
      .sort({ createdAt: -1 })
      .skip(pg.skip)
      .limit(pg.limit),
    Subscription.countDocuments(filter),
  ]);
  return sendSuccess(res, { data: subs, meta: buildMeta(pg, total) });
});

/**
 * @route   PATCH /api/admin/subscriptions/:id/status   { status, reason? }
 */
const updateSubscriptionStatus = asyncHandler(async (req, res) => {
  const { status, reason } = matchedData(req, { locations: ['body'] });
  const sub = await Subscription.findById(req.params.id);
  if (!sub) throw ApiError.notFound('Subscription not found');

  sub.status = status;
  sub.suspendedReason = status === 'suspended' ? reason || 'Suspended by administrator' : undefined;
  await sub.save();

  return sendSuccess(res, { message: `Subscription ${sub.domainName} is now ${status}`, data: sub });
});

/* ─────────────────────────────── Staging ─────────────────────────────── */

/**
 * @route   GET /api/admin/staging?status=&userId=&search=&page=&limit=
 */
const listStaging = asyncHandler(async (req, res) => {
  const pg = getPagination(req.query);
  const filter = {};
  if (req.query.status) filter.status = req.query.status;
  if (req.query.userId) filter.userId = req.query.userId;
  if (req.query.search) {
    const rx = new RegExp(escapeRegex(req.query.search), 'i');
    filter.$or = [{ productionDomain: rx }, { stagingDomain: rx }];
  }

  const [envs, total] = await Promise.all([
    StagingEnvironment.find(filter)
      .populate('userId', 'name email')
      .populate('subscriptionId', 'domainName status planSnapshot.name')
      .sort({ createdAt: -1 })
      .skip(pg.skip)
      .limit(pg.limit),
    StagingEnvironment.countDocuments(filter),
  ]);
  return sendSuccess(res, { data: envs, meta: buildMeta(pg, total) });
});

/**
 * @route   GET /api/admin/deployments?status=&action=&userId=&page=&limit=
 */
const listDeployments = asyncHandler(async (req, res) => {
  const pg = getPagination(req.query);
  const filter = {};
  ['status', 'action'].forEach((f) => {
    if (typeof req.query[f] === 'string') filter[f] = req.query[f];
  });
  ['userId', 'stagingId'].forEach((f) => {
    if (typeof req.query[f] === 'string' && /^[a-f\d]{24}$/i.test(req.query[f])) filter[f] = req.query[f];
  });

  const [logs, total] = await Promise.all([
    DeploymentLog.find(filter)
      .select('-logs')
      .populate('userId', 'name email')
      .sort({ createdAt: -1 })
      .skip(pg.skip)
      .limit(pg.limit),
    DeploymentLog.countDocuments(filter),
  ]);
  return sendSuccess(res, { data: logs, meta: buildMeta(pg, total) });
});

module.exports = {
  getStats,
  plans,
  domains,
  listSiteConfig,
  upsertSiteConfig,
  bulkUpdateSiteConfig,
  resetSiteConfig,
  deleteSiteConfig,
  listUsers,
  getUser,
  updateUserStatus,
  updateUserRole,
  listSubscriptions,
  updateSubscriptionStatus,
  listStaging,
  listDeployments,
};
