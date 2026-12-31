/**
 * Seeds MongoDB with the Stride Style catalog: categories, two brand
 * collections (MunkAndMurphy tees, CheatXCode trousers/trackpants) and coupons.
 *
 * Usage: MONGODB_URI=... npm run seed
 */
import { loadEnv } from "../src/config/env.js";
import { connectMongo, disconnectMongo } from "../src/config/mongo.js";
import { Category } from "../src/models/mongo/Category.js";
import { Coupon } from "../src/models/mongo/Coupon.js";
import { Product } from "../src/models/mongo/Product.js";
import { Variant } from "../src/models/mongo/Variant.js";
import { variantSku, variantSlug } from "../src/validators/product.js";

const IMG = {
  teeBlack: "https://images.unsplash.com/photo-1521572267360-ee0c2909d518?w=900&auto=format&fit=crop&q=80",
  teeWhite: "https://images.unsplash.com/photo-1583743814966-8936f5b7be1a?w=900&auto=format&fit=crop&q=80",
  teeGraphic: "https://images.unsplash.com/photo-1562157873-818bc0726f68?w=900&auto=format&fit=crop&q=80",
  cargo: "https://images.unsplash.com/photo-1551854838-212c50b4c184?w=900&auto=format&fit=crop&q=80",
  trackpant: "https://images.unsplash.com/photo-1620799140408-edc6dcb6d633?w=900&auto=format&fit=crop&q=80",
  trousers: "https://images.unsplash.com/photo-1473966968600-fa801b869a1a?w=900&auto=format&fit=crop&q=80",
};

const categories = [
  { name: "T-Shirts", slug: "tshirts", description: "Heavyweight tees from Munk & Murphy.", image: IMG.teeBlack, brand: "MunkAndMurphy" as const, sortOrder: 1 },
  { name: "Graphic Tees", slug: "graphic-tees", description: "Statement prints on boxy tees.", image: IMG.teeGraphic, brand: "MunkAndMurphy" as const, sortOrder: 2 },
  { name: "Trousers", slug: "trousers", description: "Utility and tailored trousers from CheatXCode.", image: IMG.trousers, brand: "CheatXCode" as const, sortOrder: 3 },
  { name: "Trackpants", slug: "trackpants", description: "Tapered trackpants built for movement.", image: IMG.trackpant, brand: "CheatXCode" as const, sortOrder: 4 },
  { name: "Cargos", slug: "cargos", description: "Six-pocket cargo pants from CheatXCode.", image: IMG.cargo, brand: "CheatXCode" as const, sortOrder: 5 },
];

interface SeedProduct {
  name: string;
  slug: string;
  description: string;
  categorySlug: string;
  brand: "MunkAndMurphy" | "CheatXCode";
  gender: "mens" | "womens" | "unisex";
  type: "Topwear" | "Bottomwear";
  style: string;
  isFeatured: boolean;
  tags: string[];
  variants: Array<{
    colorName: string;
    color: string;
    basePrice: number;
    salePrice: number;
    images: string[];
    sizes: string[];
    stock: number;
    isFreeDelivery: boolean;
  }>;
}

