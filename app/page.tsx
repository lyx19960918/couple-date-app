"use client";

import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { authClient } from "@/lib/auth-client";

type Tab = "plan" | "interact" | "records" | "feed";
type Member = { id: string; name: string; email: string; role: string; joinedAt: string };
type Couple = { id: string; inviteCode: string | null; inviteActive: boolean };
type ActivityEvent = {
  id: number;
  actor: string;
  actorUserId: string | null;
  actorName: string;
  action: string;
  detail: string;
  icon: string;
  createdAt: string;
};
type DatePlan = {
  id: number;
  actorName: string;
  creatorUserId: string | null;
  dateLabel: string;
  timeSlot: string;
  scheduledAt: string | null;
  location: string;
  food: string;
  foodIcon: string;
  activityTiming: "饭前" | "饭后";
  activity: string;
  activityIcon: string;
  note: string;
  status: "proposed" | "accepted" | "declined" | "canceled" | "completed";
  createdAt: string;
};
type MoodCheckin = { id: number; userId: string; checkinDate: string; mood: string; note: string; updatedAt: string };
type DailyAnswer = { id: number; userId: string; answerDate: string; questionId: number; answer: string; updatedAt: string };
type DailyQuestion = { id: number; text: string };
type WishlistItem = { id: number; createdBy: string | null; category: string; title: string; status: string; createdAt: string };
type WishlistVote = { id: number; itemId: number; userId: string };
type Milestone = { coupleId: string; anniversaryDate: string; updatedBy: string | null; updatedAt: string };
type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};
type SharedData = {
  couple: Couple | null;
  members: Member[];
  events: ActivityEvent[];
  plans: DatePlan[];
  moods: MoodCheckin[];
  dailyAnswers: DailyAnswer[];
  dailyAnswerCount: number;
  dailyQuestion: DailyQuestion;
  wishlist: WishlistItem[];
  wishlistVotes: WishlistVote[];
  milestone: Milestone | null;
};

const EMPTY_SHARED: SharedData = {
  couple: null,
  members: [],
  events: [],
  plans: [],
  moods: [],
  dailyAnswers: [],
  dailyAnswerCount: 0,
  dailyQuestion: { id: 0, text: "今天，最想对彼此说什么？" },
  wishlist: [],
  wishlistVotes: [],
  milestone: null,
};
const FOOD_OPTIONS = [
  { name: "烤肉", icon: "🥩" }, { name: "披萨", icon: "🍕" },
  { name: "火锅", icon: "🍲" }, { name: "炒菜", icon: "🥘" },
  { name: "日料", icon: "🍣" }, { name: "西餐", icon: "🍝" },
  { name: "早午餐", icon: "🥐" }, { name: "甜品", icon: "🍰" },
];
const ACTIVITY_OPTIONS = [
  { name: "看电影", icon: "🎬" }, { name: "打网球", icon: "🎾" },
  { name: "逛街", icon: "🛍️" }, { name: "看展", icon: "🖼️" },
  { name: "散步", icon: "🌿" }, { name: "桌游", icon: "🎲" },
  { name: "唱歌", icon: "🎤" }, { name: "夜骑", icon: "🚲" },
  { name: "做陶艺", icon: "🏺" }, { name: "喝一杯", icon: "🍸" },
];
const MOOD_OPTIONS = [
  { value: "happy", icon: "😊", label: "开心" },
  { value: "calm", icon: "😌", label: "平静" },
  { value: "miss", icon: "🥺", label: "想你" },
  { value: "tired", icon: "😮‍💨", label: "累了" },
  { value: "upset", icon: "😤", label: "有点烦" },
];
const WISHLIST_CATEGORIES = ["想吃", "想去", "想做", "旅行"];
const STATUS_LABELS: Record<DatePlan["status"], string> = {
  proposed: "等待回应", accepted: "已经约好", declined: "这次不行", canceled: "已取消", completed: "已完成",
};

