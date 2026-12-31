import { ZodError } from "zod";
import { AppError } from "../lib/errors.js";
export function registerErrorHandler(app) {
    app.setNotFoundHandler((request, reply) => {
        reply.status(404).send({
            error: {
                code: "NOT_FOUND",
                message: `Route ${request.method} ${request.url} not found.`,
            },
        });
    });
    app.setErrorHandler((error, request, reply) => {
        if (error instanceof ZodError) {
            return reply.status(400).send({
                error: {
                    code: "VALIDATION_ERROR",
                    message: "Request validation failed.",
                    details: error.issues.map((issue) => ({
                        path: issue.path.join("."),
                        message: issue.message,
                    })),
                },
            });
        }
        if (error instanceof AppError) {
            return reply.status(error.status).send({
                error: {
                    code: error.code,
                    message: error.message,
                    ...(error.details !== undefined && { details: error.details }),
                },
            });
        }
        const statusCode = typeof error.statusCode === "number"
            ? error.statusCode
            : 500;
        if (statusCode === 401) {
            return reply.status(401).send({
                error: { code: "UNAUTHORIZED", message: "Authentication required." },
            });
        }
        if (statusCode < 500) {
            const message = error instanceof Error ? error.message : "Bad request.";
            return reply.status(statusCode).send({
                error: { code: "REQUEST_ERROR", message },
            });
        }
        request.log.error({ err: error }, "Unhandled request error");
        return reply.status(500).send({
            error: { code: "INTERNAL_ERROR", message: "Something went wrong. Please try again." },
        });
    });
}
