import { addDays, format, startOfDay, subDays, subMonths } from "date-fns";
import { Product } from "../models/mongo/Product.js";
import { Variant } from "../models/mongo/Variant.js";
import { listAllOrderItems, listOrders, listProfiles, } from "../db/supabase/index.js";
import { listOrderSummaries } from "./order.service.js";
const STATUS_META = [
    { status: "placed", label: "Placed", color: "#4F46E5" },
    { status: "packed", label: "Packed", color: "#0284C7" },
    { status: "shipped", label: "Shipped", color: "#D97706" },
    { status: "delivered", label: "Delivered", color: "#16A34A" },
    { status: "cancelled", label: "Cancelled", color: "#DC2626" },
    { status: "returned", label: "Returned", color: "#71717A" },
];
function rangeBounds(range, now = new Date()) {
    if (range === "today") {
        const start = startOfDay(now);
        return { start, prevStart: subDays(start, 1) };
    }
    if (range === "7d") {
        const start = subDays(now, 7);
        return { start, prevStart: subDays(start, 7) };
    }
    if (range === "30d") {
        const start = subDays(now, 30);
        return { start, prevStart: subDays(start, 30) };
    }
    const start = subMonths(now, 12);
    return { start, prevStart: subMonths(start, 12) };
}
function pctChange(current, previous) {
    if (previous <= 0)
        return current > 0 ? 100 : 0;
    return Number((((current - previous) / previous) * 100).toFixed(1));
}
async function catalogMaps() {
    const [products, variants] = await Promise.all([
        Product.find().lean(),
        Variant.find().lean(),
    ]);
    return {
        products,
        variants,
        productMap: new Map(products.map((product) => [String(product._id), product])),
    };
}
async function lowStockAlerts(supabase, threshold) {
    const { products, variants } = await catalogMaps();
    const productMap = new Map(products.map((product) => [String(product._id), product]));
    const alerts = [];
    for (const variant of variants) {
        const product = productMap.get(String(variant.product));
        if (!product || product.status !== "published")
            continue;
        for (const entry of variant.stock ?? []) {
            if (entry.stock <= threshold) {
                alerts.push({
                    variantId: String(variant._id),
                    parentId: String(product._id),
                    productName: product.name,
                    colorName: variant.colorName,
                    size: entry.size,
                    stock: entry.stock,
                    image: (variant.images ?? [])[0] ?? "",
                });
            }
        }
    }
    alerts.sort((a, b) => a.stock - b.stock);
    return alerts;
}
export async function getDashboardStats(supabase, range, lowStockThreshold, now = new Date()) {
    const { start, prevStart } = rangeBounds(range, now);
    const [orders, items, profiles, alerts, listResult] = await Promise.all([
        listOrders(supabase),
        listAllOrderItems(supabase),
        listProfiles(supabase),
        lowStockAlerts(supabase, lowStockThreshold),
        listOrderSummaries(supabase),
    ]);
    const { productMap } = await catalogMaps();
    const currentOrders = orders.filter((order) => new Date(order.createdAt) >= start && order.orderStatus !== "cancelled");
    const prevOrders = orders.filter((order) => {
        const created = new Date(order.createdAt);
        return created >= prevStart && created < start && order.orderStatus !== "cancelled";
    });
    const revenue = currentOrders.reduce((sum, order) => sum + order.totalAmount, 0);
    const prevRevenue = prevOrders.reduce((sum, order) => sum + order.totalAmount, 0);
    const newCustomers = profiles.filter((profile) => new Date(profile.createdAt) >= start).length;
    const prevNewCustomers = profiles.filter((profile) => {
        const created = new Date(profile.createdAt);
        return created >= prevStart && created < start;
    }).length;
    const buildBuckets = () => {
        if (range === "7d") {
            return Array.from({ length: 7 }, (_, i) => {
                const day = startOfDay(subDays(now, 6 - i));
                return { label: format(day, "dd MMM"), start: day, end: addDays(day, 1) };
            });
        }
        if (range === "30d") {
            return Array.from({ length: 10 }, (_, i) => {
                const end = subDays(now, (9 - i) * 3);
                const bucketStart = subDays(end, 3);
                return { label: format(end, "dd MMM"), start: bucketStart, end };
            });
        }
        if (range === "12m") {
            return Array.from({ length: 12 }, (_, i) => {
                const bucketStart = startOfDay(subMonths(now, 11 - i));
                const end = startOfDay(subMonths(now, 10 - i));
                return { label: format(bucketStart, "MMM yy"), start: bucketStart, end };
            });
        }
        const todayStart = startOfDay(now);
        return Array.from({ length: 6 }, (_, i) => {
            const bucketStart = new Date(todayStart.getTime() + i * 4 * 3600_000);
            return { label: format(bucketStart, "HH:mm"), start: bucketStart, end: new Date(bucketStart.getTime() + 4 * 3600_000) };
        });
    };
    const buckets = buildBuckets();
    const salesOverview = buckets.map((bucket) => {
        const slice = currentOrders.filter((order) => {
            const created = new Date(order.createdAt);
            return created >= bucket.start && created < bucket.end;
        });
        return {
            label: bucket.label,
            revenue: slice.reduce((sum, order) => sum + order.totalAmount, 0),
            orders: slice.length,
        };
    });
    const allInRange = orders.filter((order) => new Date(order.createdAt) >= start);
    const ordersByStatus = STATUS_META.map((meta) => ({
        ...meta,
        count: allInRange.filter((order) => order.orderStatus === meta.status).length,
    }));
    const currentIds = new Set(currentOrders.map((order) => order.id));
    const catRevenue = new Map();
    const productRevenue = new Map();
    for (const item of items) {
        if (!currentIds.has(item.orderId))
            continue;
        const product = productMap.get(item.productId);
        const categorySlug = product?.categorySlug ?? "other";
        const lineTotal = item.price * item.quantity;
        catRevenue.set(categorySlug, (catRevenue.get(categorySlug) ?? 0) + lineTotal);
        const prev = productRevenue.get(item.productId) ?? { units: 0, revenue: 0 };
        productRevenue.set(item.productId, {
            units: prev.units + item.quantity,
            revenue: prev.revenue + lineTotal,
        });
    }
    const revenueByCategory = Array.from(catRevenue.entries())
        .map(([slug, rev]) => ({ category: slug, revenue: rev }))
        .sort((a, b) => b.revenue - a.revenue)
        .slice(0, 6);
    const variants = (await Variant.find().lean());
    const topSellingProducts = Array.from(productRevenue.entries())
        .map(([productId, stat]) => {
        const product = productMap.get(productId);
        const firstVariant = variants.find((variant) => String(variant.product) === productId);
        return {
            parentId: productId,
            name: product?.name ?? "Product",
            categorySlug: product?.categorySlug ?? "apparel",
            image: (firstVariant?.images ?? [])[0] ?? "",
            unitsSold: stat.units,
            revenue: stat.revenue,
        };
    })
        .sort((a, b) => b.revenue - a.revenue)
        .slice(0, 5);
    return {
        kpis: {
            revenue: {
                value: revenue,
                change: pctChange(revenue, prevRevenue),
                sparkline: salesOverview.map((entry) => entry.revenue),
            },
            orders: {
                value: currentOrders.length,
                change: pctChange(currentOrders.length, prevOrders.length),
                sparkline: salesOverview.map((entry) => entry.orders),
            },
            newCustomers: {
                value: newCustomers,
                change: pctChange(newCustomers, prevNewCustomers),
                sparkline: salesOverview.map(() => newCustomers),
            },
            lowStock: {
                value: alerts.length,
                change: 0,
                sparkline: salesOverview.map(() => alerts.length),
            },
        },
        salesOverview,
        ordersByStatus,
        revenueByCategory,
        recentOrders: listResult.orders.slice(0, 8),
        lowStockAlerts: alerts.slice(0, 6),
        topSellingProducts,
        pendingOrdersCount: orders.filter((order) => order.orderStatus === "placed").length,
    };
}
export async function getReports(supabase, range, comparePrevious, now = new Date()) {
    const { start, prevStart } = rangeBounds(range, now);
    const [orders, items, profiles] = await Promise.all([
        listOrders(supabase),
        listAllOrderItems(supabase),
        listProfiles(supabase),
    ]);
    const { productMap } = await catalogMaps();
    const currentOrders = orders.filter((order) => new Date(order.createdAt) >= start && order.orderStatus !== "cancelled");
    const prevOrders = orders.filter((order) => {
        const created = new Date(order.createdAt);
        return created >= prevStart && created < start && order.orderStatus !== "cancelled";
    });
    const revenue = currentOrders.reduce((sum, order) => sum + order.totalAmount, 0);
    const prevRevenue = prevOrders.reduce((sum, order) => sum + order.totalAmount, 0);
    const aov = currentOrders.length ? Math.round(revenue / currentOrders.length) : 0;
    const prevAov = prevOrders.length ? Math.round(prevRevenue / prevOrders.length) : 0;
    const newCustomers = profiles.filter((profile) => new Date(profile.createdAt) >= start).length;
    const prevNewCustomers = profiles.filter((profile) => {
        const created = new Date(profile.createdAt);
        return created >= prevStart && created < start;
    }).length;
    const bucketCount = range === "today" ? 6 : range === "7d" ? 7 : range === "30d" ? 10 : 12;
    const timeSeries = Array.from({ length: bucketCount }, (_, index) => {
        let bucketStart;
        let bucketEnd;
        let label;
        const offset = bucketCount - 1 - index;
        if (range === "12m") {
            bucketStart = startOfDay(subMonths(now, offset));
            bucketEnd = startOfDay(subMonths(now, offset - 1));
            label = format(bucketStart, "MMM yy");
        }
        else if (range === "30d") {
            bucketEnd = subDays(now, offset * 3);
            bucketStart = subDays(bucketEnd, 3);
            label = format(bucketEnd, "dd MMM");
        }
        else if (range === "7d") {
            bucketStart = startOfDay(subDays(now, offset));
            bucketEnd = addDays(bucketStart, 1);
            label = format(bucketStart, "dd MMM");
        }
        else {
            const dayStart = startOfDay(now);
            bucketStart = new Date(dayStart.getTime() + offset * 4 * 3600_000);
            bucketEnd = new Date(bucketStart.getTime() + 4 * 3600_000);
            label = format(bucketStart, "HH:mm");
        }
        const slice = currentOrders.filter((order) => {
            const created = new Date(order.createdAt);
            return created >= bucketStart && created < bucketEnd;
        });
        const prevSlice = prevOrders.filter((order) => {
            const created = new Date(order.createdAt);
            return created >= bucketStart && created < bucketEnd;
        });
        const customers = profiles.filter((profile) => {
            const created = new Date(profile.createdAt);
            return created >= bucketStart && created < bucketEnd;
        }).length;
        const rev = slice.reduce((sum, order) => sum + order.totalAmount, 0);
        return {
            label,
            revenue: rev,
            prevRevenue: comparePrevious ? prevSlice.reduce((sum, order) => sum + order.totalAmount, 0) : 0,
            orders: slice.length,
            prevOrders: comparePrevious ? prevSlice.length : 0,
            customers,
        };
    });
    const currentIds = new Set(currentOrders.map((order) => order.id));
    const categoryMap = new Map();
    const productMapStats = new Map();
    for (const item of items) {
        if (!currentIds.has(item.orderId))
            continue;
        const product = productMap.get(item.productId);
        const slug = product?.categorySlug ?? "other";
        const amount = item.price * item.quantity;
        const cat = categoryMap.get(slug) ?? { revenue: 0, units: 0 };
        categoryMap.set(slug, { revenue: cat.revenue + amount, units: cat.units + item.quantity });
        const prod = productMapStats.get(item.productId) ?? { revenue: 0, units: 0 };
        productMapStats.set(item.productId, { revenue: prod.revenue + amount, units: prod.units + item.quantity });
    }
    const methodLabels = {
        cod: "Cash on Delivery",
        upi: "UPI",
        card: "Card",
        netbanking: "NetBanking",
        razorpay: "Razorpay",
        stripe: "Stripe",
    };
    const salesByPaymentMethod = Object.entries(methodLabels).map(([method, label]) => {
        const matching = currentOrders.filter((order) => order.paymentMethod === method);
        return {
            method: label,
            amount: matching.reduce((sum, order) => sum + order.totalAmount, 0),
            count: matching.length,
        };
    });
    const allInRange = orders.filter((order) => new Date(order.createdAt) >= start);
    const orderStatusDistribution = STATUS_META.map((meta) => ({
        status: meta.label,
        count: allInRange.filter((order) => order.orderStatus === meta.status).length,
        color: meta.color,
    }));
    const profileMap = new Map(profiles.map((profile) => [profile.id, profile]));
    const customerSpend = new Map();
    for (const order of currentOrders) {
        if (!order.userId)
            continue;
        const prev = customerSpend.get(order.userId) ?? { orders: 0, totalSpent: 0 };
        customerSpend.set(order.userId, { orders: prev.orders + 1, totalSpent: prev.totalSpent + order.totalAmount });
    }
    return {
        kpis: { revenue, prevRevenue, orders: currentOrders.length, prevOrders: prevOrders.length, aov, prevAov, newCustomers, prevNewCustomers },
        timeSeries,
        salesByCategory: Array.from(categoryMap.entries())
            .map(([slug, value]) => ({ name: slug, revenue: value.revenue, units: value.units }))
            .sort((a, b) => b.revenue - a.revenue),
        salesByPaymentMethod,
        orderStatusDistribution,
        topProducts: Array.from(productMapStats.entries())
            .map(([id, value]) => {
            const product = productMap.get(id);
            return {
                id,
                name: product?.name ?? "Product",
                category: product?.categorySlug ?? "Apparel",
                units: value.units,
                revenue: value.revenue,
            };
        })
            .sort((a, b) => b.revenue - a.revenue)
            .slice(0, 8),
        topCustomers: Array.from(customerSpend.entries())
            .map(([id, value]) => {
            const profile = profileMap.get(id);
            return {
                id,
                name: profile?.name ?? "Customer",
                city: profile?.phone ? "India" : "India",
                orders: value.orders,
                totalSpent: value.totalSpent,
            };
        })
            .sort((a, b) => b.totalSpent - a.totalSpent)
            .slice(0, 8),
    };
}
