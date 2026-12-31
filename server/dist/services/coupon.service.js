import { Coupon } from "../models/mongo/Coupon.js";
import { conflict, notFound } from "../lib/errors.js";
import { serializeCoupon } from "./serializers.js";
export async function listCoupons() {
    const docs = await Coupon.find().sort({ createdAt: -1 }).lean();
    return docs.map(serializeCoupon);
}
export async function createCoupon(input) {
    const existing = await Coupon.findOne({ code: input.code }).lean();
    if (existing)
        throw conflict(`Coupon code "${input.code}" already exists.`);
    const doc = await Coupon.create(input);
    return serializeCoupon(doc);
}
export async function updateCoupon(id, input) {
    if (input.code) {
        const clash = await Coupon.findOne({ code: input.code, _id: { $ne: id } }).lean();
        if (clash)
            throw conflict(`Coupon code "${input.code}" already exists.`);
    }
    const doc = await Coupon.findByIdAndUpdate(id, { $set: input }, { new: true }).lean();
    if (!doc)
        throw notFound("Coupon");
    return serializeCoupon(doc);
}
export async function deleteCoupon(id) {
    const doc = await Coupon.findByIdAndDelete(id).lean();
    if (!doc)
        throw notFound("Coupon");
}
export async function findCouponByCode(code) {
    const doc = await Coupon.findOne({ code: code.trim().toUpperCase() }).lean();
    return doc ?? null;
}
export async function incrementCouponUsage(code) {
    await Coupon.updateOne({ code: code.trim().toUpperCase() }, { $inc: { usageCount: 1 } });
}
export async function decrementCouponUsage(code) {
    await Coupon.updateOne({ code: code.trim().toUpperCase(), usageCount: { $gt: 0 } }, { $inc: { usageCount: -1 } });
}
