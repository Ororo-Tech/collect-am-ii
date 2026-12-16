import {
  AlertCircleIcon,
  ArrowUpIcon,
  BookOpenIcon,
  CheckIcon,
  FilePlus2Icon,
  FileTextIcon,
  LayoutTemplateIcon,
  Loader2Icon,
  ReceiptTextIcon,
  SparklesIcon,
  SquareIcon,
  WalletIcon,
  XIcon,
} from "lucide-react";
import type { KeyboardEvent } from "react";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";

import type { PageContext, ToolStatus } from "../assistant-types";
import { ActionCard } from "./action-card";
import { ChatProse } from "./chat-prose";
import { DocumentCard } from "./document-card";
import { DraftCard } from "./draft-card";
import { SetupCard } from "./setup-card";
import { StandaloneDocumentCard } from "./standalone-document-card";
import type { ChatEntry } from "./use-assistant-chat";
import { useAssistantChat } from "./use-assistant-chat";
import { Button } from "~/components/ui/button";
import { Textarea } from "~/components/ui/textarea";
import { cn } from "~/lib/utils";

const MAX_MESSAGE_LENGTH = 4000;

const KNOWN_TOOLS = [
  "create_customer",
  "create_product",
  "draft_document",
  "draft_from_booking",
  "create_template",
  "create_terms",
  "get_booking_request",
  "get_letterhead",
  "create_workflow",
  "find_customers",
  "get_deal",
  "list_booking_requests",
  "list_deals",
  "list_documents",
  "list_template_designs",
  "list_templates",
  "list_terms",
  "list_workflow_samples",
  "list_workflows",
  "read_document",
  "read_logo_colors",
  "record_payment",
  "resend_document",
  "revise_draft",
  "search_documents",
  "search_products",
  "set_default_template",
  "create_standalone_document",
  "share_document",
  "update_customer",
  "update_letterhead",
] as const;
type KnownTool = (typeof KNOWN_TOOLS)[number];

function isKnownTool(name: string): name is KnownTool {
  return (KNOWN_TOOLS as readonly string[]).includes(name);
}

function ToolChip({ name, status }: { name: string; status: ToolStatus }) {
  const { t } = useTranslation("assistant", { keyPrefix: "tools" });
  const label = isKnownTool(name) ? t(name) : t("unknown");
  return (
    <span
      className={cn(
        "bg-surface-sunken text-muted-foreground inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs",
        status === "failed" && "border-destructive/40 text-destructive",
      )}
    >
      {status === "running" && (
        <Loader2Icon aria-hidden="true" className="size-3 animate-spin" />
      )}
      {status === "done" && <CheckIcon aria-hidden="true" className="size-3" />}
      {status === "failed" && <XIcon aria-hidden="true" className="size-3" />}
      {status === "failed" ? t("failed", { label }) : label}
    </span>
  );
}

/** The mark beside the assistant's replies. */
function AssistantMark() {
  return (
    <span
      aria-hidden="true"
      className="from-accent-orange to-accent-pink mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full bg-gradient-to-br text-white"
    >
      <SparklesIcon className="size-3.5" />
    </span>
  );
}

function ErrorLine({ code, limit }: Extract<ChatEntry, { kind: "error" }>) {
  const { t } = useTranslation("assistant", { keyPrefix: "errors" });
  return (
    <p className="text-destructive flex items-start gap-2 text-sm" role="alert">
      <AlertCircleIcon aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
      {code === "dailyLimit" ? t("dailyLimit", { limit }) : t(code)}
    </p>
  );
}

const SUGGESTIONS = [
  { icon: FilePlus2Icon, key: "invoice" },
  { icon: ReceiptTextIcon, key: "receipt" },
  { icon: FileTextIcon, key: "quote" },
  { icon: WalletIcon, key: "owing" },
  { icon: LayoutTemplateIcon, key: "templates" },
  { icon: BookOpenIcon, key: "documents" },
] as const;

type Block =
  | {
      kind: "tools";
      entries: Extract<ChatEntry, { kind: "tool" }>[];
      startsReply: boolean;
    }
  | { kind: "entry"; entry: ChatEntry; startsReply: boolean };

function groupEntries(entries: ChatEntry[]): Block[] {
  const blocks: Block[] = [];
  let previousWasReply = false;
  for (const entry of entries) {
    if (entry.kind === "tool") {
      const last = blocks.at(-1);
      if (last?.kind === "tools") last.entries.push(entry);
      else {
        blocks.push({
          entries: [entry],
          kind: "tools",
          startsReply: !previousWasReply,
        });
      }
      previousWasReply = true;
      continue;
    }
    blocks.push({ entry, kind: "entry", startsReply: !previousWasReply });
    previousWasReply = entry.kind !== "user";
  }
  return blocks;
}

