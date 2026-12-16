import { describe, expect, test } from "vitest";

import { getDocumentSender } from "./email-sender.server";

describe("getDocumentSender()", () => {
  test("given: a bare EMAIL_FROM address, should: send from it under the organization's name", () => {
    expect(
      getDocumentSender({
        appName: "Sequai",
        emailFrom: "documents@orololuwa.dev",
        organizationName: "Acme",
      }),
    ).toEqual('"Acme via Sequai" <documents@orololuwa.dev>');
  });

  test("given: an EMAIL_FROM with its own display name, should: keep only its address", () => {
    expect(
      getDocumentSender({
        appName: "Sequai",
        emailFrom: "Sequai <login@orololuwa.dev>",
        organizationName: "Acme",
      }),
    ).toEqual('"Acme via Sequai" <login@orololuwa.dev>');
  });

  test("given: an organization name with header characters, should: strip them", () => {
    expect(
      getDocumentSender({
        appName: "Sequai",
        emailFrom: "documents@orololuwa.dev",
        organizationName: 'Evil" <attacker@x.com>\r\nBcc: a@b.c',
      }),
    ).toEqual(
      '"Evil attacker@x.com Bcc: a@b.c via Sequai" <documents@orololuwa.dev>',
    );
  });
});
