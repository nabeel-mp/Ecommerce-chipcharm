const asyncHandler = require('express-async-handler');
const Cart = require('../models/Cart');
const Product = require('../models/Product');
const { calculateShipping } = require('../utils/helpers');

// ─── Helper: get or create cart ───────────────────────────────────────────────
const getOrCreateCart = async (userId) => {
  let cart = await Cart.findOne({ user: userId }).populate('items.product', 'name images variants isActive');
  if (!cart) cart = await Cart.create({ user: userId, items: [] });
  return cart;
};

// ─── @route  GET /api/cart ────────────────────────────────────────────────────
// @access Private
const getCart = asyncHandler(async (req, res) => {
  const cart = await getOrCreateCart(req.user._id);
  const subtotal = cart.items.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const shippingCharge = calculateShipping(subtotal);

  res.json({
    success: true,
    cart: {
      items: cart.items,
      subtotal,
      shippingCharge,
      total: subtotal + shippingCharge,
      totalItems: cart.items.reduce((sum, item) => sum + item.quantity, 0),
      appliedCoupon: cart.appliedCoupon,
    },
  });
});

// ─── @route  POST /api/cart/add ───────────────────────────────────────────────
// @access Private
const addToCart = asyncHandler(async (req, res) => {
  const { productId, variantId, quantity = 1 } = req.body;

  if (!productId || !variantId) {
    res.status(400); throw new Error('Product ID and variant ID are required.');
  }

  const product = await Product.findById(productId);
  if (!product || !product.isActive) {
    res.status(404); throw new Error('Product not found.');
  }

  const variant = product.variants.id(variantId);
  if (!variant) {
    res.status(404); throw new Error('Product variant not found.');
  }

  if (variant.stock < quantity) {
    res.status(400); throw new Error(`Only ${variant.stock} units available in stock.`);
  }

  const cart = await getOrCreateCart(req.user._id);
  const existingItem = cart.items.find(
    (item) => item.product.toString() === productId && item.variantId.toString() === variantId
  );

  if (existingItem) {
    const newQty = existingItem.quantity + quantity;
    if (newQty > variant.stock) {
      res.status(400); throw new Error(`Only ${variant.stock} units available.`);
    }
    existingItem.quantity = newQty;
    existingItem.price = variant.price; // Update price
  } else {
    cart.items.push({
      product: productId,
      variantId,
      quantity,
      price: variant.price,
      name: product.name,
      flavor: product.flavor,
      weight: variant.weight,
      packagingType: variant.packagingType,
      image: product.images.find((img) => img.isPrimary)?.url || product.images[0]?.url || '',
    });
  }

  await cart.save();
  res.status(201).json({ success: true, message: 'Item added to cart.', totalItems: cart.items.reduce((s, i) => s + i.quantity, 0) });
});

// ─── @route  PUT /api/cart/update ────────────────────────────────────────────
// @access Private
const updateCartItem = asyncHandler(async (req, res) => {
  const { itemId, quantity } = req.body;
  if (!itemId || !quantity) { res.status(400); throw new Error('Item ID and quantity are required.'); }
  if (quantity < 1) { res.status(400); throw new Error('Quantity must be at least 1.'); }

  const cart = await Cart.findOne({ user: req.user._id });
  if (!cart) { res.status(404); throw new Error('Cart not found.'); }

  const item = cart.items.id(itemId);
  if (!item) { res.status(404); throw new Error('Cart item not found.'); }

  // Check stock
  const product = await Product.findById(item.product);
  if (!product || !product.isActive) {
    res.status(404); 
    throw new Error('This product is no longer available.');
  }
  const variant = product?.variants.id(item.variantId);
  if (variant && variant.stock < quantity) {
    res.status(400); throw new Error(`Only ${variant.stock} units available.`);
  }

  item.quantity = quantity;
  await cart.save();
  
  res.json({ success: true, message: 'Cart updated.' });
});

// ─── @route  DELETE /api/cart/remove/:itemId ─────────────────────────────────
// @access Private
const removeFromCart = asyncHandler(async (req, res) => {
  const cart = await Cart.findOne({ user: req.user._id });
  if (!cart) { res.status(404); throw new Error('Cart not found.'); }

  cart.items = cart.items.filter((item) => item._id.toString() !== req.params.itemId);
  await cart.save();

  res.json({ success: true, message: 'Item removed from cart.' });
});

// ─── @route  DELETE /api/cart/clear ──────────────────────────────────────────
// @access Private
const clearCart = asyncHandler(async (req, res) => {
  await Cart.findOneAndUpdate({ user: req.user._id }, { items: [], appliedCoupon: undefined });
  res.json({ success: true, message: 'Cart cleared.' });
});

module.exports = { getCart, addToCart, updateCartItem, removeFromCart, clearCart };