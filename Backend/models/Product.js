const mongoose = require('mongoose');

const variantSchema = new mongoose.Schema({
  weight: {
    type: String,
    required: true,
    // e.g. "100g", "250g", "500g", "1kg", "loose"
  },
  packagingType: {
    type: String,
    enum: ['Pouch', 'Jar', 'Premium Box', 'Loose Weight'],
    default: 'Pouch',
  },
  price: {
    type: Number,
    required: true,
    min: 0,
  },
  mrp: {
    type: Number,
    min: 0,
  },
  stock: {
    type: Number,
    default: 0,
    min: 0,
  },
  sku: {
    type: String,
    unique: true,
    sparse: true,
  },
});

const productSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Product name is required'],
      trim: true,
      maxlength: [120, 'Product name cannot exceed 120 characters'],
    },
    slug: {
      type: String,
      unique: true,
      lowercase: true,
    },
    description: {
      type: String,
      required: [true, 'Product description is required'],
    },
    shortDescription: {
      type: String,
      maxlength: [300, 'Short description cannot exceed 300 characters'],
    },
    category: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Category',
      required: true,
    },
    flavor: {
      type: String,
      required: true,
      // e.g. "Classic Salted", "Pepper", "Chilli", "Masala", "Sweet"
    },
    images: [
      {
        url: { type: String, required: true },
        alt: { type: String, default: '' },
        isPrimary: { type: Boolean, default: false },
      },
    ],
    variants: [variantSchema],
    ingredients: {
      type: String,
    },
    nutritionInfo: {
      calories: String,
      fat: String,
      carbs: String,
      protein: String,
      sodium: String,
    },
    tags: [String],
    isFeatured: {
      type: Boolean,
      default: false,
    },
    isBestSeller: {
      type: Boolean,
      default: false,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    isWholesaleAvailable: {
      type: Boolean,
      default: false,
    },
    minimumWholesaleQty: {
      type: Number,
      default: 10,
    },
    // Computed from reviews
    averageRating: {
      type: Number,
      default: 0,
      min: 0,
      max: 5,
    },
    numReviews: {
      type: Number,
      default: 0,
    },
    // SEO
    metaTitle: String,
    metaDescription: String,
    metaKeywords: String,
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

// ─── Generate slug from name ──────────────────────────────────────────────────
productSchema.pre('save', function (next) {
  if (this.isModified('name') || this.isNew) {
    this.slug = this.name
      .toLowerCase()
      .replace(/[^a-z0-9 -]/g, '')
      .replace(/\s+/g, '-')
      .replace(/-+/g, '-')
      .trim();
  }
  next();
});

// ─── Virtual: lowest price ────────────────────────────────────────────────────
productSchema.virtual('startingPrice').get(function () {
  if (!this.variants || this.variants.length === 0) return 0;
  return Math.min(...this.variants.map((v) => v.price));
});

// ─── Virtual: total stock ─────────────────────────────────────────────────────
productSchema.virtual('totalStock').get(function () {
  if (!this.variants || this.variants.length === 0) return 0;
  return this.variants.reduce((sum, v) => sum + v.stock, 0);
});

// ─── Index for search ─────────────────────────────────────────────────────────
productSchema.index({ name: 'text', description: 'text', flavor: 'text', tags: 'text' });
productSchema.index({ slug: 1 });
productSchema.index({ category: 1 });
productSchema.index({ isFeatured: 1, isActive: 1 });

module.exports = mongoose.model('Product', productSchema);