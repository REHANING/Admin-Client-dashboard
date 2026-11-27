const mongoose = require('mongoose');
const {
  SUBSCRIPTION_TYPES,
  SUBSCRIPTION_STATUS,
  BILLING_CYCLES,
  BACKUP_TYPES,
} = require('../config/constants');

const backupSchema = new mongoose.Schema(
  {
    label: { type: String, trim: true, maxlength: 100 },
    type: { type: String, enum: BACKUP_TYPES, default: 'manual' },
    sizeMB: { type: Number, min: 0, default: 0 },
    status: { type: String, enum: ['completed', 'restoring'], default: 'completed' },
    lastRestoredAt: Date,
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

/**
 * A user's active product: a hosting account or a registered domain.
 * `planSnapshot` freezes the plan details at purchase time so later edits
 * by the admin (renames, price changes, deletions) never break existing accounts.
 */
const subscriptionSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    type: { type: String, enum: SUBSCRIPTION_TYPES, default: 'hosting' },
    planId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'HostingPlan',
      required: [
        function needsPlan() {
          return this.type === 'hosting';
        },
        'planId is required for hosting subscriptions',
      ],
    },
    domainExtensionId: { type: mongoose.Schema.Types.ObjectId, ref: 'DomainExtension' },
    domainName: {
      type: String,
      required: [true, 'Domain name is required'],
      lowercase: true,
      trim: true,
    },
    planSnapshot: {
      name: String,
      category: String,
      specs: mongoose.Schema.Types.Mixed,
    },
    billingCycle: { type: String, enum: BILLING_CYCLES, default: 'yearly' },
    pricePaidPKR: { type: Number, min: 0, default: 0 },
    status: { type: String, enum: SUBSCRIPTION_STATUS, default: 'pending', index: true },
    resourceUsage: {
      storageUsedGB: { type: Number, min: 0, default: 0 },
      bandwidthUsedGB: { type: Number, min: 0, default: 0 },
    },
    sslActive: { type: Boolean, default: false },
    sslExpiresAt: Date,
    autoRenew: { type: Boolean, default: true },
    backups: { type: [backupSchema], default: [] },
    startedAt: { type: Date, default: Date.now },
    expiresAt: { type: Date, required: true },
    suspendedReason: { type: String, trim: true, maxlength: 300 },
  },
  { timestamps: true, toJSON: { virtuals: true, versionKey: false }, toObject: { virtuals: true } }
);

subscriptionSchema.virtual('daysUntilExpiry').get(function daysUntilExpiry() {
  if (!this.expiresAt) return null;
  return Math.ceil((this.expiresAt.getTime() - Date.now()) / 86400000);
});

// The same domain cannot be sold twice as the same product type.
subscriptionSchema.index({ domainName: 1, type: 1 }, { unique: true });

module.exports = mongoose.model('Subscription', subscriptionSchema);
