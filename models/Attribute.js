const mongoose = require('mongoose');

const attributeValueSchema = new mongoose.Schema({
  label:    String,
  value:    String,
  color:    String,
  image:    String,
  isActive: { type: Boolean, default: true },
  order:    { type: Number, default: 0 },
});

const attributeSchema = new mongoose.Schema({
  name:        { type: String, required: true },
  slug:        { type: String, required: true, unique: true },
  type:        { type: String, enum: ['select','color','swatch','boolean','number','text'], default: 'select' },
  values:      [attributeValueSchema],
  isRequired:  { type: Boolean, default: false },
  isVisible:   { type: Boolean, default: true },
  isFilterable:{ type: Boolean, default: true },
  isVariant:   { type: Boolean, default: false },
  isActive:    { type: Boolean, default: true },
  description: { type: String, default: '' },
  order:       { type: Number, default: 0 },
}, { timestamps: true });

module.exports = mongoose.model('Attribute', attributeSchema);