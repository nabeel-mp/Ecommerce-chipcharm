const express = require('express');
const router = express.Router();
const { validateCoupon, removeCoupon, createCoupon, getAllCoupons, updateCoupon, deleteCoupon } = require('../controllers/couponController');
const { protect, admin } = require('../middleware/authMiddleware');

// User routes
router.post('/validate', protect, validateCoupon);
router.delete('/remove', protect, removeCoupon);

// Admin routes
router.get('/', protect, admin, getAllCoupons);
router.post('/', protect, admin, createCoupon);
router.put('/:id', protect, admin, updateCoupon);
router.delete('/:id', protect, admin, deleteCoupon);

module.exports = router;