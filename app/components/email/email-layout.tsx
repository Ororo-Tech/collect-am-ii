import {
  Body,
  Button,
  Column,
  Container,
  Head,
  Hr,
  Html,
  Img,
  Preview,
  Row,
  Section,
  Text,
} from "@react-email/components";
import type { CSSProperties, ReactNode } from "react";
import { createContext, useContext } from "react";

/** The app's primary colour, as hex for email clients. */
export const EMAIL_PRIMARY = "#153F32";

/**
 * The app's logo, served by the app itself so a domain change only needs a new
 * `APP_URL`. Email clients fetch it from the internet, so on localhost it
 * shows as a missing image: fine for development.
 */
function appLogoUrl() {
  return `${(process.env.APP_URL ?? "").replace(/\/$/, "")}/sequai-logo-email.png`;
}

const colors = {
  border: "#DDE9DF",
  faint: "#a1a1aa",
  muted: "#55645C",
  page: "#F5F6EF",
  subtle: "#5E6D65",
  text: "#26332D",
};

const fontFamily =
  "Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";

/** The business an email is sent on behalf of. */
export type EmailSender = {
  name: string;
  /** The organization's logo; left out when it isn't a full https address. */
  logoUrl?: string | null;
  /** The business's main colour for buttons, when white text reads on it. */
  accentColor?: string | null;
};

/** The button colour: the business's, else the app's. */
const ButtonColor = createContext(EMAIL_PRIMARY);

/** Only absolute https images load in email clients. */
function usableLogo(url: string | null | undefined) {
  return url && /^https:\/\//i.test(url) ? url : null;
}

/** "Mascot 'N' Momentz" → "MM", for businesses without a logo. */
function initials(name: string) {
  const letters = name
    .split(/\s+/)
    .map((word) => word.replace(/[^\p{L}\p{N}]/gu, "")[0])
    .filter(Boolean);
  return (letters.slice(0, 2).join("") || "?").toUpperCase();
}

function HeaderMark({
  name,
  logoUrl,
}: {
  name: string;
  logoUrl: string | null;
}) {
  return (
    <Section style={{ marginBottom: "24px" }}>
      <Row>
        <Column style={{ width: "52px" }}>
          {logoUrl ? (
            <Img
              alt=""
              height="40"
              src={logoUrl}
              style={{
                borderRadius: "10px",
                display: "block",
                objectFit: "contain",
              }}
              width="40"
            />
          ) : (
            <Text
              style={{
                backgroundColor: colors.text,
                borderRadius: "10px",
                color: "#ffffff",
                fontSize: "15px",
                fontWeight: 600,
                height: "40px",
                lineHeight: "40px",
                margin: 0,
                textAlign: "center",
                width: "40px",
              }}
            >
              {initials(name)}
            </Text>
          )}
        </Column>
        <Column>
          <Text
            style={{
              color: colors.text,
              fontSize: "17px",
              fontWeight: 600,
              margin: 0,
            }}
          >
            {name}
          </Text>
        </Column>
      </Row>
    </Section>
  );
}

/** The app's full logo (wordmark and arrow), at the top of the app's own emails. */
function AppHeader({ appName }: { appName: string }) {
  return (
    <Section style={{ marginBottom: "24px" }}>
      <Img
        alt={appName}
        height="40"
        src={appLogoUrl()}
        style={{ display: "block" }}
        width="96"
      />
    </Section>
  );
}

/** "Powered by", then the app's full logo, under a business's email. */
function PoweredBy({ appName }: { appName: string }) {
  return (
    <Section style={{ marginTop: "24px", textAlign: "center" }}>
      <Text
        style={{ color: colors.faint, fontSize: "11px", margin: "0 0 6px" }}
      >
        Powered by
      </Text>
      <Img
        alt={appName}
        height="30"
        src={appLogoUrl()}
        style={{ display: "block", margin: "0 auto" }}
        width="72"
      />
    </Section>
  );
}

