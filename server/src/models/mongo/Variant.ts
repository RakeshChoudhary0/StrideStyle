import mongoose, {
  type InferSchemaType,
  type HydratedDocument,
} from "mongoose";

const { Schema, model, models } = mongoose;

const stockSchema = new Schema(
  {
    size: { type: String, required: true },
    stock: { type: Number, required: true, min: 0, default: 0 },
  },
  { _id: false },
);

const variantSchema = new Schema(
  {
    product: {
      type: Schema.Types.ObjectId,
      ref: "Product",
      required: true,
      index: true,
    },
    sku: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
      index: true,
    },
    slug: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    colorName: { type: String, required: true, trim: true },
    color: { type: String, required: true, match: /^#[0-9A-Fa-f]{6}$/ },
    basePrice: { type: Number, required: true, min: 0 },
    salePrice: { type: Number, required: true, min: 0 },
    discount: { type: Number, default: 0, min: 0, max: 100 },
    images: [{ type: String }],
    stock: { type: [stockSchema], default: [] },
    isFreeDelivery: { type: Boolean, default: false },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true },
);

export type VariantDoc = HydratedDocument<
  InferSchemaType<typeof variantSchema>
>;
export const Variant = models.Variant ?? model("Variant", variantSchema);
