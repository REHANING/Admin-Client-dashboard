const mongoose = require('mongoose');

const domainExtensionSchema = new mongoose.Schema(
  {
    tld: {
      type: String,
      required: [true, 'TLD is required'],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^\.[a-z]{2,}(\.[a-z]{2,})?$/, 'TLD must look like ".com" or ".com.pk"'],
    },
    registerPricePKR: { type: Number, required: true, min: 0 },
    renewPricePKR: { type: Number, min: 0 },
    originalPricePKR: { type: Number, min: 0 },
    billingCycleYears: {
      type: Number,
      enum: { values: [1, 2], message: 'billingCycleYears must be 1 or 2' },
      default: 1,
    },
    promoBadge: { type: String, trim: true, maxlength: 60 },
    isActive: { type: Boolean, default: true, index: true },
    sortOrder: { type: Number, default: 0 },
  },
  { timestamps: true, toJSON: { versionKey: false } }
);

module.exports = mongoose.model('DomainExtension', domainExtensionSchema);
