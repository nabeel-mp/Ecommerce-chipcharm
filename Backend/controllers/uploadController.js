const asyncHandler = require('express-async-handler');
const multer = require('multer');
const path = require('path');
const fs = require('fs');

// ─── Local storage (fallback) ─────────────────────────────────────────────────
const uploadDir = path.join(__dirname, '..', 'uploads');
if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadDir),
  filename: (req, file, cb) => {
    const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
    cb(null, `chipcharm-${uniqueSuffix}${path.extname(file.originalname)}`);
  },
});

const fileFilter = (req, file, cb) => {
  const allowedTypes = /jpeg|jpg|png|gif|webp/;
  const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
  const mimetype = allowedTypes.test(file.mimetype);
  if (extname && mimetype) return cb(null, true);
  cb(new Error('Only image files (jpeg, jpg, png, gif, webp) are allowed.'));
};

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB
  fileFilter,
});

// ─── Try Cloudinary (optional) ────────────────────────────────────────────────
let cloudinary;
try {
  cloudinary = require('cloudinary').v2;
  if (process.env.CLOUDINARY_CLOUD_NAME) {
    cloudinary.config({
      cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
      api_key: process.env.CLOUDINARY_API_KEY,
      api_secret: process.env.CLOUDINARY_API_SECRET,
    });
  }
} catch (_) {
  cloudinary = null;
}

// ─── @route  POST /api/upload/image ──────────────────────────────────────────
// @access Admin
const uploadImage = asyncHandler(async (req, res) => {
  if (!req.file) { res.status(400); throw new Error('No file uploaded.'); }

  let imageUrl = `${req.protocol}://${req.get('host')}/uploads/${req.file.filename}`;
  let publicId = req.file.filename;

  // Upload to Cloudinary if configured
  if (cloudinary && process.env.CLOUDINARY_CLOUD_NAME) {
    try {
      const result = await cloudinary.uploader.upload(req.file.path, {
        folder: 'chipcharm/products',
        transformation: [{ quality: 'auto', fetch_format: 'auto' }],
      });
      imageUrl = result.secure_url;
      publicId = result.public_id;
      // Delete local file
      fs.unlinkSync(req.file.path);
    } catch (err) {
      console.error('Cloudinary upload failed, using local:', err.message);
    }
  }

  res.status(201).json({
    success: true,
    message: 'Image uploaded successfully.',
    url: imageUrl,
    publicId,
    filename: req.file.filename,
  });
});

// ─── @route  POST /api/upload/images (multiple) ───────────────────────────────
const uploadImages = asyncHandler(async (req, res) => {
  if (!req.files || req.files.length === 0) {
    res.status(400); throw new Error('No files uploaded.');
  }

  const uploaded = [];
  for (const file of req.files) {
    let imageUrl = `${req.protocol}://${req.get('host')}/uploads/${file.filename}`;
    let publicId = file.filename;

    if (cloudinary && process.env.CLOUDINARY_CLOUD_NAME) {
      try {
        const result = await cloudinary.uploader.upload(file.path, {
          folder: 'chipcharm/products',
          transformation: [{ quality: 'auto', fetch_format: 'auto' }],
        });
        imageUrl = result.secure_url;
        publicId = result.public_id;
        fs.unlinkSync(file.path);
      } catch (err) {
        console.error('Cloudinary error:', err.message);
      }
    }
    uploaded.push({ url: imageUrl, publicId });
  }

  res.status(201).json({ success: true, images: uploaded });
});

module.exports = { upload, uploadImage, uploadImages };