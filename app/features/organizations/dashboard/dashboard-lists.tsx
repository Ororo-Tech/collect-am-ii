import {
  ChevronRightIcon,
  CircleAlertIcon,
  ClockIcon,
  CreditCardIcon,
  FileTextIcon,
  HandCoinsIcon,
  HandshakeIcon,
  MessageCircleIcon,
  SendIcon,
  ShoppingCartIcon,
  UserPlusIcon,
} from "lucide-react";
import type { ComponentType, SVGProps } from "react";
import { useTranslation } from "react-i18next";
import { href, Link } from "react-router";

import type { DealAttentionReason, DealStage } from "./dashboard-deals";
import { formatMoney, formatRelativeTime } from "./dashboard-format";
import type {
  DashboardActivity,
  FullDashboardData,
} from "./dashboard-helpers.server";
import { DashboardSection, DashboardSectionHeader } from "./dashboard-overview";
import { Button } from "~/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "~/components/ui/table";
import { DOCUMENT_TYPE_KEYS } from "~/features/deals/deals-constants";
import type { PaymentStatus, TemplateType } from "~/generated/browser";
import { cn } from "~/lib/utils";

const statusClasses: Record<PaymentStatus, string> = {
  canceled: "bg-surface-muted text-ink-secondary",
  failed: "bg-critical-soft text-critical-ink",
  partially_refunded: "bg-surface-muted text-ink-secondary",
  pending: "bg-warning-soft text-warning-ink",
  processing: "bg-warning-soft text-warning-ink",
  refunded: "bg-surface-muted text-ink-secondary",
  succeeded: "bg-positive-soft text-positive-ink",
};

// Literal keys keep i18next's typed `t` cheap to type-check.
const statusKeys = {
  canceled: "statuses.canceled",
  failed: "statuses.failed",
  partially_refunded: "statuses.partially_refunded",
  pending: "statuses.pending",
  processing: "statuses.processing",
  refunded: "statuses.refunded",
  succeeded: "statuses.succeeded",
} as const satisfies Record<PaymentStatus, string>;

const templateTypeKeys = {
  certificate: "types.certificate",
  contract: "types.contract",
  deliveryNote: "types.deliveryNote",
  estimate: "types.estimate",
  form: "types.form",
  invoice: "types.invoice",
  label: "types.label",
  letter: "types.letter",
  orderConfirmation: "types.orderConfirmation",
  packingSlip: "types.packingSlip",
  proposal: "types.proposal",
  purchaseOrder: "types.purchaseOrder",
  quote: "types.quote",
  receipt: "types.receipt",
  reportCards: "types.reportCards",
  resume: "types.resume",
  salesOrder: "types.salesOrder",
  statement: "types.statement",
} as const satisfies Record<TemplateType, string>;

function providerName(provider: string) {
  return provider.charAt(0).toUpperCase() + provider.slice(1);
}

