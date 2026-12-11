import { SystemNotificationType } from "@prisma/client";
import { prisma } from "../src/lib/utils/prisma";
import { LOGIN_EMAIL_PREFIX } from "../src/lib/auth/rate-limit-alerts";
import { demoDate } from "./seed-data/demo-time";
import type { DemoContext } from "./seed-demo-context";

const LOCKED_EMAIL = "gesperrt@example.org";
const PAGES = ["/", "/ludothek", "/news", "/ueber-uns"];
const PAGE_VIEW_DAYS = 28;

async function seedNotificationAndLinks() {
  await prisma.systemNotification.upsert({
    where: { id: "demo-banner" },
    update: { isActive: true },
    create: {
      id: "demo-banner",
      name: "Demo-Banner",
      type: SystemNotificationType.INFO,
      closeable: "TEMPORARY",
      message: "Dies ist eine Testinstanz mit Demodaten.",
    },
  });
  await prisma.importantLink.upsert({
    where: { id: "demo-link" },
    update: {},
    create: {
      id: "demo-link",
      title: "BoardGameGeek",
      targetUrl: "https://boardgamegeek.com",
    },
  });
}

/** Besucherstatistik über vier Wochen. */
async function seedPageViews() {
  for (let day = 0; day < PAGE_VIEW_DAYS; day += 1) {
    for (let view = 0; view <= day % 3; view += 1) {
      const id = `demo-view-${day}-${view}`;
      const createdAt = demoDate(-day, 10 + view);
      await prisma.pageView.upsert({
        where: { id },
        update: { createdAt },
        create: {
          id,
          path: PAGES[(day + view) % PAGES.length],
          browser: view % 2 === 0 ? "Firefox" : "Chrome",
          device: day % 2 === 0 ? "Desktop" : "Mobile",
          createdAt,
        },
      });
    }
  }
}

/** Ein gesperrtes Login und ein Eintrag im Login-Protokoll. */
async function seedLogins(context: DemoContext) {
  const key = `${LOGIN_EMAIL_PREFIX}${LOCKED_EMAIL}`;
  const lock = {
    failCount: 10,
    currentCooldownSecs: 3600,
    lastFailedAt: demoDate(0),
    manuallyLockedAt: demoDate(0),
  };
  await prisma.rateLimitAttempt.upsert({
    where: { key },
    update: lock,
    create: { key, ...lock },
  });
  const at = demoDate(-1);
  await prisma.loginLog.upsert({
    where: { id: "demo-login" },
    update: { at },
    create: {
      id: "demo-login",
      neonAuthUserId: context.adminUserId,
      userAgent: "Demo-Browser",
      at,
    },
  });
}

export async function seedDemoAdminExtras(context: DemoContext) {
  await seedNotificationAndLinks();
  await seedPageViews();
  await seedLogins(context);
  console.log("Demo-Daten für Admin und Betrieb angelegt.");
}
