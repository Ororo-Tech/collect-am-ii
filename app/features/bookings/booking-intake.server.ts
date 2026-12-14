import { z } from "zod";

import type { BookingAnswer } from "./booking-fields";
import {
  extractBookingDetails,
  guessFieldMap,
  parseFieldMap,
} from "./booking-fields";
import type { BookingResponsePayload } from "./bookings-schemas";
import { normalizePhone } from "~/features/customers/phone";
import { Prisma } from "~/generated/client";
import { prisma } from "~/utils/database.server";

export class BookingIntakeError extends Error {
  constructor(readonly code: "formNotFound" | "formPaused") {
    super(code);
    this.name = "BookingIntakeError";
  }
}

function validEmail(value: string) {
  const email = value.trim().toLowerCase();
  return email && z.email().safeParse(email).success ? email : null;
}

type Tx = Parameters<Parameters<typeof prisma.$transaction>[0]>[0];

/**
 * The customer a booking belongs to: the one with its email, then the one with
 * its phone number, otherwise a new one. A matched customer without an email
 * gets this one. Returns null when the booking has no name, email or phone.
 */
async function findOrCreateCustomer(
  tx: Tx,
  {
    organizationId,
    name,
    email,
    phone,
    formName,
    company,
    address,
  }: {
    organizationId: string;
    name: string;
    email: string | null;
    phone: string;
    formName: string;
    company: string;
    address: string;
  },
) {
  if (email) {
    const byEmail = await tx.customer.findUnique({
      where: { organizationId_email: { email, organizationId } },
    });
    if (byEmail) return byEmail;
  }

  const phoneNormalized = normalizePhone(phone);
  if (phoneNormalized) {
    const byPhone = await tx.customer.findFirst({
      orderBy: { updatedAt: "desc" },
      where: { archivedAt: null, organizationId, phoneNormalized },
    });
    if (byPhone) {
      return byPhone.email || !email
        ? byPhone
        : await tx.customer.update({
            data: { email },
            where: { id: byPhone.id },
          });
    }
  }

  if (!name && !email && !phoneNormalized) {
    return null;
  }
  return await tx.customer.create({
    data: {
      email,
      billingAddress: address,
      companyName: company,
      name: name || email || phone,
      notes: `Added from the booking form "${formName}".`,
      organizationId,
      phone,
      phoneNormalized,
    },
  });
}

function isUniqueViolation(error: unknown) {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === "P2002"
  );
}

/**
 * Saves one response from a connected form. The same response twice returns
 * the booking from the first time. The first response a form sends also sets
 * its field map from the question titles, for the business to check.
 */
export async function receiveBookingResponse({
  organizationId,
  sourceId,
  payload,
  formVersionId,
}: {
  organizationId: string;
  sourceId: string;
  payload: Omit<BookingResponsePayload, "answers"> & {
    answers: BookingAnswer[];
  };
  /** For a built-in form: the published version the customer answered. */
  formVersionId?: string;
}) {
  const source = await prisma.bookingSource.findFirst({
    where: { archivedAt: null, id: sourceId, organizationId },
  });
  if (!source) {
    throw new BookingIntakeError("formNotFound");
  }
  if (source.pausedAt) {
    throw new BookingIntakeError("formPaused");
  }

  const findExisting = () =>
    prisma.bookingRequest.findUnique({
      where: {
        sourceId_externalId: { externalId: payload.responseId, sourceId },
      },
    });
  const existing = await findExisting();
  if (existing) {
    return { booking: existing, created: false };
  }

  const answers: BookingAnswer[] = payload.answers;
  // A built-in form's questions and field map are set when it's published;
  // a Google Form's come from the responses it sends.
  const fromGoogle = source.kind === "googleForm";
  const questions = answers.map(({ itemId, question }) => ({
    itemId,
    question,
  }));
  const storedMap = parseFieldMap(source.fieldMap);
  const guessedMap =
    fromGoogle && Object.keys(storedMap).length === 0
      ? guessFieldMap(questions)
      : null;
  const details = extractBookingDetails(answers, guessedMap ?? storedMap);
  const email = validEmail(details.email) ?? payload.respondentEmail;

  const save = () =>
    prisma.$transaction(async (tx) => {
      const customer = await findOrCreateCustomer(tx, {
        address: details.address,
        company: details.company,
        email,
        formName: source.name,
        name: details.customerName,
        organizationId,
        phone: details.phone,
      });
      const booking = await tx.bookingRequest.create({
        data: {
          answers,
          address: details.address,
          company: details.company,
          customerId: customer?.id ?? null,
          customerName: details.customerName,
          endDate: details.endDate,
          endTime: details.endTime,
          email,
          eventDate: details.eventDate,
          eventTime: details.eventTime,
          externalId: payload.responseId,
          formVersionId: formVersionId ?? null,
          organizationId,
          packageAnswer: details.package,
          phone: details.phone,
          respondentEmail: payload.respondentEmail,
          sourceId,
          submittedAt: payload.submittedAt,
          venue: details.venue,
        },
      });
      await tx.bookingSource.update({
        data: {
          lastReceivedAt: new Date(),
          ...(fromGoogle ? { questions } : {}),
          ...(guessedMap ? { fieldMap: guessedMap } : {}),
        },
        where: { id: sourceId },
      });
      return booking;
    });

  try {
    return { booking: await save(), created: true };
  } catch (error) {
    if (!isUniqueViolation(error)) throw error;
    // The same response arrived twice at once, or a customer with this email
    // was added at the same moment. Either way, one more look settles it.
    const raced = await findExisting();
    if (raced) return { booking: raced, created: false };
    return { booking: await save(), created: true };
  }
}
