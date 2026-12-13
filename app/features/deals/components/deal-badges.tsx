import { useTranslation } from "react-i18next";

import { DEAL_STATUS_KEYS, DOCUMENT_STATUS_KEYS } from "../deals-constants";
import type { DealDocumentStatus, DealStatus } from "~/generated/browser";
import { cn } from "~/lib/utils";

const pill =
  "inline-flex items-center rounded-md px-2 py-0.5 font-medium text-xs";
const green = "bg-positive-soft text-positive-ink";
const amber = "bg-warning-soft text-warning-ink";
const red = "bg-critical-soft text-critical-ink";
const blue = "bg-info-soft text-info-ink";
const muted = "bg-muted text-muted-foreground";

const dealStatusClasses = {
  cancelled: muted,
  lost: red,
  open: blue,
  won: green,
} as const satisfies Record<DealStatus, string>;

const documentStatusClasses = {
  accepted: green,
  changesRequested: amber,
  declined: red,
  draft: muted,
  sent: blue,
  viewed: blue,
} as const satisfies Record<DealDocumentStatus, string>;

export function DealStatusBadge({ status }: { status: DealStatus }) {
  const { t } = useTranslation("deals");
  return (
    <span className={cn(pill, dealStatusClasses[status])}>
      {t(DEAL_STATUS_KEYS[status])}
    </span>
  );
}

export function DocumentStatusBadge({
  status,
}: {
  status: DealDocumentStatus;
}) {
  const { t } = useTranslation("deals");
  return (
    <span className={cn(pill, documentStatusClasses[status])}>
      {t(DOCUMENT_STATUS_KEYS[status])}
    </span>
  );
}
