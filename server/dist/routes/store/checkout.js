import { AppError } from "../../lib/errors.js";
import { getProfile } from "../../db/supabase/index.js";
import { checkoutSchema } from "../../validators/checkout.js";
import { razorpayVerifySchema } from "../../validators/checkout.js";
import { placeOrder, verifyRazorpayPayment } from "../../services/checkout.service.js";
export const storeCheckoutRoutes = async (app, options) => {
    // Checkout requires a signed-in customer with a verified email address.
    async function requireVerifiedCustomer(request) {
        await app.requireCustomer(request);
        const profile = await getProfile(options.supabase, request.customer.id);
        if (!profile) {
            throw new AppError(403, "EMAIL_NOT_VERIFIED", "Verify your email address to place an order.");
        }
        if (!profile.isVerified) {
            throw new AppError(403, "EMAIL_NOT_VERIFIED", "Verify your email address to place an order.");
        }
    }
    app.post("/checkout", { preHandler: requireVerifiedCustomer }, async (request, reply) => {
        const body = checkoutSchema.parse(request.body);
        const result = await placeOrder(options.env, options.supabase, body, request.customer.id);
        return reply.status(201).send(result);
    });
    app.post("/checkout/verify", { preHandler: app.requireCustomer }, async (request, reply) => {
        const body = razorpayVerifySchema.parse(request.body);
        return reply.send(await verifyRazorpayPayment(options.env, options.supabase, body, request.customer.id));
    });
};
