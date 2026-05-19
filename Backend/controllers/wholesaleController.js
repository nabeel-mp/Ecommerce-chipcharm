const asyncHandler = require('express-async-handler');
const Wholesale = require('../models/Wholesale');
const { sendWholesaleInquiryEmail } = require('../utils/emailService');

// ─── @route  POST /api/wholesale/inquiry ──────────────────────────────────────
// @access Public
const submitInquiry = asyncHandler(async (req, res) => {
  const { businessName, contactPerson, email, phone, deliveryLocation, quantityRequired, productsInterested, message } = req.body;

  if (!businessName || !contactPerson || !email || !phone || !deliveryLocation || !quantityRequired) {
    res.status(400); throw new Error('Please fill all required fields.');
  }

  const inquiry = await Wholesale.create({
    businessName,
    contactPerson,
    email,
    phone,
    deliveryLocation,
    quantityRequired,
    productsInterested,
    message,
    user: req.user?._id,
  });

  try {
    await sendWholesaleInquiryEmail({ to: email, businessName });
  } catch (err) {
    console.error('Wholesale email error:', err.message);
  }

  res.status(201).json({
    success: true,
    message: 'Inquiry submitted! Our team will contact you within 24 hours.',
    inquiryId: inquiry._id,
  });
});

// ─── @route  GET /api/wholesale/inquiries (Admin) ─────────────────────────────
const getInquiries = asyncHandler(async (req, res) => {
  const { status, page = 1, limit = 20 } = req.query;
  const filter = {};
  if (status) filter.status = status;

  const skip = (page - 1) * limit;
  const total = await Wholesale.countDocuments(filter);
  const inquiries = await Wholesale.find(filter)
    .sort({ createdAt: -1 })
    .skip(skip)
    .limit(parseInt(limit));

  res.json({ success: true, total, inquiries });
});

// ─── @route  PUT /api/wholesale/inquiries/:id (Admin) ─────────────────────────
const updateInquiry = asyncHandler(async (req, res) => {
  const inquiry = await Wholesale.findByIdAndUpdate(req.params.id, req.body, { new: true });
  if (!inquiry) { res.status(404); throw new Error('Inquiry not found.'); }
  res.json({ success: true, message: 'Inquiry updated.', inquiry });
});

module.exports = { submitInquiry, getInquiries, updateInquiry };