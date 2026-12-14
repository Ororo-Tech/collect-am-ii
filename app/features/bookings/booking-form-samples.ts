import type { BookingField } from "./booking-fields";
import type {
  BookingFormContent,
  FormQuestion,
  FormSection,
  QuestionType,
} from "./booking-form";
import { newFormItemId, newQuestion } from "./booking-form";

/**
 * Starting points for a new booking form. They describe common kinds of
 * request, not any one trade: the business renames options and links them to
 * its own products in the builder.
 */
export const BOOKING_FORM_SAMPLE_KEYS = [
  "eventBooking",
  "quoteRequest",
  "order",
  "blank",
] as const;
export type BookingFormSampleKey = (typeof BOOKING_FORM_SAMPLE_KEYS)[number];

function question(
  type: QuestionType,
  label: string,
  extra: Partial<Omit<FormQuestion, "options">> & { options?: string[] } = {},
): FormQuestion {
  const { options, ...rest } = extra;
  return {
    ...newQuestion(type),
    label,
    ...rest,
    ...(options
      ? {
          options: options.map((option) => ({
            id: newFormItemId(),
            label: option,
            productId: null,
          })),
        }
      : {}),
  };
}

const role = (value: BookingField) => ({ required: true, role: value });

function section(title: string, questions: FormQuestion[]): FormSection {
  return { description: "", id: newFormItemId(), questions, title };
}

const yourDetails = () =>
  section("Your details", [
    question("shortText", "Full name", role("customerName")),
    question("phone", "Phone / WhatsApp", role("phone")),
    question("email", "Email", { role: "email" }),
  ]);

const THANKS =
  "Thanks! We've received your request and will be in touch shortly.";

/** A new form's content from a sample, with fresh ids every time. */
export function bookingFormSample(
  key: BookingFormSampleKey,
): BookingFormContent {
  const settings = { cautionMinor: null };
  switch (key) {
    case "eventBooking":
      return {
        intro: "Tell us about your event and we'll confirm your date.",
        sections: [
          yourDetails(),
          section("Your event", [
            question("choice", "Which package would you like?", {
              ...role("package"),
              options: ["Basic", "Standard", "Premium"],
            }),
            question("date", "Event date", {
              ...role("eventDate"),
              minDaysAhead: 2,
            }),
            question("time", "Start time", role("eventTime")),
            question("address", "Venue / full address", role("venue")),
            question("number", "Number of guests", { max: 500, min: 0 }),
            question("longText", "Anything else we should know?"),
          ]),
        ],
        settings,
        thanks: THANKS,
      };
    case "quoteRequest":
      return {
        intro: "Tell us what you need and we'll send you a quote.",
        sections: [
          yourDetails(),
          section("What you need", [
            question("choice", "Which service do you need?", {
              ...role("package"),
              options: ["Service one", "Service two", "Something else"],
            }),
            question("longText", "Describe the job", { required: true }),
            question("address", "Where is the job?", { role: "venue" }),
            question("date", "Preferred date", {
              minDaysAhead: 1,
              role: "eventDate",
            }),
            question("shortText", "Budget (optional)"),
          ]),
        ],
        settings,
        thanks: THANKS,
      };
    case "order":
      return {
        intro: "Place your order and we'll confirm it with an invoice.",
        sections: [
          yourDetails(),
          section("Your order", [
            question("choice", "What would you like to order?", {
              ...role("package"),
              options: ["Item one", "Item two"],
            }),
            question("number", "Quantity", {
              max: 100,
              min: 1,
              required: true,
            }),
            question("address", "Delivery address", role("venue")),
            question("date", "Delivery date", {
              minDaysAhead: 1,
              role: "eventDate",
            }),
            question("longText", "Notes"),
          ]),
        ],
        settings,
        thanks: THANKS,
      };
    case "blank":
      return {
        intro: "",
        sections: [yourDetails()],
        settings,
        thanks: THANKS,
      };
  }
}
