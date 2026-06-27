const nodemailer = require('nodemailer');

const getTransporter = () => {
  if (!process.env.EMAIL_HOST || !process.env.EMAIL_USER || !process.env.EMAIL_PASS) {
    console.log('⚠️  Email not configured — skipping email send');
    return null;
  }
  return nodemailer.createTransport({
    host:   process.env.EMAIL_HOST,
    port:   Number(process.env.EMAIL_PORT) || 587,
    secure: false,
    auth: { user: process.env.EMAIL_USER, pass: process.env.EMAIL_PASS },
  });
};

const base = (content) => `
<!DOCTYPE html><html><head><meta charset="UTF-8"/>
<style>body{font-family:sans-serif;color:#2D2D2D;margin:0;padding:0;background:#f5f5f5}
.wrap{max-width:600px;margin:30px auto;background:white;padding:40px}
.head{background:#2D2D2D;color:#F5F0E8;padding:24px;text-align:center}
.brand{font-size:22px;color:#C4622D}.footer{text-align:center;color:#9a9a9a;font-size:12px;margin-top:30px}
table{width:100%;border-collapse:collapse}td,th{padding:10px;border-bottom:1px solid #f0ece4}
th{background:#f9f7f3;font-size:12px;text-transform:uppercase;letter-spacing:1px}
.total{font-weight:bold;font-size:16px;color:#C4622D}</style></head>
<body><div class="wrap"><div class="head">
<div class="brand">لباسِ فردا</div><div style="font-size:11px;letter-spacing:3px;text-transform:uppercase;margin-top:4px;opacity:.7">Libaas-e-Farda</div>
</div>${content}
<div class="footer"><p>Thank you for shopping with Libaas-e-Farda.</p></div>
</div></body></html>`;

exports.sendOrderConfirmation = async (order) => {
  const t = getTransporter();
  if (!t || !order.customer?.email) return;
  const items = (order.items||[]).map(i => `<tr><td>${i.name}</td><td>${i.size}/${i.color}</td><td style="text-align:center">${i.quantity}</td><td style="text-align:right">Rs. ${((i.price||0)*(i.quantity||1)).toLocaleString()}</td></tr>`).join('');
  await t.sendMail({
    from:    process.env.EMAIL_FROM || 'Libaas-e-Farda <noreply@libaas-e-farda.com>',
    to:      order.customer.email,
    subject: `Order Confirmed — ${order.orderNumber}`,
    html:    base(`
      <h2 style="margin:30px 0 8px">Your order is confirmed! 🎉</h2>
      <p>Hi ${order.customer.name}, we've received your order and it's being processed.</p>
      <table><thead><tr><th>Item</th><th>Variant</th><th>Qty</th><th>Price</th></tr></thead>
      <tbody>${items}</tbody></table>
      <p style="margin-top:20px">Order Number: <strong>${order.orderNumber}</strong></p>
      <p>Total: <strong class="total">Rs. ${(order.pricing?.total||0).toLocaleString()}</strong></p>
      <p>Payment: <strong>${order.paymentMethod?.toUpperCase()}</strong></p>
      <p>We'll WhatsApp you when your order is dispatched.</p>`),
  });
};

exports.sendAdminOrderAlert = async (order) => {
  const t = getTransporter();
  if (!t || !process.env.ADMIN_EMAIL) return;
  await t.sendMail({
    from:    process.env.EMAIL_FROM || 'Libaas-e-Farda <noreply@libaas-e-farda.com>',
    to:      process.env.ADMIN_EMAIL,
    subject: `🛍 New Order — ${order.orderNumber} — Rs. ${(order.pricing?.total||0).toLocaleString()}`,
    html:    base(`
      <h2 style="margin:30px 0 8px">New Order Received</h2>
      <p><strong>${order.orderNumber}</strong></p>
      <p>Customer: ${order.customer?.name} · ${order.customer?.phone}</p>
      <p>Total: <strong>Rs. ${(order.pricing?.total||0).toLocaleString()}</strong></p>
      <p>Payment: ${order.paymentMethod?.toUpperCase()}</p>
      <p>City: ${order.shippingAddress?.city}</p>`),
  });
};

exports.sendShippingNotification = async (order) => {
  const t = getTransporter();
  if (!t || !order.customer?.email) return;
  await t.sendMail({
    from:    process.env.EMAIL_FROM || 'Libaas-e-Farda <noreply@libaas-e-farda.com>',
    to:      order.customer.email,
    subject: `Your order is on its way! 📦 — ${order.orderNumber}`,
    html:    base(`
      <h2 style="margin:30px 0 8px">Your order has been dispatched!</h2>
      <p>Hi ${order.customer.name}, great news — your order is on its way.</p>
      ${order.trackingNumber ? `<p>Tracking Number: <strong>${order.trackingNumber}</strong>${order.courier ? ' via ' + order.courier : ''}</p>` : ''}
      <p>Track your order at <a href="https://libaas-e-farda.com/orders">libaas-e-farda.com/orders</a></p>`),
  });
};