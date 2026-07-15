import { desc, eq } from "drizzle-orm";
import { env } from "cloudflare:workers";
import { getDb } from "@/db";
import { activityEvents, datePlans } from "@/db/schema";

const MAX_TEXT_LENGTH = 120;

async function ensureSchema() {
  await env.DB.batch([
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS date_plans (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      couple_code TEXT NOT NULL,
      actor TEXT NOT NULL,
      actor_name TEXT NOT NULL,
      date_label TEXT NOT NULL,
      time_slot TEXT NOT NULL,
      location TEXT NOT NULL,
      food TEXT NOT NULL,
      food_icon TEXT NOT NULL,
      activity_timing TEXT NOT NULL,
      activity TEXT NOT NULL,
      activity_icon TEXT NOT NULL,
      note TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    )`),
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS activity_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      couple_code TEXT NOT NULL,
      actor TEXT NOT NULL,
      actor_name TEXT NOT NULL,
      action TEXT NOT NULL,
      detail TEXT NOT NULL,
      icon TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    )`),
    env.DB.prepare("CREATE INDEX IF NOT EXISTS plans_couple_created_idx ON date_plans (couple_code, created_at DESC)"),
    env.DB.prepare("CREATE INDEX IF NOT EXISTS events_couple_created_idx ON activity_events (couple_code, created_at DESC)"),
  ]);
}

function clean(value: unknown, fallback = "") {
  return typeof value === "string" ? value.trim().slice(0, MAX_TEXT_LENGTH) : fallback;
}

function validPerson(value: string) {
  return value === "xia" || value === "yu";
}

export async function GET(request: Request) {
  try {
    await ensureSchema();
    const code = clean(new URL(request.url).searchParams.get("code"));
    if (!code) return Response.json({ error: "情侣码不能为空" }, { status: 400 });

    const db = getDb();
    const existingEvents = await db
      .select()
      .from(activityEvents)
      .where(eq(activityEvents.coupleCode, code))
      .orderBy(desc(activityEvents.id))
      .limit(40);

    if (!existingEvents.length) {
      await db.insert(activityEvents).values({
        coupleCode: code,
        actor: "yu",
        actorName: "阿屿",
        action: "加入了你们的情侣空间",
        detail: "一起计划下一次约会吧",
        icon: "♡",
      });
    }

    const [events, plans] = await Promise.all([
      db.select().from(activityEvents).where(eq(activityEvents.coupleCode, code)).orderBy(desc(activityEvents.id)).limit(40),
      db.select().from(datePlans).where(eq(datePlans.coupleCode, code)).orderBy(desc(datePlans.id)).limit(1),
    ]);

    return Response.json({ events, latestPlan: plans[0] ?? null });
  } catch (error) {
    const message = error instanceof Error ? error.message : "同步空间暂时不可用";
    return Response.json({ error: message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    await ensureSchema();
    const payload = (await request.json()) as Record<string, unknown>;
    const kind = clean(payload.kind);
    const coupleCode = clean(payload.coupleCode);
    const actor = clean(payload.actor);
    const actorName = clean(payload.actorName);
    if (!coupleCode || !actorName || !validPerson(actor)) {
      return Response.json({ error: "情侣空间或用户信息无效" }, { status: 400 });
    }

    const db = getDb();
    if (kind === "event") {
      const action = clean(payload.action);
      const detail = clean(payload.detail);
      const icon = clean(payload.icon, "♡");
      if (!action || !detail) return Response.json({ error: "动态内容不能为空" }, { status: 400 });
      const [event] = await db.insert(activityEvents).values({ coupleCode, actor, actorName, action, detail, icon }).returning();
      return Response.json({ event }, { status: 201 });
    }

    if (kind === "plan") {
      const plan = {
        coupleCode,
        actor,
        actorName,
        dateLabel: clean(payload.dateLabel),
        timeSlot: clean(payload.timeSlot),
        location: clean(payload.location),
        food: clean(payload.food),
        foodIcon: clean(payload.foodIcon),
        activityTiming: clean(payload.activityTiming),
        activity: clean(payload.activity),
        activityIcon: clean(payload.activityIcon),
        note: clean(payload.note),
      };
      if (!plan.dateLabel || !plan.timeSlot || !plan.location || !plan.food || !plan.activity) {
        return Response.json({ error: "请完成所有约会选项" }, { status: 400 });
      }

      const [savedPlan] = await db.insert(datePlans).values(plan).returning();
      await db.insert(activityEvents).values({
        coupleCode,
        actor,
        actorName,
        action: "发起了新的约会",
        detail: `${plan.dateLabel} · ${plan.location} · ${plan.food} · ${plan.activityTiming}${plan.activity}`,
        icon: "💌",
      });
      return Response.json({ plan: savedPlan }, { status: 201 });
    }

    return Response.json({ error: "不支持的操作" }, { status: 400 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "保存失败";
    return Response.json({ error: message }, { status: 500 });
  }
}
