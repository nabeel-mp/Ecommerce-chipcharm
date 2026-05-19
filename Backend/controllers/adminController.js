const asyncHandler = require('express-async-handler');
const Order = require('../models/Order');
const Product = require('../models/Product');
const User = require('../models/User');
const Review = require('../models/Review');
const Wholesale = require('../models/Wholesale');

// ─── @route  GET /api/admin/dashboard ────────────────────────────────────────
const getDashboard = asyncHandler(async (req, res) => {
  const [
    totalOrders,
    totalRevenue,
    totalProducts,
    totalUsers,
    pendingOrders,
    newWholesaleInquiries,
  ] = await Promise.all([
    Order.countDocuments(),
    Order.aggregate([
      { $match: { paymentStatus: 'paid' } },
      { $group: { _id: null, total: { $sum: '$pricing.total' } } },
    ]),
    Product.countDocuments({ isActive: true }),
    User.countDocuments({ role: 'user' }),
    Order.countDocuments({ orderStatus: 'placed' }),
    Wholesale.countDocuments({ status: 'new' }),
  ]);

  // Revenue chart (last 7 days)
  const revenueChart = await Order.aggregate([
    {
      $match: {
        paymentStatus: 'paid',
        createdAt: { $gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) },
      },
    },
    {
      $group: {
        _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
        revenue: { $sum: '$pricing.total' },
        orders: { $sum: 1 },
      },
    },
    { $sort: { _id: 1 } },
  ]);

  // Top products by order count
  const topProducts = await Order.aggregate([
    { $unwind: '$items' },
    { $group: { _id: '$items.product', name: { $first: '$items.name' }, totalSold: { $sum: '$items.quantity' } } },
    { $sort: { totalSold: -1 } },
    { $limit: 5 },
  ]);

  // Recent orders
  const recentOrders = await Order.find()
    .sort({ createdAt: -1 })
    .limit(10)
    .populate('user', 'name email')
    .select('orderNumber pricing.total orderStatus paymentStatus createdAt user');

  // Order status breakdown
  const orderStatusBreakdown = await Order.aggregate([
    { $group: { _id: '$orderStatus', count: { $sum: 1 } } },
  ]);

  res.json({
    success: true,
    dashboard: {
      stats: {
        totalOrders,
        totalRevenue: totalRevenue[0]?.total || 0,
        totalProducts,
        totalUsers,
        pendingOrders,
        newWholesaleInquiries,
      },
      revenueChart,
      topProducts,
      recentOrders,
      orderStatusBreakdown,
    },
  });
});

// ─── @route  GET /api/admin/orders ───────────────────────────────────────────
const getAllOrders = asyncHandler(async (req, res) => {
  const { status, paymentStatus, page = 1, limit = 20, search } = req.query;
  const filter = {};
  if (status) filter.orderStatus = status;
  if (paymentStatus) filter.paymentStatus = paymentStatus;
  if (search) filter.orderNumber = new RegExp(search, 'i');

  const skip = (page - 1) * limit;
  const total = await Order.countDocuments(filter);
  const orders = await Order.find(filter)
    .sort({ createdAt: -1 })
    .skip(skip)
    .limit(parseInt(limit))
    .populate('user', 'name email phone');

  res.json({ success: true, total, page: parseInt(page), pages: Math.ceil(total / limit), orders });
});

// ─── @route  PUT /api/admin/orders/:id/status ────────────────────────────────
const updateOrderStatus = asyncHandler(async (req, res) => {
  const { status, note, trackingNumber } = req.body;
  const validStatuses = ['placed', 'confirmed', 'processing', 'shipped', 'out_for_delivery', 'delivered', 'cancelled', 'returned'];
  
  if (!validStatuses.includes(status)) {
    res.status(400); throw new Error('Invalid order status.');
  }

  const order = await Order.findById(req.params.id);
  if (!order) { res.status(404); throw new Error('Order not found.'); }

  order.orderStatus = status;
  if (trackingNumber) order.trackingNumber = trackingNumber;
  if (status === 'delivered') order.deliveredAt = new Date();
  order.statusHistory.push({ status, note: note || `Status updated to ${status}` });
  await order.save();

  res.json({ success: true, message: 'Order status updated.', order });
});

// ─── @route  GET /api/admin/users ────────────────────────────────────────────
const getAllUsers = asyncHandler(async (req, res) => {
  const { page = 1, limit = 20, search } = req.query;
  const filter = { role: 'user' };
  if (search) {
    filter.$or = [
      { name: new RegExp(search, 'i') },
      { email: new RegExp(search, 'i') },
    ];
  }

  const skip = (page - 1) * limit;
  const total = await User.countDocuments(filter);
  const users = await User.find(filter)
    .sort({ createdAt: -1 })
    .skip(skip)
    .limit(parseInt(limit))
    .select('-password -otp -resetPasswordToken');

  res.json({ success: true, total, users });
});

// ─── @route  PUT /api/admin/users/:id/toggle-active ──────────────────────────
const toggleUserActive = asyncHandler(async (req, res) => {
  const user = await User.findById(req.params.id);
  if (!user) { res.status(404); throw new Error('User not found.'); }
  if (user.role === 'admin') { res.status(403); throw new Error('Cannot deactivate admin.'); }

  user.isActive = !user.isActive;
  await user.save();

  res.json({
    success: true,
    message: `User ${user.isActive ? 'activated' : 'deactivated'}.`,
    isActive: user.isActive,
  });
});

// ─── @route  GET /api/admin/reviews ──────────────────────────────────────────
const getAllReviews = asyncHandler(async (req, res) => {
  const { isApproved, page = 1, limit = 20 } = req.query;
  const filter = {};
  if (isApproved !== undefined) filter.isApproved = isApproved === 'true';

  const skip = (page - 1) * limit;
  const reviews = await Review.find(filter)
    .populate('user', 'name email')
    .populate('product', 'name')
    .sort({ createdAt: -1 })
    .skip(skip)
    .limit(parseInt(limit));

  res.json({ success: true, reviews });
});

// ─── @route  PUT /api/admin/reviews/:id/approve ──────────────────────────────
const toggleReviewApproval = asyncHandler(async (req, res) => {
  const review = await Review.findById(req.params.id);
  if (!review) { res.status(404); throw new Error('Review not found.'); }
  review.isApproved = !review.isApproved;
  await review.save();
  res.json({ success: true, message: `Review ${review.isApproved ? 'approved' : 'hidden'}.` });
});

module.exports = {
  getDashboard,
  getAllOrders,
  updateOrderStatus,
  getAllUsers,
  toggleUserActive,
  getAllReviews,
  toggleReviewApproval,
};