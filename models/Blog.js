const mongoose = require('mongoose');

const blogSchema = new mongoose.Schema({
  title:      { type: String, required: true },
  slug:       { type: String, required: true, unique: true },
  excerpt:    { type: String, default: '' },
  content:    { type: String, default: '' },
  contentRaw: { type: String, default: '' },
  coverImage: { type: String, default: '' },
  category:   { type: String, default: 'Style' },
  tags:       [String],
  author:     { type: String, default: 'Libaas-e-Farda' },
  status:     { type: String, enum: ['draft','published'], default: 'draft' },
  isFeatured: { type: Boolean, default: false },
  views:      { type: Number, default: 0 },
  seo: { title: String, description: String },
}, { timestamps: true });

module.exports = mongoose.model('Blog', blogSchema);