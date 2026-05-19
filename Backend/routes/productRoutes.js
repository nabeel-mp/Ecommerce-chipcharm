const express = require('express');
const router = express.Router();
const {
  getProducts, getFeaturedProducts, getBestSellers,
  getProduct, createProduct, updateProduct, deleteProduct, getFlavors
} = require('../controllers/productController');
const { protect, admin } = require('../middleware/authMiddleware');

// Public
router.get('/', getProducts);
router.get('/featured', getFeaturedProducts);
router.get('/bestsellers', getBestSellers);
router.get('/flavors/list', getFlavors);
router.get('/:idOrSlug', getProduct);

// Admin
router.post('/', protect, admin, createProduct);
router.put('/:id', protect, admin, updateProduct);
router.delete('/:id', protect, admin, deleteProduct);

module.exports = router;