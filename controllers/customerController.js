const Customer = require('../models/Customer');
const Order    = require('../models/Order');
const jwt      = require('jsonwebtoken');
const bcrypt   = require('bcryptjs');

const signToken = (id) => jwt.sign({ id, type: 'customer' }, process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRE || '30d' });

// ── REGISTER ─────────────────────────────────────────────────────────────────
exports.register = async (req, res) => {
  const { name, email, phone, password } = req.body;
  if (!name || !email || !password) return res.status(400).json({ success: false, message: 'Name, email and password required' });

  const exists = await Customer.findOne({ email: email.toLowerCase() });
  if (exists) return res.status(400).json({ success: false, message: 'Email already registered' });

  const customer = await Customer.create({ name, email: email.toLowerCase(), phone, password });
  const token    = signToken(customer._id);
  res.status(201).json({ success: true, customer: { _id:customer._id, name:customer.name, email:customer.email, phone:customer.phone, createdAt:customer.createdAt }, token });
};

// ── LOGIN ────────────────────────────────────────────────────────────────────
exports.login = async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) return res.status(400).json({ success: false, message: 'Email and password required' });

  const customer = await Customer.findOne({ email: email.toLowerCase() }).select('+password');
  if (!customer || !(await bcrypt.compare(password, customer.password)))
    return res.status(401).json({ success: false, message: 'Invalid email or password' });

  const token = signToken(customer._id);
  res.json({ success: true, customer: { _id:customer._id, name:customer.name, email:customer.email, phone:customer.phone, createdAt:customer.createdAt }, token });
};

// ── GET PROFILE ──────────────────────────────────────────────────────────────
exports.getProfile = async (req, res) => {
  const customer = await Customer.findById(req.customer._id);
  if (!customer) return res.status(404).json({ success: false, message: 'Customer not found' });
  res.json({ success: true, customer });
};

// ── UPDATE PROFILE ───────────────────────────────────────────────────────────
exports.updateProfile = async (req, res) => {
  const { name, phone, address } = req.body;
  const customer = await Customer.findByIdAndUpdate(
    req.customer._id,
    { name, phone, address },
    { new: true, runValidators: true }
  );
  if (!customer) return res.status(404).json({ success: false, message: 'Customer not found' });
  res.json({ success: true, customer });
};

// ── CHANGE PASSWORD ──────────────────────────────────────────────────────────
exports.changePassword = async (req, res) => {
  const { currentPassword, newPassword } = req.body;
  const customer = await Customer.findById(req.customer._id).select('+password');
  if (!customer) return res.status(404).json({ success: false, message: 'Not found' });

  const valid = await bcrypt.compare(currentPassword, customer.password);
  if (!valid) return res.status(401).json({ success: false, message: 'Current password is incorrect' });

  customer.password = newPassword;
  await customer.save();
  res.json({ success: true, message: 'Password changed successfully' });
};

// ── GET MY ORDERS ────────────────────────────────────────────────────────────
exports.getMyOrders = async (req, res) => {
  // Match by customer email (orders store customer as embedded object)
  const customer = await Customer.findById(req.customer._id);
  if (!customer) return res.status(404).json({ success: false, message: 'Not found' });

  const orders = await Order.find({ 'customer.email': customer.email }).sort({ createdAt: -1 });
  res.json({ success: true, orders });
};

// ── ADMIN: GET ALL CUSTOMERS ─────────────────────────────────────────────────
exports.getCustomers = async (req, res) => {
  const { page=1, limit=20, search } = req.query;
  const query = {};
  if (search) query.$or = [{ name: new RegExp(search,'i') }, { email: new RegExp(search,'i') }, { phone: new RegExp(search,'i') }];

  const total     = await Customer.countDocuments(query);
  const customers = await Customer.find(query).sort({ createdAt: -1 }).skip((page-1)*limit).limit(Number(limit));
  res.json({ success: true, customers, total });
};

// ── ADMIN: GET SINGLE CUSTOMER ───────────────────────────────────────────────
exports.getCustomer = async (req, res) => {
  const customer = await Customer.findById(req.params.id);
  if (!customer) return res.status(404).json({ success: false, message: 'Customer not found' });

  const orders = await Order.find({ 'customer.email': customer.email }).sort({ createdAt: -1 });
  res.json({ success: true, customer, orders });
};

// ── ADMIN: UPDATE CUSTOMER ───────────────────────────────────────────────────
exports.adminUpdateCustomer = async (req, res) => {
  const customer = await Customer.findByIdAndUpdate(req.params.id, req.body, { new: true });
  if (!customer) return res.status(404).json({ success: false, message: 'Not found' });
  res.json({ success: true, customer });
};

// ── ADMIN: DELETE CUSTOMER ───────────────────────────────────────────────────
exports.deleteCustomer = async (req, res) => {
  await Customer.findByIdAndDelete(req.params.id);
  res.json({ success: true, message: 'Customer deleted' });
};