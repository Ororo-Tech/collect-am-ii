import { MenuIcon, MessageSquarePlusIcon, SparklesIcon } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { href, Link, NavLink } from "react-router";

import { AssistantChat } from "./assistant-chat";
import { BusinessDocuments } from "./business-documents";
import { DeleteChatButton } from "./delete-chat-button";
import { Button } from "~/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "~/components/ui/sheet";
import { cn } from "~/lib/utils";

export type ConversationSummary = {
  id: string;
  title: string;
  updatedAt: string;
};

type GroupKey = "today" | "yesterday" | "thisWeek" | "earlier";

/** Chats under Today, Yesterday, This week and Earlier, newest first. */
function groupConversations(conversations: ConversationSummary[]) {
  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);
  const day = 24 * 60 * 60 * 1000;
  const groups = new Map<GroupKey, ConversationSummary[]>();
  for (const conversation of conversations) {
    const age =
      startOfToday.getTime() - new Date(conversation.updatedAt).getTime();
    const key: GroupKey =
      age <= 0
        ? "today"
        : age <= day
          ? "yesterday"
          : age <= 7 * day
            ? "thisWeek"
            : "earlier";
    groups.set(key, [...(groups.get(key) ?? []), conversation]);
  }
  return (["today", "yesterday", "thisWeek", "earlier"] as const).flatMap(
    (key) => {
      const items = groups.get(key);
      return items ? [{ items, key }] : [];
    },
  );
}

/**
 * New chat, past chats and business documents. Beside the chat on wider
 * screens, and in a drawer on phones.
 */
function WorkspaceNavigation({
  organizationSlug,
  conversations,
  currentId,
  onNavigate,
}: {
  organizationSlug: string;
  conversations: ConversationSummary[];
  currentId: string | null;
  /** Called when a link is followed, so the phone drawer can close. */
  onNavigate?: () => void;
}) {
  const { t } = useTranslation("assistant");
  const groups = groupConversations(conversations);

  return (
    <div className="flex flex-col gap-4">
      <Button asChild className="justify-start" variant="outline">
        <Link
          onClick={onNavigate}
          to={href("/organizations/:organizationSlug/assistant", {
            organizationSlug,
          })}
        >
          <MessageSquarePlusIcon aria-hidden="true" />
          {t("newChat")}
        </Link>
      </Button>
      {conversations.length === 0 ? (
        <p className="text-muted-foreground px-2 text-sm">
          {t("history.empty")}
        </p>
      ) : (
        groups.map((group) => (
          <section className="flex flex-col gap-1" key={group.key}>
            <h2 className="text-ink-muted px-2 text-label-caps uppercase">
              {t(`history.groups.${group.key}`)}
            </h2>
            <ul className="flex flex-col gap-0.5">
              {group.items.map((conversation) => {
                const title = conversation.title || t("history.untitled");
                return (
                  <li className="group relative" key={conversation.id}>
                    <NavLink
                      className={({ isActive }) =>
                        cn(
                          "hover:bg-accent flex min-h-10 items-center rounded-lg py-1.5 pr-10 pl-3 text-sm transition-colors",
                          isActive &&
                            "bg-accent text-foreground before:bg-primary relative font-medium before:absolute before:inset-y-2 before:left-0.5 before:w-0.5 before:rounded-full",
                        )
                      }
                      onClick={onNavigate}
                      to={href(
                        "/organizations/:organizationSlug/assistant/:conversationId",
                        { conversationId: conversation.id, organizationSlug },
                      )}
                    >
                      <span className="truncate">{title}</span>
                    </NavLink>
                    <DeleteChatButton
                      className="absolute top-1/2 right-1 -translate-y-1/2 opacity-0 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100 max-md:opacity-100"
                      conversationId={conversation.id}
                      isCurrent={conversation.id === currentId}
                      organizationSlug={organizationSlug}
                      title={title}
                    />
                  </li>
                );
              })}
            </ul>
          </section>
        ))
      )}
      <div className="mt-4 border-t pt-4">
        <BusinessDocuments organizationSlug={organizationSlug} />
      </div>
    </div>
  );
}

/**
 * The full assistant page: past chats beside the open chat, or behind a
 * Chats button on phones, where the chat fills the screen.
 */
