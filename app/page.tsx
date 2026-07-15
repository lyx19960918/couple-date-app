"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";

type PersonId = "xia" | "yu";
type Tab = "plan" | "feed";

type ActivityEvent = {
  id: number;
  actor: PersonId;
  actorName: string;
  action: string;
  detail: string;
  icon: string;
  createdAt: string;
};

type DatePlan = {
  id: number;
  actor: PersonId;
  actorName: string;
  dateLabel: string;
  timeSlot: string;
  location: string;
  food: string;
  foodIcon: string;
  activityTiming: "饭前" | "饭后";
  activity: string;
  activityIcon: string;
  note: string;
  createdAt: string;
};

const COUPLE_CODE = "LOVE-520";

const PEOPLE: Record<PersonId, { name: string; initial: string; color: string }> = {
  xia: { name: "夏夏", initial: "夏", color: "coral" },
  yu: { name: "阿屿", initial: "屿", color: "ink" },
};

const FOOD_OPTIONS = [
  { name: "烤肉", icon: "🥩" },
  { name: "披萨", icon: "🍕" },
  { name: "火锅", icon: "🍲" },
  { name: "炒菜", icon: "🥘" },
  { name: "日料", icon: "🍣" },
  { name: "西餐", icon: "🍝" },
  { name: "早午餐", icon: "🥐" },
  { name: "甜品", icon: "🍰" },
];

const ACTIVITY_OPTIONS = [
  { name: "看电影", icon: "🎬" },
  { name: "打网球", icon: "🎾" },
  { name: "逛街", icon: "🛍️" },
  { name: "看展", icon: "🖼️" },
  { name: "散步", icon: "🌿" },
  { name: "桌游", icon: "🎲" },
  { name: "唱歌", icon: "🎤" },
  { name: "夜骑", icon: "🚲" },
  { name: "做陶艺", icon: "🏺" },
  { name: "喝一杯", icon: "🍸" },
];

const LOCATIONS = [
  { name: "静安寺", detail: "地铁 2 / 7 / 14 号线", icon: "📍" },
  { name: "徐汇滨江", detail: "散步和看日落都很合适", icon: "🌆" },
  { name: "新天地", detail: "餐厅、电影和逛街一站式", icon: "✨" },
];

