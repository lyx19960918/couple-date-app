import { sql } from "drizzle-orm";
import { index, integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const datePlans = sqliteTable(
  "date_plans",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    coupleCode: text("couple_code").notNull(),
    actor: text("actor").notNull(),
    actorName: text("actor_name").notNull(),
    dateLabel: text("date_label").notNull(),
    timeSlot: text("time_slot").notNull(),
    location: text("location").notNull(),
    food: text("food").notNull(),
    foodIcon: text("food_icon").notNull(),
    activityTiming: text("activity_timing").notNull(),
    activity: text("activity").notNull(),
    activityIcon: text("activity_icon").notNull(),
    note: text("note").notNull().default(""),
    createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
  },
  (table) => [index("plans_couple_created_idx").on(table.coupleCode, table.createdAt)]
);

export const activityEvents = sqliteTable(
  "activity_events",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    coupleCode: text("couple_code").notNull(),
    actor: text("actor").notNull(),
    actorName: text("actor_name").notNull(),
    action: text("action").notNull(),
    detail: text("detail").notNull(),
    icon: text("icon").notNull(),
    createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
  },
  (table) => [index("events_couple_created_idx").on(table.coupleCode, table.createdAt)]
);
