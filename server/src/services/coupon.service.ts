import { Coupon } from "../models/mongo/Coupon.js";
import { conflict, notFound } from "../lib/errors.js";
import type { CouponCreateInput, CouponUpdateInput } from "../validators/coupon.js";
import { serializeCoupon, type CouponDTO } from "./serializers.js";

export async function listCoupons(): Promise<CouponDTO[]> {
  const docs = await Coupon.find().sort({ createdAt: -1 }).lean();
  return docs.map(serializeCoupon);
}

export async function createCoupon(input: CouponCreateInput): Promise<CouponDTO> {
  const existing = await Coupon.findOne({ code: input.code }).lean();
  if (existing) throw conflict(`Coupon code "${input.code}" already exists.`);
  const doc = await Coupon.create(input);
  return serializeCoupon(doc);
}

export async function updateCoupon(id: string, input: CouponUpdateInput): Promise<CouponDTO> {
  if (input.code) {
    const clash = await Coupon.findOne({ code: input.code, _id: { $ne: id } }).lean();
    if (clash) throw conflict(`Coupon code "${input.code}" already exists.`);
  }
  const doc = await Coupon.findByIdAndUpdate(id, { $set: input }, { new: true }).lean();
  if (!doc) throw notFound("Coupon");
  return serializeCoupon(doc);
}

export async function deleteCoupon(id: string): Promise<void> {
  const doc = await Coupon.findByIdAndDelete(id).lean();
  if (!doc) throw notFound("Coupon");
}

export async function findCouponByCode(code: string): Promise<Record<string, any> | null> {
  const doc = await Coupon.findOne({ code: code.trim().toUpperCase() }).lean();
  return (doc as Record<string, any> | null) ?? null;
}

export async function incrementCouponUsage(code: string): Promise<void> {
  await Coupon.updateOne({ code: code.trim().toUpperCase() }, { $inc: { usageCount: 1 } });
}

export async function decrementCouponUsage(code: string): Promise<void> {
  await Coupon.updateOne(
    { code: code.trim().toUpperCase(), usageCount: { $gt: 0 } },
    { $inc: { usageCount: -1 } },
  );
}
