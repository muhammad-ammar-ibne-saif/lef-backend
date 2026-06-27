const multer = require('multer');
const path   = require('path');

let cloudinary = null;
try {
  if (process.env.CLOUDINARY_CLOUD_NAME && process.env.CLOUDINARY_API_KEY) {
    cloudinary = require('cloudinary').v2;
    cloudinary.config({
      cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
      api_key:    process.env.CLOUDINARY_API_KEY,
      api_secret: process.env.CLOUDINARY_API_SECRET,
    });
    console.log('✅ Cloudinary configured');
  } else {
    console.log('⚠️  Cloudinary not configured — image uploads return placeholder URLs');
  }
} catch(e) {
  console.log('⚠️  Cloudinary module not found:', e.message);
}

const storage    = multer.memoryStorage();
const fileFilter = (req, file, cb) => {
  const ok = /jpeg|jpg|png|webp|gif/.test(path.extname(file.originalname).toLowerCase());
  ok ? cb(null, true) : cb(new Error('Only image files allowed'));
};

const upload = multer({ storage, fileFilter, limits: { fileSize: 5 * 1024 * 1024 } });

const uploadToCloudinary = async (buffer, folder = 'lef') => {
  if (!cloudinary) {
    return `https://images.unsplash.com/photo-1509631179647-0177331693ae?w=600&q=80`;
  }
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      { folder, quality: 'auto', fetch_format: 'auto' },
      (err, result) => err ? reject(err) : resolve(result.secure_url)
    );
    stream.end(buffer);
  });
};

module.exports = { upload, uploadToCloudinary };