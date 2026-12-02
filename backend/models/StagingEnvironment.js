const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const {
  STAGING_STATUS,
  DEPLOY_ACTIONS,
  PHP_VERSIONS,
  NODE_VERSIONS,
  DEFAULT_PHP_VERSION,
  DEFAULT_NODE_VERSION,
} = require('../config/constants');

const stagingEnvironmentSchema = new mongoose.Schema(
  {
    subscriptionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Subscription',
      required: true,
      unique: true, // one staging site per hosting account
    },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    productionDomain: { type: String, required: true, lowercase: true, trim: true },
    stagingDomain: { type: String, required: true, unique: true, lowercase: true, trim: true },
    status: { type: String, enum: STAGING_STATUS, default: 'provisioning', index: true },
    /** The pipeline currently running (null = idle). Acts as an operation lock. */
    currentAction: { type: String, enum: [...DEPLOY_ACTIONS, null], default: null },
    progressPercent: { type: Number, min: 0, max: 100, default: 0 },
    errorMessage: { type: String, default: null },
    lastClonedAt: Date,
    lastDeployedAt: Date,
    passwordProtected: { type: Boolean, default: true },
    stagingUsername: { type: String, default: 'staging', trim: true },
    stagingPassword: { type: String, select: false },
    phpVersion: { type: String, enum: PHP_VERSIONS, default: DEFAULT_PHP_VERSION },
    nodeVersion: { type: String, enum: NODE_VERSIONS, default: DEFAULT_NODE_VERSION },
    diskUsageMB: { type: Number, min: 0, default: 0 },
    // Set by real infrastructure providers (e.g. the Docker provider's local URLs).
    providerName: { type: String, default: 'simulated' },
    previewUrl: { type: String, default: null },
    productionPreviewUrl: { type: String, default: null },
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
      versionKey: false,
      transform(_doc, ret) {
        delete ret.stagingPassword;
        return ret;
      },
    },
    toObject: { virtuals: true },
  }
);

stagingEnvironmentSchema.virtual('isBusy').get(function isBusy() {
  return Boolean(this.currentAction);
});

stagingEnvironmentSchema.virtual('stagingUrl').get(function stagingUrl() {
  return `https://${this.stagingDomain}`;
});

stagingEnvironmentSchema.pre('save', async function hashStagingPassword(next) {
  if (!this.isModified('stagingPassword') || !this.stagingPassword) return next();
  this.stagingPassword = await bcrypt.hash(this.stagingPassword, 10);
  return next();
});

module.exports = mongoose.model('StagingEnvironment', stagingEnvironmentSchema);
