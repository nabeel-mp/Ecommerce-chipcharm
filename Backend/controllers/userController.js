const asyncHandler = require('express-async-handler');
const User = require('../models/User');

// ─── @route  GET /api/users/profile ──────────────────────────────────────────
const getProfile = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id).select('-password -otp -resetPasswordToken');
  res.json({ success: true, user });
});

// ─── @route  PUT /api/users/profile ──────────────────────────────────────────
const updateProfile = asyncHandler(async (req, res) => {
  const { name, phone } = req.body;
  const user = await User.findById(req.user._id);

  if (name) user.name = name;
  if (phone) user.phone = phone;

  await user.save();
  res.json({ success: true, message: 'Profile updated.', user: { name: user.name, phone: user.phone, email: user.email } });
});

// ─── @route  PUT /api/users/change-password ──────────────────────────────────
const changePassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.body;
  if (!currentPassword || !newPassword) {
    res.status(400); throw new Error('Both passwords are required.');
  }

  const user = await User.findById(req.user._id).select('+password');
  const isMatch = await user.matchPassword(currentPassword);
  if (!isMatch) {
    res.status(400); throw new Error('Current password is incorrect.');
  }

  if (newPassword.length < 8) {
    res.status(400); throw new Error('New password must be at least 8 characters.');
  }

  user.password = newPassword;
  await user.save();

  res.json({ success: true, message: 'Password changed successfully.' });
});

// ─── @route  GET /api/users/addresses ────────────────────────────────────────
const getAddresses = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id).select('addresses');
  res.json({ success: true, addresses: user.addresses });
});

// ─── @route  POST /api/users/addresses ───────────────────────────────────────
const addAddress = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id);
  const { label, fullName, phone, addressLine1, addressLine2, city, state, pincode, country, isDefault } = req.body;

  if (!fullName || !phone || !addressLine1 || !city || !state || !pincode) {
    res.status(400); throw new Error('Please fill all required address fields.');
  }

  // If new default, remove existing default
  if (isDefault) {
    user.addresses.forEach((addr) => (addr.isDefault = false));
  }

  user.addresses.push({ label, fullName, phone, addressLine1, addressLine2, city, state, pincode, country, isDefault: !!isDefault });
  await user.save();

  res.status(201).json({ success: true, message: 'Address added.', addresses: user.addresses });
});

// ─── @route  PUT /api/users/addresses/:id ────────────────────────────────────
const updateAddress = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id);
  const addr = user.addresses.id(req.params.id);
  if (!addr) { res.status(404); throw new Error('Address not found.'); }

  if (req.body.isDefault) user.addresses.forEach((a) => (a.isDefault = false));
  Object.assign(addr, req.body);
  await user.save();

  res.json({ success: true, message: 'Address updated.', addresses: user.addresses });
});

// ─── @route  DELETE /api/users/addresses/:id ─────────────────────────────────
const deleteAddress = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id);
  user.addresses = user.addresses.filter((addr) => addr._id.toString() !== req.params.id);
  await user.save();
  res.json({ success: true, message: 'Address deleted.', addresses: user.addresses });
});

module.exports = { getProfile, updateProfile, changePassword, getAddresses, addAddress, updateAddress, deleteAddress };