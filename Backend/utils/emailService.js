const nodemailer = require('nodemailer');

const transporter = nodemailer.createTransport({
  host: process.env.EMAIL_HOST,
  port: parseInt(process.env.EMAIL_PORT) || 587,
  secure: false,
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS,
  },
});

// ─── Base email template ──────────────────────────────────────────────────────
const emailBase = (content) => `
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <style>
    body { font-family: 'Segoe UI', Arial, sans-serif; background: #f9f5f0; margin: 0; padding: 20px; }
    .container { max-width: 600px; margin: 0 auto; background: #fff; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 20px rgba(0,0,0,0.08); }
    .header { background: linear-gradient(135deg, #d4a017, #f5c842); padding: 30px; text-align: center; }
    .header h1 { color: #1a1a1a; margin: 0; font-size: 26px; letter-spacing: 2px; }
    .header p { color: #333; margin: 5px 0 0; font-size: 13px; }
    .body { padding: 36px 32px; color: #333; }
    .body h2 { color: #1a1a1a; margin-top: 0; }
    .otp-box { background: #fef9ec; border: 2px dashed #d4a017; border-radius: 10px; padding: 20px; text-align: center; margin: 24px 0; }
    .otp-code { font-size: 36px; font-weight: 700; color: #d4a017; letter-spacing: 8px; }
    .otp-note { font-size: 12px; color: #666; margin-top: 8px; }
    .btn { display: inline-block; background: #d4a017; color: #fff; padding: 14px 32px; border-radius: 8px; text-decoration: none; font-weight: 600; margin: 16px 0; }
    .footer { background: #1a1a1a; color: #aaa; padding: 20px 32px; text-align: center; font-size: 12px; }
    .footer a { color: #d4a017; text-decoration: none; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1>🍌 ChipCharm</h1>
      <p>Premium Banana Chips</p>
    </div>
    <div class="body">${content}</div>
    <div class="footer">
      <p>© ${new Date().getFullYear()} ChipCharm. All rights reserved.</p>
      <p><a href="mailto:support@chipcharm.com">support@chipcharm.com</a> | Bangalore, India</p>
    </div>
  </div>
</body>
</html>
`;

// ─── Send OTP email ───────────────────────────────────────────────────────────
const sendOTPEmail = async ({ to, name, otp }) => {
  const content = `
    <h2>Verify Your Email 🎉</h2>
    <p>Hi <strong>${name}</strong>,</p>
    <p>Welcome to ChipCharm! Use the OTP below to verify your email address:</p>
    <div class="otp-box">
      <div class="otp-code">${otp}</div>
      <div class="otp-note">This OTP is valid for 10 minutes only.</div>
    </div>
    <p>If you didn't create a ChipCharm account, please ignore this email.</p>
  `;
  return transporter.sendMail({
    from: process.env.EMAIL_FROM || 'ChipCharm <noreply@chipcharm.com>',
    to,
    subject: `${otp} - Your ChipCharm Email Verification OTP`,
    html: emailBase(content),
  });
};

// ─── Send password reset email ────────────────────────────────────────────────
const sendPasswordResetEmail = async ({ to, name, resetUrl }) => {
  const content = `
    <h2>Reset Your Password 🔐</h2>
    <p>Hi <strong>${name}</strong>,</p>
    <p>We received a request to reset your password. Click the button below:</p>
    <p style="text-align:center;"><a class="btn" href="${resetUrl}">Reset Password</a></p>
    <p>This link is valid for <strong>30 minutes</strong> only.</p>
    <p>If you didn't request a password reset, please ignore this email. Your password will remain unchanged.</p>
  `;
  return transporter.sendMail({
    from: process.env.EMAIL_FROM || 'ChipCharm <noreply@chipcharm.com>',
    to,
    subject: 'ChipCharm - Password Reset Request',
    html: emailBase(content),
  });
};

// ─── Send order confirmation email ────────────────────────────────────────────
const sendOrderConfirmationEmail = async ({ to, name, order }) => {
  const itemsHtml = order.items
    .map(
      (item) => `
    <tr>
      <td style="padding:8px;border-bottom:1px solid #eee;">${item.name} (${item.weight || ''})</td>
      <td style="padding:8px;border-bottom:1px solid #eee;text-align:center;">${item.quantity}</td>
      <td style="padding:8px;border-bottom:1px solid #eee;text-align:right;">₹${(item.price * item.quantity).toFixed(2)}</td>
    </tr>
  `
    )
    .join('');

  const content = `
    <h2>Order Confirmed! 🎉</h2>
    <p>Hi <strong>${name}</strong>, thank you for your order!</p>
    <p><strong>Order Number:</strong> #${order.orderNumber}</p>
    <table style="width:100%;border-collapse:collapse;margin:16px 0;">
      <thead>
        <tr style="background:#fef9ec;">
          <th style="padding:8px;text-align:left;">Product</th>
          <th style="padding:8px;text-align:center;">Qty</th>
          <th style="padding:8px;text-align:right;">Price</th>
        </tr>
      </thead>
      <tbody>${itemsHtml}</tbody>
      <tfoot>
        <tr>
          <td colspan="2" style="padding:8px;text-align:right;"><strong>Total:</strong></td>
          <td style="padding:8px;text-align:right;"><strong>₹${order.pricing.total.toFixed(2)}</strong></td>
        </tr>
      </tfoot>
    </table>
    <p>We'll notify you when your order is shipped. 🚚</p>
    <p style="text-align:center;"><a class="btn" href="${process.env.FRONTEND_URL}/orders/${order._id}">Track Order</a></p>
  `;
  return transporter.sendMail({
    from: process.env.EMAIL_FROM || 'ChipCharm <noreply@chipcharm.com>',
    to,
    subject: `ChipCharm - Order #${order.orderNumber} Confirmed!`,
    html: emailBase(content),
  });
};

// ─── Send wholesale inquiry confirmation ──────────────────────────────────────
const sendWholesaleInquiryEmail = async ({ to, businessName }) => {
  const content = `
    <h2>Wholesale Inquiry Received 📦</h2>
    <p>Hi <strong>${businessName}</strong>,</p>
    <p>Thank you for your wholesale inquiry! Our team will contact you within <strong>24 hours</strong>.</p>
    <p>For urgent inquiries, reach us on WhatsApp.</p>
    <p style="color:#666;font-size:13px;">ChipCharm | Premium Banana Chips | Bangalore</p>
  `;
  return transporter.sendMail({
    from: process.env.EMAIL_FROM || 'ChipCharm <noreply@chipcharm.com>',
    to,
    subject: 'ChipCharm - Wholesale Inquiry Received',
    html: emailBase(content),
  });
};

module.exports = {
  sendOTPEmail,
  sendPasswordResetEmail,
  sendOrderConfirmationEmail,
  sendWholesaleInquiryEmail,
};