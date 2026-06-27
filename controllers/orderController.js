const Order   = require('../models/Order');
const Product = require('../models/Product');
const Coupon  = require('../models/Coupon');
const { sendOrderConfirmation, sendAdminOrderAlert, sendShippingNotification } = require('../utils/email');

// ── CREATE ORDER ─────────────────────────────────────────────────────────────
exports.createOrder = async (req, res) => {
  const {
    items, customer, shippingAddress, shippingOption,
    paymentMethod, couponCode, notes,
  } = req.body;

  if (!items?.length) return res.status(400).json({ success: false, message: 'No items in order' });

  // Calculate subtotal
  let subtotal = 0;
  const orderItems = [];

  for (const item of items) {
    const product = await Product.findById(item.productId);
    if (!product) return res.status(404).json({ success: false, message: `Product not found: ${item.productId}` });

    const price = product.salePrice || product.price;
    subtotal += price * item.quantity;

    orderItems.push({
      product:  product._id,
      name:     item.name  || product.name,
      price:    item.price || price,
      image:    item.image || product.images?.[0] || '',
      size:     item.size  || '',
      color:    item.color || 'Default',
      quantity: item.quantity,
    });
  }

  // Shipping
  const Settings = require('../models/Settings');
  const settings = await Settings.findOne({ singleton: true }).catch(() => null);
  const freeThreshold = settings?.shipping?.freeShippingThreshold || 4000;
  const standardRate  = settings?.shipping?.standardCost          || 199;
  const expressRate   = settings?.shipping?.expressCost           || 349;
  const shippingMap   = { standard: standardRate, express: expressRate };
  const shippingCost  = subtotal >= freeThreshold ? 0 : (shippingMap[shippingOption] || standardRate);

  // Coupon
  let discount   = 0;
  let couponUsed = null;
  if (couponCode) {
    const coupon = await Coupon.findOne({ code: couponCode.toUpperCase(), isActive: true });
    if (coupon) {
      const couponAmt = coupon.discount || coupon.value || 0;
      discount = coupon.type === 'percentage'
        ? Math.round((subtotal * couponAmt) / 100)
        : couponAmt;
      coupon.usageCount = (coupon.usageCount || 0) + 1;
      await coupon.save();
      couponUsed = coupon._id;
    }
  }

  const total = subtotal + shippingCost - discount;

  // Generate order number
  const count = await Order.countDocuments();
  const orderNumber = `LEF-${String(count + 1).padStart(6, '0')}`;

  const order = await Order.create({
    orderNumber,
    items:           orderItems,
    customer:        { name: customer.name, email: customer.email, phone: customer.phone },
    shippingAddress,
    shippingOption,
    paymentMethod,
    coupon:          couponUsed,
    couponCode:      couponCode || '',
    notes:           notes || '',
    pricing:         { subtotal, shippingCost, discount, total },
    orderStatus:     'placed',
    statusHistory:   [{ status: 'placed', date: new Date(), note: 'Order placed by customer' }],
  });

  // Update stock & soldCount
  for (const item of items) {
    await Product.findByIdAndUpdate(item.productId, {
      $inc: { stock: -item.quantity, soldCount: item.quantity },
    });
  }

  // Send emails
  try {
    await Promise.all([
      sendOrderConfirmation(order),
      sendAdminOrderAlert(order),
    ]);
  } catch(e) { console.log('Email error (non-fatal):', e.message); }

  res.status(201).json({ success: true, order, orderNumber });
};

// ── VALIDATE COUPON ──────────────────────────────────────────────────────────
exports.validateCoupon = async (req, res) => {
  const { code, subtotal } = req.body;
  const coupon = await Coupon.findOne({ code: code?.toUpperCase(), isActive: true });

  if (!coupon)           return res.status(404).json({ success: false, message: 'Invalid coupon code' });
  if (coupon.expiresAt && new Date(coupon.expiresAt) < new Date())
                         return res.status(400).json({ success: false, message: 'This coupon has expired' });
  if (coupon.usageLimit && (coupon.usageCount||0) >= coupon.usageLimit)
                         return res.status(400).json({ success: false, message: 'Coupon usage limit reached' });

  const minOrder  = coupon.minOrder || 0;
  if (subtotal < minOrder) return res.status(400).json({ success: false, message: `Minimum order Rs. ${minOrder} required` });

  const couponAmt = coupon.discount || coupon.value || 0;
  const discount  = coupon.type === 'percentage'
    ? Math.round((subtotal * couponAmt) / 100)
    : couponAmt;

  res.json({ success: true, discount, type: coupon.type, value: couponAmt, message: `Coupon applied! You save Rs. ${discount}` });
};

