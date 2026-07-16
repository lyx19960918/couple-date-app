export const DAILY_QUESTIONS = [
  "最近哪一刻让你觉得被我好好爱着？",
  "如果明天可以立刻出发，你最想和我去哪里？",
  "你最喜欢我们相处时的哪个小习惯？",
  "最近有什么压力，是你希望我多理解一点的？",
  "哪一道菜最像我们两个人的故事？",
  "如果把今天留成一张照片，你希望画面里有什么？",
  "下一次约会，你最期待我准备什么小惊喜？",
  "我们一起完成过的哪件事最让你骄傲？",
  "你觉得我最近最可爱的瞬间是什么？",
  "今年结束前，你最想和我完成哪件事？",
  "哪首歌一响起，你就会想到我们？",
  "如果可以重温一次约会，你会选哪一次？",
];

export function shanghaiDateValue(date = new Date()) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Shanghai",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const value = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return `${value.year}-${value.month}-${value.day}`;
}

export function questionForDate(dateValue: string) {
  const dayNumber = Math.floor(new Date(`${dateValue}T12:00:00+08:00`).getTime() / 86_400_000);
  const id = Math.abs(dayNumber) % DAILY_QUESTIONS.length;
  return { id, text: DAILY_QUESTIONS[id] };
}
