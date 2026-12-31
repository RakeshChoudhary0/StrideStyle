import rateLimit from "@fastify/rate-limit";
export async function registerRateLimit(app, env) {
    await app.register(rateLimit, {
        global: true,
        max: env.RATE_LIMIT_MAX,
        timeWindow: env.RATE_LIMIT_WINDOW,
        allowList: [],
        errorResponseBuilder: () => ({
            statusCode: 429,
            error: {
                code: "RATE_LIMITED",
                message: "Too many requests. Please slow down and try again shortly.",
            },
        }),
    });
}
