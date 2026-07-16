import { and, desc, eq, inArray } from "drizzle-orm";
import { getDb } from "@/db";
import {
  activityEvents,
  coupleMembers,
  coupleMilestones,
  couples,
  dailyAnswers,
  datePlans,
  moodCheckins,
  user,
  wishlistItems,
  wishlistVotes,
} from "@/db/schema";
import { getRequestSession } from "@/lib/auth";
import { questionForDate, shanghaiDateValue } from "@/lib/interactions";

const MAX_TEXT_LENGTH = 120;
const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

function clean(value: unknown, fallback = "") {
  return typeof value === "string" ? value.trim().slice(0, MAX_TEXT_LENGTH) : fallback;
}

function inviteCode() {
  const values = crypto.getRandomValues(new Uint8Array(8));
  return Array.from(values, (value) => CODE_ALPHABET[value % CODE_ALPHABET.length]).join("");
}

async function getSpace(userId: string) {
  const db = getDb();
  const [membership] = await db
    .select()
    .from(coupleMembers)
    .where(eq(coupleMembers.userId, userId))
    .limit(1);

  if (!membership) return null;

  const [space] = await db.select().from(couples).where(eq(couples.id, membership.coupleId)).limit(1);
  if (!space) return null;

  const members = await db
    .select({
      id: user.id,
      name: user.name,
      email: user.email,
      role: coupleMembers.role,
      joinedAt: coupleMembers.joinedAt,
    })
    .from(coupleMembers)
    .innerJoin(user, eq(coupleMembers.userId, user.id))
    .where(eq(coupleMembers.coupleId, membership.coupleId));

  return { membership, space, members };
}

function unauthorized() {
  return Response.json({ error: "请先登录" }, { status: 401 });
}

