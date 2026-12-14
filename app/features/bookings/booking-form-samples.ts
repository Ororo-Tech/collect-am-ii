import type { BookingField } from "./booking-fields";
import type {
  BookingFormContent,
  FormQuestion,
  FormSection,
  QuestionType,
} from "./booking-form";
import {
  DEFAULT_FORM_SETTINGS,
  newFormItemId,
  newOption,
  newQuestion,
} from "./booking-form";

/**
 * Starting points for a new booking form. They describe common kinds of
 * request, not any one trade: the business renames options and links them to
 * its own products in the builder.
 */
export const BOOKING_FORM_SAMPLE_KEYS = [
  "eventBooking",
  "appointment",
  "rental",
  "registration",
  "quoteRequest",
  "order",
  "blank",
] as const;
export type BookingFormSampleKey = (typeof BOOKING_FORM_SAMPLE_KEYS)[number];

export const isSampleKey = (value: string): value is BookingFormSampleKey =>
  (BOOKING_FORM_SAMPLE_KEYS as readonly string[]).includes(value);

/** "copy:<sourceId>" starts a form from a connected form's questions. */
export const COPY_FORM_PREFIX = "copy:";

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
          options: options.map((option) => newOption(option)),
        }
      : {}),
  };
}

const role = (value: BookingField) => ({ required: true, role: value });

function section(title: string, questions: FormQuestion[]): FormSection {
  return {
    description: "",
    id: newFormItemId(),
    questions,
    showIf: null,
    title,
  };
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
  const settings = DEFAULT_FORM_SETTINGS;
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
    case "appointment": {
      const firstVisit = question("yesNo", "Is this your first visit?", {
        required: true,
      });
      return {
        intro: "Pick a service and a time that suits you.",
        sections: [
          yourDetails(),
          section("Your appointment", [
            question("choice", "Which service would you like?", {
              ...role("package"),
              options: ["Service one", "Service two", "Service three"],
            }),
            question("date", "Day", {
              ...role("eventDate"),
              maxDaysAhead: 60,
              minDaysAhead: 1,
            }),
            question("time", "Preferred time", role("eventTime")),
            firstVisit,
            question("shortText", "How did you hear about us?", {
              showIf: { optionIds: ["yes"], questionId: firstVisit.id },
            }),
            question("longText", "Anything we should know beforehand?"),
          ]),
        ],
        settings,
        thanks: "Thanks! We'll confirm your appointment shortly.",
      };
    }
    case "rental": {
      const handover = question("choice", "Delivery or pick-up?", {
        options: ["Delivery", "Pick-up"],
        required: true,
      });
      const delivery = handover.options[0]?.id ?? "";
      return {
        intro: "Tell us what you'd like to rent and for which days.",
        sections: [
          yourDetails(),
          section("Your rental", [
            question("choice", "What would you like to rent?", {
              ...role("package"),
              options: ["Item one", "Item two", "Item three"],
            }),
            question("dateRange", "Rental dates", {
              ...role("eventDate"),
              minDaysAhead: 1,
              minLength: 1,
            }),
            question("number", "How many?", {
              max: 50,
              min: 1,
              required: true,
            }),
            handover,
            question("address", "Delivery address", {
              required: true,
              role: "venue",
              showIf: { optionIds: [delivery], questionId: handover.id },
            }),
            question("file", "A photo of your ID", {
              help: "We check it when you collect or receive the items.",
            }),
          ]),
        ],
        settings,
        thanks: THANKS,
      };
    }
    case "registration": {
      const dietary = question("yesNo", "Any dietary needs?");
      return {
        intro: "Register for a place. We'll send your confirmation by email.",
        sections: [
          section("Your details", [
            question("shortText", "Full name", role("customerName")),
            question("email", "Email", role("email")),
            question("phone", "Phone / WhatsApp", { role: "phone" }),
            question("shortText", "Company or organisation", {
              role: "company",
            }),
          ]),
          section("Your registration", [
            question("choice", "Which ticket?", {
              ...role("package"),
              options: ["Standard", "VIP", "Student"],
            }),
            question("number", "Number of places", {
              max: 20,
              min: 1,
              required: true,
            }),
            dietary,
            question("longText", "Tell us about your dietary needs", {
              showIf: { optionIds: ["yes"], questionId: dietary.id },
            }),
          ]),
        ],
        settings,
        thanks: "Thanks for registering! Look out for your confirmation.",
      };
    }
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
