import { z } from "zod";

import type { BOOKING_FIELDS } from "./booking-fields";
import { answerText } from "./booking-fields";
import {
  BOOKING_FORM_SAMPLE_KEYS,
  COPY_FORM_PREFIX,
} from "./booking-form-samples";
import {
  BUILD_BOOKING_FORM_INTENT,
  CREATE_BOOKING_FORM_INTENT,
  MAX_ANSWER_LENGTH,
  MAX_ANSWERS,
  MAX_NOTIFY_EMAILS,
  SAVE_BOOKING_FORM_INTENT,
  SET_BOOKING_STATUS_INTENT,
} from "./bookings-constants";

z.config({ jitless: true });

const emailOrNull = z
  .string()
  .trim()
  .toLowerCase()
  .max(254)
  .nullish()
  .transform((value) =>
    value && z.email().safeParse(value).success ? value : null,
  );

/**
 * What a connected form's script posts for each response. Answers can be any
 * shape Google Forms gives (text, lists, grids) and are stored as text, cut
 * to `MAX_ANSWER_LENGTH` so one long message never loses a booking.
 */
export const bookingResponsePayloadSchema = z.object({
  answers: z
    .array(
      z.object({
        answer: z
          .unknown()
          .transform((value) => answerText(value).slice(0, MAX_ANSWER_LENGTH)),
        itemId: z.coerce.string().trim().min(1).max(64),
        question: z.string().trim().max(500),
      }),
    )
    .max(MAX_ANSWERS),
  respondentEmail: emailOrNull,
  responseId: z.string().trim().min(1).max(200),
  submittedAt: z.iso
    .datetime({ offset: true })
    .transform((value) => new Date(value)),
});

export type BookingResponsePayload = z.infer<
  typeof bookingResponsePayloadSchema
>;

export const createBookingFormSchema = z.object({
  intent: z.literal(CREATE_BOOKING_FORM_INTENT),
  name: z
    .string({ message: "bookings:forms.nameRequired" })
    .trim()
    .min(1, { message: "bookings:forms.nameRequired" })
    .max(100, { message: "bookings:forms.nameTooLong" }),
  workflowId: z.string().trim().optional().default(""),
});

export const buildBookingFormSchema = z.object({
  intent: z.literal(BUILD_BOOKING_FORM_INTENT),
  name: z
    .string({ message: "bookings:forms.nameRequired" })
    .trim()
    .min(1, { message: "bookings:forms.nameRequired" })
    .max(100, { message: "bookings:forms.nameTooLong" }),
  /** A sample's key, or "copy:<id>" to copy a connected form. */
  sample: z
    .union([
      z.enum(BOOKING_FORM_SAMPLE_KEYS),
      z.string().regex(new RegExp(`^${COPY_FORM_PREFIX}[A-Za-z0-9_-]{1,64}$`)),
    ])
    .default("eventBooking"),
  workflowId: z.string().trim().optional().default(""),
});

const mappedQuestion = z.string().trim().max(64).optional().default("");

/** Which question holds each detail; "" when the form doesn't ask it. */
const fieldMapInput = z
  .object({
    customerName: mappedQuestion,
    email: mappedQuestion,
    eventDate: mappedQuestion,
    eventTime: mappedQuestion,
    package: mappedQuestion,
    phone: mappedQuestion,
    venue: mappedQuestion,
    company: mappedQuestion,
    address: mappedQuestion,
    endDate: mappedQuestion,
    endTime: mappedQuestion,
  } satisfies Record<(typeof BOOKING_FIELDS)[number], typeof mappedQuestion>)
  .optional()
  .default({
    customerName: "",
    email: "",
    eventDate: "",
    eventTime: "",
    package: "",
    phone: "",
    venue: "",
    company: "",
    address: "",
    endDate: "",
    endTime: "",
  });

export const saveBookingFormSchema = z.object({
  intent: z.literal(SAVE_BOOKING_FORM_INTENT),
  name: z
    .string({ message: "bookings:forms.nameRequired" })
    .trim()
    .min(1, { message: "bookings:forms.nameRequired" })
    .max(100, { message: "bookings:forms.nameTooLong" }),
  notifyEmails: z
    .string()
    .optional()
    .default("")
    .transform((value) => [
      ...new Set(
        value
          .split(/[\s,;]+/)
          .map((email) => email.trim().toLowerCase())
          .filter(Boolean),
      ),
    ])
    .refine((emails) => emails.length <= MAX_NOTIFY_EMAILS, {
      message: "bookings:forms.tooManyEmails",
    })
    .refine(
      (emails) => emails.every((email) => z.email().safeParse(email).success),
      {
        message: "bookings:forms.emailInvalid",
      },
    ),
  paused: z
    .string()
    .optional()
    .transform((value) => value === "on"),
  recipientIds: z
    .union([z.string(), z.array(z.string())])
    .optional()
    .transform((value) => (value === undefined ? [] : [value].flat())),
  fieldMap: fieldMapInput,
  /** JSON from the pricing card; "" leaves the stored map alone. */
  quoteMap: z.string().max(50_000).optional().default(""),
  workflowId: z.string().trim().optional().default(""),
});

export const setBookingStatusSchema = z.object({
  intent: z.literal(SET_BOOKING_STATUS_INTENT),
  status: z.enum(["new", "declined", "spam"]),
});
