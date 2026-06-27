const Blog = require('../models/Blog');

const slugify = (text) =>
  text.toLowerCase().trim().replace(/[^\w\s-]/g,'').replace(/[\s_-]+/g,'-');

// Public: GET /api/blog
exports.getPosts = async (req, res) => {
  const { page=1, limit=12, status='published' } = req.query;
  const query = { status };
  const total = await Blog.countDocuments(query);
  const posts = await Blog.find(query).sort({ createdAt:-1 }).skip((page-1)*limit).limit(Number(limit)).select('-contentRaw');
  res.json({ success: true, posts, total });
};

// Public: GET /api/blog/:slug
exports.getPost = async (req, res) => {
  const post = await Blog.findOne({ slug: req.params.slug, status:'published' });
  if (!post) return res.status(404).json({ success: false, message: 'Post not found' });
  Blog.findByIdAndUpdate(post._id, { $inc: { views: 1 } }).catch(()=>{});
  res.json({ success: true, post });
};

// Admin: GET /api/admin/blog
exports.adminGetPosts = async (req, res) => {
  const { status, limit=50 } = req.query;
  const query = {};
  if (status) query.status = status;
  const posts = await Blog.find(query).sort({ createdAt:-1 }).limit(Number(limit));
  res.json({ success: true, posts });
};

// Admin: GET /api/admin/blog/:id
exports.adminGetPost = async (req, res) => {
  const post = await Blog.findById(req.params.id);
  if (!post) return res.status(404).json({ success: false, message: 'Post not found' });
  res.json({ success: true, post });
};

// Admin: POST /api/admin/blog
exports.createPost = async (req, res) => {
  if (!req.body.slug && req.body.title) req.body.slug = slugify(req.body.title);
  const existing = await Blog.findOne({ slug: req.body.slug });
  if (existing) req.body.slug = `${req.body.slug}-${Date.now()}`;
  const post = await Blog.create(req.body);
  res.status(201).json({ success: true, post });
};

// Admin: PUT /api/admin/blog/:id
exports.updatePost = async (req, res) => {
  const post = await Blog.findByIdAndUpdate(req.params.id, req.body, { new: true });
  if (!post) return res.status(404).json({ success: false, message: 'Post not found' });
  res.json({ success: true, post });
};

// Admin: DELETE /api/admin/blog/:id
exports.deletePost = async (req, res) => {
  await Blog.findByIdAndDelete(req.params.id);
  res.json({ success: true, message: 'Post deleted' });
};