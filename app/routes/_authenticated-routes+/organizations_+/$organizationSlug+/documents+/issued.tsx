import {
  CheckIcon,
  DownloadIcon,
  FileTextIcon,
  LinkIcon,
  SparklesIcon,
} from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { data, href, Link } from "react-router";

import type { Route } from "./+types/issued";
import { Badge } from "~/components/ui/badge";
import { Button } from "~/components/ui/button";
import type { DealDocumentType } from "~/features/deals/deal-documents";
import { DOCUMENT_TYPE_NAMES } from "~/features/deals/deal-documents";
import { DocumentsTabs } from "~/features/documents/documents-tabs";
import { getInstance } from "~/features/localization/i18next-middleware.server";
import { organizationMembershipContext } from "~/features/organizations/organizations-middleware.server";
import { minorUnitsToMajorString } from "~/features/products/products-format";
import { createStandaloneShareUrl } from "~/features/standalone-documents/standalone-share-link.server";
import { prisma } from "~/utils/database.server";
import { getPageTitle } from "~/utils/get-page-title.server";

/** Standalone documents: made with no sale, newest first. */
export async function loader({ params, context }: Route.LoaderArgs) {
  const { organization, headers } = context.get(organizationMembershipContext);
  const i18n = getInstance(context);
  const documents = await prisma.standaloneDocument.findMany({
    orderBy: { createdAt: "desc" },
    take: 200,
    where: { organizationId: organization.id },
  });
  return data(
    {
      breadcrumb: {
        title: i18n.t("documents:issued.title"),
        to: href("/organizations/:organizationSlug/documents/issued", {
          organizationSlug: params.organizationSlug,
        }),
      },
      documents: documents.map((document) => {
        const shareUrl = createStandaloneShareUrl(document);
        return {
          currency: document.currency,
          customerName: document.customerName,
          dueAt: document.dueAt?.toISOString() ?? null,
          id: document.id,
          issuedAt: document.issuedAt.toISOString(),
          label: DOCUMENT_TYPE_NAMES[document.type as DealDocumentType],
          number: document.number,
          shareUrl,
          total: minorUnitsToMajorString(
            document.totalMinor,
            document.currency,
          ),
        };
      }),
      pageTitle: getPageTitle(i18n.t.bind(i18n), "documents:issued.pageTitle"),
    },
    { headers },
  );
}

export const meta: Route.MetaFunction = ({ loaderData }) => [
  { title: loaderData?.pageTitle },
];

function CopyLinkButton({ url }: { url: string }) {
  const { t } = useTranslation("documents", { keyPrefix: "issued" });
  const [copied, setCopied] = useState(false);
  return (
    <Button
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(url);
          setCopied(true);
          setTimeout(() => setCopied(false), 2000);
        } catch {
          window.prompt(t("copyLink"), url);
        }
      }}
      size="sm"
      type="button"
      variant="outline"
    >
      {copied ? (
        <CheckIcon aria-hidden="true" />
      ) : (
        <LinkIcon aria-hidden="true" />
      )}
      {copied ? t("copied") : t("copyLink")}
    </Button>
  );
}

export default function IssuedDocumentsRoute({
  loaderData,
  params,
}: Route.ComponentProps) {
  const { t, i18n } = useTranslation("documents", { keyPrefix: "issued" });
  const { t: tDocuments } = useTranslation("documents");
  const organizationSlug = params.organizationSlug;
  const date = new Intl.DateTimeFormat(i18n.language, { dateStyle: "medium" });
  const assistantUrl = href("/organizations/:organizationSlug/assistant", {
    organizationSlug,
  });

  return (
    <div className="mx-auto flex w-full max-w-[1200px] flex-1 flex-col gap-6 px-4 py-6 lg:px-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="font-medium text-2xl tracking-tight">
            {tDocuments("title")}
          </h1>
          <p className="max-w-2xl text-muted-foreground">{t("description")}</p>
        </div>
        <Button asChild>
          <Link to={assistantUrl}>
            <SparklesIcon aria-hidden="true" />
            {t("askAssistant")}
          </Link>
        </Button>
      </header>

      <DocumentsTabs current="issued" organizationSlug={organizationSlug} />

      {loaderData.documents.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed px-6 py-16 text-center">
          <FileTextIcon
            aria-hidden="true"
            className="size-10 text-muted-foreground"
          />
          <p className="font-medium">{t("emptyTitle")}</p>
          <p className="max-w-sm text-muted-foreground text-sm">
            {t("emptyDescription")}
          </p>
          <Button asChild>
            <Link to={assistantUrl}>
              <SparklesIcon aria-hidden="true" />
              {t("askAssistant")}
            </Link>
          </Button>
        </div>
      ) : (
        <ul className="divide-y rounded-xl border bg-card">
          {loaderData.documents.map((document) => (
            <li
              className="flex flex-wrap items-center gap-x-4 gap-y-3 px-4 py-3"
              key={document.id}
            >
              <div className="flex min-w-0 flex-1 basis-56 items-center gap-3">
                <FileTextIcon
                  aria-hidden="true"
                  className="size-5 shrink-0 text-muted-foreground"
                />
                <div className="min-w-0 space-y-0.5">
                  <p className="flex items-center gap-2 font-medium">
                    {document.number}
                    <Badge variant="secondary">{document.label}</Badge>
                  </p>
                  <p className="truncate text-muted-foreground text-xs">
                    {[
                      document.customerName,
                      date.format(new Date(document.issuedAt)),
                      document.dueAt
                        ? t("due", {
                            date: date.format(new Date(document.dueAt)),
                          })
                        : null,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                </div>
              </div>
              <p className="font-medium tabular-nums">
                {new Intl.NumberFormat(i18n.language, {
                  currency: document.currency,
                  currencyDisplay: "narrowSymbol",
                  style: "currency",
                }).format(Number(document.total))}
              </p>
              <div className="flex flex-wrap gap-2">
                <Button asChild size="sm" variant="outline">
                  <a download href={`${document.shareUrl}?download=1`}>
                    <DownloadIcon aria-hidden="true" />
                    {t("download")}
                  </a>
                </Button>
                <CopyLinkButton url={document.shareUrl} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
