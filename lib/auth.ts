import { env } from "cloudflare:workers";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { getDb } from "@/db";
import * as schema from "@/db/schema";

function createAuth() {
  const runtimeEnv = env as unknown as Record<string, string | undefined>;
  return betterAuth({
    appName: "我们约会吧",
    secret:
      runtimeEnv.BETTER_AUTH_SECRET ??
      process.env.BETTER_AUTH_SECRET ??
      "local-development-secret-change-before-production-2026",
    database: drizzleAdapter(getDb(), {
      provider: "sqlite",
      schema,
    }),
    emailAndPassword: {
      enabled: true,
      minPasswordLength: 8,
      maxPasswordLength: 128,
    },
    session: {
      expiresIn: 60 * 60 * 24 * 30,
      updateAge: 60 * 60 * 24,
    },
    trustedOrigins: [
      "http://localhost:3000",
      "http://localhost:3001",
      "https://couple-date-app.lyx19960918.workers.dev",
      "https://qinglv88.top",
      "https://www.qinglv88.top",
      "https://dating.qinglv88.top",
    ],
    advanced: {
      cookiePrefix: "couple-date",
    },
  });
}

type AuthInstance = ReturnType<typeof createAuth>;

let authInstance: AuthInstance | undefined;

export function getAuth(): AuthInstance {
  if (!authInstance) authInstance = createAuth();

  return authInstance;
}

export async function getRequestSession(request: Request) {
  return getAuth().api.getSession({ headers: request.headers });
}
