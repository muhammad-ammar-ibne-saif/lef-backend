const mongoose = require('mongoose');

const orderItemSchema = new mongoose.Schema({
  product:  { type: mongoose.Schema.Types.ObjectId, ref: 'Product' },
  name:     String,
  price:    Number,
  image:    String,
  size:     String,
  color:    String,
  quantity: { type: Number, default: 1 },
});

const statusHistorySchema = new mongoose.Schema({
  status: String,
  date:   { type: Date, default: Date.now },
  note:   { type: String, default: '' },
});

const orderSchema = new mongoose.Schema({
  orderNumber:       { type: String, unique: true },
  items:             [orderItemSchema],
  customer:          { name: String, email: String, phone: String },
  shippingAddress:   { street: String, city: String, province: String, postalCode: String },
  shippingOption:    { type: String, default: 'standard' },
  paymentMethod:     { type: String, default: 'cod' },
  coupon:            { type: mongoose.Schema.Types.ObjectId, ref: 'Coupon' },
  couponCode:        { type: String, default: '' },
  notes:             { type: String, default: '' },
  pricing: {
    subtotal:     { type: Number, default: 0 },
    shippingCost: { type: Number, default: 0 },
    discount:     { type: Number, default: 0 },
    total:        { type: Number, default: 0 },
  },
  orderStatus:        { type: String, default: 'placed', enum: ['placed','confirmed','processing','shipped','delivered','cancelled','returned'] },
  trackingNumber:     { type: String, default: '' },
  courier:            { type: String, default: '' },
  isWhatsAppConfirmed:{ type: Boolean, default: false },
  paymentStatus:      { type: String, enum: ['pending','paid','failed','refunded'], default: 'pending' },
  stripeSessionId:    { type: String, default: '' },
  stripePaymentId:    { type: String, default: '' },
  statusHistory:      [statusHistorySchema],
}, { timestamps: true });

module.exports = mongoose.model('Order', orderSchema);