const products: SeedProduct[] = [
  {
    name: "Munk Heavyweight Boxy Tee",
    slug: "munk-heavyweight-boxy-tee",
    description: "280 GSM combed cotton boxy tee with drop shoulders and a ribbed collar.",
    categorySlug: "tshirts",
    brand: "MunkAndMurphy",
    gender: "mens",
    type: "Topwear",
    style: "Boxy Fit",
    isFeatured: true,
    tags: ["heavyweight", "boxy", "tshirt"],
    variants: [
      { colorName: "Pitch Black", color: "#111111", basePrice: 1299, salePrice: 1169, images: [IMG.teeBlack, IMG.teeWhite], sizes: ["S", "M", "L", "XL", "XXL"], stock: 24, isFreeDelivery: false },
      { colorName: "Off White", color: "#F3F0E9", basePrice: 1299, salePrice: 1299, images: [IMG.teeWhite], sizes: ["M", "L", "XL"], stock: 18, isFreeDelivery: false },
    ],
  },
  {
    name: "Munk Murphy Graphic Tee",
    slug: "munk-murphy-graphic-tee",
    description: "Screen-printed oversized graphic tee with a vintage wash finish.",
    categorySlug: "graphic-tees",
    brand: "MunkAndMurphy",
    gender: "unisex",
    type: "Topwear",
    style: "Oversized",
    isFeatured: true,
    tags: ["graphic", "oversized", "tee"],
    variants: [
      { colorName: "Washed Grey", color: "#8E8E93", basePrice: 1499, salePrice: 1199, images: [IMG.teeGraphic, IMG.teeBlack], sizes: ["S", "M", "L", "XL"], stock: 14, isFreeDelivery: true },
    ],
  },
  {
    name: "Munk Essential Relaxed Tee",
    slug: "munk-essential-relaxed-tee",
    description: "Everyday 240 GSM cotton tee with a clean relaxed silhouette.",
    categorySlug: "tshirts",
    brand: "MunkAndMurphy",
    gender: "womens",
    type: "Topwear",
    style: "Relaxed Fit",
    isFeatured: false,
    tags: ["essential", "tee"],
    variants: [
      { colorName: "Sage Green", color: "#7C8B74", basePrice: 999, salePrice: 899, images: [IMG.teeWhite], sizes: ["XS", "S", "M", "L"], stock: 20, isFreeDelivery: false },
    ],
  },
  {
    name: "CheatXCode Parachute Trouser",
    slug: "cheatxcode-parachute-trouser",
    description: "Lightweight parachute trousers with bungee hem and cargo pockets.",
    categorySlug: "trousers",
    brand: "CheatXCode",
    gender: "unisex",
    type: "Bottomwear",
    style: "Wide Leg",
    isFeatured: true,
    tags: ["parachute", "trousers", "cargo"],
    variants: [
      { colorName: "Jet Black", color: "#0B0B0B", basePrice: 2199, salePrice: 1869, images: [IMG.trousers, IMG.cargo], sizes: ["28", "30", "32", "34", "36"], stock: 16, isFreeDelivery: true },
      { colorName: "Olive", color: "#4B5320", basePrice: 2199, salePrice: 2199, images: [IMG.cargo], sizes: ["30", "32", "34"], stock: 11, isFreeDelivery: true },
    ],
  },
  {
    name: "CheatXCode Tapered Trackpant",
    slug: "cheatxcode-tapered-trackpant",
    description: "Four-way stretch tapered trackpants with zip pockets and drawcord waist.",
    categorySlug: "trackpants",
    brand: "CheatXCode",
    gender: "mens",
    type: "Bottomwear",
    style: "Tapered",
    isFeatured: true,
    tags: ["trackpant", "athleisure"],
    variants: [
      { colorName: "Charcoal", color: "#36454F", basePrice: 1799, salePrice: 1439, images: [IMG.trackpant], sizes: ["S", "M", "L", "XL"], stock: 26, isFreeDelivery: false },
      { colorName: "Navy", color: "#0A192F", basePrice: 1799, salePrice: 1799, images: [IMG.trackpant], sizes: ["M", "L", "XL"], stock: 15, isFreeDelivery: false },
    ],
  },
  {
    name: "CheatXCode Six Pocket Cargo",
    slug: "cheatxcode-six-pocket-cargo",
    description: "Structured cotton twill cargo trousers with six utility pockets.",
    categorySlug: "cargos",
    brand: "CheatXCode",
    gender: "unisex",
    type: "Bottomwear",
    style: "Straight Fit",
    isFeatured: false,
    tags: ["cargo", "utility"],
    variants: [
      { colorName: "Khaki", color: "#C3B091", basePrice: 1999, salePrice: 1699, images: [IMG.cargo], sizes: ["28", "30", "32", "34", "36"], stock: 12, isFreeDelivery: true },
    ],
  },
];

const coupons = [
  { code: "WELCOME10", description: "10% off your first order", type: "percent" as const, value: 10, minOrderAmount: 999, maxDiscountAmount: 300, usageLimit: 500, validUntil: new Date("2027-12-31T23:59:59Z") },
  { code: "FLAT200", description: "Flat ₹200 off above ₹1999", type: "flat" as const, value: 200, minOrderAmount: 1999, maxDiscountAmount: null, usageLimit: 200, validUntil: new Date("2027-06-30T23:59:59Z") },
];

async function seed(): Promise<void> {
  const { MONGODB_URI } = loadEnv();
  await connectMongo(MONGODB_URI);
  console.log("Connected to MongoDB");

  for (const category of categories) {
    await Category.updateOne({ slug: category.slug }, { $set: category }, { upsert: true });
  }
  console.log(`Seeded ${categories.length} categories`);

  for (const item of products) {
    const product = await Product.findOneAndUpdate(
      { slug: item.slug },
      {
        $set: {
          name: item.name,
          slug: item.slug,
          description: item.description,
          categorySlug: item.categorySlug,
          brand: item.brand,
          gender: item.gender,
          type: item.type,
          style: item.style,
          isFeatured: item.isFeatured,
          status: "published",
          tags: item.tags,
        },
      },
      { upsert: true, new: true },
    );

    for (const variant of item.variants) {
      const slug = variantSlug(item.slug, variant.colorName);
      const sku = variantSku(item.slug, variant.colorName);
      const discount = Math.round(((variant.basePrice - variant.salePrice) / variant.basePrice) * 100);
      await Variant.updateOne(
        { slug },
        {
          $set: {
            product: product._id,
            sku,
            slug,
            colorName: variant.colorName,
            color: variant.color,
            basePrice: variant.basePrice,
            salePrice: variant.salePrice,
            discount,
            images: variant.images,
            stock: variant.sizes.map((size) => ({ size, stock: variant.stock })),
            isFreeDelivery: variant.isFreeDelivery,
            isActive: true,
          },
        },
        { upsert: true },
      );
    }
  }
  console.log(`Seeded ${products.length} products`);

  for (const coupon of coupons) {
    await Coupon.updateOne(
      { code: coupon.code },
      { $set: { ...coupon, validFrom: new Date("2026-01-01T00:00:00Z"), isActive: true } },
      { upsert: true },
    );
  }
  console.log(`Seeded ${coupons.length} coupons`);
  await disconnectMongo();
}

seed().catch((error) => {
  console.error("Seed failed:", error);
  process.exit(1);
});
