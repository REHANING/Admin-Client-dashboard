const mongoose = require('mongoose');

/**
 * Proof-of-consent record (GDPR Art. 7(1): the controller must be able to
 * demonstrate consent). One document per choice a visitor makes in the cookie
 * banner. Data-minimised: no raw IP address, only a salted one-way hash, and a
 * truncated user-agent. Records expire automatically after 25 months.
 */
const consentLogSchema = new mongoose.Schema(
  {
    consentId: { type: String, required: true, index: true, match: /^[a-zA-Z0-9-]{8,64}$/ },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', index: true },
    action: { type: String, enum: ['accept_all', 'reject_all', 'custom', 'withdraw'], required: true },
    categories: {
      necessary: { type: Boolean, default: true },
      preferences: { type: Boolean, default: false },
      analytics: { type: Boolean, default: false },
      marketing: { type: Boolean, default: false },
    },
    policyVersion: { type: String, required: true, maxlength: 20 },
    ipHash: { type: String, maxlength: 64 },
    userAgent: { type: String, maxlength: 160 },
  },
  { timestamps: { createdAt: true, updatedAt: false }, toJSON: { versionKey: false } }
);

consentLogSchema.index({ createdAt: 1 }, { expireAfterSeconds: 60 * 60 * 24 * 30 * 25 });

module.exports = mongoose.model('ConsentLog', consentLogSchema);
