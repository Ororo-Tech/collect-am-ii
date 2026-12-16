import { describe, expect, test } from "vitest";

import { action, loader } from "./conversations.$conversationId";
import {
  appendMessage,
  countMessagesToday,
  createConversation,
  deleteConversation,
  listConversations,
  retrieveConversation,
} from "~/features/assistant/assistant-conversations.server";
import { createPendingAction } from "~/features/assistant/pending-actions.server";
import { setupUserWithOrgAndAddAsMember } from "~/test/server-test-utils";
import {
  createAuthenticatedRequest,
  createOrganizationMembershipTestContextProvider,
} from "~/test/test-utils";
import { prisma } from "~/utils/database.server";

async function setup() {
  const { user, organization } = await setupUserWithOrgAndAddAsMember();
  const owner = { organizationId: organization.id, userId: user.id };
  const conversation = await createConversation({
    ...owner,
    title: "Invoice Ade",
  });
  await appendMessage({
    content: [{ text: "Invoice Ade", type: "text" }],
    conversationId: conversation.id,
    role: "user",
    text: "Invoice Ade",
  });
  return { conversation, organization, owner, user };
}

async function callRoute({
  user,
  organization,
  conversationId,
  method,
}: Awaited<ReturnType<typeof setup>> & {
  conversationId: string;
  method: "GET" | "DELETE";
}) {
  const params = { conversationId, organizationSlug: organization.slug };
  const pattern =
    "/organizations/:organizationSlug/assistant/conversations/:conversationId";
  const request = await createAuthenticatedRequest({
    method,
    url: `http://localhost:3000/organizations/${organization.slug}/assistant/conversations/${conversationId}`,
    user,
  });
  const args = {
    context: await createOrganizationMembershipTestContextProvider({
      params,
      pattern,
      request,
    }),
    params,
    request,
    unstable_pattern: pattern,
  } as never;
  return await (method === "GET" ? loader(args) : action(args));
}

describe("deleting a chat", () => {
  test("given: a deleted chat, should: vanish from the list and be unreachable, but still count towards today's cap", async () => {
    const setupData = await setup();
    const { conversation, owner } = setupData;
    const before = await countMessagesToday(owner.organizationId);

    const deleted = await deleteConversation({ ...owner, id: conversation.id });

    expect(deleted).toBe(true);
    expect(await listConversations(owner)).toEqual([]);
    expect(
      await retrieveConversation({ ...owner, id: conversation.id }),
    ).toBeNull();
    expect(await countMessagesToday(owner.organizationId)).toEqual(before);
    expect(before).toBeGreaterThan(0);
    expect(await deleteConversation({ ...owner, id: conversation.id })).toBe(
      false,
    );
  });

  test("given: someone else's chat, should: neither delete nor reveal it", async () => {
    const mine = await setup();
    const other = await setup();

    const deleted = await deleteConversation({
      id: mine.conversation.id,
      ...other.owner,
    });

    expect(deleted).toBe(false);
    expect(await listConversations(mine.owner)).toHaveLength(1);
  });

  test("given: a draft still waiting in the chat, should: cancel it", async () => {
    const { conversation, owner } = await setup();
    const action = await createPendingAction({
      ...owner,
      conversationId: conversation.id,
      kind: "sendDocument",
      payload: {},
    });

    await deleteConversation({ ...owner, id: conversation.id });

    expect(
      (
        await prisma.assistantPendingAction.findUniqueOrThrow({
          where: { id: action.id },
        })
      ).status,
    ).toEqual("cancelled");
  });

  test("given: the delete route, should: delete once, then say it's gone, and reject other methods", async () => {
    const setupData = await setup();
    const { conversation } = setupData;

    const first = await callRoute({
      ...setupData,
      conversationId: conversation.id,
      method: "DELETE",
    });
    const second = await callRoute({
      ...setupData,
      conversationId: conversation.id,
      method: "DELETE",
    });
    const history = await callRoute({
      ...setupData,
      conversationId: conversation.id,
      method: "GET",
    });

    expect(first).toMatchObject({ data: { deleted: true } });
    expect(second).toMatchObject({
      data: { deleted: false },
      init: { status: 404 },
    });
    expect(history).toMatchObject({
      data: { conversation: null, items: [] },
      init: { status: 404 },
    });
  });
});
