/**
 * Drizzle schema entry point. One file per domain; drizzle-kit reads this
 * folder directly (see drizzle.config.ts), so every table must be re-exported
 * here for migrations to include it.
 */
export * from './enums.js';
export * from './columns.js';
export * from './auth.js';
export * from './catalog.js';
export * from './inventory.js';
export * from './customers.js';
export * from './orders.js';
export * from './marketing.js';
export * from './settings.js';
export * from './notifications.js';
export * from './audit.js';
