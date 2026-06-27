const Order  = require('../models/Order');
const Product = require('../models/Product');
const Coupon  = require('../models/Coupon');
const Settings = require('../models/Settings');

// Lazy-load Stripe so server starts even without key configured
const getStripe = () => {
  if (!process.env.STRIPE_SECRET_KEY) throw new Error('Stripe not configured — add STRIPE_SECRET_KEY to .env');
  const Stripe = require('stripe');
  return Stripe(process.env.STRIPE_SECRET_KEY);
};

// ── POST /api/payments/create-checkout ───────────────────────────────────────
exports.createCheckout = async (req, res) => {
  try {
    const stripe = getStripe();
    const { items, customer, shippingAddress, shippingOption, couponCode, notes } = req.body;

    if (!items?.length) return res.status(400).json({ success: false, message: 'No items in order' });

    // Build line items + calculate totals
    const settings      = await Settings.findOne({ singleton: true });
    const freeThreshold = settings?.shipping?.freeShippingThreshold || 4000;
    const standardRate  = settings?.shipping?.standardCost          || 199;
    const expressRate   = settings?.shipping?.expressCost           || 349;

    let subtotal = 0;
    const lineItems = [];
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
      lineItems.push({
        price_data: {
          currency:     'gbp',
          product_data: {
            name:   product.name,
            images: product.images?.length ? [product.images[0]] : [],
            description: `${item.size ? 'Size: ' + item.size : ''} ${item.color ? '| Colour: ' + item.color : ''}`.trim(),
          },
          // Convert PKR to GBP — update this rate or fetch live rate
          // For UK client using GBP, prices should already be in GBP
          unit_amount: Math.round(price * 100), // Stripe uses pence (smallest currency unit)
        },
        quantity: item.quantity,
      });
    }

    // Shipping cost
    const shippingMap = { standard: standardRate, express: expressRate };
    const shippingCost = subtotal >= freeThreshold ? 0 : (shippingMap[shippingOption] || standardRate);

    // Coupon
    let discount   = 0;
    let couponUsed = null;
    let stripeCouponId = null;

    if (couponCode) {
      const coupon = await Coupon.findOne({ code: couponCode.toUpperCase(), isActive: true });
      if (coupon) {
        const couponAmt = coupon.discount || coupon.value || 0;
        discount = coupon.type === 'percentage'
          ? Math.round((subtotal * couponAmt) / 100)
          : couponAmt;
        couponUsed = coupon._id;

        // Create Stripe coupon for the session
        const stripeCoupon = await stripe.coupons.create(
          coupon.type === 'percentage'
            ? { percent_off: couponAmt, duration: 'once' }
            : { amount_off: Math.round(couponAmt * 100), currency: 'gbp', duration: 'once' }
        );
        stripeCouponId = stripeCoupon.id;
      }
    }

    const total = subtotal + shippingCost - discount;

    // Generate order number
    const count       = await Order.countDocuments();
    const orderNumber = `${process.env.ORDER_PREFIX || 'ORD'}-${String(count + 1).padStart(6, '0')}`;

    // Add shipping as a line item if not free
    if (shippingCost > 0) {
      lineItems.push({
        price_data: {
          currency:     'gbp',
          product_data: { name: `Shipping (${shippingOption === 'express' ? 'Express' : 'Standard'})` },
          unit_amount:  Math.round(shippingCost * 100),
        },
        quantity: 1,
      });
    }

    const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:3000';

    // Create Stripe Checkout Session
    const session = await stripe.checkout.sessions.create({
      payment_method_types: ['card'],
      mode:                 'payment',
      line_items:           lineItems,
      discounts:            stripeCouponId ? [{ coupon: stripeCouponId }] : [],
      customer_email:       customer.email,
      success_url:          `${frontendUrl}/checkout/success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url:           `${frontendUrl}/checkout?cancelled=true`,
      metadata: {
        orderNumber,
        customerName:  customer.name,
        customerPhone: customer.phone || '',
        shippingStreet:    shippingAddress?.street   || '',
        shippingCity:      shippingAddress?.city     || '',
        shippingProvince:  shippingAddress?.province || '',
        shippingOption,
        couponCode:    couponCode || '',
        notes:         notes     || '',
        orderItemsJson: JSON.stringify(orderItems.map(i => ({
          product:  i.product.toString(),
          name:     i.name,
          price:    i.price,
          image:    i.image,
          size:     i.size,
          color:    i.color,
          quantity: i.quantity,
        }))),
      },
    });

    res.json({ success: true, url: session.url, sessionId: session.id });
  } catch(e) {
    console.error('Stripe checkout error:', e.message);
    res.status(500).json({ success: false, message: e.message });
  }
};

// ── POST /api/payments/webhook ────────────────────────────────────────────────
// Stripe calls this after payment is confirmed
exports.webhook = async (req, res) => {
  const stripe = getStripe();
  const sig    = req.headers['stripe-signature'];
  let event;

  try {
    event = stripe.webhooks.constructEvent(req.body, sig, process.env.STRIPE_WEBHOOK_SECRET);
  } catch(e) {
    console.error('Webhook signature error:', e.message);
    return res.status(400).json({ message: `Webhook Error: ${e.message}` });
  }

  if (event.type === 'checkout.session.completed') {
    const session = event.data.object;
    try {
      await createOrderFromSession(session);
    } catch(e) {
      console.error('Order creation error:', e.message);
      return res.status(500).json({ message: 'Order creation failed' });
    }
  }

  res.json({ received: true });
};

// ── GET /api/payments/verify/:sessionId ──────────────────────────────────────
// Frontend calls this after redirect to confirm order was created
exports.verifyPayment = async (req, res) => {
  try {
    const stripe  = getStripe();
    const session = await stripe.checkout.sessions.retrieve(req.params.sessionId);

    if (session.payment_status !== 'paid') {
      return res.json({ success: false, message: 'Payment not completed' });
    }

    // Find the order
    const order = await Order.findOne({ orderNumber: session.metadata?.orderNumber });

    // If webhook hasn't fired yet, create order now
    if (!order) {
      const newOrder = await createOrderFromSession(session);
      return res.json({ success: true, order: newOrder, orderNumber: newOrder.orderNumber });
    }

    res.json({ success: true, order, orderNumber: order.orderNumber });
  } catch(e) {
    res.status(500).json({ success: false, message: e.message });
  }
};

// ── Helper: create order from Stripe session ──────────────────────────────────
async function createOrderFromSession(session) {
  // Check if order already exists (idempotency)
  const existing = await Order.findOne({ stripeSessionId: session.id });
  if (existing) return existing;

  const meta       = session.metadata || {};
  const orderItems = JSON.parse(meta.orderItemsJson || '[]');

  const order = await Order.create({
    orderNumber:     meta.orderNumber,
    stripeSessionId: session.id,
    stripePaymentId: session.payment_intent,
    items:           orderItems,
    customer: {
      name:  meta.customerName,
      email: session.customer_email,
      phone: meta.customerPhone,
    },
    shippingAddress: {
      street:   meta.shippingStreet,
      city:     meta.shippingCity,
      province: meta.shippingProvince,
    },
    shippingOption:  meta.shippingOption,
    paymentMethod:   'stripe',
    paymentStatus:   'paid',
    couponCode:      meta.couponCode || '',
    notes:           meta.notes      || '',
    pricing: {
      subtotal:     session.amount_subtotal / 100,
      shippingCost: 0,
      discount:     session.total_details?.amount_discount / 100 || 0,
      total:        session.amount_total / 100,
    },
    orderStatus:   'confirmed',
    statusHistory: [
      { status:'placed',    date: new Date(), note: 'Order placed via Stripe' },
      { status:'confirmed', date: new Date(), note: 'Payment confirmed by Stripe' },
    ],
  });

  // Update stock
  for (const item of orderItems) {
    await Product.findByIdAndUpdate(item.product, {
      $inc: { stock: -item.quantity, soldCount: item.quantity },
    }).catch(() => {});
  }

  // Send emails
  try {
    const { sendOrderConfirmation, sendAdminOrderAlert } = require('../utils/email');
    await Promise.all([sendOrderConfirmation(order), sendAdminOrderAlert(order)]);
  } catch(e) { console.log('Email error (non-fatal):', e.message); }

  return order;
}