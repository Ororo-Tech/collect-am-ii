import { addDays, todayInLagos } from "./booking-form";
import { prisma } from "~/utils/database.server";

/**
 * How a built-in form is doing: how often it's opened (views), how often a
 * customer starts answering (starts), and how many responses it gets
 * (submissions, its booking requests). Counted per day in Lagos.
 */

export const STATS_DAYS = 30;

export async function recordFormVisit({
  formId,
  kind,
  now = new Date(),
}: {
  formId: string;
  kind: "views" | "starts";
  now?: Date;
}) {
  const day = todayInLagos(now);
  await prisma.bookingFormDay.upsert({
    create: { day, formId, [kind]: 1 },
    update: { [kind]: { increment: 1 } },
    where: { formId_day: { day, formId } },
  });
}

/** The last `days` days' views, starts and submissions, today included. */
export async function bookingFormStats({
  formId,
  days = STATS_DAYS,
  now = new Date(),
}: {
  formId: string;
  days?: number;
  now?: Date;
}) {
  const today = todayInLagos(now);
  const from = addDays(today, -(days - 1));
  const [visits, submissions] = await Promise.all([
    prisma.bookingFormDay.aggregate({
      _sum: { starts: true, views: true },
      where: { day: { gte: from }, formId },
    }),
    prisma.bookingRequest.count({
      where: {
        // From the start of the first day in Lagos (UTC+1).
        submittedAt: { gte: new Date(`${from}T00:00:00+01:00`) },
        sourceId: formId,
      },
    }),
  ]);
  return {
    days,
    starts: visits._sum.starts ?? 0,
    submissions,
    views: visits._sum.views ?? 0,
  };
}
