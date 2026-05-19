const asyncHandler = require('express-async-handler');
const Order = require('../models/Order');
const Cart = require('../models/Cart');
const Product = require('../models/Product');
const Coupon = require('../models/Coupon');
const { calculateOrderPricing } = require('../utils/helpers');
const { sendOrderConfirmationEmail } = require('../utils/emailService');

// ─── @route  POST /api/orders ─────────────────────────────────────────────────
// @desc   Place new order
// @access Private + Verified
const placeOrder = asyncHandler(async (req, res) => {
  const { shippingAddress, paymentMethod, deliveryInstructions, couponCode } = req.body;

  if (!shippingAddress || !paymentMethod) {
    res.status(400); throw new Error('Shipping address and payment method are required.');
  }

  const cart = await Cart.findOne({ user: req.user._id });
  if (!cart || cart.items.length === 0) {
    res.status(400); throw new Error('Your cart is empty.');
  }

  // Validate stock and build items
  const orderItems = [];
  for (const item of cart.items) {
    const product = await Product.findById(item.product);
    if (!product || !product.isActive) {
      res.status(400); throw new Error(`Product "${item.name}" is no longer available.`);
    }
    const variant = product.variants.id(item.variantId);
    if (!variant || variant.stock < item.quantity) {
      res.status(400); throw new Error(`Insufficient stock for "${item.name} - ${item.weight}".`);
    }
    orderItems.push({
      product: item.product,
      name: item.name,
      image: item.image,
      flavor: item.flavor,
      variantId: item.variantId,
      weight: item.weight,
      packagingType: item.packagingType,
      quantity: item.quantity,
      price: variant.price, // Always use current price
    });
  }

  // Coupon
  let couponData = null;
  let appliedCoupon = null;
  if (couponCode) {
    const coupon = await Coupon.findOne({ code: couponCode.toUpperCase() });
    if (coupon && coupon.isValid()) {
      const userUsage = coupon.usedBy.filter((u) => u.user.toString() === req.user._id.toString()).length;
      if (userUsage < coupon.userUsageLimit) {
        couponData = coupon;
        appliedCoupon = { code: coupon.code, discountAmount: 0 };
      }
    }
  }

  // Pricing
  const pricing = calculateOrderPricing(orderItems, couponData);
  if (appliedCoupon) appliedCoupon.discountAmount = pricing.discount;

  // Create order
  const order = await Order.create({
    user: req.user._id,
    items: orderItems,
    shippingAddress,
    deliveryInstructions,
    pricing,
    coupon: appliedCoupon,
    paymentMethod,
    paymentStatus: paymentMethod === 'cod' ? 'pending' : 'pending',
    orderStatus: 'placed',
    statusHistory: [{ status: 'placed', note: 'Order placed by customer' }],
  });

  // Deduct stock
  for (const item of orderItems) {
    await Product.findOneAndUpdate(
      { _id: item.product, 'variants._id': item.variantId },
      { $inc: { 'variants.$.stock': -item.quantity } }
    );
  }

  // Update coupon usage
  if (couponData) {
    await Coupon.findByIdAndUpdate(couponData._id, {
      $inc: { usedCount: 1 },
      $push: { usedBy: { user: req.user._id } },
    });
  }

  // Clear cart
  await Cart.findOneAndUpdate({ user: req.user._id }, { items: [], appliedCoupon: undefined });

  // Send email
  try {
    const populatedOrder = await Order.findById(order._id);
    await sendOrderConfirmationEmail({ to: req.user.email, name: req.user.name, order: populatedOrder });
  } catch (err) {
    console.error('Order email error:', err.message);
  }

  res.status(201).json({
    success: true,
    message: 'Order placed successfully!',
    order: {
      _id: order._id,
      orderNumber: order.orderNumber,
      pricing: order.pricing,
      orderStatus: order.orderStatus,
      paymentStatus: order.paymentStatus,
      paymentMethod: order.paymentMethod,
    },
  });
});

// ─── @route  GET /api/orders/my-orders ───────────────────────────────────────
const getMyOrders = asyncHandler(async (req, res) => {
  const page = parseInt(req.query.page) || 1;
  const limit = parseInt(req.query.limit) || 10;
  const skip = (page - 1) * limit;

  const total = await Order.countDocuments({ user: req.user._id });
  const orders = await Order.find({ user: req.user._id })
    .sort({ createdAt: -1 })
    .skip(skip)
    .limit(limit)
    .select('-statusHistory');

  res.json({ success: true, total, page, pages: Math.ceil(total / limit), orders });
});

// ─── @route  GET /api/orders/:id ─────────────────────────────────────────────
const getOrderById = asyncHandler(async (req, res) => {
  const order = await Order.findById(req.params.id).populate('items.product', 'name slug images');

  if (!order) { res.status(404); throw new Error('Order not found.'); }

  // Ensure user owns this order or is admin
  if (order.user.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
    res.status(403); throw new Error('Not authorized to view this order.');
  }

  res.json({ success: true, order });
});

// ─── @route  PUT /api/orders/:id/cancel ──────────────────────────────────────
const cancelOrder = asyncHandler(async (req, res) => {
  const order = await Order.findById(req.params.id);
  if (!order) { res.status(404); throw new Error('Order not found.'); }
  if (order.user.toString() !== req.user._id.toString()) {
    res.status(403); throw new Error('Not authorized.');
  }

  const cancellableStatuses = ['placed', 'confirmed'];
  if (!cancellableStatuses.includes(order.orderStatus)) {
    res.status(400); throw new Error(`Order cannot be cancelled (status: ${order.orderStatus}).`);
  }

  // Restore stock
  for (const item of order.items) {
    await Product.findOneAndUpdate(
      { _id: item.product, 'variants._id': item.variantId },
      { $inc: { 'variants.$.stock': item.quantity } }
    );
  }

  if (order.coupon && order.coupon.code) {
    await Coupon.findOneAndUpdate(
      { code: order.coupon.code },
      { 
        $inc: { usedCount: -1 },
        $pull: { usedBy: { user: req.user._id } } 
      }
    );
  }

  order.orderStatus = 'cancelled';
  order.cancelReason = req.body.reason || 'Cancelled by customer';
  order.statusHistory.push({ status: 'cancelled', note: order.cancelReason });
  await order.save();

  res.json({ success: true, message: 'Order cancelled.', orderStatus: 'cancelled' });
});

module.exports = { placeOrder, getMyOrders, getOrderById, cancelOrder };