function EmptyState({
  pageContext,
  onPick,
}: {
  pageContext?: PageContext | null;
  onPick: (text: string) => void;
}) {
  const { t } = useTranslation("assistant", { keyPrefix: "empty" });
  const suggestions = [
    ...(pageContext
      ? [
          {
            hint: t("contextHint"),
            icon: SparklesIcon,
            text: t(`contextSuggestions.${pageContext.type}`),
          },
        ]
      : []),
    ...SUGGESTIONS.map(({ icon, key }) => ({
      hint: t(`hints.${key}`),
      icon,
      text: t(`suggestions.${key}`),
    })),
  ];
  return (
    <div className="m-auto flex w-full max-w-xl flex-col items-center gap-6 py-6 text-center">
      <span
        aria-hidden="true"
        className="from-accent-orange to-accent-pink flex size-14 items-center justify-center rounded-2xl bg-gradient-to-br text-white shadow-md"
      >
        <SparklesIcon className="size-7" />
      </span>
      <div className="flex flex-col gap-1.5">
        <h2 className="text-xl font-semibold tracking-tight">{t("title")}</h2>
        <p className="text-muted-foreground mx-auto max-w-md text-sm leading-relaxed">
          {t("body")}
        </p>
      </div>
      <ul className="grid w-full gap-2 text-left sm:grid-cols-2">
        {suggestions.map((suggestion) => (
          <li key={suggestion.text}>
            <button
              className="bg-card hover:bg-accent focus-visible:ring-ring/50 group flex h-full w-full items-start gap-3 rounded-xl border p-3 text-left transition-colors focus-visible:ring-[3px] focus-visible:outline-none"
              onClick={() => onPick(suggestion.text)}
              type="button"
            >
              <span className="bg-surface-muted group-hover:bg-card text-ink-secondary flex size-8 shrink-0 items-center justify-center rounded-lg transition-colors">
                <suggestion.icon aria-hidden="true" className="size-4" />
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-medium">
                  {suggestion.text}
                </span>
                <span className="text-muted-foreground block text-xs">
                  {suggestion.hint}
                </span>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

/**
 * The conversation and the message box. Used by the side panel and the full
 * assistant page.
 */
export function AssistantChat({
  organizationSlug,
  conversationId,
  pageContext,
  initialMessage,
  onConversationStarted,
  onTurnFinished,
  onConversationMissing,
  className,
}: {
  organizationSlug: string;
  conversationId?: string | null;
  pageContext?: PageContext | null;
  /** Typed in the message box when the chat opens, for the member to send. */
  initialMessage?: string | null;
  onConversationStarted?: (id: string) => void;
  onTurnFinished?: (conversationId: string) => void;
  onConversationMissing?: () => void;
  className?: string;
}) {
  const { t } = useTranslation("assistant");
  const chat = useAssistantChat({
    initialConversationId: conversationId,
    onConversationMissing,
    onConversationStarted,
    onTurnFinished,
    organizationSlug,
    pageContext,
  });
  const [draft, setDraft] = useState(initialMessage ?? "");
  const endRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  // A message put in the box by a button: focus it with the cursor at the
  // end, after the panel has finished opening.
  useEffect(() => {
    if (!initialMessage) return;
    const timer = setTimeout(() => {
      const input = inputRef.current;
      input?.focus();
      input?.setSelectionRange(input.value.length, input.value.length);
    }, 150);
    return () => clearTimeout(timer);
  }, [initialMessage]);

  const lastEntry = chat.entries.at(-1);
  // Scroll along as the reply grows.
  useEffect(() => {
    if (lastEntry) endRef.current?.scrollIntoView({ block: "end" });
  }, [lastEntry]);

  const submit = (text: string) => {
    if (!text.trim() || chat.streaming) return;
    void chat.send(text);
    setDraft("");
    inputRef.current?.focus();
  };

  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (
      event.key === "Enter" &&
      !event.shiftKey &&
      !event.nativeEvent.isComposing
    ) {
      event.preventDefault();
      submit(draft);
    }
  };

  // Tool lines in a row become one row of chips; a reply starts where the
  // member last spoke.
  const blocks = groupEntries(chat.entries);
  const waitingForFirstWords = chat.streaming && lastEntry?.kind === "user";

  return (
    <div className={cn("flex min-h-0 flex-1 flex-col", className)}>
      <div
        aria-busy={chat.streaming}
        aria-live="polite"
        className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-4 py-5 sm:px-6"
      >
        {chat.entries.length === 0 && !chat.loadingHistory && (
          <EmptyState onPick={submit} pageContext={pageContext} />
        )}
        {chat.loadingHistory && chat.entries.length === 0 && (
          <Loader2Icon
            aria-hidden="true"
            className="text-muted-foreground mx-auto size-5 animate-spin"
          />
        )}
        {blocks.map((block) => {
          if (block.kind === "tools") {
            return (
              <div className="flex gap-3" key={block.entries[0]?.id}>
                {block.startsReply ? (
                  <AssistantMark />
                ) : (
                  <span className="w-7" />
                )}
                <div className="flex min-w-0 flex-1 flex-wrap items-center gap-1.5 py-0.5">
                  {block.entries.map((entry) => (
                    <ToolChip
                      key={entry.id}
                      name={entry.name}
                      status={entry.status}
                    />
                  ))}
                </div>
              </div>
            );
          }
          const { entry, startsReply } = block;
          switch (entry.kind) {
            case "user":
              return (
                <p
                  className="bg-primary text-primary-foreground max-w-[85%] self-end rounded-2xl rounded-br-md px-4 py-2.5 text-[15px] leading-relaxed whitespace-pre-wrap shadow-xs"
                  key={entry.id}
                >
                  {entry.text}
                </p>
              );
            case "assistant":
              return (
                <div className="flex gap-3" key={entry.id}>
                  {startsReply ? <AssistantMark /> : <span className="w-7" />}
                  <div className="min-w-0 flex-1">
                    <ChatProse text={entry.text} />
                  </div>
                </div>
              );
            case "draft":
              return (
                <div className="pl-10" key={entry.id}>
                  <DraftCard
                    card={entry.card}
                    onCardChange={(card) => chat.updateCard(entry.id, card)}
                    organizationSlug={organizationSlug}
                  />
                </div>
              );
            case "action":
              return (
                <div className="pl-10" key={entry.id}>
                  <ActionCard
                    card={entry.card}
                    onCardChange={(card) =>
                      chat.updateActionCard(entry.id, card)
                    }
                    organizationSlug={organizationSlug}
                  />
                </div>
              );
            case "document":
              return (
                <div className="pl-10" key={entry.id}>
                  <DocumentCard
                    card={entry.card}
                    organizationSlug={organizationSlug}
                  />
                </div>
              );
            case "standalone":
              return (
                <div className="pl-10" key={entry.id}>
                  <StandaloneDocumentCard card={entry.card} />
                </div>
              );
            case "setup":
              return (
                <div className="pl-10" key={entry.id}>
                  <SetupCard
                    card={entry.card}
                    onCardChange={(card) =>
                      chat.updateSetupCard(entry.id, card)
                    }
                    organizationSlug={organizationSlug}
                  />
                </div>
              );
            case "error":
              return (
                <div className="pl-10" key={entry.id}>
                  <ErrorLine {...entry} />
                </div>
              );
          }
          return null;
        })}
        {waitingForFirstWords && (
          <div className="flex items-center gap-3">
            <AssistantMark />
            <output
              aria-label={t("thinking")}
              className="text-muted-foreground flex items-center gap-1 text-sm"
            >
              <span className="bg-muted-foreground/60 size-1.5 animate-bounce rounded-full [animation-delay:-0.3s]" />
              <span className="bg-muted-foreground/60 size-1.5 animate-bounce rounded-full [animation-delay:-0.15s]" />
              <span className="bg-muted-foreground/60 size-1.5 animate-bounce rounded-full" />
            </output>
          </div>
        )}
        <div ref={endRef} />
      </div>

      <form
        className="px-3 pt-1 pb-3"
        onSubmit={(event) => {
          event.preventDefault();
          submit(draft);
        }}
      >
        <div className="bg-card focus-within:ring-ring/50 focus-within:border-ring flex items-end gap-2 rounded-2xl border p-2 shadow-sm transition-shadow focus-within:ring-[3px]">
          <label className="sr-only" htmlFor="assistant-message">
            {t("composer.label")}
          </label>
          <Textarea
            className="max-h-40 min-h-10 resize-none border-0 bg-transparent p-2 shadow-none focus-visible:ring-0"
            id="assistant-message"
            maxLength={MAX_MESSAGE_LENGTH}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={onKeyDown}
            placeholder={t("composer.placeholder")}
            ref={inputRef}
            rows={1}
            value={draft}
          />
          {chat.streaming ? (
            <Button
              aria-label={t("composer.stop")}
              className="rounded-full"
              onClick={chat.stop}
              size="icon"
              type="button"
              variant="outline"
            >
              <SquareIcon aria-hidden="true" />
            </Button>
          ) : (
            <Button
              aria-label={t("composer.send")}
              className="rounded-full"
              disabled={!draft.trim()}
              size="icon"
              type="submit"
            >
              <ArrowUpIcon aria-hidden="true" />
            </Button>
          )}
        </div>
        <p className="text-muted-foreground mt-1.5 hidden px-2 text-xs sm:block">
          {t("composer.hint")}
        </p>
      </form>
    </div>
  );
}
