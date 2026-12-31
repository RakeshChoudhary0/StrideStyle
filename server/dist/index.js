import { buildApp } from "./app.js";
import { loadEnv } from "./config/env.js";
import { connectMongo, disconnectMongo } from "./config/mongo.js";
const SHUTDOWN_SIGNALS = ["SIGINT", "SIGTERM"];
async function main() {
    const env = loadEnv();
    await connectMongo(env.MONGODB_URI);
    const app = await buildApp({ env });
    app.addHook("onClose", async () => {
        await disconnectMongo();
    });
    for (const signal of SHUTDOWN_SIGNALS) {
        process.once(signal, () => {
            app.log.info({ signal }, "shutdown signal received");
            void app
                .close()
                .then(() => process.exit(0))
                .catch((error) => {
                app.log.error({ err: error }, "failed to shut down cleanly");
                process.exit(1);
            });
        });
    }
    await app.listen({ port: env.PORT, host: env.HOST });
}
main().catch((error) => {
    console.error("Failed to start server:", error instanceof Error ? error.message : error);
    process.exit(1);
});
