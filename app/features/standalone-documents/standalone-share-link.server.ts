import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Links to a standalone document look like `/s/<id>.<signature>`. The
 * signature covers the document's `shareNonce`.
 */

function getSecret() {
  const secret = process.env.DEAL_LINK_SECRET || process.env.COOKIE_SECRET;
  if (!secret) {
    throw new Error("DEAL_LINK_SECRET or COOKIE_SECRET must be set");
  }
  return secret;
}

function sign(id: string, shareNonce: string) {
  return createHmac("sha256", getSecret())
    .update(`standalone-link:${id}:${shareNonce}`)
    .digest("base64url");
}

export function createStandaloneShareToken(document: {
  id: string;
  shareNonce: string;
}) {
  return `${document.id}.${sign(document.id, document.shareNonce)}`;
}

export function createStandaloneShareUrl(document: {
  id: string;
  shareNonce: string;
}) {
  const appUrl = (process.env.APP_URL ?? "").replace(/\/$/, "");
  return `${appUrl}/s/${createStandaloneShareToken(document)}`;
}

/** The document id a token names, before its signature has been checked. */
export function parseStandaloneShareToken(token: string) {
  const [id, signature, ...rest] = token.split(".");
  if (!id || !signature || rest.length > 0 || id.length > 64) return null;
  return { id, signature };
}

export function isStandaloneShareTokenValid(
  token: string,
  document: { id: string; shareNonce: string },
) {
  const parsed = parseStandaloneShareToken(token);
  if (!parsed || parsed.id !== document.id) return false;
  const expected = Buffer.from(sign(document.id, document.shareNonce));
  const actual = Buffer.from(parsed.signature);
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}
