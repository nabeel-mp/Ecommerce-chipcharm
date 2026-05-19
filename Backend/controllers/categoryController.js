const asyncHandler = require('express-async-handler');
const Category = require('../models/Category');
const Product = require('../models/Product');

const getCategories = asyncHandler(async (req, res) => {
  const categories = await Category.find({ isActive: true }).sort({ sortOrder: 1 });
  res.json({ success: true, categories });
});

const getCategoryWithProducts = asyncHandler(async (req, res) => {
  const category = await Category.findOne({ slug: req.params.slug, isActive: true });
  if (!category) { res.status(404); throw new Error('Category not found.'); }
  const products = await Product.find({ category: category._id, isActive: true }).limit(12);
  res.json({ success: true, category, products });
});

const createCategory = asyncHandler(async (req, res) => {
  const category = await Category.create(req.body);
  res.status(201).json({ success: true, message: 'Category created.', category });
});

const updateCategory = asyncHandler(async (req, res) => {
  const category = await Category.findByIdAndUpdate(req.params.id, req.body, { new: true });
  if (!category) { res.status(404); throw new Error('Category not found.'); }
  res.json({ success: true, category });
});

const deleteCategory = asyncHandler(async (req, res) => {
  const category = await Category.findById(req.params.id);
  if (!category) { res.status(404); throw new Error('Category not found.'); }
  const productCount = await Product.countDocuments({ category: req.params.id });
  if (productCount > 0) {
    res.status(400); throw new Error(`Cannot delete. ${productCount} products use this category.`);
  }
  await category.deleteOne();
  res.json({ success: true, message: 'Category deleted.' });
});

module.exports = { getCategories, getCategoryWithProducts, createCategory, updateCategory, deleteCategory };