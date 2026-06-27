const mongoose = require('mongoose');

const stockHistorySchema = new mongoose.Schema({
  type:     { type: String, enum: ['sale','restock','adjustment','return'], default: 'adjustment' },
  qty:      { type: Number, required: true },
  note:     { type: String, default: '' },
  date:     { type: Date, default: Date.now },
});

const productSchema = new mongoose.Schema({
  name:         { type: String, required: true, trim: true },
  slug:         { type: String, required: true, unique: true },
  description:  { type: String, required: true },
  details:      [String],
  category:     { type: String, required: true },
  price:        { type: Number, required: true },
  salePrice:    { type: Number, default: null },
  images:       [String],
  sizes:        [String],
  colors:       [{ name: String, hex: String, color: String, image: String }],
  stock:        { type: Number, default: 0, min: 0 },
  soldCount:    { type: Number, default: 0 },
  stockHistory: [stockHistorySchema],
  rating:       { type: Number, default: 0 },
  numReviews:   { type: Number, default: 0 },
  isFeatured:   { type: Boolean, default: false },
  isNew:        { type: Boolean, default: false },
  isNewArrival: { type: Boolean, default: false },
  isActive:     { type: Boolean, default: true },
  seo: {
    title:       { type: String, default: '' },
    description: { type: String, default: '' },
  },
}, { timestamps: true });

// Auto-generate slug from name before save
productSchema.pre('save', function(next) {
  if (!this.slug && this.name) {
    this.slug = this.name.toLowerCase().trim()
      .replace(/[^\w\s-]/g, '').replace(/[\s_-]+/g, '-').replace(/^-+|-+$/g, '');
  }
  next();
});

// Virtual: discount %
productSchema.virtual('discount').get(function() {
  if (!this.salePrice) return 0;
  return Math.round(((this.price - this.salePrice) / this.price) * 100);
});

productSchema.set('toJSON', { virtuals: true });
module.exports = mongoose.model('Product', productSchema);