export async function GET(request: Request) {
  try {
    const session = await getRequestSession(request);
    if (!session) return unauthorized();

    const shared = await getSpace(session.user.id);
    const today = shanghaiDateValue();
    const dailyQuestion = questionForDate(today);
    if (!shared) {
      return Response.json({ couple: null, members: [], events: [], plans: [], moods: [], dailyAnswers: [], dailyAnswerCount: 0, dailyQuestion, wishlist: [], wishlistVotes: [], milestone: null });
    }

    const db = getDb();
    const [events, plans, moods, answers, wishlist, milestones] = await Promise.all([
      db
        .select()
        .from(activityEvents)
        .where(eq(activityEvents.coupleId, shared.space.id))
        .orderBy(desc(activityEvents.id))
        .limit(50),
      db
        .select()
        .from(datePlans)
        .where(eq(datePlans.coupleId, shared.space.id))
        .orderBy(desc(datePlans.id))
        .limit(50),
      db
        .select()
        .from(moodCheckins)
        .where(and(eq(moodCheckins.coupleId, shared.space.id), eq(moodCheckins.checkinDate, today))),
      db
        .select()
        .from(dailyAnswers)
        .where(and(eq(dailyAnswers.coupleId, shared.space.id), eq(dailyAnswers.answerDate, today))),
      db
        .select()
        .from(wishlistItems)
        .where(and(eq(wishlistItems.coupleId, shared.space.id), eq(wishlistItems.status, "active")))
        .orderBy(desc(wishlistItems.id))
        .limit(30),
      db
        .select()
        .from(coupleMilestones)
        .where(eq(coupleMilestones.coupleId, shared.space.id))
        .limit(1),
    ]);
    const votes = wishlist.length
      ? await db.select().from(wishlistVotes).where(inArray(wishlistVotes.itemId, wishlist.map((item) => item.id)))
      : [];

    return Response.json({
      couple: {
        id: shared.space.id,
        inviteCode: shared.space.inviteActive ? shared.space.inviteCode : null,
        inviteActive: shared.space.inviteActive,
      },
      members: shared.members,
      events,
      plans,
      moods,
      dailyAnswers: answers.length >= shared.members.length ? answers : answers.filter((answer) => answer.userId === session.user.id),
      dailyAnswerCount: answers.length,
      dailyQuestion,
      wishlist,
      wishlistVotes: votes,
      milestone: milestones[0] ?? null,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "同步空间暂时不可用";
    return Response.json({ error: message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const session = await getRequestSession(request);
    if (!session) return unauthorized();

    const payload = (await request.json()) as Record<string, unknown>;
    const kind = clean(payload.kind);
    const db = getDb();

    if (kind === "create_couple") {
      if (await getSpace(session.user.id)) {
        return Response.json({ error: "你已经加入了情侣空间" }, { status: 409 });
      }

      const id = crypto.randomUUID();
      const code = inviteCode();
      await db.insert(couples).values({
        id,
        inviteCode: code,
        createdBy: session.user.id,
      });
      await db.insert(coupleMembers).values({
        id: crypto.randomUUID(),
        coupleId: id,
        userId: session.user.id,
        role: "creator",
      });
      await db.insert(activityEvents).values({
        coupleCode: code,
        coupleId: id,
        actor: session.user.id,
        actorUserId: session.user.id,
        actorName: session.user.name,
        action: "创建了情侣空间",
        detail: "正在等待另一半加入",
        icon: "♡",
      });
      return Response.json({ coupleId: id, inviteCode: code }, { status: 201 });
    }

    if (kind === "cancel_couple") {
      const shared = await getSpace(session.user.id);
      if (!shared) return Response.json({ ok: true });
      if (shared.membership.role !== "creator" || shared.members.length !== 1) {
        return Response.json({ error: "已经完成配对，不能返回邀请码页面" }, { status: 409 });
      }

      await db.delete(activityEvents).where(eq(activityEvents.coupleId, shared.space.id));
      await db.delete(coupleMembers).where(eq(coupleMembers.coupleId, shared.space.id));
      await db.delete(couples).where(eq(couples.id, shared.space.id));
      return Response.json({ ok: true });
    }

    if (kind === "join_couple") {
      if (await getSpace(session.user.id)) {
        return Response.json({ error: "你已经加入了情侣空间" }, { status: 409 });
      }

      const code = clean(payload.inviteCode).toUpperCase().replace(/[^A-Z0-9]/g, "");
      const [space] = await db
        .select()
        .from(couples)
        .where(and(eq(couples.inviteCode, code), eq(couples.inviteActive, true)))
        .limit(1);
      if (!space) return Response.json({ error: "配对码无效或已经使用" }, { status: 404 });

      await db.insert(coupleMembers).values({
        id: crypto.randomUUID(),
        coupleId: space.id,
        userId: session.user.id,
        role: "partner",
      });
      await db.update(couples).set({ inviteActive: false }).where(eq(couples.id, space.id));
      await db.insert(activityEvents).values({
        coupleCode: code,
        coupleId: space.id,
        actor: session.user.id,
        actorUserId: session.user.id,
        actorName: session.user.name,
        action: "加入了情侣空间",
        detail: "两个人已经成功配对",
        icon: "💞",
      });
      return Response.json({ coupleId: space.id }, { status: 201 });
    }

    const shared = await getSpace(session.user.id);
    if (!shared) return Response.json({ error: "请先创建或加入情侣空间" }, { status: 403 });

    if (kind === "mood") {
      const mood = clean(payload.mood);
      const note = clean(payload.note);
      const moods = ["happy", "calm", "miss", "tired", "upset"];
      if (!moods.includes(mood)) return Response.json({ error: "请选择今天的心情" }, { status: 400 });

      const today = shanghaiDateValue();
      const now = new Date().toISOString();
      await db
        .insert(moodCheckins)
        .values({ coupleId: shared.space.id, userId: session.user.id, checkinDate: today, mood, note })
        .onConflictDoUpdate({
          target: [moodCheckins.coupleId, moodCheckins.userId, moodCheckins.checkinDate],
          set: { mood, note, updatedAt: now },
        });
      const moodIcon: Record<string, string> = { happy: "😊", calm: "😌", miss: "🥺", tired: "😮‍💨", upset: "😤" };
      await db.insert(activityEvents).values({
        coupleCode: shared.space.inviteCode,
        coupleId: shared.space.id,
        actor: session.user.id,
        actorUserId: session.user.id,
        actorName: session.user.name,
        action: "记录了今天的心情",
        detail: note || "等你来看看",
        icon: moodIcon[mood],
      });
      return Response.json({ ok: true });
    }

    if (kind === "daily_answer") {
      const answer = clean(payload.answer);
      if (!answer) return Response.json({ error: "写下你的答案再提交" }, { status: 400 });

      const today = shanghaiDateValue();
      const question = questionForDate(today);
      const now = new Date().toISOString();
      await db
        .insert(dailyAnswers)
        .values({ coupleId: shared.space.id, userId: session.user.id, answerDate: today, questionId: question.id, answer })
        .onConflictDoUpdate({
          target: [dailyAnswers.coupleId, dailyAnswers.userId, dailyAnswers.answerDate],
          set: { questionId: question.id, answer, updatedAt: now },
        });
      await db.insert(activityEvents).values({
        coupleCode: shared.space.inviteCode,
        coupleId: shared.space.id,
        actor: session.user.id,
        actorUserId: session.user.id,
        actorName: session.user.name,
        action: "回答了今日问题",
        detail: "等两个人都回答后一起揭晓",
        icon: "💭",
      });
      return Response.json({ ok: true });
    }

    if (kind === "wishlist_add") {
      const title = clean(payload.title);
      const category = clean(payload.category);
      const categories = ["想吃", "想去", "想做", "旅行"];
      if (!title || !categories.includes(category)) return Response.json({ error: "请填写愿望并选择分类" }, { status: 400 });

      const [item] = await db
        .insert(wishlistItems)
        .values({ coupleId: shared.space.id, createdBy: session.user.id, category, title })
        .returning();
      await db.insert(wishlistVotes).values({ itemId: item.id, userId: session.user.id });
      await db.insert(activityEvents).values({
        coupleCode: shared.space.inviteCode,
        coupleId: shared.space.id,
        actor: session.user.id,
        actorUserId: session.user.id,
        actorName: session.user.name,
        action: "加入了一个共同愿望",
        detail: title,
        icon: "✨",
      });
      return Response.json({ item }, { status: 201 });
    }

    if (kind === "wishlist_vote") {
      const itemId = Number(payload.itemId);
      if (!Number.isInteger(itemId)) return Response.json({ error: "愿望不存在" }, { status: 400 });
      const [item] = await db
        .select()
        .from(wishlistItems)
        .where(and(eq(wishlistItems.id, itemId), eq(wishlistItems.coupleId, shared.space.id)))
        .limit(1);
      if (!item) return Response.json({ error: "愿望不存在" }, { status: 404 });

      const voted = payload.voted !== false;
      if (voted) {
        await db
          .insert(wishlistVotes)
          .values({ itemId, userId: session.user.id })
          .onConflictDoNothing({ target: [wishlistVotes.itemId, wishlistVotes.userId] });
      } else {
        await db.delete(wishlistVotes).where(and(eq(wishlistVotes.itemId, itemId), eq(wishlistVotes.userId, session.user.id)));
      }
      return Response.json({ ok: true });
    }

    if (kind === "milestone") {
      const anniversaryDate = clean(payload.anniversaryDate);
      const today = shanghaiDateValue();
      if (!/^\d{4}-\d{2}-\d{2}$/.test(anniversaryDate) || anniversaryDate > today) {
        return Response.json({ error: "请选择有效的纪念日" }, { status: 400 });
      }

      const now = new Date().toISOString();
      await db
        .insert(coupleMilestones)
        .values({ coupleId: shared.space.id, anniversaryDate, updatedBy: session.user.id })
        .onConflictDoUpdate({ target: coupleMilestones.coupleId, set: { anniversaryDate, updatedBy: session.user.id, updatedAt: now } });
      await db.insert(activityEvents).values({
        coupleCode: shared.space.inviteCode,
        coupleId: shared.space.id,
        actor: session.user.id,
        actorUserId: session.user.id,
        actorName: session.user.name,
        action: "设置了我们的纪念日",
        detail: anniversaryDate,
        icon: "🗓️",
      });
      return Response.json({ ok: true });
    }

    if (kind === "event") {
      const action = clean(payload.action);
      const detail = clean(payload.detail);
      const icon = clean(payload.icon, "♡");
      if (!action || !detail) return Response.json({ error: "动态内容不能为空" }, { status: 400 });

      const [event] = await db
        .insert(activityEvents)
        .values({
          coupleCode: shared.space.inviteCode,
          coupleId: shared.space.id,
          actor: session.user.id,
          actorUserId: session.user.id,
          actorName: session.user.name,
          action,
          detail,
          icon,
        })
        .returning();
      return Response.json({ event }, { status: 201 });
    }

    if (kind === "plan") {
      const planDate = clean(payload.planDate);
      const timeSlot = clean(payload.timeSlot);
      const location = clean(payload.location);
      const food = clean(payload.food);
      const activity = clean(payload.activity);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(planDate) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(timeSlot)) {
        return Response.json({ error: "请选择有效的日期和时间" }, { status: 400 });
      }
      if (!location || !food || !activity) {
        return Response.json({ error: "请完成所有约会选项" }, { status: 400 });
      }

      const scheduledAt = new Date(`${planDate}T${timeSlot}:00+08:00`).toISOString();
      const plan = {
        coupleCode: shared.space.inviteCode,
        coupleId: shared.space.id,
        creatorUserId: session.user.id,
        actor: session.user.id,
        actorName: session.user.name,
        dateLabel: planDate,
        timeSlot,
        scheduledAt,
        timezone: "Asia/Shanghai",
        location,
        food,
        foodIcon: clean(payload.foodIcon),
        activityTiming: clean(payload.activityTiming),
        activity,
        activityIcon: clean(payload.activityIcon),
        note: clean(payload.note),
        status: "proposed",
      };

      const [savedPlan] = await db.insert(datePlans).values(plan).returning();
      await db.insert(activityEvents).values({
        coupleCode: shared.space.inviteCode,
        coupleId: shared.space.id,
        actor: session.user.id,
        actorUserId: session.user.id,
        actorName: session.user.name,
        action: "发起了新的约会",
        detail: `${planDate} ${timeSlot} · ${location} · ${food} · ${plan.activityTiming}${activity}`,
        icon: "💌",
      });
      return Response.json({ plan: savedPlan }, { status: 201 });
    }

    if (kind === "respond") {
      const planId = Number(payload.planId);
      const response = clean(payload.response);
      if (!Number.isInteger(planId) || !["accepted", "declined"].includes(response)) {
        return Response.json({ error: "回应无效" }, { status: 400 });
      }

      const [plan] = await db
        .select()
        .from(datePlans)
        .where(and(eq(datePlans.id, planId), eq(datePlans.coupleId, shared.space.id)))
        .limit(1);
      if (!plan) return Response.json({ error: "找不到这次约会" }, { status: 404 });
      if (plan.creatorUserId === session.user.id) {
        return Response.json({ error: "发起人不能回应自己的约会" }, { status: 400 });
      }
      if (plan.status !== "proposed") {
        return Response.json({ error: "这次约会已经回应过了" }, { status: 409 });
      }

      const now = new Date().toISOString();
      await db
        .update(datePlans)
        .set({ status: response, respondedBy: session.user.id, respondedAt: now, updatedAt: now })
        .where(eq(datePlans.id, planId));
      await db.insert(activityEvents).values({
        coupleCode: shared.space.inviteCode,
        coupleId: shared.space.id,
        actor: session.user.id,
        actorUserId: session.user.id,
        actorName: session.user.name,
        action: response === "accepted" ? "接受了约会" : "婉拒了这次安排",
        detail: `${plan.dateLabel} ${plan.timeSlot} · ${plan.location}`,
        icon: response === "accepted" ? "💚" : "💬",
      });
      return Response.json({ ok: true });
    }

    return Response.json({ error: "不支持的操作" }, { status: 400 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "保存失败";
    return Response.json({ error: message }, { status: 500 });
  }
}