/**
 * The frame every email the app sends sits in: a logo, a white card for the
 * content and a short footer. Emails to the business's own team show the app's
 * logo at the top. Emails a business sends its customers pass `sender`: its
 * logo and name go at the top, and "Powered by" the app at the bottom.
 */
export function EmailLayout({
  preview,
  appName,
  footer,
  sender,
  children,
}: {
  /** The line inboxes show next to the subject. */
  preview: string;
  appName: string;
  footer?: ReactNode;
  /** The business the email is from, when it isn't from the app itself. */
  sender?: EmailSender;
  children: ReactNode;
}) {
  return (
    <ButtonColor.Provider value={sender?.accentColor || EMAIL_PRIMARY}>
      <Html dir="ltr" lang="en">
        <Head />
        <Preview>{preview}</Preview>
        <Body
          style={{
            backgroundColor: colors.page,
            fontFamily,
            margin: 0,
            padding: "32px 12px",
          }}
        >
          <Container
            style={{
              backgroundColor: "#ffffff",
              border: `1px solid ${colors.border}`,
              borderRadius: "12px",
              maxWidth: "520px",
              padding: "32px",
            }}
          >
            {sender ? (
              <HeaderMark
                logoUrl={usableLogo(sender.logoUrl)}
                name={sender.name}
              />
            ) : (
              <AppHeader appName={appName} />
            )}

            {children}

            {footer ? (
              <>
                <Hr
                  style={{ borderColor: colors.border, margin: "24px 0 16px" }}
                />
                <Text
                  style={{
                    color: colors.faint,
                    fontSize: "12px",
                    lineHeight: "18px",
                    margin: 0,
                  }}
                >
                  {footer}
                </Text>
              </>
            ) : null}
            {sender ? <PoweredBy appName={appName} /> : null}
          </Container>
        </Body>
      </Html>
    </ButtonColor.Provider>
  );
}

export function EmailHeading({ children }: { children: ReactNode }) {
  return (
    <Text
      style={{
        color: colors.text,
        fontSize: "20px",
        fontWeight: 600,
        lineHeight: "28px",
        margin: "0 0 8px",
      }}
    >
      {children}
    </Text>
  );
}

export function EmailText({
  children,
  muted = false,
  style,
}: {
  children: ReactNode;
  muted?: boolean;
  style?: CSSProperties;
}) {
  return (
    <Text
      style={{
        color: muted ? colors.muted : colors.text,
        fontSize: muted ? "14px" : "15px",
        lineHeight: muted ? "22px" : "24px",
        margin: "0 0 12px",
        ...style,
      }}
    >
      {children}
    </Text>
  );
}

/** A label and a big figure on a grey panel, e.g. the total. */
export function EmailHighlight({
  label,
  value,
}: {
  label: string;
  value: string;
}) {
  return (
    <Section
      style={{
        backgroundColor: colors.page,
        borderRadius: "10px",
        margin: "8px 0 24px",
        padding: "16px 20px",
      }}
    >
      <Text style={{ color: colors.subtle, fontSize: "13px", margin: 0 }}>
        {label}
      </Text>
      <Text
        style={{
          color: colors.text,
          fontSize: "24px",
          fontWeight: 600,
          margin: "4px 0 0",
        }}
      >
        {value}
      </Text>
    </Section>
  );
}

/** The email's main action, with the plain link underneath for clients that drop buttons. */
export function EmailButton({
  href,
  children,
}: {
  href: string;
  children: ReactNode;
}) {
  const backgroundColor = useContext(ButtonColor);
  return (
    <Button
      href={href}
      style={{
        backgroundColor,
        borderRadius: "10px",
        color: "#ffffff",
        display: "block",
        fontSize: "15px",
        fontWeight: 600,
        margin: "8px 0 20px",
        padding: "12px 20px",
        textAlign: "center",
        textDecoration: "none",
      }}
    >
      {children}
    </Button>
  );
}
