import { idParamSchema } from "../../validators/common.js";
import { getCustomerOrder, listCustomerOrders } from "../../services/order.service.js";
export const storeOrderRoutes = async (app, options) => {
    app.get("/orders", { preHandler: app.requireCustomer }, async (request, reply) => {
        return reply.send(await listCustomerOrders(options.supabase, request.customer.id));
    });
    app.get("/orders/:id", { preHandler: app.requireCustomer }, async (request, reply) => {
        const { id } = idParamSchema.parse(request.params);
        return reply.send(await getCustomerOrder(options.supabase, request.customer.id, id));
    });
};
