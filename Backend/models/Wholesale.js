const mongoose = require('mongoose');

const wholesaleSchema = new mongoose.Schema(
  {
    businessName: {
      type: String,
      required: [true, 'Business name is required'],
      trim: true,
    },
    contactPerson: {
      type: String,
      required: [true, 'Contact person name is required'],
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      lowercase: true,
      trim: true,
    },
    phone: {
      type: String,
      required: [true, 'Phone number is required'],
    },
    deliveryLocation: {
      type: String,
      required: [true, 'Delivery location is required'],
    },
    quantityRequired: {
      type: String,
      required: [true, 'Quantity required is required'],
    },
    productsInterested: [String],
    message: String,
    status: {
      type: String,
      enum: ['new', 'contacted', 'negotiating', 'closed', 'rejected'],
      default: 'new',
    },
    adminNotes: String,
    followUpDate: Date,
    source: {
      type: String,
      enum: ['website', 'whatsapp', 'phone', 'email'],
      default: 'website',
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Wholesale', wholesaleSchema);