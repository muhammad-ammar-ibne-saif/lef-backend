const express      = require('express');
const router       = express.Router();
const { protect }  = require('../middleware/auth');
const { protect: customerProtect } = require('../middleware/customerAuth');
const { upload }   = require('../middleware/upload');

const authCtrl      = require('../controllers/authController');
const productCtrl   = require('../controllers/productController');
const orderCtrl     = require('../controllers/orderController');
const couponCtrl    = require('../controllers/couponController');
const settingsCtrl  = require('../controllers/settingsController');
const categoryCtrl  = require('../controllers/categoryController');
const reviewCtrl    = require('../controllers/reviewController');
const blogCtrl      = require('../controllers/blogController');
const customerCtrl  = require('../controllers/customerController');
const stripeCtrl    = require('../controllers/stripeController');

// Conditional upload middleware
const productUpload = (req, res, next) => {
  const ct = req.headers['content-type'] || '';
  if (ct.includes('multipart/form-data')) return upload.array('images', 8)(req, res, next);
  next();
};

// ── HEALTH ────────────────────────────────────────────────────────────────────
router.get('/health', (req, res) => res.json({ success: true, status: 'ok' }));

// ── AUTH (admin) ──────────────────────────────────────────────────────────────
router.post('/auth/login',           authCtrl.login);
router.get ('/auth/me',     protect, authCtrl.me);
router.post('/auth/change-password', protect, authCtrl.changePassword);

// ── CUSTOMERS (public) ────────────────────────────────────────────────────────
router.post('/customers/register',        customerCtrl.register);
router.post('/customers/login',           customerCtrl.login);
router.get ('/customers/me',              customerProtect, customerCtrl.getProfile);
router.put ('/customers/profile',         customerProtect, customerCtrl.updateProfile);
router.post('/customers/change-password', customerProtect, customerCtrl.changePassword);
router.get ('/customers/orders',          customerProtect, customerCtrl.getMyOrders);

// ── SETTINGS (public) ─────────────────────────────────────────────────────────
router.get('/settings', settingsCtrl.getSettings);

// ── CATEGORIES (public) ───────────────────────────────────────────────────────
router.get('/categories', categoryCtrl.getCategories);

// ── ATTRIBUTES (public) ───────────────────────────────────────────────────────
router.get('/attributes', (req, res) => {
  const Attribute = require('../models/Attribute');
  Attribute.find({ isActive: true }).sort({ order: 1 }).then(attributes => {
    res.json({ success: true, attributes });
  }).catch(e => res.status(500).json({ success: false, message: e.message }));
});

// ── PRODUCTS (public) ─────────────────────────────────────────────────────────
router.get('/products',      productCtrl.getProducts);
router.get('/products/:slug', productCtrl.getProduct);

// ── BLOG (public) ─────────────────────────────────────────────────────────────
router.get('/blog',       blogCtrl.getPosts);
router.get('/blog/:slug', blogCtrl.getPost);

// ── REVIEWS (public) ──────────────────────────────────────────────────────────
router.post('/reviews',              reviewCtrl.createReview);
router.get ('/reviews/:productId',   reviewCtrl.getProductReviews);

// ── ORDERS (public) ───────────────────────────────────────────────────────────
router.post('/orders',                    orderCtrl.createOrder);
router.get ('/orders/track/:orderNumber', orderCtrl.trackOrder);
router.post('/coupons/validate',          orderCtrl.validateCoupon);

// ── BACK IN STOCK ─────────────────────────────────────────────────────────────
router.post('/back-in-stock', (req, res) => {
  const { productId, productName, email } = req.body;
  if (!email) return res.status(400).json({ success: false, message: 'Email required' });
  // Log it — in production send email to admin
  console.log(`Back-in-stock request: ${email} wants ${productName} (${productId})`);
  res.json({ success: true, message: 'You will be notified when this item is back in stock' });
});

// ─────────────────────────────────────────────────────────────────────────────
//  ADMIN ROUTES (all require protect middleware)
// ─────────────────────────────────────────────────────────────────────────────

// ── ADMIN: DASHBOARD ──────────────────────────────────────────────────────────
router.get('/admin/dashboard', protect, orderCtrl.getDashboardStats);

// ── ADMIN: SETTINGS ───────────────────────────────────────────────────────────
router.get ('/admin/settings',                      protect, settingsCtrl.getSettings);
router.put ('/admin/settings',                      protect, settingsCtrl.updateSettings);
router.put ('/admin/settings/hero',                 protect, settingsCtrl.updateHeroSlides);
router.put ('/admin/settings/payment-methods',      protect, settingsCtrl.updatePaymentMethods);
router.put ('/admin/settings/testimonials',         protect, settingsCtrl.updateTestimonials);
router.put ('/admin/settings/theme',                protect, settingsCtrl.updateTheme);
router.post('/admin/settings/upload-image',         protect, upload.single('image'), settingsCtrl.uploadImage);

