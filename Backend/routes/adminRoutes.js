const express = require('express');
const router = express.Router();
const {
  getDashboard, getAllOrders, updateOrderStatus,
  getAllUsers, toggleUserActive, getAllReviews, toggleReviewApproval
} = require('../controllers/adminController');
const { protect, admin } = require('../middleware/authMiddleware');

router.use(protect, admin);

router.get('/dashboard', getDashboard);

// Orders
router.get('/orders', getAllOrders);
router.put('/orders/:id/status', updateOrderStatus);

// Users
router.get('/users', getAllUsers);
router.put('/users/:id/toggle-active', toggleUserActive);

// Reviews
router.get('/reviews', getAllReviews);
router.put('/reviews/:id/approve', toggleReviewApproval);

module.exports = router;