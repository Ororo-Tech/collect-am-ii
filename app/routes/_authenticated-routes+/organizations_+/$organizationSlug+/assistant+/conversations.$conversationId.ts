import { data } from "react-router";

import type { Route } from "./+types/conversations.$conversationId";
import {
  buildChatItems,
  deleteConversation,
  retrieveConversation,
} from "~/features/assistant/assistant-conversations.server";
import { organizationMembershipContext } from "~/features/organizations/organizations-middleware.server";

/** One conversation as chat items, with its drafts brought up to date. */
export async function loader({ params, context }: Route.LoaderArgs) {
  const { organization, user, headers } = context.get(
    organizationMembershipContext,
  );
  const owner = { organizationId: organization.id, userId: user.id };
  const conversation = await retrieveConversation({
    ...owner,
    id: params.conversationId,
  });
  if (!conversation) {
    // Not an error: the chat may have been deleted from another tab.
    return data({ conversation: null, items: [] }, { headers, status: 404 });
  }
  const items = await buildChatItems({
    ...owner,
    conversationId: conversation.id,
  });
  return data(
    { conversation: { id: conversation.id, title: conversation.title }, items },
    { headers },
  );
}

/** Deletes the member's own chat. */
export async function action({ request, params, context }: Route.ActionArgs) {
  const { organization, user, headers } = context.get(
    organizationMembershipContext,
  );
  if (request.method !== "DELETE") {
    return data({ error: "methodNotAllowed" }, { headers, status: 405 });
  }
  const deleted = await deleteConversation({
    id: params.conversationId,
    organizationId: organization.id,
    userId: user.id,
  });
  return data({ deleted }, { headers, status: deleted ? 200 : 404 });
}
