const dns = require('dns');
dns.setDefaultResultOrder('ipv4first');
dns.setServers(['8.8.8.8', '8.8.4.4']);

require('dotenv').config();
require('express-async-errors');

const express    = require('express');
const cors       = require('cors');
const helmet     = require('helmet');
const rateLimit  = require('express-rate-limit');
const connectDB  = require('./config/db');
const errorHandler = require('./middleware/error');

const app = express();
connectDB();

app.use(helmet({ crossOriginResourcePolicy: false }));
app.use(cors({ origin: process.env.FRONTEND_URL || 'http://localhost:3000', credentials: true }));

// ── STRIPE WEBHOOK — must be raw body BEFORE express.json() ──────────────────
app.post('/api/payments/webhook',
  express.raw({ type: 'application/json' }),
  require('./controllers/stripeController').webhook
);

// Rate limiting
const adminLimiter  = rateLimit({ windowMs: 15*60*1000, max: 1000 });
const publicLimiter = rateLimit({ windowMs: 15*60*1000, max: 200,
  message: { success: false, message: 'Too many requests, please try again later' },
  skip: (req) => req.path.startsWith('/api/admin'),
});
app.use('/api/admin', adminLimiter);
app.use('/api/', publicLimiter);

app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

app.get('/health', (req, res) => res.json({ status: 'ok', time: new Date().toISOString() }));
app.use('/api', require('./routes/index'));
app.use(errorHandler);

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`🚀 Server running on http://localhost:${PORT}`);
  if (process.env.STRIPE_SECRET_KEY) console.log('✅ Stripe configured');
  else console.log('⚠️  Stripe not configured — add STRIPE_SECRET_KEY to .env to enable card payments');
});