export function RecentPayments({
  payments,
}: {
  payments: FullDashboardData["recentPayments"];
}) {
  const { t, i18n } = useTranslation("organizations", {
    keyPrefix: "dashboard.recentPayments",
  });
  const locale = i18n.language;

  return (
    <DashboardSection
      aria-labelledby="recent-payments-title"
      className="flex flex-col"
    >
      <DashboardSectionHeader>
        <h2 className="font-medium text-title-s" id="recent-payments-title">
          {t("title")}
        </h2>
      </DashboardSectionHeader>
      {payments.length === 0 ? (
        <p className="px-5 py-4 text-ink-muted">{t("empty")}</p>
      ) : (
        <Table className="min-w-[540px] tabular-nums">
          <TableHeader>
            <TableRow>
              <TableHead className="pl-5">{t("columns.customer")}</TableHead>
              <TableHead>{t("columns.page")}</TableHead>
              <TableHead className="text-right">
                {t("columns.amount")}
              </TableHead>
              <TableHead>{t("columns.status")}</TableHead>
              <TableHead className="pr-5 text-right">
                {t("columns.when")}
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {payments.map((payment) => (
              <TableRow key={payment.id}>
                <TableCell className="pl-5">
                  <span className="block font-medium">
                    {payment.customerName || payment.customerEmail}
                  </span>
                  <span className="block text-muted-foreground text-xs">
                    {providerName(payment.provider)}
                  </span>
                </TableCell>
                <TableCell className="text-muted-foreground">
                  {payment.source?.name ?? "—"}
                </TableCell>
                <TableCell className="text-right font-medium">
                  {formatMoney({
                    amountMinor: payment.amountMinor,
                    currency: payment.currency,
                    locale,
                  })}
                </TableCell>
                <TableCell>
                  <span
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-sm px-2 py-[3px] text-caption",
                      statusClasses[payment.status],
                    )}
                  >
                    <span className="size-1.5 rounded-full bg-current" />
                    {t(statusKeys[payment.status])}
                  </span>
                </TableCell>
                <TableCell className="pr-5 text-right text-muted-foreground">
                  {formatRelativeTime(payment.createdAt, locale)}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </DashboardSection>
  );
}

type AttentionItem = {
  key: string;
  icon: ComponentType<SVGProps<SVGSVGElement>>;
  iconClassName: string;
  title: string;
  detail: string;
  action: string;
  to: string;
};

const bad = "bg-critical-soft text-critical-ink";
const warn = "bg-warning-soft text-warning-ink";
const info = "bg-info-soft text-info-ink";

// Literal keys keep i18next's typed `t` cheap to type-check.
const attentionKeys = {
  declined: { detail: "dealDeclinedDetail", title: "dealDeclined" },
  draft: { detail: "dealDraftDetail", title: "dealDraft" },
  expired: { detail: "dealExpiredDetail", title: "dealExpired" },
  expiring: { detail: "dealExpiringDetail", title: "dealExpiring" },
  message: { detail: "dealMessageDetail", title: "dealMessage" },
  overdue: { detail: "dealOverdueDetail", title: "dealOverdue" },
  proposal: { detail: "dealProposalDetail", title: "dealProposal" },
  cautionToSettle: {
    detail: "dealCautionToSettleDetail",
    title: "dealCautionToSettle",
  },
  refundToSend: {
    detail: "dealRefundToSendDetail",
    title: "dealRefundToSend",
  },
} as const satisfies Record<
  DealAttentionReason,
  { title: string; detail: string }
>;

const attentionLooks = {
  declined: { icon: CircleAlertIcon, tone: bad },
  draft: { icon: SendIcon, tone: info },
  expired: { icon: ClockIcon, tone: bad },
  expiring: { icon: ClockIcon, tone: warn },
  message: { icon: MessageCircleIcon, tone: info },
  overdue: { icon: CircleAlertIcon, tone: bad },
  proposal: { icon: HandshakeIcon, tone: warn },
  cautionToSettle: { icon: HandCoinsIcon, tone: warn },
  refundToSend: { icon: HandCoinsIcon, tone: bad },
} as const satisfies Record<
  DealAttentionReason,
  { icon: ComponentType<SVGProps<SVGSVGElement>>; tone: string }
>;

export function NeedsAttention({
  attention,
  organizationSlug,
}: {
  attention: FullDashboardData["attention"];
  organizationSlug: string;
}) {
  const { t, i18n } = useTranslation("organizations", {
    keyPrefix: "dashboard.attention",
  });
  const { t: tDeals } = useTranslation("deals");
  const locale = i18n.language;
  const documentName = (document: { type: string; number: string | null }) =>
    `${tDeals(DOCUMENT_TYPE_KEYS[document.type as keyof typeof DOCUMENT_TYPE_KEYS])} ${document.number ?? ""}`.trim();

  const items: AttentionItem[] = attention.flatMap((deal) => {
    if (!deal.attention) return [];
    const { reason, document, dueAt } = deal.attention;
    const values = {
      customer: deal.customerName,
      deal: deal.title,
      document: document ? documentName(document) : "",
      step: deal.stepName ?? "",
      when: dueAt ? formatRelativeTime(dueAt, locale) : "",
    };
    return [
      {
        action: t("open"),
        detail: t(attentionKeys[reason].detail, values),
        icon: attentionLooks[reason].icon,
        iconClassName: attentionLooks[reason].tone,
        key: deal.id,
        title: t(attentionKeys[reason].title, values),
        to: href("/organizations/:organizationSlug/deals/:dealId", {
          dealId: deal.id,
          organizationSlug,
        }),
      },
    ];
  });

  return (
    <DashboardSection
      aria-labelledby="attention-title"
      className="flex flex-col"
    >
      <DashboardSectionHeader className="justify-start gap-2">
        <h2 className="font-medium text-title-s" id="attention-title">
          {t("title")}
        </h2>
        {items.length > 0 ? (
          <span className="rounded-[6px] bg-critical-soft px-[7px] py-0.5 font-medium text-critical-ink text-micro tabular-nums">
            {items.length}
          </span>
        ) : null}
      </DashboardSectionHeader>
      {items.length === 0 ? (
        <p className="px-5 py-4 text-ink-muted">{t("allClear")}</p>
      ) : (
        <ul className="px-5">
          {items.map((item) => (
            <li
              className="flex items-start gap-3 border-line-soft border-t py-3.5 first:border-t-0"
              key={item.key}
            >
              <span
                className={cn(
                  "flex size-8 shrink-0 items-center justify-center rounded-[9px]",
                  item.iconClassName,
                )}
              >
                <item.icon aria-hidden="true" className="size-4" />
              </span>
              <div className="min-w-0 flex-1">
                <span className="block font-medium text-sm">{item.title}</span>
                <span className="block text-caption text-ink-muted">
                  {item.detail}
                </span>
              </div>
              <Link
                className="-mr-1 inline-flex shrink-0 items-center gap-0.5 rounded-md py-0.5 pl-1.5 text-caption text-ink-muted hover:bg-surface-muted hover:text-ink"
                to={item.to}
              >
                {item.action}
                <ChevronRightIcon aria-hidden="true" className="size-4" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </DashboardSection>
  );
}

const stageKeys = {
  awaitingPayment: "stages.awaitingPayment",
  toSend: "stages.toSend",
  withCustomer: "stages.withCustomer",
} as const satisfies Record<DealStage, string>;

const stageTones = {
  awaitingPayment: "bg-warning-soft text-warning-ink",
  toSend: "bg-surface-muted text-ink-secondary",
  withCustomer: "bg-info-soft text-info-ink",
} as const satisfies Record<DealStage, string>;

/** Fill for each stage in the split bar and its legend key. */
const stageFills = {
  awaitingPayment: "bg-accent-orange",
  toSend: "bg-icon",
  withCustomer: "bg-info",
} as const satisfies Record<DealStage, string>;

const STAGES = ["toSend", "withCustomer", "awaitingPayment"] as const;

/** How many deals are open, where they're waiting, and the latest ones. */
export function OpenDeals({
  openDeals,
  currency,
  organizationSlug,
}: {
  openDeals: FullDashboardData["openDeals"];
  currency: string;
  organizationSlug: string;
}) {
  const { t, i18n } = useTranslation("organizations", {
    keyPrefix: "dashboard.openDeals",
  });
  const locale = i18n.language;
  const { counts, deals, valueMinor } = openDeals;
  const dealsUrl = href("/organizations/:organizationSlug/deals", {
    organizationSlug,
  });

  return (
    <DashboardSection
      aria-labelledby="open-deals-title"
      className="flex flex-col"
    >
      <DashboardSectionHeader>
        <div>
          <h2 className="font-medium text-title-s" id="open-deals-title">
            {t("title", { count: counts.total })}
          </h2>
          {counts.total > 0 ? (
            <p className="text-caption text-ink-muted">
              {t("value", {
                amount: formatMoney({
                  amountMinor: valueMinor,
                  currency,
                  locale,
                  whole: true,
                }),
              })}
            </p>
          ) : null}
        </div>
        <Button asChild size="sm" variant="outline">
          <Link to={dealsUrl}>{t("viewAll")}</Link>
        </Button>
      </DashboardSectionHeader>

      {counts.total === 0 ? (
        <p className="px-5 py-4 text-ink-muted">{t("empty")}</p>
      ) : (
        <div className="flex flex-col gap-4 px-5 py-4">
          <div aria-hidden="true" className="flex h-3.5 gap-0.5">
            {STAGES.filter((stage) => counts[stage] > 0).map((stage) => (
              <span
                className={cn(
                  "first:rounded-l-[3px] last:rounded-r-[3px]",
                  stageFills[stage],
                )}
                key={stage}
                style={{ width: `${(counts[stage] / counts.total) * 100}%` }}
              />
            ))}
          </div>
          <dl className="flex flex-col gap-2.5 text-sm">
            {STAGES.map((stage) => (
              <div className="flex items-center gap-2.5" key={stage}>
                <span
                  className={cn("size-[9px] rounded-[3px]", stageFills[stage])}
                />
                <dt className="text-ink-secondary">{t(stageKeys[stage])}</dt>
                <dd className="ml-auto tabular-nums">{counts[stage]}</dd>
                <dd className="w-12 text-right text-ink-subtle tabular-nums">
                  {Math.round((counts[stage] / counts.total) * 100)}%
                </dd>
              </div>
            ))}
          </dl>
          <ul className="flex flex-col border-line-soft border-t">
            {deals.map((deal) => (
              <li
                className="flex items-center justify-between gap-3 border-line-soft border-t py-2.5 first:border-t-0"
                key={deal.id}
              >
                <Link
                  className="min-w-0 hover:underline"
                  to={href("/organizations/:organizationSlug/deals/:dealId", {
                    dealId: deal.id,
                    organizationSlug,
                  })}
                >
                  <span className="block truncate font-medium text-sm">
                    {deal.title}
                  </span>
                  <span className="block truncate text-micro text-ink-muted">
                    {deal.customerName}
                    {deal.stepName ? ` · ${deal.stepName}` : ""}
                  </span>
                </Link>
                <div className="flex shrink-0 flex-col items-end gap-1">
                  {deal.valueMinor !== null ? (
                    <span className="font-medium text-sm tabular-nums">
                      {formatMoney({
                        amountMinor: deal.valueMinor,
                        currency: deal.currency,
                        locale,
                        whole: true,
                      })}
                    </span>
                  ) : null}
                  {deal.stage ? (
                    <span
                      className={cn(
                        "rounded-[6px] px-1.5 py-0.5 text-micro",
                        stageTones[deal.stage],
                      )}
                    >
                      {t(stageKeys[deal.stage])}
                    </span>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
    </DashboardSection>
  );
}

export function TemplatesSummary({
  templates,
  organizationSlug,
}: {
  templates: FullDashboardData["templates"];
  organizationSlug: string;
}) {
  const { t, i18n } = useTranslation("organizations", {
    keyPrefix: "dashboard.templates",
  });
  const locale = i18n.language;
  const templatesUrl = href("/organizations/:organizationSlug/documents", {
    organizationSlug,
  });

  return (
    <DashboardSection
      aria-labelledby="templates-title"
      className="flex flex-col"
    >
      <DashboardSectionHeader>
        <div>
          <h2 className="font-medium text-title-s" id="templates-title">
            {t("title")}
          </h2>
          <p className="text-caption text-ink-muted">
            {t("summary", {
              count: templates.total,
              thisMonth: templates.thisMonth,
            })}
          </p>
        </div>
        <Button asChild size="sm" variant="outline">
          <Link to={templatesUrl}>{t("open")}</Link>
        </Button>
      </DashboardSectionHeader>

      {templates.total === 0 ? (
        <p className="px-5 py-4 text-ink-muted">{t("empty")}</p>
      ) : (
        <div className="flex flex-col gap-4 px-5 py-4">
          <ul className="flex flex-wrap gap-2">
            {templates.byType.map((group) => (
              <li
                className="inline-flex items-center gap-1.5 rounded-sm bg-surface-muted px-2 py-1 text-micro"
                key={group.type}
              >
                <span className="font-medium tabular-nums">{group.count}</span>
                <span className="text-ink-secondary">
                  {t(templateTypeKeys[group.type], { count: group.count })}
                </span>
              </li>
            ))}
          </ul>
          <ul className="grid grid-cols-[repeat(auto-fit,minmax(200px,1fr))] gap-3">
            {templates.recent.map((template) => (
              <li key={template.id}>
                <Link
                  className="flex h-full flex-col gap-1 rounded-lg border border-line bg-surface-sunken p-3 transition-colors hover:bg-surface-muted"
                  to={href(
                    "/organizations/:organizationSlug/documents/:templateId",
                    { organizationSlug, templateId: template.id },
                  )}
                >
                  <span className="truncate font-medium text-sm">
                    {template.name}
                  </span>
                  <span className="text-micro text-ink-muted">
                    {t(templateTypeKeys[template.type], { count: 1 })} ·{" "}
                    {t("edited", {
                      when: formatRelativeTime(template.updatedAt, locale),
                    })}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
    </DashboardSection>
  );
}

const activityIcons: Record<
  DashboardActivity["kind"],
  ComponentType<SVGProps<SVGSVGElement>>
> = {
  checkoutPageCreated: ShoppingCartIcon,
  memberJoined: UserPlusIcon,
  payment: CreditCardIcon,
  templateCreated: FileTextIcon,
};

export function RecentActivity({
  activity,
  organizationSlug,
}: {
  activity: FullDashboardData["activity"];
  organizationSlug: string;
}) {
  const { t, i18n } = useTranslation("organizations", {
    keyPrefix: "dashboard.activity",
  });
  const locale = i18n.language;

  const describe = (event: DashboardActivity) => {
    switch (event.kind) {
      case "payment": {
        return t("payment", {
          amount: formatMoney({
            amountMinor: event.amountMinor,
            currency: event.currency,
            locale,
          }),
          customer: event.customer,
          page: event.pageName,
        });
      }
      case "memberJoined": {
        return t("memberJoined", { member: event.member });
      }
      case "templateCreated": {
        return t("templateCreated", { name: event.name });
      }
      case "checkoutPageCreated": {
        return t("checkoutPageCreated", { name: event.name });
      }
    }
  };

  return (
    <DashboardSection
      aria-labelledby="activity-title"
      className="flex flex-col"
    >
      <DashboardSectionHeader>
        <h2 className="font-medium text-title-s" id="activity-title">
          {t("title")}
        </h2>
        <Button asChild size="sm" variant="ghost">
          <Link
            to={href("/organizations/:organizationSlug/settings/members", {
              organizationSlug,
            })}
          >
            {t("invite")}
          </Link>
        </Button>
      </DashboardSectionHeader>
      {activity.length === 0 ? (
        <p className="px-5 py-4 text-ink-muted">{t("empty")}</p>
      ) : (
        <ul className="flex flex-col gap-3.5 px-5 py-4">
          {activity.map((event) => {
            const Icon = activityIcons[event.kind];
            return (
              <li className="flex gap-2.5" key={event.id}>
                <span className="flex size-7 shrink-0 items-center justify-center rounded-[8px] bg-surface-muted text-ink-muted">
                  <Icon aria-hidden="true" className="size-3.5" />
                </span>
                <div className="min-w-0">
                  <span className="block text-sm">{describe(event)}</span>
                  <span className="block text-micro text-ink-subtle">
                    {formatRelativeTime(event.timestamp, locale)}
                  </span>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </DashboardSection>
  );
}
