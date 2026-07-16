import { sql } from "drizzle-orm";
import { index, integer, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";

export const user = sqliteTable("user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: integer("email_verified", { mode: "boolean" }).notNull().default(false),
  image: text("image"),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
  updatedAt: integer("updated_at", { mode: "timestamp" }).notNull(),
});

export const session = sqliteTable(
  "session",
  {
    id: text("id").primaryKey(),
    expiresAt: integer("expires_at", { mode: "timestamp" }).notNull(),
    token: text("token").notNull().unique(),
    createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
    updatedAt: integer("updated_at", { mode: "timestamp" }).notNull(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  },
  (table) => [index("session_user_id_idx").on(table.userId)]
);

export const account = sqliteTable(
  "account",
  {
    id: text("id").primaryKey(),
    accountId: text("account_id").notNull(),
    providerId: text("provider_id").notNull(),
    userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
    accessToken: text("access_token"),
    refreshToken: text("refresh_token"),
    idToken: text("id_token"),
    accessTokenExpiresAt: integer("access_token_expires_at", { mode: "timestamp" }),
    refreshTokenExpiresAt: integer("refresh_token_expires_at", { mode: "timestamp" }),
    scope: text("scope"),
    password: text("password"),
    createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
    updatedAt: integer("updated_at", { mode: "timestamp" }).notNull(),
  },
  (table) => [index("account_user_id_idx").on(table.userId)]
);

export const verification = sqliteTable(
  "verification",
  {
    id: text("id").primaryKey(),
    identifier: text("identifier").notNull(),
    value: text("value").notNull(),
    expiresAt: integer("expires_at", { mode: "timestamp" }).notNull(),
    createdAt: integer("created_at", { mode: "timestamp" }),
    updatedAt: integer("updated_at", { mode: "timestamp" }),
  },
  (table) => [index("verification_identifier_idx").on(table.identifier)]
);

export const couples = sqliteTable(
  "couples",
  {
    id: text("id").primaryKey(),
    inviteCode: text("invite_code").notNull(),
    inviteActive: integer("invite_active", { mode: "boolean" }).notNull().default(true),
    createdBy: text("created_by").notNull().references(() => user.id, { onDelete: "cascade" }),
    createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
  },
  (table) => [uniqueIndex("couples_invite_code_idx").on(table.inviteCode)]
);

export const coupleMembers = sqliteTable(
  "couple_members",
  {
    id: text("id").primaryKey(),
    coupleId: text("couple_id").notNull().references(() => couples.id, { onDelete: "cascade" }),
    userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
    role: text("role").notNull(),
    joinedAt: text("joined_at").notNull().default(sql`CURRENT_TIMESTAMP`),
  },
  (table) => [
    uniqueIndex("couple_members_user_idx").on(table.userId),
    uniqueIndex("couple_members_role_idx").on(table.coupleId, table.role),
    index("couple_members_couple_idx").on(table.coupleId),
  ]
);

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
    coupleId: text("couple_id").references(() => couples.id, { onDelete: "cascade" }),
    creatorUserId: text("creator_user_id").references(() => user.id, { onDelete: "set null" }),
    scheduledAt: text("scheduled_at"),
    timezone: text("timezone").notNull().default("Asia/Shanghai"),
    status: text("status").notNull().default("proposed"),
    respondedBy: text("responded_by").references(() => user.id, { onDelete: "set null" }),
    respondedAt: text("responded_at"),
    updatedAt: text("updated_at").notNull().default(sql`CURRENT_TIMESTAMP`),
  },
  (table) => [
    index("plans_couple_created_idx").on(table.coupleCode, table.createdAt),
    index("plans_space_created_idx").on(table.coupleId, table.createdAt),
    index("plans_space_schedule_idx").on(table.coupleId, table.scheduledAt),
  ]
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
    coupleId: text("couple_id").references(() => couples.id, { onDelete: "cascade" }),
    actorUserId: text("actor_user_id").references(() => user.id, { onDelete: "set null" }),
  },
  (table) => [
    index("events_couple_created_idx").on(table.coupleCode, table.createdAt),
    index("events_space_created_idx").on(table.coupleId, table.createdAt),
  ]
);

export const moodCheckins = sqliteTable(
  "mood_checkins",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    coupleId: text("couple_id").notNull().references(() => couples.id, { onDelete: "cascade" }),
    userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
    checkinDate: text("checkin_date").notNull(),
    mood: text("mood").notNull(),
    note: text("note").notNull().default(""),
    createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
    updatedAt: text("updated_at").notNull().default(sql`CURRENT_TIMESTAMP`),
  },
  (table) => [
    uniqueIndex("mood_space_user_date_idx").on(table.coupleId, table.userId, table.checkinDate),
    index("mood_space_date_idx").on(table.coupleId, table.checkinDate),
  ]
);

export const dailyAnswers = sqliteTable(
  "daily_answers",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    coupleId: text("couple_id").notNull().references(() => couples.id, { onDelete: "cascade" }),
    userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
    answerDate: text("answer_date").notNull(),
    questionId: integer("question_id").notNull(),
    answer: text("answer").notNull(),
    createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
    updatedAt: text("updated_at").notNull().default(sql`CURRENT_TIMESTAMP`),
  },
  (table) => [
    uniqueIndex("answers_space_user_date_idx").on(table.coupleId, table.userId, table.answerDate),
    index("answers_space_date_idx").on(table.coupleId, table.answerDate),
  ]
);

export const wishlistItems = sqliteTable(
  "wishlist_items",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    coupleId: text("couple_id").notNull().references(() => couples.id, { onDelete: "cascade" }),
    createdBy: text("created_by").references(() => user.id, { onDelete: "set null" }),
    category: text("category").notNull(),
    title: text("title").notNull(),
    note: text("note").notNull().default(""),
    status: text("status").notNull().default("active"),
    createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
  },
  (table) => [index("wishlist_space_created_idx").on(table.coupleId, table.createdAt)]
);

export const wishlistVotes = sqliteTable(
  "wishlist_votes",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    itemId: integer("item_id").notNull().references(() => wishlistItems.id, { onDelete: "cascade" }),
    userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
    createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
  },
  (table) => [uniqueIndex("wishlist_votes_item_user_idx").on(table.itemId, table.userId)]
);

export const coupleMilestones = sqliteTable("couple_milestones", {
  coupleId: text("couple_id").primaryKey().references(() => couples.id, { onDelete: "cascade" }),
  anniversaryDate: text("anniversary_date").notNull(),
  updatedBy: text("updated_by").references(() => user.id, { onDelete: "set null" }),
  updatedAt: text("updated_at").notNull().default(sql`CURRENT_TIMESTAMP`),
});
