const express = require('express');
const router = express.Router();
const { submitInquiry, getInquiries, updateInquiry } = require('../controllers/wholesaleController');
const { protect, admin, optionalAuth } = require('../middleware/authMiddleware');

router.post('/inquiry', optionalAuth, submitInquiry);
router.get('/inquiries', protect, admin, getInquiries);
router.put('/inquiries/:id', protect, admin, updateInquiry);

module.exports = router;