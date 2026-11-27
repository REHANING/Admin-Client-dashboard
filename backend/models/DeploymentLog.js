const mongoose = require('mongoose');
const { DEPLOY_ACTIONS, DEPLOY_STATUS, LOG_LEVELS } = require('../config/constants');

const logEntrySchema = new mongoose.Schema(
  {
    timestamp: { type: Date, default: Date.now },
    level: { type: String, enum: LOG_LEVELS, default: 'info' },
    message: { type: String, required: true },
    phase: String, // allocate | files | database | config | preflight | backup | live | teardown | done | queued
    step: Number, // 1-based index within the pipeline
  },
  { _id: false }
);

/**
 * Audit trail of every staging pipeline run. Logs are kept even after the
 * staging environment itself is deleted.
 */
const deploymentLogSchema = new mongoose.Schema(
  {
    stagingId: { type: mongoose.Schema.Types.ObjectId, ref: 'StagingEnvironment', index: true },
    subscriptionId: { type: mongoose.Schema.Types.ObjectId, ref: 'Subscription', index: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    triggeredBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    action: { type: String, enum: DEPLOY_ACTIONS, required: true },
    status: { type: String, enum: DEPLOY_STATUS, default: 'in_progress', index: true },
    logs: { type: [logEntrySchema], default: [] },
    // Live progress (updated as the pipeline runs, for real-time UIs)
    totalSteps: { type: Number, min: 0, default: 0 },
    currentStep: { type: Number, min: 0, default: 0 },
    currentPhase: { type: String, default: null },
    currentMessage: { type: String, default: null },
    options: { type: mongoose.Schema.Types.Mixed }, // e.g. deploy { scope, createBackup }
    durationSeconds: { type: Number, min: 0, default: 0 },
    startedAt: { type: Date, default: Date.now },
    completedAt: Date,
    // Denormalised for display after the staging env is gone.
    productionDomain: String,
    stagingDomain: String,
  },
  { timestamps: true, toJSON: { versionKey: false } }
);

deploymentLogSchema.index({ userId: 1, createdAt: -1 });

module.exports = mongoose.model('DeploymentLog', deploymentLogSchema);
