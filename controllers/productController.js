const Product = require('../models/Product');
const { uploadToCloudinary } = require('../middleware/upload');

// ── GET ALL PRODUCTS (public) ─────────────────────────────────────────────────
exports.getProducts = async (req, res) => {
  const { page=1, limit=20, category, search, sort='featured', filter } = req.query;
  const query = { isActive: true };

  if (category) query.category = category;
  if (filter === 'new')  query.isNewArrival = true;
  if (filter === 'sale') query.salePrice    = { $ne: null };
  if (search)  query.$or = [
    { name:        new RegExp(search,'i') },
    { description: new RegExp(search,'i') },
    { category:    new RegExp(search,'i') },
  ];

  const sortMap = {
    featured:   { isFeatured:-1, createdAt:-1 },
    newest:     { createdAt: -1 },
    'price-asc':  { price: 1 },
    'price-desc': { price: -1 },
    rating:     { rating: -1 },
  };

  const total    = await Product.countDocuments(query);
  const products = await Product.find(query).sort(sortMap[sort] || sortMap.featured)
    .skip((page-1)*Number(limit)).limit(Number(limit));

  res.json({ success: true, products, total, page: Number(page) });
};

// ── GET SINGLE PRODUCT (public) ───────────────────────────────────────────────
exports.getProduct = async (req, res) => {
  const product = await Product.findOne({ slug: req.params.slug, isActive: true });
  if (!product) return res.status(404).json({ success: false, message: 'Product not found' });

  // Increment view count (optional, non-blocking)
  Product.findByIdAndUpdate(product._id, { $inc: { views: 1 } }).catch(() => {});

  res.json({ success: true, product });
};

// ── ADMIN: GET ALL ────────────────────────────────────────────────────────────
exports.adminGetProducts = async (req, res) => {
  const { page=1, limit=20, search, category } = req.query;
  const query = {};
  if (category) query.category = category;
  if (search)   query.$or = [{ name: new RegExp(search,'i') }, { slug: new RegExp(search,'i') }];

  const total    = await Product.countDocuments(query);
  const products = await Product.find(query).sort({ createdAt: -1 })
    .skip((page-1)*Number(limit)).limit(Number(limit));

  res.json({ success: true, products, total });
};

// ── ADMIN: CREATE ─────────────────────────────────────────────────────────────
exports.createProduct = async (req, res) => {
  // Accept both JSON body and multipart
  let data;
  const ct = req.headers['content-type'] || '';
  data = ct.includes('application/json') ? req.body : (req.body.data ? JSON.parse(req.body.data) : req.body);

  if (req.files?.length) {
    const urls = await Promise.all(req.files.map(f => uploadToCloudinary(f.buffer, 'lef-products')));
    data.images = [...(data.images || []), ...urls];
  }

  // Auto-generate slug if not provided
  if (!data.slug && data.name) {
    data.slug = data.name.toLowerCase().trim().replace(/[^\w\s-]/g,'').replace(/[\s_-]+/g,'-');
    // Ensure unique slug
    const existing = await Product.findOne({ slug: data.slug });
    if (existing) data.slug = `${data.slug}-${Date.now()}`;
  }

  // Require at least one image
  if (!data.images || data.images.length === 0) {
    return res.status(400).json({ success: false, message: 'At least one product image is required' });
  }

  const product = await Product.create(data);
  res.status(201).json({ success: true, product });
};

// ── ADMIN: UPDATE ─────────────────────────────────────────────────────────────
exports.updateProduct = async (req, res) => {
  let data;
  const ct = req.headers['content-type'] || '';
  data = ct.includes('application/json') ? req.body : (req.body.data ? JSON.parse(req.body.data) : req.body);

  if (req.files?.length) {
    const urls = await Promise.all(req.files.map(f => uploadToCloudinary(f.buffer, 'lef-products')));
    data.images = [...(data.images || []), ...urls];
  }

  const product = await Product.findByIdAndUpdate(req.params.id, data, { new: true, runValidators: true });
  if (!product) return res.status(404).json({ success: false, message: 'Product not found' });
  res.json({ success: true, product });
};

// ── ADMIN: DELETE ─────────────────────────────────────────────────────────────
exports.deleteProduct = async (req, res) => {
  const product = await Product.findByIdAndDelete(req.params.id);
  if (!product) return res.status(404).json({ success: false, message: 'Product not found' });
  res.json({ success: true, message: 'Product deleted' });
};

// ── ADMIN: UPDATE STOCK ───────────────────────────────────────────────────────
exports.updateStock = async (req, res) => {
  const { stock, note, type } = req.body;
  const product = await Product.findById(req.params.id);
  if (!product) return res.status(404).json({ success: false, message: 'Product not found' });

  const prevStock = product.stock;
  product.stock = Number(stock);
  product.stockHistory = product.stockHistory || [];
  product.stockHistory.push({
    type: type || 'adjustment',
    qty:  Number(stock) - prevStock,
    note: note || `Stock adjusted from ${prevStock} to ${stock}`,
    date: new Date(),
  });
  await product.save();
  res.json({ success: true, product });
};

// ── ADMIN: GET STOCK HISTORY ──────────────────────────────────────────────────
exports.getStockHistory = async (req, res) => {
  const product = await Product.findById(req.params.id).select('name stock stockHistory');
  if (!product) return res.status(404).json({ success: false, message: 'Product not found' });
  res.json({ success: true, product, history: (product.stockHistory || []).reverse() });
};