const mongoose = require('mongoose');
const { CONFIG_TYPES } = require('../config/constants');

/**
 * Section-based key/value store for editable frontend content.
 * Every value is validated against its declared `type`, so a bad admin edit is
 * rejected instead of silently breaking the frontend.
 */
const TYPE_VALIDATORS = {
  string: (v) => typeof v === 'string' && v.length <= 500,
  text: (v) => typeof v === 'string' && v.length <= 10000,
  boolean: (v) => typeof v === 'boolean',
  number: (v) => typeof v === 'number' && Number.isFinite(v),
  json: (v) => v !== undefined && typeof v === 'object',
  url: (v) => typeof v === 'string' && (v === '' || /^(https?:\/\/|\/)[^\s]*$/i.test(v)),
  email: (v) => typeof v === 'string' && (v === '' || /^\S+@\S+\.\S+$/.test(v)),
  phone: (v) => typeof v === 'string' && (v === '' || /^\+?[0-9\s()-]{7,20}$/.test(v)),
};

const siteConfigSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      match: [/^[a-zA-Z][a-zA-Z0-9_]{1,63}$/, 'Key must be alphanumeric (camelCase or snake_case)'],
    },
    value: { type: mongoose.Schema.Types.Mixed, default: null },
    type: { type: String, enum: CONFIG_TYPES, default: 'string' },
    section: { type: String, trim: true, lowercase: true, default: 'general', index: true },
    label: { type: String, trim: true, maxlength: 100 },
    description: { type: String, trim: true, maxlength: 300 },
    isPublic: { type: Boolean, default: true },
    /** System keys are required by the frontend: they can't be deleted or retyped. */
    isSystem: { type: Boolean, default: false },
  },
  { timestamps: true, minimize: false, toJSON: { versionKey: false } }
);

siteConfigSchema.statics.isValidValue = (type, value) => {
  const validator = TYPE_VALIDATORS[type];
  return validator ? validator(value) : false;
};

siteConfigSchema.pre('validate', function validateValueType(next) {
  if (this.value !== null && !TYPE_VALIDATORS[this.type]?.(this.value)) {
    this.invalidate('value', `Value is not a valid "${this.type}"`);
  }
  next();
});

module.exports = mongoose.model('SiteConfig', siteConfigSchema);
