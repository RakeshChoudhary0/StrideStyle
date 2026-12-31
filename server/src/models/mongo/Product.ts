import mongoose, {
  type InferSchemaType,
  type HydratedDocument,
} from "mongoose";

const { Schema, model, models } = mongoose;

import { APPAREL_TYPES, BRANDS, GENDERS, PRODUCT_STATUSES } from "./brand.js";

/**
 * Product is the parent style (one design, many color variants).
 * Variant documents hold the color, price, images and per-size stock.
 */
const productSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    slug: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    description: { type: String, default: "" },
    categorySlug: {
      type: String,
      required: true,
      lowercase: true,
      index: true,
    },
    brand: { type: String, enum: BRANDS, required: true, index: true },
    gender: { type: String, enum: GENDERS, default: "unisex" },
    type: { type: String, enum: APPAREL_TYPES, default: "Topwear" },
    style: { type: String, default: "" },
    tags: [{ type: String, lowercase: true }],
    isFeatured: { type: Boolean, default: false },
    status: {
      type: String,
      enum: PRODUCT_STATUSES,
      default: "published",
      index: true,
    },
  },
  { timestamps: true },
);

export type ProductDoc = HydratedDocument<
  InferSchemaType<typeof productSchema>
>;
export const Product = models.Product ?? model("Product", productSchema);
