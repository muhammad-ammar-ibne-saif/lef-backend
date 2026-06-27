const mongoose = require('mongoose');

const couponSchema = new mongoose.Schema({
  code:        { type: String, required: true, unique: true, uppercase: true },
  type:        { type: String, enum: ['percentage','fixed'], default: 'percentage' },
  discount:    { type: Number, default: 0 },
  value:       { type: Number, default: 0 }, // backwards compat
  minOrder:    { type: Number, default: 0 },
  usageLimit:  { type: Number, default: 0 },
  usageCount:  { type: Number, default: 0 },
  isActive:    { type: Boolean, default: true },
  expiresAt:   { type: Date },
}, { timestamps: true });

// Keep discount and value in sync
couponSchema.pre('save', function(next) {
  if (this.discount && !this.value) this.value = this.discount;
  if (this.value && !this.discount) this.discount = this.value;
  next();
});

module.exports = mongoose.model('Coupon', couponSchema);