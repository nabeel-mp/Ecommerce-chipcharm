// ─── Send token response with cookie ─────────────────────────────────────────
const sendTokenResponse = (user, statusCode, res, message = 'Success') => {
  const token = user.generateToken();

  const cookieOptions = {
    expires: new Date(Date.now() + parseInt(process.env.JWT_COOKIE_EXPIRE || 30) * 24 * 60 * 60 * 1000),
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax',
  };

  return res
    .status(statusCode)
    .cookie('token', token, cookieOptions)
    .json({
      success: true,
      message,
      token,
      user: {
        _id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        isVerified: user.isVerified,
        phone: user.phone,
        avatar: user.avatar,
      },
    });
};

// ─── Calculate shipping charge ────────────────────────────────────────────────
const calculateShipping = (subtotal) => {
  if (subtotal >= 500) return 0; // Free shipping above ₹500
  return 50; // Flat ₹50 below ₹500
};

// ─── Calculate order pricing ──────────────────────────────────────────────────
const calculateOrderPricing = (items, coupon = null) => {
  const subtotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const shippingCharge = calculateShipping(subtotal);
  const tax = 0; // Inclusive for now

  let discount = 0;
  if (coupon) {
    if (coupon.discountType === 'percentage') {
      discount = (subtotal * coupon.discountValue) / 100;
      if (coupon.maximumDiscount) {
        discount = Math.min(discount, coupon.maximumDiscount);
      }
    } else {
      discount = coupon.discountValue;
    }
    discount = Math.min(discount, subtotal);
  }

  const total = subtotal + shippingCharge - discount + tax;

  return { subtotal, shippingCharge, discount, tax, total: Math.max(total, 0) };
};

// ─── Pagination helper ────────────────────────────────────────────────────────
const getPagination = (query) => {
  const page = Math.max(parseInt(query.page) || 1, 1);
  const limit = Math.min(parseInt(query.limit) || 12, 100);
  const skip = (page - 1) * limit;
  return { page, limit, skip };
};

// ─── Build product query filters ─────────────────────────────────────────────
const buildProductFilters = (query) => {
  const filters = { isActive: true };

  if (query.category) filters.category = query.category;
  if (query.flavor) filters.flavor = new RegExp(query.flavor, 'i');
  if (query.isFeatured) filters.isFeatured = query.isFeatured === 'true';
  if (query.isBestSeller) filters.isBestSeller = query.isBestSeller === 'true';
  if (query.isWholesaleAvailable) filters.isWholesaleAvailable = true;

  if (query.search) {
    filters.$text = { $search: query.search };
  }

  if (query.minPrice || query.maxPrice) {
    // Filter by variant price
    filters['variants.price'] = {};
    if (query.minPrice) filters['variants.price'].$gte = parseFloat(query.minPrice);
    if (query.maxPrice) filters['variants.price'].$lte = parseFloat(query.maxPrice);
  }

  return filters;
};

module.exports = {
  sendTokenResponse,
  calculateShipping,
  calculateOrderPricing,
  getPagination,
  buildProductFilters,
};