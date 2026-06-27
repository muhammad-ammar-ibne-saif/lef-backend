const Review  = require('../models/Review');
const Product = require('../models/Product');

// POST /api/reviews
exports.createReview = async (req, res) => {
  const { productId, name, email, rating, title, comment } = req.body;
  if (!productId || !name || !email || !rating || !comment)
    return res.status(400).json({ success: false, message: 'All fields required' });

  const product = await Product.findById(productId);
  if (!product) return res.status(404).json({ success: false, message: 'Product not found' });

  const review = await Review.create({ product: productId, name, email, rating, title, comment, isApproved: false });
  res.status(201).json({ success: true, message: 'Review submitted — it will appear after approval.', review });
};

// GET /api/reviews/:productId
exports.getProductReviews = async (req, res) => {
  const reviews = await Review.find({ product: req.params.productId, isApproved: true }).sort({ createdAt: -1 });
  const average = reviews.length ? reviews.reduce((s,r)=>s+r.rating,0)/reviews.length : 0;
  res.json({ success: true, reviews, total: reviews.length, average: Math.round(average*10)/10 });
};

// Admin: GET /api/admin/reviews
exports.adminGetReviews = async (req, res) => {
  const { status, limit=50 } = req.query;
  const query = {};
  if (status === 'pending')  query.isApproved = false;
  if (status === 'approved') query.isApproved = true;
  const reviews = await Review.find(query).populate('product','name slug').sort({ createdAt:-1 }).limit(Number(limit));
  const total   = await Review.countDocuments(query);
  res.json({ success: true, reviews, total });
};

// Admin: PATCH /api/admin/reviews/:id/approve
exports.approveReview = async (req, res) => {
  const review = await Review.findByIdAndUpdate(req.params.id, { isApproved: true }, { new: true }).populate('product','name');
  if (!review) return res.status(404).json({ success: false, message: 'Review not found' });
  // Update product rating
  const allApproved = await Review.find({ product: review.product._id, isApproved: true });
  if (allApproved.length) {
    const avg = allApproved.reduce((s,r)=>s+r.rating,0)/allApproved.length;
    await Product.findByIdAndUpdate(review.product._id, { rating: Math.round(avg*10)/10, numReviews: allApproved.length });
  }
  res.json({ success: true, review });
};

// Admin: PATCH /api/admin/reviews/:id/reply
exports.replyReview = async (req, res) => {
  const review = await Review.findByIdAndUpdate(req.params.id, { adminReply: req.body.reply }, { new: true });
  if (!review) return res.status(404).json({ success: false, message: 'Review not found' });
  res.json({ success: true, review });
};

// Admin: DELETE /api/admin/reviews/:id
exports.deleteReview = async (req, res) => {
  await Review.findByIdAndDelete(req.params.id);
  res.json({ success: true, message: 'Review deleted' });
};

// Admin: POST /api/admin/reviews/:id/publish-testimonial
exports.publishAsTestimonial = async (req, res) => {
  const review = await Review.findById(req.params.id).populate('product','name');
  if (!review) return res.status(404).json({ success: false, message: 'Review not found' });
  const Settings = require('../models/Settings');
  const settings = await Settings.findOne({ singleton: true });
  const testimonial = {
    name: review.name, role: 'Verified Customer', text: review.comment,
    rating: review.rating, image: '', isActive: true,
    productName: review.product?.name || '', reviewId: review._id,
  };
  const existing = (settings.testimonials||[]).findIndex(t => t.reviewId?.toString() === review._id.toString());
  if (existing >= 0) settings.testimonials[existing] = testimonial;
  else settings.testimonials = [...(settings.testimonials||[]), testimonial];
  settings.markModified('testimonials');
  await settings.save();
  res.json({ success: true, message: 'Published to homepage testimonials' });
};