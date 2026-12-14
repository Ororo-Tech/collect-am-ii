import { Section, Text } from "@react-email/components";

import { parseAnswers } from "./booking-fields";
import { parseBookingFormContent } from "./booking-form";
import type { EmailSender } from "~/components/email/email-layout";
import { EmailLayout, EmailText } from "~/components/email/email-layout";
import { emailSenderFor } from "~/features/documents/letterhead-email.server";
import { prisma } from "~/utils/database.server";
import { sendEmail } from "~/utils/email.server";

type BookingReceivedEmailProps = {
  appName: string;
  sender: EmailSender;
  formName: string;
  customerName: string;
  message: string;
  answers: { question: string; answer: string }[];
  contact: string;
};

/**
 * Tells a customer their booking form response arrived, in the business's
 * letterhead, with their answers so they have a copy.
 */
export function BookingReceivedEmail({
  appName,
  sender,
  formName,
  customerName,
  message,
  answers,
  contact,
}: BookingReceivedEmailProps) {
  return (
    <EmailLayout
      appName={appName}
      footer={`You're getting this because you filled in ${formName} for ${sender.name}.`}
      preview={`${sender.name} received your request`}
      sender={sender}
    >
      <EmailText>{customerName ? `Hi ${customerName},` : "Hi,"}</EmailText>
      <EmailText>{message}</EmailText>
      <Section style={{ margin: "8px 0 24px" }}>
        {answers.map((answer) => (
          <Text
            key={`${answer.question}-${answer.answer}`}
            style={{ fontSize: "14px", margin: "0 0 8px" }}
          >
            <span style={{ color: "#6b7280" }}>{answer.question}: </span>
            {answer.answer}
          </Text>
        ))}
      </Section>
      {contact ? <EmailText muted>{contact}</EmailText> : null}
    </EmailLayout>
  );
}

const DEFAULT_MESSAGE =
  "We've received your request and will be in touch shortly.";

/**
 * Emails the customer a copy of what they sent through a built-in booking
 * form, when they gave an email address. Returns whether an email went out.
 */
export async function sendBookingReceivedEmail({
  bookingId,
  appName,
}: {
  bookingId: string;
  appName: string;
}) {
  const booking = await prisma.bookingRequest.findUnique({
    include: {
      formVersion: { select: { content: true } },
      organization: {
        select: { billingEmail: true, id: true, imageUrl: true, name: true },
      },
      source: { select: { name: true } },
    },
    where: { id: bookingId },
  });
  if (!booking?.email || !booking.formVersion) return false;

  const { organization } = booking;
  const sender = await emailSenderFor({
    organization: {
      billingEmail: organization.billingEmail,
      imageUrl: organization.imageUrl ?? "",
      name: organization.name,
    },
    organizationId: organization.id,
  });
  const content = parseBookingFormContent(booking.formVersion.content);
  const letterhead = await prisma.letterhead.findUnique({
    select: { email: true, phone: true },
    where: { organizationId: organization.id },
  });
  const contact = [
    letterhead?.phone,
    letterhead?.email || organization.billingEmail,
  ]
    .filter(Boolean)
    .join(" · ");
  const result = await sendEmail({
    idempotencyKey: `booking-received-${booking.id}`,
    react: (
      <BookingReceivedEmail
        answers={parseAnswers(booking.answers).map(({ question, answer }) => ({
          answer,
          question,
        }))}
        appName={appName}
        contact={
          contact ? `Questions? Reach ${sender.name} on ${contact}.` : ""
        }
        customerName={booking.customerName}
        formName={booking.source.name}
        message={content.thanks.trim() || DEFAULT_MESSAGE}
        sender={sender}
      />
    ),
    replyTo: letterhead?.email || organization.billingEmail || undefined,
    subject: `We received your request · ${sender.name}`,
    to: booking.email,
  });
  return result.status === "success";
}
