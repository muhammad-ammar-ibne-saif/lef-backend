const Category = require('../models/Category');

const slugify = (text) =>
  text.toLowerCase().trim().replace(/[^\w\s-]/g,'').replace(/[\s_-]+/g,'-');

// Public: GET /api/categories
exports.getCategories = async (req, res) => {
  const query = { isActive: true };
  if (req.query.showInNav  === 'true') query.showInNav  = true;
  if (req.query.showInHome === 'true') query.showInHome = true;
  const categories = await Category.find(query).sort({ order:1, name:1 });
  res.json({ success: true, categories });
};

// Admin: GET /api/admin/categories
exports.adminGetCategories = async (req, res) => {
  const categories = await Category.find().sort({ order:1, name:1 });
  res.json({ success: true, categories });
};

// Admin: POST
exports.createCategory = async (req, res) => {
  if (!req.body.slug && req.body.name) req.body.slug = slugify(req.body.name);
  const category = await Category.create(req.body);
  res.status(201).json({ success: true, category });
};

// Admin: PUT
exports.updateCategory = async (req, res) => {
  const category = await Category.findByIdAndUpdate(req.params.id, req.body, { new: true });
  if (!category) return res.status(404).json({ success: false, message: 'Category not found' });
  res.json({ success: true, category });
};

// Admin: DELETE
exports.deleteCategory = async (req, res) => {
  await Category.findByIdAndDelete(req.params.id);
  res.json({ success: true, message: 'Category deleted' });
};