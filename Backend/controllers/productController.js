const asyncHandler = require('express-async-handler');
const Product = require('../models/Product');
const { getPagination, buildProductFilters } = require('../utils/helpers');

// ─── @route  GET /api/products ────────────────────────────────────────────────
// @desc   Get all products with filters, search, sort, pagination
// @access Public
const getProducts = asyncHandler(async (req, res) => {
  const { page, limit, skip } = getPagination(req.query);
  const filters = buildProductFilters(req.query);

  // Sort
  let sort = { createdAt: -1 };
  if (req.query.sort) {
    const sortMap = {
      'price-asc': { 'variants.0.price': 1 },
      'price-desc': { 'variants.0.price': -1 },
      'rating': { averageRating: -1 },
      'newest': { createdAt: -1 },
      'popular': { numReviews: -1 },
    };
    sort = sortMap[req.query.sort] || sort;
  }

  const total = await Product.countDocuments(filters);
  const products = await Product.find(filters)
    .populate('category', 'name slug')
    .sort(sort)
    .skip(skip)
    .limit(limit)
    .lean();

  res.json({
    success: true,
    total,
    page,
    pages: Math.ceil(total / limit),
    limit,
    products,
  });
});

// ─── @route  GET /api/products/featured ──────────────────────────────────────
// @access Public
const getFeaturedProducts = asyncHandler(async (req, res) => {
  const products = await Product.find({ isActive: true, isFeatured: true })
    .populate('category', 'name slug')
    .limit(8)
    .lean();
  res.json({ success: true, products });
});

// ─── @route  GET /api/products/bestsellers ───────────────────────────────────
// @access Public
const getBestSellers = asyncHandler(async (req, res) => {
  const products = await Product.find({ isActive: true, isBestSeller: true })
    .populate('category', 'name slug')
    .limit(8)
    .lean();
  res.json({ success: true, products });
});

// ─── @route  GET /api/products/:idOrSlug ─────────────────────────────────────
// @access Public
const getProduct = asyncHandler(async (req, res) => {
  const { idOrSlug } = req.params;
  const isObjectId = /^[a-f\d]{24}$/i.test(idOrSlug);

  const product = await Product.findOne(
    isObjectId ? { _id: idOrSlug, isActive: true } : { slug: idOrSlug, isActive: true }
  ).populate('category', 'name slug');

  if (!product) {
    res.status(404);
    throw new Error('Product not found.');
  }

  // Related products
  const related = await Product.find({
    _id: { $ne: product._id },
    category: product.category,
    isActive: true,
  })
    .limit(4)
    .select('name slug images flavor averageRating variants')
    .lean();

  res.json({ success: true, product, related });
});

// ─── @route  POST /api/products ───────────────────────────────────────────────
// @access Admin
const createProduct = asyncHandler(async (req, res) => {
  const product = await Product.create(req.body);
  res.status(201).json({ success: true, message: 'Product created.', product });
});

// ─── @route  PUT /api/products/:id ───────────────────────────────────────────
// @access Admin
const updateProduct = asyncHandler(async (req, res) => {
  let product = await Product.findById(req.params.id);
  if (!product) { res.status(404); throw new Error('Product not found.'); }

  product = await Product.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true });
  res.json({ success: true, message: 'Product updated.', product });
});

// ─── @route  DELETE /api/products/:id ────────────────────────────────────────
// @access Admin
const deleteProduct = asyncHandler(async (req, res) => {
  const product = await Product.findById(req.params.id);
  if (!product) { res.status(404); throw new Error('Product not found.'); }

  // Soft delete
  product.isActive = false;
  await product.save();

  res.json({ success: true, message: 'Product deactivated.' });
});

// ─── @route  GET /api/products/flavors/list ──────────────────────────────────
// @access Public
const getFlavors = asyncHandler(async (req, res) => {
  const flavors = await Product.distinct('flavor', { isActive: true });
  res.json({ success: true, flavors });
});

module.exports = {
  getProducts,
  getFeaturedProducts,
  getBestSellers,
  getProduct,
  createProduct,
  updateProduct,
  deleteProduct,
  getFlavors,
};