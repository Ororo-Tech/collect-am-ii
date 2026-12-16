import { CheckIcon, DownloadIcon, FileTextIcon, LinkIcon } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";

import type { StandaloneDocumentCard as CardData } from "../assistant-types";
import { useDateOnly, useMoney } from "./use-money";
import { Button } from "~/components/ui/button";

/** A standalone invoice or receipt: download the PDF or copy its link. */
export function StandaloneDocumentCard({ card }: { card: CardData }) {
  const { t } = useTranslation("assistant", { keyPrefix: "standalone" });
  const money = useMoney(card.currency);
  const formatDate = useDateOnly();
  const [copy, setCopy] = useState<"idle" | "copied" | "failed">("idle");
  const linkInputRef = useRef<HTMLInputElement>(null);
  const downloadUrl = `${card.shareUrl}?download=1`;

  useEffect(() => {
    if (copy === "failed") linkInputRef.current?.select();
  }, [copy]);

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(card.shareUrl);
      setCopy("copied");
    } catch {
      setCopy("failed");
    }
  };

  return (
    <article
      aria-label={`${card.label} ${card.number}`}
      className="bg-card text-card-foreground rounded-lg border text-sm shadow-xs"
    >
      <header className="flex items-start gap-2 border-b p-3">
        <FileTextIcon
          aria-hidden="true"
          className="text-muted-foreground mt-0.5 size-4 shrink-0"
        />
        <div className="min-w-0">
          <p className="font-medium">
            {card.label} {card.number}
          </p>
          <p className="text-muted-foreground truncate text-xs">
            {card.customer.name} · {formatDate(card.issuedOn)}
          </p>
        </div>
      </header>
      <dl className="flex flex-col gap-1.5 p-3">
        <div className="flex justify-between gap-3">
          <dt className="text-muted-foreground">{t("total")}</dt>
          <dd className="font-medium tabular-nums">{money(card.total)}</dd>
        </div>
        {card.dueDate && (
          <div className="flex justify-between gap-3">
            <dt className="text-muted-foreground">{t("due")}</dt>
            <dd>{formatDate(card.dueDate)}</dd>
          </div>
        )}
        <p className="text-muted-foreground pt-1 text-xs">{t("hint")}</p>
      </dl>
      <footer className="flex flex-col gap-2 border-t p-3">
        <div className="flex flex-wrap gap-2">
          <Button asChild size="sm" variant="outline">
            <a download href={downloadUrl}>
              <DownloadIcon aria-hidden="true" />
              {t("downloadPdf")}
            </a>
          </Button>
          <Button onClick={copyLink} size="sm" type="button" variant="outline">
            {copy === "copied" ? (
              <CheckIcon aria-hidden="true" />
            ) : (
              <LinkIcon aria-hidden="true" />
            )}
            {copy === "copied" ? t("copied") : t("copyLink")}
          </Button>
        </div>
        {copy === "failed" && (
          <label className="flex flex-col gap-1 text-xs">
            <span className="text-muted-foreground">{t("copyFallback")}</span>
            <input
              className="bg-muted rounded border px-2 py-1 font-mono text-xs"
              readOnly
              ref={linkInputRef}
              value={card.shareUrl}
            />
          </label>
        )}
      </footer>
    </article>
  );
}
