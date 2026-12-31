import mongoose, {
  type InferSchemaType,
  type HydratedDocument,
} from "mongoose";

const { Schema, model, models } = mongoose;
import { BRANDS, CATEGORY_STATUSES } from "./brand.js";

const categorySchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
    description: { type: String, default: "" },
    image: { type: String, default: "" },
    brand: { type: String, enum: [...BRANDS, null], default: null },
    status: { type: String, enum: CATEGORY_STATUSES, default: "active" },
    sortOrder: { type: Number, default: 0 },
  },
  { timestamps: true },
);

export type CategoryDoc = HydratedDocument<InferSchemaType<typeof categorySchema>>;
export const Category =
  models.Category ?? model("Category", categorySchema);
