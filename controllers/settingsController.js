const Settings = require('../models/Settings');

const getOrCreate = async () => {
  let s = await Settings.findOne({ singleton: true });
  if (!s) s = await Settings.create({ singleton: true });
  return s;
};

// GET /api/settings  or  /api/admin/settings
exports.getSettings = async (req, res) => {
  const settings = await getOrCreate();
  res.json({ success: true, settings });
};

// PUT /api/admin/settings — handles any section
exports.updateSettings = async (req, res) => {
  try {
    const settings = await getOrCreate();
    const updates  = req.body;

    for (const key of Object.keys(updates)) {
      const val = updates[key];
      if (Array.isArray(val)) {
        // Arrays: replace entirely
        settings[key] = val;
      } else if (val !== null && typeof val === 'object') {
        // Objects: merge with existing
        const existing = settings[key]?.toObject ? settings[key].toObject() : (settings[key] || {});
        settings[key]  = { ...existing, ...val };
      } else {
        settings[key] = val;
      }
      settings.markModified(key);
    }

    await settings.save();
    res.json({ success: true, settings });
  } catch(e) {
    console.error('Settings update error:', e.message);
    res.status(500).json({ success: false, message: e.message });
  }
};

// PUT /api/admin/settings/hero
exports.updateHeroSlides = async (req, res) => {
  const settings = await getOrCreate();
  settings.heroSlides = req.body.slides;
  settings.markModified('heroSlides');
  await settings.save();
  res.json({ success: true, heroSlides: settings.heroSlides });
};

// PUT /api/admin/settings/payment-methods
exports.updatePaymentMethods = async (req, res) => {
  const settings = await getOrCreate();
  settings.paymentMethods = req.body.paymentMethods;
  settings.markModified('paymentMethods');
  await settings.save();
  res.json({ success: true, paymentMethods: settings.paymentMethods });
};

// PUT /api/admin/settings/testimonials
exports.updateTestimonials = async (req, res) => {
  const settings = await getOrCreate();
  settings.testimonials = req.body.testimonials;
  settings.markModified('testimonials');
  await settings.save();
  res.json({ success: true, testimonials: settings.testimonials });
};

// PUT /api/admin/settings/theme
exports.updateTheme = async (req, res) => {
  const settings = await getOrCreate();
  const existing = settings.theme?.toObject ? settings.theme.toObject() : (settings.theme || {});
  settings.theme  = { ...existing, ...req.body.theme };
  settings.markModified('theme');
  await settings.save();
  res.json({ success: true, theme: settings.theme });
};

// POST /api/admin/settings/upload-image
exports.uploadImage = async (req, res) => {
  if (!req.file) return res.status(400).json({ success: false, message: 'No file uploaded' });
  const { uploadToCloudinary } = require('../middleware/upload');
  const url = await uploadToCloudinary(req.file.buffer, 'lef-settings');
  res.json({ success: true, url });
};