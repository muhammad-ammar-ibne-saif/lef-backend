// Generates a simple HTML invoice that can be printed as PDF
exports.generateInvoiceHTML = (order) => {
  const items = (order.items || []).map(item => `
    <tr>
      <td style="padding:10px 8px;border-bottom:1px solid #f0ece4">${item.name}</td>
      <td style="padding:10px 8px;border-bottom:1px solid #f0ece4;color:#6b6b6b">${item.size || '-'} / ${item.color || '-'}</td>
      <td style="padding:10px 8px;border-bottom:1px solid #f0ece4;text-align:center">${item.quantity}</td>
      <td style="padding:10px 8px;border-bottom:1px solid #f0ece4;text-align:right">Rs. ${(item.price||0).toLocaleString()}</td>
      <td style="padding:10px 8px;border-bottom:1px solid #f0ece4;text-align:right;font-weight:600">Rs. ${((item.price||0)*(item.quantity||1)).toLocaleString()}</td>
    </tr>
  `).join('');

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8"/>
<title>Invoice ${order.orderNumber}</title>
<style>
  * { margin:0; padding:0; box-sizing:border-box; }
  body { font-family: 'Segoe UI', sans-serif; color: #2D2D2D; background: white; padding: 40px; }
  .header { display:flex; justify-content:space-between; align-items:flex-start; margin-bottom:40px; border-bottom:2px solid #C4622D; padding-bottom:20px; }
  .brand { font-size:24px; color:#C4622D; font-weight:300; }
  .brand span { display:block; font-size:11px; color:#9a9a9a; letter-spacing:3px; text-transform:uppercase; margin-top:4px; }
  .invoice-meta { text-align:right; }
  .invoice-meta h1 { font-size:28px; font-weight:300; color:#2D2D2D; }
  .invoice-meta p { font-size:12px; color:#9a9a9a; margin-top:4px; }
  .grid { display:grid; grid-template-columns:1fr 1fr; gap:30px; margin-bottom:30px; }
  .box h3 { font-size:10px; text-transform:uppercase; letter-spacing:2px; color:#9a9a9a; margin-bottom:8px; }
  .box p { font-size:13px; line-height:1.6; }
  table { width:100%; border-collapse:collapse; margin-bottom:20px; }
  th { background:#2D2D2D; color:white; padding:10px 8px; text-align:left; font-size:11px; text-transform:uppercase; letter-spacing:1px; }
  th:last-child, th:nth-last-child(2) { text-align:right; }
  .totals { margin-left:auto; width:280px; }
  .totals tr td { padding:8px 0; font-size:13px; }
  .totals tr td:last-child { text-align:right; font-weight:600; }
  .totals tr.total { border-top:2px solid #C4622D; }
  .totals tr.total td { font-size:16px; color:#C4622D; padding-top:12px; }
  .footer { margin-top:40px; padding-top:20px; border-top:1px solid #f0ece4; text-align:center; font-size:11px; color:#9a9a9a; }
  .status { display:inline-block; padding:4px 12px; background:#C4622D20; color:#C4622D; border-radius:20px; font-size:11px; font-weight:600; text-transform:uppercase; letter-spacing:1px; }
  @media print { body { padding:20px; } }
</style>
</head>
<body>
  <div class="header">
    <div class="brand">لباسِ فردا<span>Libaas-e-Farda</span></div>
    <div class="invoice-meta">
      <h1>Invoice</h1>
      <p>${order.orderNumber}</p>
      <p>${new Date(order.createdAt).toLocaleDateString('en-PK',{day:'numeric',month:'long',year:'numeric'})}</p>
      <p style="margin-top:8px"><span class="status">${order.orderStatus}</span></p>
    </div>
  </div>

  <div class="grid">
    <div class="box">
      <h3>Bill To</h3>
      <p><strong>${order.customer?.name}</strong><br/>
      ${order.customer?.email || ''}<br/>
      ${order.customer?.phone || ''}</p>
    </div>
    <div class="box">
      <h3>Ship To</h3>
      <p>${order.shippingAddress?.street || ''}<br/>
      ${order.shippingAddress?.city || ''}${order.shippingAddress?.province ? ', ' + order.shippingAddress.province : ''}<br/>
      Pakistan</p>
    </div>
    <div class="box">
      <h3>Payment Method</h3>
      <p>${order.paymentMethod?.toUpperCase() || 'COD'}</p>
    </div>
    <div class="box">
      <h3>Tracking Number</h3>
      <p>${order.trackingNumber || 'Not dispatched yet'}${order.courier ? ' (' + order.courier + ')' : ''}</p>
    </div>
  </div>

  <table>
    <thead><tr>
      <th>Item</th><th>Variant</th><th style="text-align:center">Qty</th>
      <th style="text-align:right">Unit Price</th><th style="text-align:right">Total</th>
    </tr></thead>
    <tbody>${items}</tbody>
  </table>

  <table class="totals">
    <tr><td>Subtotal</td><td>Rs. ${(order.pricing?.subtotal||0).toLocaleString()}</td></tr>
    <tr><td>Shipping</td><td>${order.pricing?.shippingCost === 0 ? 'Free' : 'Rs. ' + (order.pricing?.shippingCost||0).toLocaleString()}</td></tr>
    ${order.pricing?.discount > 0 ? `<tr><td>Discount${order.couponCode ? ' (' + order.couponCode + ')' : ''}</td><td style="color:#10b981">-Rs. ${order.pricing.discount.toLocaleString()}</td></tr>` : ''}
    <tr class="total"><td><strong>Total</strong></td><td><strong>Rs. ${(order.pricing?.total||0).toLocaleString()}</strong></td></tr>
  </table>

  <div class="footer">
    <p>Thank you for shopping with Libaas-e-Farda.</p>
    <p style="margin-top:6px">For support: WhatsApp or libaas-e-farda.com/contact</p>
  </div>

  <script>window.onload = () => window.print();</script>
</body>
</html>`;
};