import { index, pgTable, primaryKey, text, timestamp } from 'drizzle-orm/pg-core';
import { admins } from './auth.js';
import { createdAt } from './columns.js';
import { notificationTypeEnum } from './enums.js';

/** Dashboard notifications. Read state is per admin, hence notification_reads. */
export const notifications = pgTable(
  'notifications',
  {
    id: text('id').primaryKey(),
    type: notificationTypeEnum('type').notNull(),
    title: text('title').notNull(),
    description: text('description').notNull().default(''),
    href: text('href').notNull().default(''),
    createdAt: createdAt(),
  },
  (table) => [index('notifications_created_at_idx').on(table.createdAt.desc())],
);

/** One row per (admin, notification) pair; the pair is the primary key. */
export const notificationReads = pgTable(
  'notification_reads',
  {
    adminId: text('admin_id')
      .notNull()
      .references(() => admins.id, { onDelete: 'cascade' }),
    notificationId: text('notification_id')
      .notNull()
      .references(() => notifications.id, { onDelete: 'cascade' }),
    readAt: timestamp('read_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    primaryKey({
      name: 'notification_reads_pk',
      columns: [table.adminId, table.notificationId],
    }),
    index('notification_reads_notification_id_idx').on(table.notificationId),
  ],
);
