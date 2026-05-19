const mongoose = require('mongoose');
const dotenv = require('dotenv');
const bcrypt = require('bcryptjs');
dotenv.config();

const User = require('../models/User');
const Category = require('../models/Category');
const Product = require('../models/Product');
const Coupon = require('../models/Coupon');

const connectDB = require('../config/db');

const seedData = async () => {
  await connectDB();

  console.log('🌱 Seeding ChipCharm database...\n');

  // Clear existing data
  await Promise.all([
    User.deleteMany(),
    Category.deleteMany(),
    Product.deleteMany(),
    Coupon.deleteMany(),
  ]);
  console.log('✅ Cleared existing data.');

  // ─── Users ────────────────────────────────────────────────────────────────
  const hashedAdminPass = await bcrypt.hash('Admin@123456', 12);
  const hashedUserPass = await bcrypt.hash('User@123456', 12);

  const users = await User.create([
    {
      name: 'ChipCharm Admin',
      email: process.env.ADMIN_EMAIL || 'admin@chipcharm.com',
      password: hashedAdminPass,
      role: 'admin',
      isVerified: true,
      isActive: true,
    },
    {
      name: 'Arjun Kumar',
      email: 'arjun@example.com',
      password: hashedUserPass,
      phone: '+91 9876543210',
      role: 'user',
      isVerified: true,
      isActive: true,
    },
    {
      name: 'Priya Nair',
      email: 'priya@example.com',
      password: hashedUserPass,
      phone: '+91 9876543211',
      role: 'user',
      isVerified: true,
      isActive: true,
    },
  ]);
  console.log(`✅ Created ${users.length} users.`);

  // ─── Categories ───────────────────────────────────────────────────────────
  const categories = await Category.create([
    { name: 'Classic Chips', description: 'Traditional Kerala-style banana chips', sortOrder: 1 },
    { name: 'Flavored Chips', description: 'Seasoned and flavored banana chips', sortOrder: 2 },
    { name: 'Premium Boxes', description: 'Gift-ready premium packaged chips', sortOrder: 3 },
    { name: 'Wholesale Packs', description: 'Bulk ordering for businesses', sortOrder: 4 },
  ]);
  console.log(`✅ Created ${categories.length} categories.`);

  // ─── Products ─────────────────────────────────────────────────────────────
  const products = await Product.create([
    {
      name: 'Classic Salted Banana Chips',
      shortDescription: 'Authentic Kerala-style banana chips with perfect crunch',
      description: 'Made from hand-picked raw bananas, deep-fried in pure coconut oil and lightly salted. Crispy, golden, and irresistible — just the way grandma used to make them.',
      category: categories[0]._id,
      flavor: 'Classic Salted',
      ingredients: 'Raw Banana, Coconut Oil, Salt',
      nutritionInfo: { calories: '540 kcal/100g', fat: '34g', carbs: '57g', protein: '2g', sodium: '280mg' },
      images: [
        { url: 'https://placehold.co/600x600/F5C842/333?text=Classic+Salted', alt: 'Classic Salted Banana Chips', isPrimary: true },
        { url: 'https://placehold.co/600x600/F5C842/333?text=Classic+Salted+2', alt: 'Classic Salted Banana Chips Pack' },
      ],
      variants: [
        { weight: '100g', packagingType: 'Pouch', price: 60, mrp: 70, stock: 200, sku: 'CC-CS-100' },
        { weight: '250g', packagingType: 'Pouch', price: 140, mrp: 160, stock: 150, sku: 'CC-CS-250' },
        { weight: '500g', packagingType: 'Pouch', price: 260, mrp: 300, stock: 100, sku: 'CC-CS-500' },
        { weight: '1kg', packagingType: 'Pouch', price: 490, mrp: 560, stock: 80, sku: 'CC-CS-1KG' },
        { weight: '500g', packagingType: 'Jar', price: 280, mrp: 320, stock: 60, sku: 'CC-CS-JAR' },
      ],
      tags: ['classic', 'salted', 'kerala', 'coconut oil', 'traditional'],
      isFeatured: true,
      isBestSeller: true,
      isWholesaleAvailable: true,
      metaTitle: 'Classic Salted Banana Chips | ChipCharm Kerala Banana Chips',
      metaDescription: 'Buy authentic Kerala-style classic salted banana chips online. Made in coconut oil. Free shipping above ₹500.',
    },
    {
      name: 'Peri Peri Masala Banana Chips',
      shortDescription: 'Fiery peri peri masala for bold snack lovers',
      description: 'A spicy twist on the classic! Our crispy banana chips tossed in a vibrant peri peri masala blend. Perfect for those who love bold flavors.',
      category: categories[1]._id,
      flavor: 'Peri Peri Masala',
      ingredients: 'Raw Banana, Coconut Oil, Peri Peri Seasoning (Chilli, Paprika, Garlic, Salt, Spices)',
      images: [
        { url: 'https://placehold.co/600x600/E85D04/fff?text=Peri+Peri+Masala', alt: 'Peri Peri Masala Chips', isPrimary: true },
      ],
      variants: [
        { weight: '100g', packagingType: 'Pouch', price: 70, mrp: 80, stock: 180, sku: 'CC-PP-100' },
        { weight: '250g', packagingType: 'Pouch', price: 160, mrp: 185, stock: 120, sku: 'CC-PP-250' },
        { weight: '500g', packagingType: 'Pouch', price: 300, mrp: 340, stock: 90, sku: 'CC-PP-500' },
      ],
      tags: ['spicy', 'peri peri', 'masala', 'flavored', 'bold'],
      isFeatured: true,
      isBestSeller: false,
      metaTitle: 'Peri Peri Masala Banana Chips | ChipCharm',
      metaDescription: 'Spicy peri peri masala banana chips. Crispy and bold flavored. Order online from ChipCharm.',
    },
    {
      name: 'Black Pepper Banana Chips',
      shortDescription: 'Bold black pepper spice with every crunch',
      description: 'Freshly ground black pepper gives these chips a warm, aromatic heat. A sophisticated snack that goes perfectly with evening tea.',
      category: categories[1]._id,
      flavor: 'Black Pepper',
      ingredients: 'Raw Banana, Coconut Oil, Black Pepper, Salt',
      images: [
        { url: 'https://placehold.co/600x600/333/fff?text=Black+Pepper', alt: 'Black Pepper Banana Chips', isPrimary: true },
      ],
      variants: [
        { weight: '100g', packagingType: 'Pouch', price: 65, mrp: 75, stock: 160, sku: 'CC-BP-100' },
        { weight: '250g', packagingType: 'Pouch', price: 150, mrp: 175, stock: 110, sku: 'CC-BP-250' },
        { weight: '500g', packagingType: 'Pouch', price: 280, mrp: 320, stock: 70, sku: 'CC-BP-500' },
      ],
      tags: ['pepper', 'black pepper', 'spicy', 'tea-time', 'savory'],
      isFeatured: false,
      isBestSeller: true,
    },
    {
      name: 'ChipCharm Premium Gift Box',
      shortDescription: 'Assorted flavors in a beautiful premium gift box',
      description: 'Give the gift of premium taste! This elegant box contains 4 different flavors of our finest banana chips. Perfect for festivals, corporate gifts, and special occasions.',
      category: categories[2]._id,
      flavor: 'Assorted',
      ingredients: 'Raw Banana, Coconut Oil, Various Seasonings',
      images: [
        { url: 'https://placehold.co/600x600/D4A017/fff?text=Premium+Gift+Box', alt: 'ChipCharm Premium Gift Box', isPrimary: true },
      ],
      variants: [
        { weight: '4 x 100g', packagingType: 'Premium Box', price: 320, mrp: 380, stock: 50, sku: 'CC-GB-4X100' },
        { weight: '4 x 250g', packagingType: 'Premium Box', price: 700, mrp: 800, stock: 30, sku: 'CC-GB-4X250' },
      ],
      tags: ['gift', 'premium', 'assorted', 'festival', 'corporate', 'box'],
      isFeatured: true,
      isBestSeller: false,
    },
    {
      name: 'Wholesale Banana Chips (Bulk)',
      shortDescription: 'Fresh loose-weight banana chips for businesses',
      description: 'Premium quality banana chips in bulk for retailers, restaurants, and businesses. Freshly packed and delivered across Bangalore. Minimum order 5kg.',
      category: categories[3]._id,
      flavor: 'Classic Salted',
      ingredients: 'Raw Banana, Coconut Oil, Salt',
      images: [
        { url: 'https://placehold.co/600x600/6B7280/fff?text=Wholesale+Bulk', alt: 'Bulk Banana Chips', isPrimary: true },
      ],
      variants: [
        { weight: '5kg', packagingType: 'Loose Weight', price: 2200, mrp: 2700, stock: 200, sku: 'CC-WH-5KG' },
        { weight: '10kg', packagingType: 'Loose Weight', price: 4200, mrp: 5000, stock: 200, sku: 'CC-WH-10KG' },
        { weight: '25kg', packagingType: 'Loose Weight', price: 9500, mrp: 11500, stock: 100, sku: 'CC-WH-25KG' },
      ],
      tags: ['wholesale', 'bulk', 'business', 'loose weight', 'bangalore'],
      isFeatured: false,
      isWholesaleAvailable: true,
      minimumWholesaleQty: 5,
    },
  ]);
  console.log(`✅ Created ${products.length} products.`);

  // ─── Coupons ──────────────────────────────────────────────────────────────
  await Coupon.create([
    {
      code: 'WELCOME10',
      description: '10% off on your first order',
      discountType: 'percentage',
      discountValue: 10,
      minimumOrderAmount: 200,
      maximumDiscount: 100,
      usageLimit: 1000,
      userUsageLimit: 1,
      validUntil: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000),
    },
    {
      code: 'CHIPCHARM50',
      description: '₹50 off on orders above ₹500',
      discountType: 'fixed',
      discountValue: 50,
      minimumOrderAmount: 500,
      usageLimit: 500,
      validUntil: new Date(Date.now() + 180 * 24 * 60 * 60 * 1000),
    },
    {
      code: 'BULK20',
      description: '20% off on bulk orders',
      discountType: 'percentage',
      discountValue: 20,
      minimumOrderAmount: 2000,
      maximumDiscount: 500,
      usageLimit: 100,
      validUntil: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000),
    },
  ]);
  console.log('✅ Created coupons.');

  console.log('\n🎉 Database seeded successfully!');
  console.log('\n📋 Login Credentials:');
  console.log(`   Admin: ${process.env.ADMIN_EMAIL || 'admin@chipcharm.com'} / Admin@123456`);
  console.log('   User:  arjun@example.com / User@123456');
  console.log('   User:  priya@example.com / User@123456');
  console.log('\n📦 Sample Coupons: WELCOME10, CHIPCHARM50, BULK20\n');

  process.exit(0);
};

seedData().catch((err) => {
  console.error('❌ Seeder error:', err.message);
  process.exit(1);
});