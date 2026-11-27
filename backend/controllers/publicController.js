const { HostingPlan, DomainExtension, SiteConfig } = require('../models');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/response');
const { normalizeDomain, splitDomain, isValidSld } = require('../utils/domain');
const { checkAvailability, suggestionVariants } = require('../utils/domainAvailability');
const { PLAN_CATEGORIES } = require('../config/constants');

/**
 * @route   GET /api/public/plans?category=shared
 * @access  Public
 */
const getPlans = asyncHandler(async (req, res) => {
  const filter = { isActive: true };
  if (req.query.category) {
    if (!PLAN_CATEGORIES.includes(req.query.category)) {
      throw ApiError.badRequest(`category must be one of: ${PLAN_CATEGORIES.join(', ')}`);
    }
    filter.category = req.query.category;
  }

  const plans = await HostingPlan.find(filter).sort({ category: 1, sortOrder: 1, yearlyPricePKR: 1 });
  return sendSuccess(res, { data: plans, meta: { count: plans.length } });
});

/**
 * @route   GET /api/public/plans/:slug
 * @access  Public
 */
const getPlanBySlug = asyncHandler(async (req, res) => {
  const plan = await HostingPlan.findOne({ slug: req.params.slug, isActive: true });
  if (!plan) throw ApiError.notFound('Plan not found');
  return sendSuccess(res, { data: plan });
});

/**
 * @route   GET /api/public/domains
 * @access  Public
 */
const getDomainExtensions = asyncHandler(async (_req, res) => {
  const extensions = await DomainExtension.find({ isActive: true }).sort({ sortOrder: 1, tld: 1 });
  return sendSuccess(res, { data: extensions, meta: { count: extensions.length } });
});

/**
 * Returns public config both flat ({ heroTitle: '...' }) and grouped by
 * section ({ hero: { heroTitle: '...' } }) for convenience.
 * @route   GET /api/public/site-config
 * @access  Public
 */
const getSiteConfig = asyncHandler(async (_req, res) => {
  const entries = await SiteConfig.find({ isPublic: true }).select('key value section').lean();

  const config = {};
  const sections = {};
  entries.forEach(({ key, value, section }) => {
    config[key] = value;
    sections[section] = sections[section] || {};
    sections[section][key] = value;
  });

  return sendSuccess(res, { data: { config, sections } });
});

/**
 * Live (mock) availability check across all active extensions.
 * @route   GET /api/public/domains/check?domain=mystore  (or mystore.pk)
 * @access  Public
 */
const checkDomain = asyncHandler(async (req, res) => {
  const extensions = await DomainExtension.find({ isActive: true }).sort({ sortOrder: 1 }).lean();
  if (!extensions.length) throw new ApiError(503, 'Domain registration is currently unavailable');

  const query = normalizeDomain(req.query.domain);
  const { sld, tld } = splitDomain(query, extensions.map((e) => e.tld));

  if (!isValidSld(sld)) {
    throw ApiError.badRequest('Domain may only contain letters, numbers and hyphens (not at the start or end)');
  }
  if (tld && !extensions.some((e) => e.tld === tld)) {
    throw ApiError.badRequest(`We don't offer "${tld}" yet. Supported: ${extensions.map((e) => e.tld).join(', ')}`);
  }

  const results = await checkAvailability(sld, extensions);
  const exactMatch = tld ? results.find((r) => r.tld === tld) : null;

  // Suggest alternatives on the two most popular extensions.
  const popular = extensions.slice(0, 2);
  const suggestionResults = (
    await Promise.all(suggestionVariants(sld).map((variant) => checkAvailability(variant, popular)))
  )
    .flat()
    .filter((r) => r.available)
    .slice(0, 6);

  return sendSuccess(res, {
    data: {
      query: sld,
      exactMatch,
      results,
      suggestions: suggestionResults,
    },
  });
});

module.exports = { getPlans, getPlanBySlug, getDomainExtensions, getSiteConfig, checkDomain };
