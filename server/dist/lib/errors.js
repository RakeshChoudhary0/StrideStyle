export class AppError extends Error {
    status;
    code;
    details;
    constructor(status, code, message, details) {
        super(message);
        this.name = "AppError";
        this.status = status;
        this.code = code;
        this.details = details;
    }
}
export function notFound(entity) {
    return new AppError(404, "NOT_FOUND", `${entity} not found.`);
}
export function badRequest(message, details) {
    return new AppError(400, "BAD_REQUEST", message, details);
}
export function conflict(message) {
    return new AppError(409, "CONFLICT", message);
}
