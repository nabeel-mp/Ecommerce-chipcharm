const asyncHandler = require('express-async-handler');
const crypto = require('crypto');
const User = require('../models/User');
const { sendTokenResponse } = require('../utils/helpers');
const { sendOTPEmail, sendPasswordResetEmail } = require('../utils/emailService');

// ─── @route  POST /api/auth/register ─────────────────────────────────────────
// @desc   Register new user + send OTP
// @access Public
const register = asyncHandler(async (req, res) => {
  const { name, email, password, phone } = req.body;

  if (!name || !email || !password) {
    res.status(400);
    throw new Error('Name, email and password are required.');
  }

  const existingUser = await User.findOne({ email });
  if (existingUser) {
    if (!existingUser.isVerified) {
      // Re-send OTP
      const otp = existingUser.generateOTP();
      await existingUser.save();
      await sendOTPEmail({ to: email, name: existingUser.name, otp });
      return res.status(200).json({
        success: true,
        message: 'Account exists but not verified. OTP resent to your email.',
        email,
      });
    }
    res.status(400);
    throw new Error('Email already registered. Please login.');
  }

  const user = await User.create({ name, email, password, phone });
  const otp = user.generateOTP();
  await user.save();

  try {
    await sendOTPEmail({ to: email, name, otp });
  } catch (err) {
    console.error('Email send failed:', err.message);
    // Don't fail registration if email fails
  }

  res.status(201).json({
    success: true,
    message: 'Registration successful! Please check your email for the OTP.',
    email,
  });
});

// ─── @route  POST /api/auth/verify-otp ───────────────────────────────────────
// @desc   Verify OTP and activate account
// @access Public
const verifyOTP = asyncHandler(async (req, res) => {
  const { email, otp } = req.body;

  if (!email || !otp) {
    res.status(400);
    throw new Error('Email and OTP are required.');
  }

  const user = await User.findOne({ email }).select('+password');
  if (!user) {
    res.status(404);
    throw new Error('User not found.');
  }

  if (user.isVerified) {
    res.status(400);
    throw new Error('Account already verified. Please login.');
  }

  if (!user.otp || !user.otp.code) {
    res.status(400);
    throw new Error('No OTP found. Please request a new OTP.');
  }

  if (new Date() > user.otp.expiresAt) {
    res.status(400);
    throw new Error('OTP expired. Please request a new OTP.');
  }

  if (user.otp.code !== otp.toString()) {
    res.status(400);
    throw new Error('Invalid OTP. Please try again.');
  }

  user.isVerified = true;
  user.otp = undefined;
  await user.save();

  sendTokenResponse(user, 200, res, 'Email verified successfully! Welcome to ChipCharm!');
});

// ─── @route  POST /api/auth/resend-otp ───────────────────────────────────────
// @desc   Resend OTP
// @access Public
const resendOTP = asyncHandler(async (req, res) => {
  const { email } = req.body;
  if (!email) { res.status(400); throw new Error('Email is required.'); }

  const user = await User.findOne({ email });
  if (!user) { res.status(404); throw new Error('User not found.'); }
  if (user.isVerified) { res.status(400); throw new Error('Account already verified.'); }

  const otp = user.generateOTP();
  await user.save();

  await sendOTPEmail({ to: email, name: user.name, otp });

  res.json({ success: true, message: 'OTP resent to your email.' });
});

// ─── @route  POST /api/auth/login ─────────────────────────────────────────────
// @desc   Login user
// @access Public
const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    res.status(400);
    throw new Error('Email and password are required.');
  }

  const user = await User.findOne({ email }).select('+password');
  if (!user) {
    res.status(401);
    throw new Error('Invalid email or password.');
  }

  if (!user.isActive) {
    res.status(401);
    throw new Error('Account deactivated. Contact support.');
  }

  if (!user.isVerified) {
    // Re-send OTP
    const otp = user.generateOTP();
    await user.save();
    try { await sendOTPEmail({ to: email, name: user.name, otp }); } catch (_) {}
    res.status(403);
    throw new Error('Email not verified. A new OTP has been sent to your email.');
  }

  const isMatch = await user.matchPassword(password);
  if (!isMatch) {
    res.status(401);
    throw new Error('Invalid email or password.');
  }

  user.lastLogin = new Date();
  await user.save({ validateBeforeSave: false });

  sendTokenResponse(user, 200, res, 'Login successful!');
});

// ─── @route  POST /api/auth/logout ───────────────────────────────────────────
// @desc   Logout user
// @access Private
const logout = asyncHandler(async (req, res) => {
  const cookieOptions = {
    httpOnly: true,
    expires: new Date(0),
    secure: process.env.NODE_ENV === 'production',
    sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax',
  };
  res.cookie('token', '', cookieOptions);
  res.json({ success: true, message: 'Logged out successfully.' });
});

// ─── @route  POST /api/auth/forgot-password ──────────────────────────────────
// @desc   Send password reset email
// @access Public
const forgotPassword = asyncHandler(async (req, res) => {
  const { email } = req.body;
  if (!email) { res.status(400); throw new Error('Email is required.'); }

  const user = await User.findOne({ email });
  if (!user) {
    // Don't reveal if user exists
    return res.json({ success: true, message: 'If that email exists, a reset link has been sent.' });
  }

  const resetToken = user.generatePasswordResetToken();
  await user.save({ validateBeforeSave: false });

  const resetUrl = `${process.env.FRONTEND_URL}/reset-password/${resetToken}`;

  try {
    await sendPasswordResetEmail({ to: email, name: user.name, resetUrl });
    res.json({ success: true, message: 'Password reset link sent to your email.' });
  } catch (err) {
    user.resetPasswordToken = undefined;
    user.resetPasswordExpire = undefined;
    await user.save({ validateBeforeSave: false });
    res.status(500);
    throw new Error('Email could not be sent. Please try again.');
  }
});

// ─── @route  PUT /api/auth/reset-password/:token ─────────────────────────────
// @desc   Reset password
// @access Public
const resetPassword = asyncHandler(async (req, res) => {
  const { password } = req.body;
  if (!password) { res.status(400); throw new Error('New password is required.'); }

  const hashedToken = crypto.createHash('sha256').update(req.params.token).digest('hex');

  const user = await User.findOne({
    resetPasswordToken: hashedToken,
    resetPasswordExpire: { $gt: Date.now() },
  });

  if (!user) {
    res.status(400);
    throw new Error('Invalid or expired reset token.');
  }

  user.password = password;
  user.resetPasswordToken = undefined;
  user.resetPasswordExpire = undefined;
  await user.save();

  sendTokenResponse(user, 200, res, 'Password reset successful!');
});

// ─── @route  GET /api/auth/me ─────────────────────────────────────────────────
// @desc   Get current logged-in user
// @access Private
const getMe = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id).select('-password -otp -resetPasswordToken -resetPasswordExpire');
  res.json({ success: true, user });
});

module.exports = { register, verifyOTP, resendOTP, login, logout, forgotPassword, resetPassword, getMe };