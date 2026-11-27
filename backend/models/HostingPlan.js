const mongoose = require('mongoose');
const { PLAN_CATEGORIES, UNLIMITED } = require('../config/constants');
const slugify = require('../utils/slugify');

const limitField = (defaultValue) => ({
  type: Number,
  default: defaultValue,
  min: [UNLIMITED, 'Use -1 for unlimited'],
});

/**
 * Numeric spec fields use -1 for "Unlimited" so the frontend can format them
 * and the backend can compare usage against limits.
 */
const specsSchema = new mongoose.Schema(
  {
    websitesCount: limitField(1),
    storageSSD: { ...limitField(10), required: true }, // GB
    bandwidth: limitField(UNLIMITED), // GB per month, -1 = unmetered
    emailAccounts: limitField(10),
    backupRetentionDays: { type: Number, default: 7, min: 0, max: 365 },
    freeSSL: { type: Boolean, default: true },
    freeDomain: { type: Boolean, default: false },
    // VPS-only (optional)
    cpuCores: { type: Number, min: 1 },
    ramGB: { type: Number, min: 0.5 },
  },
  { _id: false }
);

const hostingPlanSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Plan name is required'],
      trim: true,
      maxlength: 80,
    },
    slug: { type: String, unique: true, lowercase: true, trim: true },
    category: {
      type: String,
      enum: { values: PLAN_CATEGORIES, message: 'Invalid category: {VALUE}' },
      required: [true, 'Category is required'],
      index: true,
    },
    tagline: { type: String, trim: true, maxlength: 160 },
    monthlyPricePKR: { type: Number, required: true, min: 0 },
    yearlyPricePKR: { type: Number, required: true, min: 0 },
    originalPricePKR: { type: Number, min: 0 }, // "was" price (yearly)
    discountBadge: { type: String, trim: true, maxlength: 60 },
    specs: { type: specsSchema, required: true, default: () => ({}) },
    features: {
      type: [{ type: String, trim: true, maxlength: 120 }],
      default: [],
    },
    isPopular: { type: Boolean, default: false },
    isActive: { type: Boolean, default: true, index: true },
    sortOrder: { type: Number, default: 0 },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true, versionKey: false },
    toObject: { virtuals: true },
  }
);

hostingPlanSchema.virtual('discountPercent').get(function discountPercent() {
  if (!this.originalPricePKR || this.originalPricePKR <= this.yearlyPricePKR) return 0;
  return Math.round(((this.originalPricePKR - this.yearlyPricePKR) / this.originalPricePKR) * 100);
});

// Slug is generated once and then kept stable (renaming a plan must not break
// frontend URLs). Admins may still set a slug explicitly.
hostingPlanSchema.pre('validate', function setSlug(next) {
  if (this.slug) this.slug = slugify(this.slug);
  else if (this.name) this.slug = slugify(this.name);
  next();
});

hostingPlanSchema.index({ isActive: 1, category: 1, sortOrder: 1 });

module.exports = mongoose.model('HostingPlan', hostingPlanSchema);
