const mongoose = require('mongoose');

/**
 * A service incident. `source: 'automatic'` incidents are opened and resolved by the
 * status monitor from real failed/passed checks; nothing here is seeded.
 */
const updateSchema = new mongoose.Schema(
  {
    status: { type: String, enum: ['investigating', 'resolved'], required: true },
    message: { type: String, required: true, maxlength: 500 },
    at: { type: Date, required: true },
  },
  { _id: false }
);

const incidentSchema = new mongoose.Schema(
  {
    service: { type: String, required: true, index: true },
    serviceName: { type: String, required: true },
    title: { type: String, required: true, maxlength: 140 },
    status: { type: String, enum: ['investigating', 'resolved'], default: 'investigating', index: true },
    impact: { type: String, enum: ['outage'], default: 'outage' },
    source: { type: String, enum: ['automatic'], default: 'automatic' },
    startedAt: { type: Date, required: true, index: true },
    resolvedAt: { type: Date, default: null },
    updates: { type: [updateSchema], default: [] },
  },
  { timestamps: true, versionKey: false }
);

module.exports = mongoose.model('Incident', incidentSchema);