// ── TRACK ORDER (public) ─────────────────────────────────────────────────────
exports.trackOrder = async (req, res) => {
  const order = await Order.findOne({ orderNumber: req.params.orderNumber.toUpperCase() });
  if (!order) return res.status(404).json({ success: false, message: 'Order not found. Please check the order number.' });
  res.json({ success: true, order });
};

// ── GET ALL ORDERS (admin) ───────────────────────────────────────────────────
exports.getOrders = async (req, res) => {
  const { page=1, limit=20, status, search } = req.query;
  const query = {};
  if (status)  query.orderStatus = status;
  if (search)  query.$or = [{ orderNumber: new RegExp(search,'i') }, { 'customer.name': new RegExp(search,'i') }, { 'customer.email': new RegExp(search,'i') }];

  const total  = await Order.countDocuments(query);
  const orders = await Order.find(query).sort({ createdAt: -1 }).skip((page-1)*limit).limit(Number(limit));
  res.json({ success: true, orders, total, page: Number(page) });
};

// ── GET SINGLE ORDER (admin) ─────────────────────────────────────────────────
exports.getOrder = async (req, res) => {
  const order = await Order.findById(req.params.id);
  if (!order) return res.status(404).json({ success: false, message: 'Order not found' });
  res.json({ success: true, order });
};

// ── UPDATE ORDER STATUS (admin) ──────────────────────────────────────────────
exports.updateOrderStatus = async (req, res) => {
  const { status, trackingNumber, courier, note } = req.body;
  const order = await Order.findById(req.params.id);
  if (!order) return res.status(404).json({ success: false, message: 'Order not found' });

  order.orderStatus = status;
  if (trackingNumber) order.trackingNumber = trackingNumber;
  if (courier)        order.courier        = courier;
  order.statusHistory.push({ status, date: new Date(), note: note || '' });
  await order.save();

  // Send shipping email
  if (status === 'shipped') {
    try { await sendShippingNotification(order); } catch(e) { console.log('Email error:', e.message); }
  }

  res.json({ success: true, order });
};

// ── WHATSAPP CONFIRM (admin) ─────────────────────────────────────────────────
exports.confirmWhatsApp = async (req, res) => {
  const order = await Order.findByIdAndUpdate(req.params.id, { isWhatsAppConfirmed: true }, { new: true });
  if (!order) return res.status(404).json({ success: false, message: 'Order not found' });
  res.json({ success: true, order });
};

// ── DASHBOARD STATS (admin) ──────────────────────────────────────────────────
exports.getDashboardStats = async (req, res) => {
  const { period = 30 } = req.query;
  const since = new Date();
  since.setDate(since.getDate() - Number(period));

  const [
    totalOrders, totalRevenue, totalCustomers, totalProducts,
    newOrders, ordersByStatus, topProducts, recentOrders,
    pendingReviews, lowStockProducts, revenueChart,
  ] = await Promise.all([
    Order.countDocuments(),
    Order.aggregate([{ $group: { _id: null, total: { $sum: '$pricing.total' } } }]),
    require('../models/Customer').countDocuments(),
    Product.countDocuments({ isActive: true }),
    Order.countDocuments({ orderStatus: 'placed' }),
    Order.aggregate([{ $group: { _id: '$orderStatus', count: { $sum: 1 } } }]),
    Product.find({ isActive: true }).sort({ soldCount: -1 }).limit(5).select('name price images soldCount'),
    Order.find().sort({ createdAt: -1 }).limit(10).select('orderNumber customer pricing orderStatus createdAt'),
    require('../models/Review').countDocuments({ isApproved: false }),
    Product.find({ stock: { $lte: 5 } }).select('name stock').limit(10),
    Order.aggregate([
      { $match: { createdAt: { $gte: since } } },
      { $group: { _id: { $dateToString: { format: '%m/%d', date: '$createdAt' } }, revenue: { $sum: '$pricing.total' }, orders: { $sum: 1 } } },
      { $sort: { _id: 1 } },
      { $project: { date: '$_id', revenue: 1, orders: 1, _id: 0 } },
    ]),
  ]);

  res.json({
    success: true,
    stats: {
      totalOrders,
      totalRevenue:   totalRevenue[0]?.total || 0,
      totalCustomers,
      totalProducts,
      newOrders,
      ordersByStatus,
      topProducts,
      recentOrders,
      pendingReviews,
      lowStockProducts,
      revenueChart,
    },
  });
};