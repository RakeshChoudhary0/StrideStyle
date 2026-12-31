import mongoose from "mongoose";
let connected = false;
/** Connects Mongoose once. Safe to call from every entry point. */
export async function connectMongo(uri) {
    if (connected && mongoose.connection.readyState === 1)
        return mongoose;
    await mongoose.connect(uri, {
        serverSelectionTimeoutMS: 10_000,
        maxPoolSize: 10,
    });
    connected = true;
    return mongoose;
}
export async function disconnectMongo() {
    if (mongoose.connection.readyState !== 0) {
        await mongoose.disconnect();
    }
    connected = false;
}
export function mongoStatus() {
    const state = mongoose.connection.readyState;
    if (state === 1)
        return "connected";
    if (state === 2)
        return "connecting";
    return "disconnected";
}
