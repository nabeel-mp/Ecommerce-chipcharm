const express = require('express');
const router = express.Router();
const { upload, uploadImage, uploadImages } = require('../controllers/uploadController');
const { protect, admin } = require('../middleware/authMiddleware');

router.post('/image', protect, admin, upload.single('image'), uploadImage);
router.post('/images', protect, admin, upload.array('images', 10), uploadImages);

module.exports = router;