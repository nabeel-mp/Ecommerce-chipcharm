const express = require('express');
const router = express.Router();
const { createPaymentIntent, confirmPayment, stripeWebhook } = require('../controllers/paymentController');
const { protect } = require('../middleware/authMiddleware');

// Stripe webhook (raw body - handled in server.js)
router.post('/webhook', stripeWebhook);

// Protected routes
router.post('/create-intent', protect, createPaymentIntent);
router.post('/confirm', protect, confirmPayment);

module.exports = router;