function formatRelativeTime(value: string) {
  const timestamp = new Date(value.replace(" ", "T") + "Z").getTime();
  const seconds = Math.max(0, Math.round((Date.now() - timestamp) / 1000));
  if (seconds < 60) return "刚刚";
  if (seconds < 3600) return `${Math.floor(seconds / 60)} 分钟前`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)} 小时前`;
  return new Intl.DateTimeFormat("zh-CN", { month: "numeric", day: "numeric" }).format(timestamp);
}

function getDateChoices() {
  const today = new Date();
  const friday = new Date(today);
  const daysToFriday = (5 - today.getDay() + 7) % 7 || 7;
  friday.setDate(today.getDate() + daysToFriday);
  const saturday = new Date(friday);
  saturday.setDate(friday.getDate() + 1);
  const short = (date: Date) => `${date.getMonth() + 1}月${date.getDate()}日`;
  return [
    { label: "今晚", caption: short(today) },
    { label: "周五", caption: short(friday) },
    { label: "周六", caption: short(saturday) },
    { label: "自选", caption: "其他日期" },
  ];
}

export default function Home() {
  const [tab, setTab] = useState<Tab>("plan");
  const [person, setPerson] = useState<PersonId>("xia");
  const [step, setStep] = useState(0);
  const [dateChoice, setDateChoice] = useState("周五");
  const [customDate, setCustomDate] = useState("");
  const [timeSlot, setTimeSlot] = useState("19:30");
  const [location, setLocation] = useState("徐汇滨江");
  const [customLocation, setCustomLocation] = useState("");
  const [food, setFood] = useState(FOOD_OPTIONS[2]);
  const [activityTiming, setActivityTiming] = useState<"饭前" | "饭后">("饭后");
  const [activity, setActivity] = useState(ACTIVITY_OPTIONS[0]);
  const [note, setNote] = useState("");
  const [events, setEvents] = useState<ActivityEvent[]>([]);
  const [latestPlan, setLatestPlan] = useState<DatePlan | null>(null);
  const [loadingFeed, setLoadingFeed] = useState(true);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState("");
  const [notificationPermission, setNotificationPermission] = useState<NotificationPermission | "unsupported">("default");
  const latestEventId = useRef(0);
  const hasLoaded = useRef(false);
  const dateChoices = useMemo(getDateChoices, []);
  const partner = person === "xia" ? "yu" : "xia";
  const selectedDate = dateChoice === "自选" && customDate
    ? new Intl.DateTimeFormat("zh-CN", { month: "long", day: "numeric", weekday: "short" }).format(new Date(`${customDate}T12:00:00`))
    : `${dateChoice} ${dateChoices.find((item) => item.label === dateChoice)?.caption ?? ""}`;
  const selectedLocation = location === "自定义地点" ? customLocation || "待商量地点" : location;

  useEffect(() => {
    if (typeof Notification === "undefined") {
      setNotificationPermission("unsupported");
    } else {
      setNotificationPermission(Notification.permission);
    }
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(""), 3000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const loadSharedSpace = useCallback(async () => {
    try {
      const response = await fetch(`/api/couple?code=${encodeURIComponent(COUPLE_CODE)}`, { cache: "no-store" });
      if (!response.ok) throw new Error("同步失败");
      const data = (await response.json()) as { events: ActivityEvent[]; latestPlan: DatePlan | null };
      const maxId = data.events[0]?.id ?? 0;
      if (hasLoaded.current && maxId > latestEventId.current) {
        const newPartnerEvent = data.events.find((event) => event.id > latestEventId.current && event.actor !== person);
        if (newPartnerEvent) {
          const message = `${newPartnerEvent.actorName}${newPartnerEvent.action}：${newPartnerEvent.detail}`;
          setToast(message);
          if (typeof Notification !== "undefined" && Notification.permission === "granted") {
            new Notification("对方有新动态", { body: message });
          }
        }
      }
      latestEventId.current = Math.max(latestEventId.current, maxId);
      hasLoaded.current = true;
      setEvents(data.events);
      setLatestPlan(data.latestPlan);
      setLoadingFeed(false);
    } catch {
      setLoadingFeed(false);
    }
  }, [person]);

  useEffect(() => {
    void loadSharedSpace();
    const timer = window.setInterval(() => void loadSharedSpace(), 4000);
    return () => window.clearInterval(timer);
  }, [loadSharedSpace]);

  const recordAction = async (action: string, detail: string, icon: string) => {
    try {
      await fetch("/api/couple", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind: "event",
          coupleCode: COUPLE_CODE,
          actor: person,
          actorName: PEOPLE[person].name,
          action,
          detail,
          icon,
        }),
      });
      await loadSharedSpace();
    } catch {
      setToast("这次操作暂时没有同步，请稍后重试");
    }
  };

  const chooseAndRecord = <T,>(setter: (value: T) => void, value: T, action: string, detail: string, icon: string) => {
    setter(value);
    void recordAction(action, detail, icon);
  };

  const savePlan = async () => {
    setSaving(true);
    try {
      const response = await fetch("/api/couple", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind: "plan",
          coupleCode: COUPLE_CODE,
          actor: person,
          actorName: PEOPLE[person].name,
          dateLabel: selectedDate,
          timeSlot,
          location: selectedLocation,
          food: food.name,
          foodIcon: food.icon,
          activityTiming,
          activity: activity.name,
          activityIcon: activity.icon,
          note: note.trim(),
        }),
      });
      if (!response.ok) throw new Error("保存失败");
      await loadSharedSpace();
      setToast(`已同步给${PEOPLE[partner].name}，等待对方回应`);
    } catch {
      setToast("保存失败，请稍后再试");
    } finally {
      setSaving(false);
    }
  };

  const requestNotifications = async () => {
    if (typeof Notification === "undefined") return;
    const result = await Notification.requestPermission();
    setNotificationPermission(result);
    if (result === "granted") setToast("提醒已开启，对方的新动态会第一时间告诉你");
  };

  const nextStep = () => setStep((current) => Math.min(4, current + 1));
  const previousStep = () => setStep((current) => Math.max(0, current - 1));

  return (
    <main className="app-shell">
      <div className="ambient ambient-one" />
      <div className="ambient ambient-two" />

      <section className="phone-surface">
        <header className="app-header">
          <button className="brand" onClick={() => { setTab("plan"); setStep(0); }} aria-label="回到约会首页">
            <span className="brand-mark" aria-hidden="true">♡</span>
            <span><strong>我们约会吧</strong><small>两个人的约会空间</small></span>
          </button>
          <div className="identity-switch" aria-label="切换当前身份">
            {(Object.keys(PEOPLE) as PersonId[]).map((id) => (
              <button
                key={id}
                className={person === id ? "identity active" : "identity"}
                onClick={() => setPerson(id)}
                aria-pressed={person === id}
                title={`切换为${PEOPLE[id].name}`}
              >
                <span className={`avatar ${PEOPLE[id].color}`}>{PEOPLE[id].initial}</span>
                <span>{PEOPLE[id].name}</span>
              </button>
            ))}
          </div>
        </header>

        {tab === "plan" ? (
          <div className="page-content plan-page">
            <div className="pair-strip">
              <span className="pair-avatars" aria-hidden="true">
                <span className="avatar coral">夏</span><span className="avatar ink">屿</span>
              </span>
              <span><small>情侣空间</small><strong>{COUPLE_CODE}</strong></span>
              <span className="live-dot"><i />实时同步</span>
            </div>

            {latestPlan && step === 0 && (
              <button className="latest-plan" onClick={() => setStep(4)}>
                <span className="latest-icon">{latestPlan.foodIcon}</span>
                <span><small>最近一次约会提议</small><strong>{latestPlan.dateLabel} · {latestPlan.location}</strong></span>
                <span className="chevron">›</span>
              </button>
            )}

            <div className="progress-wrap" aria-label={`当前第 ${step + 1} 步，共 5 步`}>
              <div className="progress-labels"><span>{step === 4 ? "确认约会" : `第 ${step + 1} 步`}</span><span>{step + 1} / 5</span></div>
              <div className="progress-track"><span style={{ width: `${((step + 1) / 5) * 100}%` }} /></div>
            </div>

            {step === 0 && (
              <section className="step-panel">
                <div className="section-heading">
                  <p>DATE & TIME</p>
                  <h1>想什么时候见面？</h1>
                  <span>选一个我们都能好好享受的时间。</span>
                </div>
                <div className="date-grid">
                  {dateChoices.map((item) => (
                    <button
                      key={item.label}
                      className={dateChoice === item.label ? "date-option selected" : "date-option"}
                      onClick={() => chooseAndRecord(setDateChoice, item.label, "选择了约会日期", `${item.label} ${item.caption}`, "📅")}
                    >
                      <strong>{item.label}</strong><span>{item.caption}</span>
                    </button>
                  ))}
                </div>
                {dateChoice === "自选" && (
                  <label className="field-label">选择日期<input type="date" value={customDate} onChange={(event) => setCustomDate(event.target.value)} /></label>
                )}
                <div className="subsection-title"><strong>几点碰面？</strong><span>当地时间</span></div>
                <div className="time-row">
                  {["18:30", "19:30", "20:30"].map((time) => (
                    <button key={time} className={timeSlot === time ? "time-pill selected" : "time-pill"} onClick={() => chooseAndRecord(setTimeSlot, time, "调整了见面时间", time, "⏰")}>{time}</button>
                  ))}
                </div>
              </section>
            )}

            {step === 1 && (
              <section className="step-panel">
                <div className="section-heading">
                  <p>PLACE</p>
                  <h1>在哪里碰面？</h1>
                  <span>先选个区域，下一步再决定吃什么。</span>
                </div>
                <div className="location-list">
                  {LOCATIONS.map((item) => (
                    <button key={item.name} className={location === item.name ? "location-option selected" : "location-option"} onClick={() => chooseAndRecord(setLocation, item.name, "选择了约会地点", item.name, item.icon)}>
                      <span className="option-icon">{item.icon}</span><span><strong>{item.name}</strong><small>{item.detail}</small></span><i />
                    </button>
                  ))}
                  <button className={location === "自定义地点" ? "location-option selected" : "location-option"} onClick={() => setLocation("自定义地点")}>
                    <span className="option-icon">⌖</span><span><strong>自定义地点</strong><small>输入你心里的那家店或区域</small></span><i />
                  </button>
                </div>
                {location === "自定义地点" && (
                  <label className="field-label">地点<input value={customLocation} onChange={(event) => setCustomLocation(event.target.value)} onBlur={() => customLocation && void recordAction("填写了约会地点", customLocation, "📍")} placeholder="例如：安福路 300 号" /></label>
                )}
              </section>
            )}

            {step === 2 && (
              <section className="step-panel">
                <div className="section-heading">
                  <p>FOOD</p>
                  <h1>这顿想吃什么？</h1>
                  <span>跟着今天的心情选，口味可以慢慢商量。</span>
                </div>
                <div className="choice-grid">
                  {FOOD_OPTIONS.map((item) => (
                    <button key={item.name} className={food.name === item.name ? "choice-tile selected" : "choice-tile"} onClick={() => chooseAndRecord(setFood, item, "想吃", item.name, item.icon)}>
                      <span>{item.icon}</span><strong>{item.name}</strong><i>✓</i>
                    </button>
                  ))}
                </div>
              </section>
            )}

            {step === 3 && (
              <section className="step-panel">
                <div className="section-heading">
                  <p>ACTIVITY</p>
                  <h1>还想一起做点什么？</h1>
                  <span>把普通的一天，安排成只属于你们的记忆。</span>
                </div>
                <div className="timing-toggle">
                  {(["饭前", "饭后"] as const).map((timing) => (
                    <button key={timing} className={activityTiming === timing ? "active" : ""} onClick={() => chooseAndRecord(setActivityTiming, timing, "安排活动时间", timing, "🕰️")}>{timing}</button>
                  ))}
                </div>
                <div className="choice-grid activity-grid">
                  {ACTIVITY_OPTIONS.map((item) => (
                    <button key={item.name} className={activity.name === item.name ? "choice-tile selected" : "choice-tile"} onClick={() => chooseAndRecord(setActivity, item, `想在${activityTiming}`, item.name, item.icon)}>
                      <span>{item.icon}</span><strong>{item.name}</strong><i>✓</i>
                    </button>
                  ))}
                </div>
              </section>
            )}

            {step === 4 && (
              <section className="step-panel summary-step">
                <div className="section-heading compact">
                  <p>OUR DATE</p>
                  <h1>这次约会，就这么定</h1>
                  <span>确认后会同步到{PEOPLE[partner].name}的动态并提醒对方。</span>
                </div>
                <div className="date-card">
                  <div className="date-card-top">
                    <span><small>由 {PEOPLE[person].name} 发起</small><strong>{selectedDate}</strong></span>
                    <span className="heart-stamp">♡</span>
                  </div>
                  <div className="summary-row"><span className="summary-icon">⏰</span><span><small>见面时间</small><strong>{timeSlot}</strong></span></div>
                  <div className="summary-row"><span className="summary-icon">📍</span><span><small>约会地点</small><strong>{selectedLocation}</strong></span></div>
                  <div className="summary-row"><span className="summary-icon">{food.icon}</span><span><small>晚餐想吃</small><strong>{food.name}</strong></span></div>
                  <div className="summary-row"><span className="summary-icon">{activity.icon}</span><span><small>{activityTiming}活动</small><strong>{activity.name}</strong></span></div>
                  <label className="note-field"><span>留一句话给对方</span><textarea value={note} onChange={(event) => setNote(event.target.value)} placeholder="比如：这次换我来订餐厅 :)" maxLength={80} /></label>
                  <div className="sync-note"><span className="mini-avatars"><i>夏</i><i>屿</i></span><span><strong>双方记录会保持同步</strong><small>{PEOPLE[partner].name}会在确认后收到提醒</small></span></div>
                </div>
              </section>
            )}

            <div className="step-actions">
              {step > 0 ? <button className="back-button" onClick={previousStep} aria-label="上一步">‹</button> : <span />}
              {step < 4 ? (
                <button className="primary-button" onClick={nextStep}>继续 <span>→</span></button>
              ) : (
                <button className="primary-button" onClick={savePlan} disabled={saving}>{saving ? "正在同步..." : "确认并提醒对方"} <span>♡</span></button>
              )}
            </div>
          </div>
        ) : (
          <div className="page-content feed-page">
            <div className="feed-heading">
              <div><p>SHARED MOMENTS</p><h1>我们的动态</h1><span>你们在这里的每个选择，彼此都能看见。</span></div>
              {notificationPermission !== "granted" && notificationPermission !== "unsupported" && (
                <button className="notification-button" onClick={requestNotifications} title="开启浏览器通知">🔔</button>
              )}
            </div>
            <div className="sync-status"><span><i /> 已同步</span><strong>情侣码 {COUPLE_CODE}</strong></div>
            {loadingFeed ? (
              <div className="feed-loading"><i /><i /><i /></div>
            ) : events.length ? (
              <div className="timeline">
                {events.map((event) => (
                  <article className="timeline-item" key={event.id}>
                    <span className={`avatar ${PEOPLE[event.actor]?.color ?? "ink"}`}>{PEOPLE[event.actor]?.initial ?? event.actorName.slice(0, 1)}</span>
                    <div><div className="event-meta"><strong>{event.actorName}</strong><time>{formatRelativeTime(event.createdAt)}</time></div><p>{event.action} <b>{event.detail}</b></p></div>
                    <span className="event-icon">{event.icon}</span>
                  </article>
                ))}
              </div>
            ) : (
              <div className="empty-state"><span>♡</span><strong>还没有共同动态</strong><p>做出第一个约会选择，它就会出现在这里。</p></div>
            )}
          </div>
        )}

        <nav className="bottom-nav" aria-label="主要导航">
          <button className={tab === "plan" ? "active" : ""} onClick={() => setTab("plan")}><span aria-hidden="true">♡</span><strong>约会</strong></button>
          <button className={tab === "feed" ? "active" : ""} onClick={() => setTab("feed")}><span aria-hidden="true">◷</span><strong>共同动态</strong>{events.some((event) => event.actor !== person) && <i />}</button>
        </nav>

        {toast && <div className="toast" role="status"><span>♡</span>{toast}</div>}
      </section>
    </main>
  );
}
