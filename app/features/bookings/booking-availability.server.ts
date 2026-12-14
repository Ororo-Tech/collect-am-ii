import { addDays, todayInLagos } from "./booking-form";
import { prisma } from "~/utils/database.server";

/**
 * Which days an organization can be booked for. An availability is shared
 * by the forms that book the same people or things: a day is unavailable
 * when it's blocked by hand, or when as many bookings for it have become
 * deals as the day can take. Requests don't hold a day; deals do, and a
 * cancelled deal frees its day.
 */

/** How far ahead customers are shown full days. */
export const AVAILABILITY_HORIZON_DAYS = 400;
export const MAX_BLOCKED_DATES = 366;
export const MAX_PER_DAY = 1000;

const DAY = /^\d{4}-\d{2}-\d{2}$/;

/** "2026-12-19" in Lagos for a moment. */
function lagosDay(at: Date) {
  return todayInLagos(at);
}

export async function retrieveAvailabilities(organizationId: string) {
  return await prisma.bookingAvailability.findMany({
    include: { _count: { select: { forms: true } } },
    orderBy: { createdAt: "asc" },
    where: { organizationId },
  });
}

/** Days blocked by hand, cleaned: valid, unique, sorted, none in the past. */
export function cleanBlockedDates(
  values: readonly string[],
  today = todayInLagos(),
) {
  return [...new Set(values.map((value) => value.trim()))]
    .filter(
      (value) =>
        DAY.test(value) && !Number.isNaN(Date.parse(value)) && value >= today,
    )
    .sort()
    .slice(0, MAX_BLOCKED_DATES);
}

/**
 * Saves an availability: a new one, or the one with `availabilityId`. Every
 * form that uses it changes with it.
 */
export async function saveAvailability({
  organizationId,
  availabilityId,
  name,
  perDay,
  blockedDates,
}: {
  organizationId: string;
  availabilityId: string | null;
  name: string;
  perDay: number | null;
  blockedDates: string[];
}) {
  const data = {
    blockedDates: cleanBlockedDates(blockedDates),
    name: name.trim().slice(0, 100) || "Availability",
    perDay:
      perDay === null
        ? null
        : Math.min(MAX_PER_DAY, Math.max(1, Math.round(perDay))),
  };
  if (availabilityId) {
    const { count } = await prisma.bookingAvailability.updateMany({
      data,
      where: { id: availabilityId, organizationId },
    });
    return count === 0 ? null : availabilityId;
  }
  const created = await prisma.bookingAvailability.create({
    data: { ...data, organizationId },
  });
  return created.id;
}

/** Points a built-in form at an availability, or at none. */
export async function setFormAvailability({
  organizationId,
  sourceId,
  availabilityId,
}: {
  organizationId: string;
  sourceId: string;
  availabilityId: string | null;
}) {
  if (availabilityId) {
    const found = await prisma.bookingAvailability.findFirst({
      select: { id: true },
      where: { id: availabilityId, organizationId },
    });
    if (!found) return false;
  }
  const { count } = await prisma.bookingForm.updateMany({
    data: { availabilityId },
    where: { source: { kind: "native", organizationId }, sourceId },
  });
  return count > 0;
}

/**
 * How many bookings that became deals fall on each day, for the forms that
 * share an availability. Deals that were cancelled don't count.
 */
export async function bookedDealsPerDay({
  availabilityId,
  from,
  to,
}: {
  availabilityId: string;
  from: string;
  to: string;
}) {
  const deals = await prisma.deal.findMany({
    select: { eventAt: true },
    where: {
      bookingRequest: { source: { form: { availabilityId } } },
      // A day's span in Lagos, give or take, then counted by its Lagos day.
      eventAt: {
        gte: new Date(`${addDays(from, -1)}T00:00:00Z`),
        lt: new Date(`${addDays(to, 2)}T00:00:00Z`),
      },
      status: { not: "cancelled" },
    },
  });
  const counts = new Map<string, number>();
  for (const deal of deals) {
    if (!deal.eventAt) continue;
    const day = lagosDay(deal.eventAt);
    if (day < from || day > to) continue;
    counts.set(day, (counts.get(day) ?? 0) + 1);
  }
  return counts;
}

/**
 * The days an availability can't take a booking, from `from` for the
 * horizon: blocked by hand, or full.
 */
export async function unavailableDays({
  availabilityId,
  from = todayInLagos(),
  days = AVAILABILITY_HORIZON_DAYS,
}: {
  availabilityId: string | null;
  from?: string;
  days?: number;
}) {
  if (!availabilityId) return [];
  const availability = await prisma.bookingAvailability.findUnique({
    where: { id: availabilityId },
  });
  if (!availability) return [];
  const to = addDays(from, days);
  const closed = new Set(
    availability.blockedDates.filter((day) => day >= from && day <= to),
  );
  if (availability.perDay !== null) {
    const counts = await bookedDealsPerDay({ availabilityId, from, to });
    for (const [day, count] of counts) {
      if (count >= availability.perDay) closed.add(day);
    }
  }
  return [...closed].sort();
}

/**
 * Whether the day a booking asks for is already full or closed, for the
 * response page and the assistant. Null when its form has no availability.
 */
export async function bookingDayIsTaken({
  bookingId,
  organizationId,
}: {
  bookingId: string;
  organizationId: string;
}) {
  const booking = await prisma.bookingRequest.findFirst({
    select: {
      _count: { select: { deals: true } },
      eventDate: true,
      source: { select: { form: { select: { availabilityId: true } } } },
    },
    where: { id: bookingId, organizationId },
  });
  const availabilityId = booking?.source.form?.availabilityId ?? null;
  // Once it has a deal it holds its own day.
  if (
    !booking ||
    booking._count.deals > 0 ||
    !availabilityId ||
    !DAY.test(booking.eventDate)
  ) {
    return null;
  }
  const taken = await unavailableDays({
    availabilityId,
    days: 0,
    from: booking.eventDate,
  });
  return taken.includes(booking.eventDate);
}
