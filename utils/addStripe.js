/**
 * Run this ONCE to add Stripe to your existing settings in MongoDB.
 * Usage: node utils/addStripe.js
 */
const dns = require('dns');
dns.setDefaultResultOrder('ipv4first');
dns.setServers(['8.8.8.8', '8.8.4.4']);
dns.setDefaultResultOrder('ipv4first');
require('dotenv').config({ path: require('path').resolve(__dirname, '../.env') });
const mongoose = require('mongoose');
const Settings = require('../models/Settings');

const run = async () => {
  await mongoose.connect(process.env.MONGODB_URI);
  console.log('✅ Connected');

  const settings = await Settings.findOne({ singleton: true });
  if (!settings) { console.log('❌ No settings found — run npm run seed first'); process.exit(1); }

  const methods = settings.paymentMethods || [];

  // Check if Stripe already exists
  const hasStripe = methods.find(m => m.key === 'stripe');
  if (hasStripe) {
    console.log('✅ Stripe already exists in payment methods');
    process.exit(0);
  }

  // Add Stripe to payment methods
  settings.paymentMethods = [
    ...methods,
    {
      key:         'stripe',
      label:       'Pay by Card (Stripe)',
      description: 'Visa, Mastercard, Apple Pay — secure card payment',
      isActive:    false, // disabled by default — admin enables it
    },
  ];
  settings.markModified('paymentMethods');
  await settings.save();

  console.log('✅ Stripe payment method added!');
  console.log('👉 Go to Admin → Settings → Payment Methods → enable "Pay by Card (Stripe)"');
  process.exit(0);
};

run().catch(e => { console.error('❌', e.message); process.exit(1); });