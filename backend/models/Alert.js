const mongoose = require('mongoose');

/** One attempt to alert the team about an incident, per channel, with the result. Kept 90 days. */
const alertSchema = new mongoose.Schema(
  {
    incident: { type: mongoose.Schema.Types.ObjectId, ref: 'Incident', required: true },
    service: { type: String, required: true },
    type: { type: String, enum: ['opened', 'resolved'], required: true },
    channel: { type: String, enum: ['webhook', 'sentry', 'none'], required: true },
    ok: { type: Boolean, required: true },
    error: { type: String, default: null, maxlength: 200 },
    at: { type: Date, required: true },
  },
  { versionKey: false }
);

alertSchema.index({ at: -1 });
alertSchema.index({ at: 1 }, { expireAfterSeconds: 90 * 24 * 3600 });

module.exports = mongoose.model('Alert', alertSchema);