// ── ADMIN: PRODUCTS ───────────────────────────────────────────────────────────
router.get  ('/admin/products',              protect, productCtrl.adminGetProducts);
router.post ('/admin/products',              protect, productUpload, productCtrl.createProduct);
router.put  ('/admin/products/:id',          protect, productUpload, productCtrl.updateProduct);
router.delete('/admin/products/:id',         protect, productCtrl.deleteProduct);
router.patch('/admin/products/:id/stock',    protect, productCtrl.updateStock);
router.get  ('/admin/products/:id/stock-history', protect, productCtrl.getStockHistory);

// ── ADMIN: ORDERS ─────────────────────────────────────────────────────────────
router.get  ('/admin/orders',                protect, orderCtrl.getOrders);
router.get  ('/admin/orders/:id',            protect, orderCtrl.getOrder);
router.patch('/admin/orders/:id/status',     protect, orderCtrl.updateOrderStatus);
router.patch('/admin/orders/:id/whatsapp-confirm', protect, orderCtrl.confirmWhatsApp);
router.get  ('/admin/orders/:id/invoice',    protect, async (req, res) => {
  const Order = require('../models/Order');
  const { generateInvoiceHTML } = require('../utils/invoice');
  const order = await Order.findById(req.params.id);
  if (!order) return res.status(404).json({ success: false, message: 'Order not found' });
  res.setHeader('Content-Type', 'text/html');
  res.send(generateInvoiceHTML(order));
});

// ── ADMIN: COUPONS ────────────────────────────────────────────────────────────
router.get   ('/admin/coupons',    protect, couponCtrl.getCoupons);
router.post  ('/admin/coupons',    protect, couponCtrl.createCoupon);
router.put   ('/admin/coupons/:id',protect, couponCtrl.updateCoupon);
router.delete('/admin/coupons/:id',protect, couponCtrl.deleteCoupon);

// ── ADMIN: CATEGORIES ─────────────────────────────────────────────────────────
router.get   ('/admin/categories',     protect, categoryCtrl.adminGetCategories);
router.post  ('/admin/categories',     protect, categoryCtrl.createCategory);
router.put   ('/admin/categories/:id', protect, categoryCtrl.updateCategory);
router.delete('/admin/categories/:id', protect, categoryCtrl.deleteCategory);

// ── ADMIN: ATTRIBUTES ─────────────────────────────────────────────────────────
router.get   ('/admin/attributes',     protect, (req, res) => {
  const Attribute = require('../models/Attribute');
  Attribute.find().sort({ order: 1 }).then(attributes => res.json({ success: true, attributes }))
    .catch(e => res.status(500).json({ success: false, message: e.message }));
});
router.post  ('/admin/attributes',     protect, (req, res) => {
  const Attribute = require('../models/Attribute');
  Attribute.create(req.body).then(attr => res.status(201).json({ success: true, attribute: attr }))
    .catch(e => res.status(400).json({ success: false, message: e.message }));
});
router.put   ('/admin/attributes/:id', protect, (req, res) => {
  const Attribute = require('../models/Attribute');
  Attribute.findByIdAndUpdate(req.params.id, req.body, { new: true })
    .then(attr => attr ? res.json({ success: true, attribute: attr }) : res.status(404).json({ success: false, message: 'Not found' }))
    .catch(e => res.status(400).json({ success: false, message: e.message }));
});
router.delete('/admin/attributes/:id', protect, (req, res) => {
  const Attribute = require('../models/Attribute');
  Attribute.findByIdAndDelete(req.params.id)
    .then(() => res.json({ success: true, message: 'Attribute deleted' }))
    .catch(e => res.status(500).json({ success: false, message: e.message }));
});

// ── ADMIN: REVIEWS ────────────────────────────────────────────────────────────
router.get   ('/admin/reviews',                          protect, reviewCtrl.adminGetReviews);
router.patch ('/admin/reviews/:id/approve',              protect, reviewCtrl.approveReview);
router.patch ('/admin/reviews/:id/reply',                protect, reviewCtrl.replyReview);
router.delete('/admin/reviews/:id',                      protect, reviewCtrl.deleteReview);
router.post  ('/admin/reviews/:id/publish-testimonial',  protect, reviewCtrl.publishAsTestimonial);

// ── ADMIN: BLOG ───────────────────────────────────────────────────────────────
router.get   ('/admin/blog',     protect, blogCtrl.adminGetPosts);
router.get   ('/admin/blog/:id', protect, blogCtrl.adminGetPost);
router.post  ('/admin/blog',     protect, blogCtrl.createPost);
router.put   ('/admin/blog/:id', protect, blogCtrl.updatePost);
router.delete('/admin/blog/:id', protect, blogCtrl.deletePost);

// ── ADMIN: CUSTOMERS ──────────────────────────────────────────────────────────
router.get   ('/admin/customers',     protect, customerCtrl.getCustomers);
router.get   ('/admin/customers/:id', protect, customerCtrl.getCustomer);
router.patch ('/admin/customers/:id', protect, customerCtrl.adminUpdateCustomer);
router.delete('/admin/customers/:id', protect, customerCtrl.deleteCustomer);

// ── STRIPE PAYMENTS ──────────────────────────────────────────────────────────
// Webhook must use raw body — add before express.json() in server.js
router.post('/payments/create-checkout', stripeCtrl.createCheckout);
router.get ('/payments/verify/:sessionId', stripeCtrl.verifyPayment);

module.exports = router;