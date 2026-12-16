const mongoose = require('mongoose');

/** One stored result of an automatic status check. Kept for 91 days, then removed by MongoDB. */
const statusCheckSchema = new mongoose.Schema(
  {
    service: { type: String, required: true },
    ok: { type: Boolean, required: true },
    latencyMs: { type: Number, min: 0 },
    // Short public reason for a failure ("timed out", "HTTP 503"); null when ok.
    reason: { type: String, maxlength: 60, default: null },
    checkedAt: { type: Date, required: true, default: Date.now },
  },
  { versionKey: false }
);

statusCheckSchema.index({ service: 1, checkedAt: -1 });
statusCheckSchema.index({ checkedAt: 1 }, { expireAfterSeconds: 91 * 24 * 3600 });

module.exports = mongoose.model('StatusCheck', statusCheckSchema);