export function AssistantWorkspace({
  organizationSlug,
  conversations,
  conversationId,
  onConversationStarted,
  onTurnFinished,
}: {
  organizationSlug: string;
  conversations: ConversationSummary[];
  conversationId: string | null;
  onConversationStarted?: (id: string) => void;
  onTurnFinished?: (id: string) => void;
}) {
  const { t } = useTranslation("assistant");
  const [drawerOpen, setDrawerOpen] = useState(false);
  const current = conversations.find(
    (conversation) => conversation.id === conversationId,
  );

  return (
    <div className="mx-auto flex min-h-0 w-full max-w-[1200px] flex-1 gap-6 px-2 py-2 sm:px-4 sm:py-6 lg:px-6">
      <nav
        aria-label={t("history.title")}
        className="hidden w-64 shrink-0 overflow-y-auto md:block md:max-h-[calc(100dvh-var(--header-height,3rem)-4rem)]"
      >
        <WorkspaceNavigation
          conversations={conversations}
          currentId={conversationId}
          organizationSlug={organizationSlug}
        />
      </nav>

      {/* The chat fills the screen and scrolls inside itself, so the chats
          beside it never scroll away. */}
      <section className="bg-card flex h-[calc(100dvh-var(--header-height,3.5rem)-1rem)] min-w-0 flex-1 flex-col overflow-hidden rounded-2xl border shadow-xs md:h-[calc(100dvh-var(--header-height,3rem)-4rem)] md:min-h-[28rem]">
        <div className="flex items-center gap-1 border-b px-2 py-1.5 md:hidden">
          <Sheet onOpenChange={setDrawerOpen} open={drawerOpen}>
            <Button
              aria-expanded={drawerOpen}
              onClick={() => setDrawerOpen(true)}
              size="sm"
              type="button"
              variant="ghost"
            >
              <MenuIcon aria-hidden="true" />
              {t("history.title")}
            </Button>
            <SheetContent
              className="flex w-[85vw] max-w-sm flex-col gap-0 p-0"
              side="left"
            >
              <SheetHeader className="border-b pr-12">
                <SheetTitle>{t("history.title")}</SheetTitle>
                <SheetDescription className="sr-only">
                  {t("history.drawerDescription")}
                </SheetDescription>
              </SheetHeader>
              <div className="min-h-0 flex-1 overflow-y-auto p-4">
                <WorkspaceNavigation
                  conversations={conversations}
                  currentId={conversationId}
                  onNavigate={() => setDrawerOpen(false)}
                  organizationSlug={organizationSlug}
                />
              </div>
            </SheetContent>
          </Sheet>
          <p className="min-w-0 flex-1 truncate px-1 text-sm font-medium">
            {current ? current.title || t("history.untitled") : t("newChat")}
          </p>
          {current && (
            <DeleteChatButton
              conversationId={current.id}
              isCurrent
              organizationSlug={organizationSlug}
              title={current.title || t("history.untitled")}
            />
          )}
          <Button asChild size="icon" variant="ghost">
            <Link
              aria-label={t("newChat")}
              to={href("/organizations/:organizationSlug/assistant", {
                organizationSlug,
              })}
            >
              <MessageSquarePlusIcon aria-hidden="true" />
            </Link>
          </Button>
        </div>
        <div className="hidden items-center gap-2 border-b px-5 py-3 md:flex">
          <span
            aria-hidden="true"
            className="from-accent-orange to-accent-pink flex size-7 items-center justify-center rounded-full bg-gradient-to-br text-white"
          >
            <SparklesIcon className="size-3.5" />
          </span>
          <h1 className="min-w-0 flex-1 truncate text-sm font-medium">
            {current ? current.title || t("history.untitled") : t("newChat")}
          </h1>
          {current && (
            <DeleteChatButton
              conversationId={current.id}
              isCurrent
              organizationSlug={organizationSlug}
              title={current.title || t("history.untitled")}
            />
          )}
        </div>
        <AssistantChat
          conversationId={conversationId}
          key={conversationId ?? "new"}
          onConversationStarted={onConversationStarted}
          onTurnFinished={onTurnFinished}
          organizationSlug={organizationSlug}
        />
      </section>
    </div>
  );
}
