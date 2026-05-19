const asyncHandler = require('express-async-handler');
const Wishlist = require('../models/Wishlist');
const Product = require('../models/Product');

// ─── @route  GET /api/wishlist ────────────────────────────────────────────────
const getWishlist = asyncHandler(async (req, res) => {
  let wishlist = await Wishlist.findOne({ user: req.user._id }).populate(
    'products',
    'name slug images flavor averageRating numReviews variants isActive'
  );
  if (!wishlist) wishlist = { products: [] };
  res.json({ success: true, wishlist: wishlist.products || [] });
});

// ─── @route  POST /api/wishlist/toggle ───────────────────────────────────────
const toggleWishlist = asyncHandler(async (req, res) => {
  const { productId } = req.body;
  if (!productId) { res.status(400); throw new Error('Product ID is required.'); }

  const product = await Product.findById(productId);
  if (!product) { res.status(404); throw new Error('Product not found.'); }

  let wishlist = await Wishlist.findOne({ user: req.user._id });
  if (!wishlist) wishlist = await Wishlist.create({ user: req.user._id, products: [] });

  const index = wishlist.products.findIndex((p) => p.toString() === productId);
  let message;
  if (index > -1) {
    wishlist.products.splice(index, 1);
    message = 'Removed from wishlist.';
  } else {
    wishlist.products.push(productId);
    message = 'Added to wishlist.';
  }
  await wishlist.save();
  res.json({ success: true, message, isWishlisted: index === -1 });
});

// ─── @route  DELETE /api/wishlist/clear ──────────────────────────────────────
const clearWishlist = asyncHandler(async (req, res) => {
  await Wishlist.findOneAndUpdate({ user: req.user._id }, { products: [] });
  res.json({ success: true, message: 'Wishlist cleared.' });
});

module.exports = { getWishlist, toggleWishlist, clearWishlist };