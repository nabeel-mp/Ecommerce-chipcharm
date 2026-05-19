const asyncHandler = require('express-async-handler');
const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);
const Order = require('../models/Order');
const Cart = require('../models/Cart');
const { calculateOrderPricing } = require('../utils/helpers');

// ─── @route  POST /api/payment/create-intent ─────────────────────────────────
// @desc   Create Stripe payment intent
// @access Private
const createPaymentIntent = asyncHandler(async (req, res) => {
  const { orderId } = req.body;
  if (!orderId) { res.status(400); throw new Error('Order ID is required.'); }

  const order = await Order.findById(orderId);
  if (!order) { res.status(404); throw new Error('Order not found.'); }
  if (order.user.toString() !== req.user._id.toString()) {
    res.status(403); throw new Error('Not authorized.');
  }
  if (order.paymentStatus === 'paid') {
    res.status(400); throw new Error('Order already paid.');
  }

  const amountInPaise = Math.round(order.pricing.total * 100); // Stripe uses smallest currency unit

  const paymentIntent = await stripe.paymentIntents.create({
    amount: amountInPaise,
    currency: 'inr',
    metadata: {
      orderId: order._id.toString(),
      orderNumber: order.orderNumber,
      userId: req.user._id.toString(),
    },
    description: `ChipCharm Order #${order.orderNumber}`,
    receipt_email: req.user.email,
  });

  // Save intent ID to order
  order.stripePaymentIntentId = paymentIntent.id;
  await order.save({ validateBeforeSave: false });

  res.json({
    success: true,
    clientSecret: paymentIntent.client_secret,
    paymentIntentId: paymentIntent.id,
    amount: order.pricing.total,
  });
});

// ─── @route  POST /api/payment/confirm ───────────────────────────────────────
// @desc   Confirm payment on server (after Stripe confirm on frontend)
// @access Private
const confirmPayment = asyncHandler(async (req, res) => {
  const { paymentIntentId } = req.body;
  if (!paymentIntentId) { res.status(400); throw new Error('Payment intent ID is required.'); }

  const paymentIntent = await stripe.paymentIntents.retrieve(paymentIntentId);

  if (paymentIntent.status !== 'succeeded') {
    res.status(400);
    throw new Error(`Payment not completed. Status: ${paymentIntent.status}`);
  }

  const order = await Order.findById(paymentIntent.metadata.orderId);
  if (!order) { res.status(404); throw new Error('Order not found.'); }

  order.paymentStatus = 'paid';
  order.orderStatus = 'confirmed';
  order.statusHistory.push({ status: 'confirmed', note: 'Payment confirmed via Stripe' });
  await order.save();

  res.json({
    success: true,
    message: 'Payment confirmed!',
    order: {
      _id: order._id,
      orderNumber: order.orderNumber,
      paymentStatus: 'paid',
      orderStatus: 'confirmed',
    },
  });
});

// ─── @route  POST /api/payment/webhook ───────────────────────────────────────
// @desc   Stripe webhook handler
// @access Stripe
const stripeWebhook = asyncHandler(async (req, res) => {
  const sig = req.headers['stripe-signature'];
  let event;

  try {
    event = stripe.webhooks.constructEvent(req.body, sig, process.env.STRIPE_WEBHOOK_SECRET);
  } catch (err) {
    console.error('Webhook signature failed:', err.message);
    return res.status(400).json({ error: `Webhook error: ${err.message}` });
  }

  switch (event.type) {
    case 'payment_intent.succeeded': {
      const pi = event.data.object;
      if (pi.metadata.orderId) {
        await Order.findByIdAndUpdate(pi.metadata.orderId, {
          paymentStatus: 'paid',
          orderStatus: 'confirmed',
          $push: { statusHistory: { status: 'confirmed', note: 'Payment received via Stripe webhook' } },
        });
      }
      break;
    }
    case 'payment_intent.payment_failed': {
      const pi = event.data.object;
      if (pi.metadata.orderId) {
        await Order.findByIdAndUpdate(pi.metadata.orderId, { paymentStatus: 'failed' });
      }
      break;
    }
    case 'charge.refunded': {
      const charge = event.data.object;
      const pi = await stripe.paymentIntents.retrieve(charge.payment_intent);
      if (pi.metadata.orderId) {
        await Order.findByIdAndUpdate(pi.metadata.orderId, {
          paymentStatus: 'refunded',
          $push: { statusHistory: { status: 'returned', note: 'Refund processed' } },
        });
      }
      break;
    }
    default:
      console.log(`Unhandled event type: ${event.type}`);
  }

  res.json({ received: true });
});

module.exports = { createPaymentIntent, confirmPayment, stripeWebhook };