function localDateValue(date: Date) {
  const year = date.getFullYear();
  const month = `${date.getMonth() + 1}`.padStart(2, "0");
  const day = `${date.getDate()}`.padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function datePresets() {
  const today = new Date();
  const friday = new Date(today);
  friday.setDate(today.getDate() + ((5 - today.getDay() + 7) % 7 || 7));
  const saturday = new Date(friday);
  saturday.setDate(friday.getDate() + 1);
  const tomorrow = new Date(today);
  tomorrow.setDate(today.getDate() + 1);
  return [
    { label: "今天", value: localDateValue(today) },
    { label: "明天", value: localDateValue(tomorrow) },
    { label: "周五", value: localDateValue(friday) },
    { label: "周六", value: localDateValue(saturday) },
  ];
}

function formatDate(value: string) {
  if (!value) return "待选择日期";
  return new Intl.DateTimeFormat("zh-CN", { month: "long", day: "numeric", weekday: "short" })
    .format(new Date(`${value}T12:00:00`));
}

function formatRelativeTime(value: string) {
  const timestamp = new Date(value.replace(" ", "T") + (value.includes("Z") ? "" : "Z")).getTime();
  const seconds = Math.max(0, Math.round((Date.now() - timestamp) / 1000));
  if (seconds < 60) return "刚刚";
  if (seconds < 3600) return `${Math.floor(seconds / 60)} 分钟前`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)} 小时前`;
  return new Intl.DateTimeFormat("zh-CN", { month: "numeric", day: "numeric" }).format(timestamp);
}

async function postCouple(payload: Record<string, unknown>) {
  const response = await fetch("/api/couple", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const data = (await response.json()) as { error?: string };
  if (!response.ok) throw new Error(data.error || "操作失败");
  return data;
}

function Shell({ children }: { children: React.ReactNode }) {
  return <main className="app-shell"><div className="ambient ambient-one" /><div className="ambient ambient-two" />{children}</main>;
}

function isStandaloneMode() {
  return window.matchMedia("(display-mode: standalone)").matches || Boolean((navigator as Navigator & { standalone?: boolean }).standalone);
}

function InstallAppButton() {
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [showGuide, setShowGuide] = useState(false);
  const [installed, setInstalled] = useState(false);
  const isIos = typeof navigator !== "undefined" && /iphone|ipad|ipod/i.test(navigator.userAgent);

  useEffect(() => {
    setInstalled(isStandaloneMode());
    const capturePrompt = (event: Event) => {
      event.preventDefault();
      setInstallPrompt(event as BeforeInstallPromptEvent);
    };
    const markInstalled = () => { setInstalled(true); setInstallPrompt(null); setShowGuide(false); };
    window.addEventListener("beforeinstallprompt", capturePrompt);
    window.addEventListener("appinstalled", markInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", capturePrompt);
      window.removeEventListener("appinstalled", markInstalled);
    };
  }, []);

  if (installed) return null;

  const startInstall = async () => {
    if (!installPrompt) { setShowGuide(true); return; }
    await installPrompt.prompt();
    const choice = await installPrompt.userChoice;
    if (choice.outcome === "accepted") setInstalled(true);
    setInstallPrompt(null);
  };

  return <>
    <button className="install-app-button" onClick={() => void startInstall()} title="安装到手机" aria-label="安装到手机"><span aria-hidden>⇩</span></button>
    {showGuide && <div className="install-dialog-backdrop" role="presentation" onClick={() => setShowGuide(false)}>
      <section className="install-dialog" role="dialog" aria-modal="true" aria-labelledby="install-title" onClick={(event) => event.stopPropagation()}>
        <button className="install-dialog-close" onClick={() => setShowGuide(false)} aria-label="关闭">×</button>
        <span className="install-dialog-mark">♡</span>
        <small>ADD TO HOME SCREEN</small>
        <h2 id="install-title">把约会放到桌面</h2>
        {isIos ? <p>在 Safari 底部点“分享”，再选择“添加到主屏幕”。</p> : <p>打开浏览器菜单，选择“安装应用”或“添加到主屏幕”。</p>}
        <div className="install-steps"><span><b>1</b>{isIos ? "分享" : "浏览器菜单"}</span><i>→</i><span><b>2</b>添加到主屏幕</span></div>
        <button className="install-dialog-done" onClick={() => setShowGuide(false)}>知道了</button>
      </section>
    </div>}
  </>;
}

function LoadingScreen() {
  return <Shell><section className="phone-surface centered-surface"><span className="brand-mark">♡</span><strong>正在打开你们的空间</strong><div className="loading-dots"><i /><i /><i /></div></section></Shell>;
}

function AuthScreen() {
  const [mode, setMode] = useState<"login" | "register">("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    const result = mode === "register"
      ? await authClient.signUp.email({ name: name.trim(), email: email.trim(), password })
      : await authClient.signIn.email({ email: email.trim(), password, rememberMe });
    setBusy(false);
    if (result.error) {
      setError(mode === "register" ? "注册失败，请检查邮箱或换一个账号" : "邮箱或密码不正确");
      return;
    }
    window.location.reload();
  };

  return (
    <Shell>
      <section className="phone-surface auth-surface">
        <div className="auth-brand"><span className="brand-mark">♡</span><div><strong>我们约会吧</strong><small>只属于两个人的约会空间</small></div><InstallAppButton /></div>
        <div className="auth-copy"><p>WELCOME</p><h1>{mode === "login" ? "欢迎回来" : "先认识一下你"}</h1><span>{mode === "login" ? "登录后继续安排下一次见面。" : "创建账号后，就可以邀请另一半加入。"}</span></div>
        <div className="auth-toggle" aria-label="登录或注册">
          <button className={mode === "login" ? "active" : ""} onClick={() => setMode("login")}>登录</button>
          <button className={mode === "register" ? "active" : ""} onClick={() => setMode("register")}>注册</button>
        </div>
        <form className="auth-form" onSubmit={submit}>
          {mode === "register" && <label><span>昵称</span><input required maxLength={24} value={name} onChange={(e) => setName(e.target.value)} placeholder="怎么称呼你" autoComplete="name" /></label>}
          <label><span>邮箱</span><input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@example.com" autoComplete="email" /></label>
          <label><span>密码</span><input required minLength={8} maxLength={128} type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="至少 8 位" autoComplete={mode === "login" ? "current-password" : "new-password"} /></label>
          {mode === "login" && <label className="remember-option"><input type="checkbox" checked={rememberMe} onChange={(e) => setRememberMe(e.target.checked)} /><span className="remember-check">✓</span><span><strong>30 天内保持登录</strong><small>仅保存安全会话，不保存明文密码</small></span></label>}
          {error && <p className="form-error" role="alert">{error}</p>}
          <button className="primary-button auth-submit" disabled={busy}>{busy ? "请稍候..." : mode === "login" ? "登录" : "创建账号"}<span>→</span></button>
        </form>
        <p className="privacy-note">可随时退出登录，当前设备的会话会立即清除。</p>
      </section>
    </Shell>
  );
}

function PairScreen({ userName, shared, onRefresh }: { userName: string; shared: SharedData; onRefresh: () => Promise<void> }) {
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const waiting = shared.couple && shared.members.length === 1;

  const createSpace = async () => {
    setBusy(true); setMessage("");
    try { await postCouple({ kind: "create_couple" }); await onRefresh(); }
    catch (error) { setMessage(error instanceof Error ? error.message : "创建失败"); }
    finally { setBusy(false); }
  };
  const joinSpace = async (event: FormEvent) => {
    event.preventDefault(); setBusy(true); setMessage("");
    try { await postCouple({ kind: "join_couple", inviteCode: code }); await onRefresh(); }
    catch (error) { setMessage(error instanceof Error ? error.message : "配对失败"); }
    finally { setBusy(false); }
  };
  const cancelSpace = async () => {
    setBusy(true); setMessage("");
    try { await postCouple({ kind: "cancel_couple" }); await onRefresh(); }
    catch (error) { setMessage(error instanceof Error ? error.message : "暂时无法返回"); }
    finally { setBusy(false); }
  };

  return (
    <Shell>
      <section className="phone-surface pair-surface">
        <header className="app-header"><div className="brand"><span className="brand-mark">♡</span><span><strong>我们约会吧</strong><small>{userName}，你好</small></span></div><div className="header-actions"><InstallAppButton /><button className="text-button" onClick={() => void authClient.signOut().then(() => window.location.reload())}>退出</button></div></header>
        <div className="pair-onboarding">
          <div className="pair-illustration"><span>{userName.slice(0, 1)}</span><i>♡</i><span className={waiting ? "waiting" : ""}>?</span></div>
          {waiting ? (
            <>
              <div className="section-heading"><p>PAIRING</p><h1>把邀请码发给另一半</h1><span>对方注册登录后输入这组代码，就会进入同一个情侣空间。</span></div>
              <div className="invite-code"><strong>{shared.couple?.inviteCode}</strong><button onClick={() => shared.couple?.inviteCode && void navigator.clipboard.writeText(shared.couple.inviteCode)}>复制</button></div>
              <div className="waiting-note"><i /><span><strong>正在等待加入</strong><small>页面会自动刷新</small></span></div>
              <button className="pair-back-button" onClick={cancelSpace} disabled={busy}><span>‹</span><span><strong>改用对方的邀请码</strong><small>返回后可输入另一半已经生成的代码</small></span></button>
            </>
          ) : (
            <>
              <div className="section-heading"><p>PAIRING</p><h1>和谁一起约会？</h1><span>创建一个空间，或者输入另一半发来的邀请码。</span></div>
              <button className="create-space-button" onClick={createSpace} disabled={busy}><span>♡</span><div><strong>创建情侣空间</strong><small>生成一次性邀请码</small></div><b>→</b></button>
              <div className="or-divider"><span>或者</span></div>
              <form className="join-form" onSubmit={joinSpace}><label><span>情侣邀请码</span><input required maxLength={8} value={code} onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""))} placeholder="例如 8FQ2K9LM" /></label><button disabled={busy || code.length !== 8}>加入空间</button></form>
            </>
          )}
          {message && <p className="form-error" role="alert">{message}</p>}
        </div>
      </section>
    </Shell>
  );
}

function relationshipStats(dateValue: string) {
  const start = new Date(`${dateValue}T12:00:00`);
  const today = new Date(`${localDateValue(new Date())}T12:00:00`);
  const together = Math.max(1, Math.floor((today.getTime() - start.getTime()) / 86_400_000) + 1);
  const next = new Date(today.getFullYear(), start.getMonth(), start.getDate(), 12);
  if (next < today) next.setFullYear(next.getFullYear() + 1);
  const until = Math.max(0, Math.ceil((next.getTime() - today.getTime()) / 86_400_000));
  return { together, until };
}

function InteractionPage({
  userId,
  userName,
  partner,
  shared,
  onRefresh,
  onToast,
}: {
  userId: string;
  userName: string;
  partner: Member | undefined;
  shared: SharedData;
  onRefresh: () => Promise<void>;
  onToast: (message: string) => void;
}) {
  const ownMood = shared.moods.find((item) => item.userId === userId);
  const partnerMood = shared.moods.find((item) => item.userId !== userId);
  const ownAnswer = shared.dailyAnswers.find((item) => item.userId === userId);
  const answersRevealed = shared.dailyAnswers.length >= 2;
  const [mood, setMood] = useState(ownMood?.mood ?? "happy");
  const [moodNote, setMoodNote] = useState(ownMood?.note ?? "");
  const [answer, setAnswer] = useState(ownAnswer?.answer ?? "");
  const [wishTitle, setWishTitle] = useState("");
  const [wishCategory, setWishCategory] = useState(WISHLIST_CATEGORIES[0]);
  const [anniversaryDate, setAnniversaryDate] = useState(shared.milestone?.anniversaryDate ?? "");
  const [editingMilestone, setEditingMilestone] = useState(!shared.milestone);
  const [busy, setBusy] = useState("");

  useEffect(() => {
    if (ownMood) { setMood(ownMood.mood); setMoodNote(ownMood.note); }
  }, [ownMood?.updatedAt]);
  useEffect(() => { if (ownAnswer) setAnswer(ownAnswer.answer); }, [ownAnswer?.updatedAt]);
  useEffect(() => {
    if (shared.milestone) { setAnniversaryDate(shared.milestone.anniversaryDate); setEditingMilestone(false); }
  }, [shared.milestone?.updatedAt]);

  const submit = async (key: string, payload: Record<string, unknown>, success: string) => {
    setBusy(key);
    try { await postCouple(payload); await onRefresh(); onToast(success); }
    catch (error) { onToast(error instanceof Error ? error.message : "保存失败"); }
    finally { setBusy(""); }
  };
  const addWish = async (event: FormEvent) => {
    event.preventDefault();
    if (!wishTitle.trim()) return;
    await submit("wish", { kind: "wishlist_add", title: wishTitle.trim(), category: wishCategory }, "愿望已经放进你们的清单");
    setWishTitle("");
  };
  const stats = shared.milestone ? relationshipStats(shared.milestone.anniversaryDate) : null;

  return (
    <div className="page-content interaction-page">
      <div className="feed-heading interaction-heading"><div><p>BETWEEN US</p><h1>今天也靠近一点</h1><span>心情、答案和想一起完成的事情，都在这里。</span></div><span className="interaction-spark">✦</span></div>

      <section className="milestone-card interaction-card">
        {shared.milestone && !editingMilestone && stats ? <>
          <div className="milestone-copy"><small>OUR DAYS</small><strong>我们一起的第 {stats.together} 天</strong><span>距离下一个纪念日还有 {stats.until} 天</span></div>
          <button className="mini-command" onClick={() => setEditingMilestone(true)}>编辑</button>
        </> : <>
          <div className="interaction-card-title"><span className="feature-icon blue">日</span><span><strong>设置我们的纪念日</strong><small>从这一天开始计算共同天数</small></span></div>
          <div className="milestone-form"><input type="date" max={localDateValue(new Date())} value={anniversaryDate} onChange={(event) => setAnniversaryDate(event.target.value)} /><button disabled={!anniversaryDate || busy === "milestone"} onClick={() => void submit("milestone", { kind: "milestone", anniversaryDate }, "纪念日已经保存")}>保存</button></div>
        </>}
      </section>

      <section className="interaction-card mood-card">
        <div className="interaction-card-title"><span className="feature-icon coral">心</span><span><strong>今天感觉怎么样？</strong><small>让对方知道你此刻的状态</small></span></div>
        <div className="mood-options">{MOOD_OPTIONS.map((item) => <button key={item.value} className={mood === item.value ? "selected" : ""} onClick={() => setMood(item.value)} title={item.label}><span>{item.icon}</span><small>{item.label}</small></button>)}</div>
        <div className="compact-submit"><input maxLength={120} value={moodNote} onChange={(event) => setMoodNote(event.target.value)} placeholder="想让对方知道的一句话" /><button disabled={busy === "mood"} onClick={() => void submit("mood", { kind: "mood", mood, note: moodNote }, `已把心情告诉${partner?.name ?? "对方"}`)}>记录</button></div>
        <div className="partner-mood">{partnerMood ? <><span>{MOOD_OPTIONS.find((item) => item.value === partnerMood.mood)?.icon ?? "♡"}</span><div><small>{partner?.name} 今天</small><strong>{partnerMood.note || "留下了一份心情"}</strong></div></> : <><span>◌</span><div><small>{partner?.name}</small><strong>今天还没有签到</strong></div></>}</div>
      </section>

      <section className="interaction-card question-card">
        <div className="question-number">Q{String(shared.dailyQuestion.id + 1).padStart(2, "0")}</div>
        <small className="question-eyebrow">今日情侣问答</small>
        <h2>{shared.dailyQuestion.text}</h2>
        <textarea maxLength={120} value={answer} onChange={(event) => setAnswer(event.target.value)} placeholder="认真写下你的答案…" />
        <div className="question-actions"><span>{shared.dailyAnswerCount}/2 已回答</span><button disabled={!answer.trim() || busy === "answer"} onClick={() => void submit("answer", { kind: "daily_answer", answer }, "答案已封存，等待一起揭晓")}>{ownAnswer ? "更新答案" : "封存答案"}</button></div>
        {answersRevealed ? <div className="answer-reveal">{shared.members.map((member) => { const memberAnswer = shared.dailyAnswers.find((item) => item.userId === member.id); return <article key={member.id}><span className={`avatar ${member.id === userId ? "coral" : "ink"}`}>{member.name.slice(0, 1)}</span><div><small>{member.name}</small><p>{memberAnswer?.answer}</p></div></article>; })}</div> : ownAnswer ? <div className="sealed-answer"><span>⌛</span>你的答案已保存，等 {partner?.name} 回答后揭晓</div> : null}
      </section>

      <section className="interaction-card wishlist-card">
        <div className="interaction-card-title"><span className="feature-icon mint">愿</span><span><strong>我们的愿望池</strong><small>两个人都心动的，优先安排</small></span></div>
        <form className="wishlist-form" onSubmit={addWish}><select value={wishCategory} onChange={(event) => setWishCategory(event.target.value)} aria-label="愿望分类">{WISHLIST_CATEGORIES.map((category) => <option key={category}>{category}</option>)}</select><input maxLength={120} value={wishTitle} onChange={(event) => setWishTitle(event.target.value)} placeholder="添加一个共同愿望" /><button disabled={!wishTitle.trim() || busy === "wish"} title="添加愿望">＋</button></form>
        {shared.wishlist.length ? <div className="wishlist-list">{shared.wishlist.map((item) => { const votes = shared.wishlistVotes.filter((vote) => vote.itemId === item.id); const voted = votes.some((vote) => vote.userId === userId); const creator = shared.members.find((member) => member.id === item.createdBy); return <article key={item.id}><span className="wish-category">{item.category}</span><div><strong>{item.title}</strong><small>{creator?.name ?? "对方"} 添加</small></div><button className={voted ? "voted" : ""} onClick={() => void submit(`vote-${item.id}`, { kind: "wishlist_vote", itemId: item.id, voted: !voted }, voted ? "已取消心动" : "你也对这个愿望心动") } title={voted ? "取消心动" : "为愿望投票"}>♡ <b>{votes.length}</b></button></article>; })}</div> : <div className="wishlist-empty">写下第一件想一起完成的事</div>}
      </section>
      <p className="interaction-signoff">两个人的小事，慢慢变成共同生活。</p>
    </div>
  );
}

function CoupleApp({ userId, userName, shared, onRefresh }: { userId: string; userName: string; shared: SharedData; onRefresh: () => Promise<void> }) {
  const [tab, setTab] = useState<Tab>("plan");
  const [step, setStep] = useState(0);
  const presets = useMemo(datePresets, []);
  const [planDate, setPlanDate] = useState(presets[2].value);
  const [timeSlot, setTimeSlot] = useState("19:30");
  const [location, setLocation] = useState("");
  const [food, setFood] = useState(FOOD_OPTIONS[2]);
  const [activityTiming, setActivityTiming] = useState<"饭前" | "饭后">("饭后");
  const [activity, setActivity] = useState(ACTIVITY_OPTIONS[0]);
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState("");
  const [notificationPermission, setNotificationPermission] = useState<NotificationPermission | "unsupported">("default");
  const latestEventId = useRef(shared.events[0]?.id ?? 0);
  const partner = shared.members.find((member) => member.id !== userId);
  const latestPlan = shared.plans[0] ?? null;
  const selectedLocation = location.trim();

  useEffect(() => { if (!toast) return; const timer = window.setTimeout(() => setToast(""), 3000); return () => window.clearTimeout(timer); }, [toast]);
  useEffect(() => { setNotificationPermission(typeof Notification === "undefined" ? "unsupported" : Notification.permission); }, []);
  useEffect(() => {
    const incoming = shared.events.find((event) => event.id > latestEventId.current && event.actorUserId !== userId);
    if (incoming) {
      const message = `${incoming.actorName}${incoming.action}：${incoming.detail}`;
      setToast(message);
      if (typeof Notification !== "undefined" && Notification.permission === "granted") new Notification("对方有新动态", { body: message });
    }
    latestEventId.current = Math.max(latestEventId.current, shared.events[0]?.id ?? 0);
  }, [shared.events, userId]);

  const recordAction = async (action: string, detail: string, icon: string) => {
    try { await postCouple({ kind: "event", action, detail, icon }); await onRefresh(); } catch { /* keep planning usable offline */ }
  };
  const savePlan = async () => {
    setSaving(true);
    try {
      await postCouple({ kind: "plan", planDate, timeSlot, location: selectedLocation, food: food.name, foodIcon: food.icon, activityTiming, activity: activity.name, activityIcon: activity.icon, note: note.trim() });
      await onRefresh(); setTab("records"); setStep(0); setToast(`已提醒${partner?.name ?? "另一半"}`);
    } catch (error) { setToast(error instanceof Error ? error.message : "保存失败"); }
    finally { setSaving(false); }
  };
  const respond = async (planId: number, response: "accepted" | "declined") => {
    try { await postCouple({ kind: "respond", planId, response }); await onRefresh(); setToast(response === "accepted" ? "这次约会约好啦" : "已把回应告诉对方"); }
    catch (error) { setToast(error instanceof Error ? error.message : "回应失败"); }
  };
  const requestNotifications = async () => {
    if (typeof Notification === "undefined") return;
    const result = await Notification.requestPermission(); setNotificationPermission(result);
  };

  return (
    <Shell>
      <section className="phone-surface">
        <header className="app-header">
          <button className="brand" onClick={() => { setTab("plan"); setStep(0); }} aria-label="回到约会首页"><span className="brand-mark">♡</span><span><strong>我们约会吧</strong><small>{userName} & {partner?.name}</small></span></button>
          <div className="header-actions"><InstallAppButton /><div className="account-chip"><span>{userName.slice(0, 1)}</span><button title="退出登录" onClick={() => void authClient.signOut().then(() => window.location.reload())}>退出</button></div></div>
        </header>

        {tab === "plan" && <div className="page-content plan-page">
          <div className="pair-strip"><span className="pair-avatars"><span className="avatar coral">{userName.slice(0, 1)}</span><span className="avatar ink">{partner?.name.slice(0, 1)}</span></span><span><small>情侣空间</small><strong>{userName} & {partner?.name}</strong></span><span className="live-dot"><i />已配对</span></div>
          {latestPlan && step === 0 && <button className="latest-plan" onClick={() => setTab("records")}><span className="latest-icon">{latestPlan.foodIcon}</span><span><small>最近一次约会提议</small><strong>{formatDate(latestPlan.dateLabel)} · {latestPlan.location}</strong></span><span className="chevron">›</span></button>}
          <div className="progress-wrap"><div className="progress-labels"><span>{step === 4 ? "确认约会" : `第 ${step + 1} 步`}</span><span>{step + 1} / 5</span></div><div className="progress-track"><span style={{ width: `${((step + 1) / 5) * 100}%` }} /></div></div>

          {step === 0 && <section className="step-panel"><div className="section-heading"><p>DATE & TIME</p><h1>想什么时候见面？</h1><span>日期和时间都可以自由选择。</span></div>
            <div className="date-grid">{presets.map((item) => <button key={item.label} className={planDate === item.value ? "date-option selected" : "date-option"} onClick={() => { setPlanDate(item.value); void recordAction("选择了约会日期", formatDate(item.value), "📅"); }}><strong>{item.label}</strong><span>{item.value.slice(5).replace("-", "/")}</span></button>)}</div>
            <label className="field-label">选择日期<input type="date" min={presets[0].value} value={planDate} onChange={(e) => setPlanDate(e.target.value)} /></label>
            <div className="subsection-title"><strong>几点碰面？</strong><span>全天可选 · 15 分钟刻度</span></div>
            <label className="time-picker"><span>见面时间</span><input type="time" step={900} value={timeSlot} onChange={(e) => setTimeSlot(e.target.value)} /></label>
            <div className="time-row four-times">{["09:00", "12:00", "18:30", "21:00"].map((time) => <button key={time} className={timeSlot === time ? "time-pill selected" : "time-pill"} onClick={() => { setTimeSlot(time); void recordAction("调整了见面时间", time, "⏰"); }}>{time}</button>)}</div>
          </section>}

          {step === 1 && <section className="step-panel"><div className="section-heading"><p>PLACE</p><h1>想在哪里见面？</h1><span>由你写下这次约会的具体地点，对方确认前也能完整看到。</span></div><label className="location-entry"><span className="location-entry-icon">⌖</span><span><small>约会地点</small><input autoFocus maxLength={120} value={location} onChange={(e) => setLocation(e.target.value)} onBlur={() => { if (selectedLocation) void recordAction("填写了约会地点", selectedLocation, "📍"); }} placeholder="餐厅、商圈、球场或详细地址" /></span></label><div className="location-hint"><span>写得具体一点</span><strong>例如：武康路 376 号 · 二楼窗边</strong></div></section>}

          {step === 2 && <section className="step-panel"><div className="section-heading"><p>FOOD</p><h1>这顿想吃什么？</h1><span>选一个今天最想吃的口味。</span></div><div className="choice-grid">{FOOD_OPTIONS.map((item) => <button key={item.name} className={food.name === item.name ? "choice-tile selected" : "choice-tile"} onClick={() => { setFood(item); void recordAction("想吃", item.name, item.icon); }}><span>{item.icon}</span><strong>{item.name}</strong><i>✓</i></button>)}</div></section>}

          {step === 3 && <section className="step-panel"><div className="section-heading"><p>ACTIVITY</p><h1>还想一起做点什么？</h1><span>把吃饭前后的时间也安排起来。</span></div><div className="timing-toggle">{(["饭前", "饭后"] as const).map((timing) => <button key={timing} className={activityTiming === timing ? "active" : ""} onClick={() => setActivityTiming(timing)}>{timing}</button>)}</div><div className="choice-grid activity-grid">{ACTIVITY_OPTIONS.map((item) => <button key={item.name} className={activity.name === item.name ? "choice-tile selected" : "choice-tile"} onClick={() => { setActivity(item); void recordAction(`想在${activityTiming}`, item.name, item.icon); }}><span>{item.icon}</span><strong>{item.name}</strong><i>✓</i></button>)}</div></section>}

          {step === 4 && <section className="step-panel summary-step"><div className="section-heading compact"><p>OUR DATE</p><h1>这次约会，就这么定</h1><span>确认后会写入记录，并提醒{partner?.name}回应。</span></div><div className="date-card"><div className="date-card-top"><span><small>由 {userName} 发起</small><strong>{formatDate(planDate)}</strong></span><span className="heart-stamp">♡</span></div><div className="summary-row"><span className="summary-icon">⏰</span><span><small>见面时间</small><strong>{timeSlot}</strong></span></div><div className="summary-row"><span className="summary-icon">📍</span><span><small>约会地点</small><strong>{selectedLocation}</strong></span></div><div className="summary-row"><span className="summary-icon">{food.icon}</span><span><small>想吃</small><strong>{food.name}</strong></span></div><div className="summary-row"><span className="summary-icon">{activity.icon}</span><span><small>{activityTiming}活动</small><strong>{activity.name}</strong></span></div><label className="note-field"><span>留一句话给对方</span><textarea value={note} onChange={(e) => setNote(e.target.value)} placeholder="比如：这次换我来订餐厅 :)" maxLength={80} /></label></div></section>}

          <div className="step-actions">{step > 0 ? <button className="back-button" onClick={() => setStep((current) => current - 1)} aria-label="上一步">‹</button> : <span />}{step < 4 ? <button className="primary-button" disabled={step === 1 && !selectedLocation} onClick={() => setStep((current) => current + 1)}>继续 <span>→</span></button> : <button className="primary-button" onClick={savePlan} disabled={saving}>{saving ? "正在保存..." : "确认并提醒对方"}<span>♡</span></button>}</div>
        </div>}

        {tab === "interact" && <InteractionPage userId={userId} userName={userName} partner={partner} shared={shared} onRefresh={onRefresh} onToast={setToast} />}

        {tab === "records" && <div className="page-content records-page"><div className="feed-heading"><div><p>DATE HISTORY</p><h1>我们的约会</h1><span>每一次提议和回应都会保存在这里。</span></div></div><div className="record-summary"><span><strong>{shared.plans.length}</strong><small>全部记录</small></span><span><strong>{shared.plans.filter((plan) => plan.status === "accepted").length}</strong><small>已经约好</small></span><span><strong>{shared.plans.filter((plan) => plan.status === "proposed").length}</strong><small>等待回应</small></span></div>{shared.plans.length ? <div className="records-list">{shared.plans.map((plan) => <article className="record-card" key={plan.id}><div className="record-card-head"><span className="record-date"><small>{plan.actorName} 发起</small><strong>{formatDate(plan.dateLabel)} · {plan.timeSlot}</strong></span><span className={`status-badge ${plan.status}`}>{STATUS_LABELS[plan.status]}</span></div><div className="record-details"><span>📍 {plan.location}</span><span>{plan.foodIcon} {plan.food}</span><span>{plan.activityIcon} {plan.activityTiming}{plan.activity}</span></div>{plan.note && <p className="record-note">“{plan.note}”</p>}{plan.status === "proposed" && plan.creatorUserId !== userId && <div className="response-actions"><button onClick={() => void respond(plan.id, "declined")}>这次不行</button><button className="accept" onClick={() => void respond(plan.id, "accepted")}>接受约会</button></div>}{plan.status === "proposed" && plan.creatorUserId === userId && <div className="waiting-response">等待 {partner?.name} 回应</div>}</article>)}</div> : <div className="empty-state"><span>♡</span><strong>还没有约会记录</strong><p>完成第一份约会计划后，它会出现在这里。</p></div>}</div>}

        {tab === "feed" && <div className="page-content feed-page"><div className="feed-heading"><div><p>SHARED MOMENTS</p><h1>我们的动态</h1><span>双方在这里的选择都会同步。</span></div>{notificationPermission !== "granted" && notificationPermission !== "unsupported" && <button className="notification-button" onClick={requestNotifications} title="开启浏览器通知">🔔</button>}</div><div className="sync-status"><span><i /> 已同步</span><strong>{userName} & {partner?.name}</strong></div>{shared.events.length ? <div className="timeline">{shared.events.map((event) => { const mine = event.actorUserId === userId; return <article className="timeline-item" key={event.id}><span className={`avatar ${mine ? "coral" : "ink"}`}>{event.actorName.slice(0, 1)}</span><div><div className="event-meta"><strong>{event.actorName}</strong><time>{formatRelativeTime(event.createdAt)}</time></div><p>{event.action} <b>{event.detail}</b></p></div><span className="event-icon">{event.icon}</span></article>; })}</div> : <div className="empty-state"><span>♡</span><strong>还没有共同动态</strong></div>}</div>}

        <nav className="bottom-nav four-tabs" aria-label="主要导航"><button className={tab === "plan" ? "active" : ""} onClick={() => setTab("plan")}><span>♡</span><strong>约会</strong></button><button className={tab === "interact" ? "active" : ""} onClick={() => setTab("interact")}><span>✦</span><strong>互动</strong>{shared.dailyAnswerCount === 1 && !shared.dailyAnswers.some((answer) => answer.userId === userId) && <i />}</button><button className={tab === "records" ? "active" : ""} onClick={() => setTab("records")}><span>▤</span><strong>记录</strong>{shared.plans.some((plan) => plan.status === "proposed" && plan.creatorUserId !== userId) && <i />}</button><button className={tab === "feed" ? "active" : ""} onClick={() => setTab("feed")}><span>◷</span><strong>动态</strong></button></nav>
        {toast && <div className="toast" role="status"><span>♡</span>{toast}</div>}
      </section>
    </Shell>
  );
}

export default function Home() {
  const { data: session, isPending } = authClient.useSession();
  const [shared, setShared] = useState<SharedData>(EMPTY_SHARED);
  const [loadingShared, setLoadingShared] = useState(true);

  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    void navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(() => undefined);
  }, []);

  const loadShared = useCallback(async () => {
    if (!session?.user) return;
    try {
      const response = await fetch("/api/couple", { cache: "no-store" });
      if (!response.ok) throw new Error("同步失败");
      setShared((await response.json()) as SharedData);
    } finally { setLoadingShared(false); }
  }, [session?.user]);

  useEffect(() => {
    if (!session?.user) return;
    void loadShared();
    const timer = window.setInterval(() => void loadShared(), 4000);
    return () => window.clearInterval(timer);
  }, [loadShared, session?.user]);

  if (isPending) return <LoadingScreen />;
  if (!session?.user) return <AuthScreen />;
  if (loadingShared) return <LoadingScreen />;
  if (!shared.couple || shared.members.length < 2) return <PairScreen userName={session.user.name} shared={shared} onRefresh={loadShared} />;
  return <CoupleApp userId={session.user.id} userName={session.user.name} shared={shared} onRefresh={loadShared} />;
}
