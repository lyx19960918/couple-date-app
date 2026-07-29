import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const root = new URL("../", import.meta.url);

async function source(path) {
  return readFile(new URL(path, root), "utf8");
}

test("includes account authentication and one-time couple pairing", async () => {
  const [page, route, auth, schema] = await Promise.all([
    source("app/page.tsx"),
    source("app/api/couple/route.ts"),
    source("lib/auth.ts"),
    source("db/schema.ts"),
  ]);

  assert.match(page, /authClient\.signUp\.email/);
  assert.match(page, /authClient\.signIn\.email/);
  assert.match(page, /rememberMe/);
  assert.match(page, /30 天内保持登录/);
  assert.match(page, /kind:\s*"create_couple"/);
  assert.match(page, /kind:\s*"join_couple"/);
  assert.match(page, /kind:\s*"cancel_couple"/);
  assert.match(page, /改用对方的邀请码/);
  assert.match(route, /shared\.members\.length !== 1/);
  assert.match(route, /inviteActive:\s*false/);
  assert.match(route, /getRequestSession/);
  assert.match(auth, /emailAndPassword:\s*\{/);
  assert.match(auth, /expiresIn:\s*60 \* 60 \* 24 \* 30/);
  assert.match(auth, /https:\/\/qinglv88\.top/);
  assert.match(auth, /https:\/\/www\.qinglv88\.top/);
  assert.match(auth, /https:\/\/dating\.qinglv88\.top/);
  assert.match(schema, /sqliteTable\(\s*"couples"/);
  assert.match(schema, /sqliteTable\(\s*"couple_members"/);
  assert.doesNotMatch(page, /LOVE-520/);
});

test("supports all-day 15-minute planning and durable history responses", async () => {
  const [page, route, schema, migration] = await Promise.all([
    source("app/page.tsx"),
    source("app/api/couple/route.ts"),
    source("db/schema.ts"),
    source("drizzle/0002_spicy_misty_knight.sql"),
  ]);

  assert.match(page, /type="time"\s+step=\{900\}/);
  assert.match(page, /type="date"/);
  assert.match(page, /placeholder="餐厅、商圈、球场或详细地址"/);
  assert.doesNotMatch(page, /const LOCATIONS/);
  assert.match(page, /STATUS_LABELS/);
  assert.match(page, /kind:\s*"respond"/);
  assert.match(route, /scheduledAt/);
  assert.match(route, /"accepted",\s*"declined"/);
  assert.match(schema, /status:\s*text\("status"\)/);
  assert.match(migration, /CREATE TABLE `user`/);
  assert.match(migration, /CREATE TABLE `couples`/);
  assert.match(migration, /ADD `scheduled_at`/);
});

test("supports daily couple interactions and shared wishes", async () => {
  const [page, route, schema, migration, interactions] = await Promise.all([
    source("app/page.tsx"),
    source("app/api/couple/route.ts"),
    source("db/schema.ts"),
    source("drizzle/0003_brief_hellcat.sql"),
    source("lib/interactions.ts"),
  ]);

  assert.match(page, /今天也靠近一点/);
  assert.match(page, /kind:\s*"mood"/);
  assert.match(page, /kind:\s*"daily_answer"/);
  assert.match(page, /kind:\s*"wishlist_add"/);
  assert.match(page, /kind:\s*"wishlist_vote"/);
  assert.match(page, /kind:\s*"milestone"/);
  assert.match(page, /className="bottom-nav four-tabs"/);
  assert.match(route, /answers\.length >= shared\.members\.length/);
  assert.match(schema, /"mood_checkins"/);
  assert.match(schema, /"daily_answers"/);
  assert.match(schema, /"wishlist_items"/);
  assert.match(schema, /"wishlist_votes"/);
  assert.match(schema, /"couple_milestones"/);
  assert.match(migration, /CREATE TABLE `couple_milestones`/);
  assert.match(interactions, /DAILY_QUESTIONS/);
});

test("is installable as a progressive web app", async () => {
  const [page, layout, manifest, serviceWorker, offline] = await Promise.all([
    source("app/page.tsx"),
    source("app/layout.tsx"),
    source("app/manifest.ts"),
    source("public/sw.js"),
    source("public/offline.html"),
  ]);

  assert.match(page, /beforeinstallprompt/);
  assert.match(page, /navigator\.serviceWorker\.register/);
  assert.match(page, /添加到主屏幕/);
  assert.match(layout, /appleWebApp/);
  assert.match(layout, /manifest:\s*"\/manifest\.webmanifest"/);
  assert.match(manifest, /display:\s*"standalone"/);
  assert.match(manifest, /icon-maskable-512\.png/);
  assert.match(serviceWorker, /couple-date-pwa-v2/);
  assert.match(serviceWorker, /\/offline/);
  assert.match(offline, /重新连接/);
});
