import {
  NewsletterCategory,
  NewsletterDispatchStatus,
  NewsletterSubscriberStatus,
  PostType,
} from "@prisma/client";
import { prisma } from "../src/lib/utils/prisma";
import { demoDate } from "./seed-data/demo-time";

async function seedPost(
  slug: string,
  title: string,
  options: { internal: boolean; days: number },
) {
  const data = { date: demoDate(options.days), internal: options.internal };
  return prisma.post.upsert({
    where: { slug },
    update: data,
    create: {
      slug,
      type: PostType.BLOG,
      title,
      excerpt: "Demo-Beitrag",
      body: "Beispieltext zum Testen.",
      ...data,
    },
  });
}

async function seedSubscriber(
  category: NewsletterCategory,
  confirmed: boolean,
) {
  const key = `${category.toLowerCase()}-${confirmed ? "ja" : "nein"}`;
  const email = `abo.${key}@example.org`;
  return prisma.newsletterSubscriber.upsert({
    where: { email },
    update: {},
    create: {
      email,
      categories: [category],
      status: confirmed
        ? NewsletterSubscriberStatus.CONFIRMED
        : NewsletterSubscriberStatus.PENDING,
      manageToken: `demo-abo-${key}`,
      confirmationSentAt: demoDate(-4),
      confirmedAt: confirmed ? demoDate(-4) : null,
    },
  });
}

/** Umfrage-Beitrag, interner und öffentlicher Beitrag, Abonnent:innen je
 * Kategorie (bestätigt und unbestätigt) und ein versendeter Dispatch-Job. */
export async function seedDemoNewsExtras() {
  const survey = await seedPost("demo-umfrage", "Demo-Umfrage: Wunschspiele", {
    internal: true,
    days: -1,
  });
  await seedPost("demo-intern", "Demo: interner Beitrag", {
    internal: true,
    days: -2,
  });
  const news = await seedPost(
    "demo-oeffentlich",
    "Demo: öffentlicher Beitrag",
    { internal: false, days: -3 },
  );
  const details = {
    deadline: demoDate(14),
    editLink: "https://example.org/umfrage/bearbeiten",
    analysisLink: "https://example.org/umfrage/auswerten",
  };
  await prisma.postSurveyDetails.upsert({
    where: { postId: survey.id },
    update: details,
    create: { postId: survey.id, ...details },
  });

  for (const category of Object.values(NewsletterCategory)) {
    await seedSubscriber(category, false);
    const subscriber = await seedSubscriber(category, true);
    if (category !== NewsletterCategory.NEWS) continue;
    const job = { postId: news.id, subscriberId: subscriber.id };
    await prisma.newsletterDispatchJob.upsert({
      where: { postId_subscriberId: job },
      update: {},
      create: {
        ...job,
        status: NewsletterDispatchStatus.SENT,
        attempts: 1,
        sentAt: demoDate(-3),
      },
    });
  }
  console.log("Demo-Daten für News und Newsletter angelegt.");
}
