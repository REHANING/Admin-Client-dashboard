/**
 * Privacy & data-protection endpoints.
 *
 * GDPR (EU visitors): Art. 7 proof of consent · Art. 15 right of access ·
 * Art. 17 right to erasure · Art. 20 data portability · Art. 21 objection to
 * direct marketing. Pakistan: handled in line with PECA 2016 (s.16 unauthorised
 * use of identity information, s.14 unauthorised copying/transmission of data),
 * and aligned with the draft Personal Data Protection Bill (consent, purpose
 * limitation, data-subject access & erasure).
 *
 * Data minimisation: raw IP addresses are never stored, only a salted SHA-256 hash.
 */
const crypto = require('crypto');
const { matchedData } = require('express-validator');
const {
  User,
  Subscription,
  StagingEnvironment,
  DeploymentLog,
  ConsentLog,
  SiteConfig,
} = require('../models');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/response');
const { jwtSecret } = require('../config/env');
const { SITE_DEFAULTS_BY_KEY } = require('../config/siteDefaults');

const hashIp = (ip) =>
  ip ? crypto.createHash('sha256').update(`${ip}|${jwtSecret}`).digest('hex').slice(0, 32) : undefined;

/** Current policy version (CMS-editable; changing it re-prompts the cookie banner). */
const getPolicyVersion = async () => {
  const entry = await SiteConfig.findOne({ key: 'policyVersion' }).select('value').lean();
  return entry?.value || SITE_DEFAULTS_BY_KEY.get('policyVersion').value;
};

/**
 * Record a cookie-banner choice (proof of consent).
 * @route   POST /api/public/consent
 * @body    { consentId, action, categories: { preferences, analytics, marketing } }
 * @access  Public (linked to the account when logged in)
 */
const recordConsent = asyncHandler(async (req, res) => {
  const { consentId, action, categories = {} } = matchedData(req, { locations: ['body'] });
  const policyVersion = await getPolicyVersion();

  const log = await ConsentLog.create({
    consentId,
    userId: req.user?._id,
    action,
    categories: {
      necessary: true, // strictly necessary storage can't be refused (and needs no consent)
      preferences: Boolean(categories.preferences),
      analytics: Boolean(categories.analytics),
      marketing: Boolean(categories.marketing),
    },
    policyVersion,
    ipHash: hashIp(req.ip),
    userAgent: (req.get('user-agent') || '').slice(0, 160),
  });

  return sendSuccess(res, {
    statusCode: 201,
    message: 'Consent preferences saved',
    data: { consentId: log.consentId, categories: log.categories, policyVersion, recordedAt: log.createdAt },
  });
});

/**
 * Download everything we hold about the logged-in user (GDPR Art. 15 & 20).
 * @route   GET /api/auth/me/export
 * @access  Private
 */
const exportMyData = asyncHandler(async (req, res) => {
  const userId = req.user._id;
  const [user, subscriptions, staging, deployments, consents] = await Promise.all([
    User.findById(userId).lean(),
    Subscription.find({ userId }).lean(),
    StagingEnvironment.find({ userId }).lean(),
    DeploymentLog.find({ userId }).select('-logs').sort({ createdAt: -1 }).lean(),
    ConsentLog.find({ userId }).select('-ipHash').sort({ createdAt: -1 }).lean(),
  ]);

  // Never export credentials or internal security fields.
  delete user.password;
  delete user.tokenVersion;
  delete user.passwordChangedAt;
  delete user.__v;
  staging.forEach((s) => delete s.stagingPassword);

  const payload = {
    exportedAt: new Date().toISOString(),
    format: 'PKHosting personal data export (JSON)',
    legalBasis: 'GDPR Art. 15 (access) & Art. 20 (portability); Pakistan data-subject access request',
    account: user,
    subscriptions,
    stagingEnvironments: staging,
    deploymentHistory: deployments,
    consentRecords: consents,
  };

  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="pkhosting-my-data-${new Date().toISOString().slice(0, 10)}.json"`);
  return res.status(200).send(JSON.stringify(payload, null, 2));
});

/**
 * Opt in / out of marketing emails (GDPR Art. 21; never pre-ticked).
 * @route   PATCH /api/auth/me/privacy   { marketingOptIn: boolean }
 * @access  Private
 */
const updatePrivacy = asyncHandler(async (req, res) => {
  const { marketingOptIn } = matchedData(req, { locations: ['body'] });
  req.user.privacy = { ...(req.user.privacy?.toObject?.() || req.user.privacy || {}), marketingOptIn, marketingUpdatedAt: new Date() };
  await req.user.save();
  return sendSuccess(res, {
    message: marketingOptIn ? 'You are subscribed to offers & news' : 'You have been unsubscribed from marketing emails',
    data: { privacy: req.user.privacy },
  });
});

/**
 * Delete (anonymise) the account (GDPR Art. 17).
 * Invoices/subscription records are retained in pseudonymised form because tax
 * law requires us to keep billing records; all identifying data is erased.
 * @route   DELETE /api/auth/me   { password, confirm: "DELETE" }
 * @access  Private
 */
const deleteMyAccount = asyncHandler(async (req, res) => {
  const { password } = matchedData(req, { locations: ['body'] });
  const user = await User.findById(req.user._id).select('+password +tokenVersion');

  if (!(await user.matchPassword(password))) throw ApiError.badRequest('Password is incorrect');
  if (user.role === 'admin') {
    throw ApiError.badRequest('Admin accounts cannot be self-deleted. Ask another admin to demote you first.');
  }

  const active = await Subscription.find({ userId: user._id, status: { $in: ['active', 'pending'] } }).select('domainName type').lean();
  if (active.length) {
    throw ApiError.conflict(
      `You still have ${active.length} active service(s): ${active.map((s) => s.domainName).join(', ')}. ` +
        'Please let them expire or contact support to cancel before deleting your account, so your websites are not lost by accident.',
      { activeServices: active }
    );
  }

  const busy = await StagingEnvironment.exists({ userId: user._id, currentAction: { $ne: null } });
  if (busy) throw ApiError.conflict('A staging operation is running. Please wait for it to finish.');

  await Promise.all([
    StagingEnvironment.deleteMany({ userId: user._id }),
    ConsentLog.updateMany({ userId: user._id }, { $unset: { userId: 1 } }),
  ]);

  const anonId = user._id.toString().slice(-8);
  user.name = 'Deleted user';
  user.email = `deleted-${user._id}@deleted.invalid`;
  user.phone = undefined;
  user.password = crypto.randomBytes(24).toString('base64url'); // unusable; hashed by pre-save
  user.isActive = false;
  user.privacy = { marketingOptIn: false, marketingUpdatedAt: new Date() };
  user.deletedAt = new Date();
  await user.save(); // also bumps tokenVersion → every session is revoked

  return sendSuccess(res, {
    message: 'Your account and personal data have been deleted. Billing records are retained in anonymised form as required by law.',
    data: { reference: `DEL-${anonId.toUpperCase()}` },
  });
});

module.exports = { recordConsent, exportMyData, updatePrivacy, deleteMyAccount, getPolicyVersion, hashIp };
