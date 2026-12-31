import { Product } from "../models/mongo/Product.js";
import { Variant } from "../models/mongo/Variant.js";
import { listAddresses, listAllOrderItems, listFavorites, listOrders, listProfiles, getProfile, } from "../db/supabase/index.js";
import { notFound } from "../lib/errors.js";
import { serializeProductGroup, serializeVariant } from "./serializers.js";
export async function listCustomers(supabase, filters = {}) {
    const [profiles, orders, items] = await Promise.all([
        listProfiles(supabase),
        listOrders(supabase),
        listAllOrderItems(supabase),
    ]);
    const orderItemCount = new Map();
    for (const item of items)
        orderItemCount.set(item.orderId, (orderItemCount.get(item.orderId) ?? 0) + 1);
    const addressesByUser = new Map();
    for (const profile of profiles) {
        const addresses = await listAddresses(supabase, profile.id);
        const primary = addresses[0];
        if (primary)
            addressesByUser.set(profile.id, primary.city);
    }
    const summaries = profiles.map((profile) => {
        const userOrders = orders.filter((order) => order.userId === profile.id);
        const validOrders = userOrders.filter((order) => order.orderStatus !== "cancelled");
        const totalSpent = validOrders.reduce((sum, order) => sum + order.totalAmount, 0);
        const lastOrderDate = userOrders.length
            ? userOrders.reduce((latest, order) => (order.createdAt > latest ? order.createdAt : latest), userOrders[0].createdAt)
            : null;
        return {
            ...profile,
            totalOrders: userOrders.length,
            totalSpent,
            lastOrderDate,
            city: addressesByUser.get(profile.id) ?? "India",
        };
    });
    return summaries.filter((customer) => {
        if (filters.verified === "verified" && !customer.isVerified)
            return false;
        if (filters.verified === "unverified" && customer.isVerified)
            return false;
        if (filters.spendRange === "under_5k" && customer.totalSpent >= 5000)
            return false;
        if (filters.spendRange === "5k_15k" && (customer.totalSpent < 5000 || customer.totalSpent > 15000))
            return false;
        if (filters.spendRange === "above_15k" && customer.totalSpent <= 15000)
            return false;
        if (filters.search) {
            const term = filters.search.toLowerCase();
            const haystack = `${customer.name} ${customer.email} ${customer.phone} ${customer.city}`.toLowerCase();
            if (!haystack.includes(term))
                return false;
        }
        return true;
    });
}
export async function getCustomerDetail(supabase, id) {
    const customer = await getProfile(supabase, id);
    if (!customer)
        throw notFound("Customer");
    const [addresses, orders, items, favorites] = await Promise.all([
        listAddresses(supabase, id),
        listOrders(supabase),
        listAllOrderItems(supabase),
        listFavorites(supabase, id),
    ]);
    const userOrders = orders.filter((order) => order.userId === id);
    const itemCount = new Map();
    for (const item of items)
        itemCount.set(item.orderId, (itemCount.get(item.orderId) ?? 0) + 1);
    const orderSummaries = userOrders.map((order) => ({
        ...order,
        customerName: customer.name,
        customerPhone: customer.phone,
        customerEmail: customer.email,
        itemsCount: itemCount.get(order.id) ?? 0,
    }));
    const validOrders = orderSummaries.filter((order) => order.orderStatus !== "cancelled");
    const lifetimeValue = validOrders.reduce((sum, order) => sum + order.totalAmount, 0);
    const avgOrderValue = validOrders.length ? Math.round(lifetimeValue / validOrders.length) : 0;
    const products = (await Product.find().lean());
    const variants = (await Variant.find().lean());
    const productMap = new Map(products.map((product) => [String(product._id), product]));
    const favoriteItems = [];
    for (const favorite of favorites) {
        const product = productMap.get(favorite.productId);
        if (!product)
            continue;
        const productVariants = variants.filter((variant) => String(variant.product) === favorite.productId);
        if (productVariants.length === 0)
            continue;
        favoriteItems.push({
            favorite,
            parent: serializeProductGroup(product, productVariants),
            variant: serializeVariant(productVariants[0], product),
        });
    }
    return {
        customer,
        addresses,
        orders: orderSummaries,
        favorites: favoriteItems,
        stats: { totalOrders: orderSummaries.length, lifetimeValue, avgOrderValue },
    };
}
