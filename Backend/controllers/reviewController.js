const asyncHandler = require('express-async-handler');
const Review = require('../models/Review');
const Product = require('../models/Product');
const Order = require('../models/Order');

// ─── @route  GET /api/reviews/product/:productId ──────────────────────────────
const getProductReviews = asyncHandler(async (req, res) => {
  const page = parseInt(req.query.page) || 1;
  const limit = parseInt(req.query.limit) || 10;
  const skip = (page - 1) * limit;

  const total = await Review.countDocuments({ product: req.params.productId, isApproved: true });
  const reviews = await Review.find({ product: req.params.productId, isApproved: true })
    .populate('user', 'name avatar')
    .sort({ createdAt: -1 })
    .skip(skip)
    .limit(limit);

  res.json({ success: true, total, page, pages: Math.ceil(total / limit), reviews });
});

// ─── @route  POST /api/reviews ────────────────────────────────────────────────
const createReview = asyncHandler(async (req, res) => {
  const { productId, rating, title, comment } = req.body;

  if (!productId || !rating || !comment) {
    res.status(400); throw new Error('Product ID, rating and comment are required.');
  }

  const product = await Product.findById(productId);
  if (!product) { res.status(404); throw new Error('Product not found.'); }

  const existing = await Review.findOne({ product: productId, user: req.user._id });
  if (existing) { res.status(400); throw new Error('You have already reviewed this product.'); }

  // Check verified purchase
  const hasPurchased = await Order.findOne({
    user: req.user._id,
    'items.product': productId,
    paymentStatus: 'paid',
  });

  const review = await Review.create({
    product: productId,
    user: req.user._id,
    rating,
    title,
    comment,
    isVerifiedPurchase: !!hasPurchased,
  });

  await review.populate('user', 'name avatar');
  res.status(201).json({ success: true, message: 'Review submitted!', review });
});

// ─── @route  PUT /api/reviews/:id ────────────────────────────────────────────
const updateReview = asyncHandler(async (req, res) => {
  const review = await Review.findById(req.params.id);
  if (!review) { res.status(404); throw new Error('Review not found.'); }
  if (review.user.toString() !== req.user._id.toString()) {
    res.status(403); throw new Error('Not authorized.');
  }

  const { rating, title, comment } = req.body;
  if (rating) review.rating = rating;
  if (title) review.title = title;
  if (comment) review.comment = comment;
  await review.save();

  res.json({ success: true, message: 'Review updated.', review });
});

// ─── @route  DELETE /api/reviews/:id ─────────────────────────────────────────
const deleteReview = asyncHandler(async (req, res) => {
  const review = await Review.findById(req.params.id);
  if (!review) { res.status(404); throw new Error('Review not found.'); }
  if (review.user.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
    res.status(403); throw new Error('Not authorized.');
  }
  await review.deleteOne();
  res.json({ success: true, message: 'Review deleted.' });
});

module.exports = { getProductReviews, createReview, updateReview, deleteReview };