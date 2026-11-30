import { and, eq, isNull, lt } from "drizzle-orm";
import { db } from "../index";
import {
 marketNotifications,
 notificationDeliveries,
 rootBotDiagnostics,
 type InsertNotificationDelivery,
 type MarketNotification,
 type NotificationDelivery,
} from "../schema";

export type {
 MarketNotification,
 InsertNotificationDelivery,
 NotificationDelivery,
};

export type NotificationDeliveryDatabase = typeof db;

// One vocabulary home for every Destination; re-exported for existing callers.
export { DISCORD_DESTINATION } from "../../lib/market-vocabulary";

/**
 * Returns market notifications that have not yet been delivered to the given
 * destination. Rows already tracked in `notification_deliveries` for the
 * destination are excluded via LEFT JOIN using the `(destination, notification_id)` index.
 */
export async function getUndeliveredNotifications(
 destination: string,
 database: NotificationDeliveryDatabase = db
): Promise<MarketNotification[]> {
 const rows = await database
  .select({ notification: marketNotifications })
  .from(marketNotifications)
  .leftJoin(
   notificationDeliveries,
   and(
    eq(notificationDeliveries.notificationId, marketNotifications.id),
    eq(notificationDeliveries.destination, destination)
   )
  )
  .where(isNull(notificationDeliveries.notificationId))
  .orderBy(marketNotifications.createdAt);

 return rows.map((r) => r.notification);
}

/**
 * Prunes historical market notifications (cascading to notification_deliveries)
 * and diagnostic beacons older than `olderThanDate` to keep polling scans small.
 */
export async function pruneOldNotifications(
 olderThanDate: Date,
 database: NotificationDeliveryDatabase = db
): Promise<void> {
 await database
  .delete(marketNotifications)
  .where(lt(marketNotifications.createdAt, olderThanDate));
 await database
  .delete(rootBotDiagnostics)
  .where(lt(rootBotDiagnostics.createdAt, olderThanDate));
}

/**
 * Records that the given notifications were delivered to the destination.
 * The (notification_id, destination) primary key makes this idempotent:
 * re-marking already-delivered rows is a no-op.
 */
export async function markNotificationsDelivered(
 notificationIds: string[],
 destination: string,
 messageId: string | null,
 deliveredAt = new Date(),
 database: NotificationDeliveryDatabase = db
): Promise<void> {
 if (notificationIds.length === 0) {
  return;
 }

 const rows: InsertNotificationDelivery[] = notificationIds.map(
  (notificationId) => ({
   notificationId,
   destination,
   messageId,
   deliveredAt,
  })
 );

 await database.insert(notificationDeliveries).values(rows).onConflictDoNothing();
}
