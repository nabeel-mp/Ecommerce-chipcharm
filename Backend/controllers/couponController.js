const asyncHandler = require('express-async-handler');
const Coupon = require('../models/Coupon');
const Cart = require('../models/Cart');

// ─── @route  POST /api/coupons/validate ──────────────────────────────────────
// @desc   Validate and apply coupon to cart
// @access Private
const validateCoupon = asyncHandler(async (req, res) => {
  const { code } = req.body;
  if (!code) { res.status(400); throw new Error('Coupon code is required.'); }

  const coupon = await Coupon.findOne({ code: code.toUpperCase() });
  if (!coupon) { res.status(404); throw new Error('Invalid coupon code.'); }
  if (!coupon.isValid()) { res.status(400); throw new Error('Coupon is expired or inactive.'); }

  // Check per-user limit
  const userUsage = coupon.usedBy.filter((u) => u.user.toString() === req.user._id.toString()).length;
  if (userUsage >= coupon.userUsageLimit) {
    res.status(400); throw new Error('You have already used this coupon.');
  }

  // Check minimum order amount
  const cart = await Cart.findOne({ user: req.user._id });
  if (!cart || cart.items.length === 0) {
    res.status(400); throw new Error('Your cart is empty.');
  }
  const subtotal = cart.items.reduce((s, i) => s + i.price * i.quantity, 0);
  if (subtotal < coupon.minimumOrderAmount) {
    res.status(400);
    throw new Error(`Minimum order amount for this coupon is ₹${coupon.minimumOrderAmount}.`);
  }

  // Calculate discount
  let discount = 0;
  if (coupon.discountType === 'percentage') {
    discount = (subtotal * coupon.discountValue) / 100;
    if (coupon.maximumDiscount) discount = Math.min(discount, coupon.maximumDiscount);
  } else {
    discount = Math.min(coupon.discountValue, subtotal);
  }

  // Save coupon in cart
  cart.appliedCoupon = {
    code: coupon.code,
    discountType: coupon.discountType,
    discountValue: coupon.discountValue,
  };
  await cart.save();

  res.json({
    success: true,
    message: `Coupon applied! You save ₹${discount.toFixed(2)}.`,
    discount: parseFloat(discount.toFixed(2)),
    coupon: {
      code: coupon.code,
      description: coupon.description,
      discountType: coupon.discountType,
      discountValue: coupon.discountValue,
    },
  });
});

// ─── @route  DELETE /api/coupons/remove ──────────────────────────────────────
const removeCoupon = asyncHandler(async (req, res) => {
  await Cart.findOneAndUpdate({ user: req.user._id }, { $unset: { appliedCoupon: 1 } });
  res.json({ success: true, message: 'Coupon removed.' });
});

// ─── Admin: CRUD ──────────────────────────────────────────────────────────────
const createCoupon = asyncHandler(async (req, res) => {
  const coupon = await Coupon.create(req.body);
  res.status(201).json({ success: true, message: 'Coupon created.', coupon });
});

const getAllCoupons = asyncHandler(async (req, res) => {
  const coupons = await Coupon.find().sort({ createdAt: -1 });
  res.json({ success: true, coupons });
});

const updateCoupon = asyncHandler(async (req, res) => {
  const coupon = await Coupon.findByIdAndUpdate(req.params.id, req.body, { new: true });
  if (!coupon) { res.status(404); throw new Error('Coupon not found.'); }
  res.json({ success: true, coupon });
});

const deleteCoupon = asyncHandler(async (req, res) => {
  await Coupon.findByIdAndDelete(req.params.id);
  res.json({ success: true, message: 'Coupon deleted.' });
});

module.exports = { validateCoupon, removeCoupon, createCoupon, getAllCoupons, updateCoupon, deleteCoupon };