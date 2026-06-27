const mongoose = require('mongoose');

const categorySchema = new mongoose.Schema({
  name:        { type: String, required: true },
  slug:        { type: String, required: true, unique: true },
  description: { type: String, default: '' },
  image:       { type: String, default: '' },
  icon:        { type: String, default: '' },
  showInNav:   { type: Boolean, default: true },
  showInHome:  { type: Boolean, default: true },
  isActive:    { type: Boolean, default: true },
  order:       { type: Number, default: 0 },
}, { timestamps: true });

module.exports = mongoose.model('Category', categorySchema);