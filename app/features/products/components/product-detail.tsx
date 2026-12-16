import {
  ArchiveIcon,
  ArchiveRestoreIcon,
  PackageIcon,
  PencilIcon,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import { Link, useFetcher } from "react-router";

import {
  ARCHIVE_PRODUCT_INTENT,
  RESTORE_PRODUCT_INTENT,
} from "../products-constants";
import { StickyActionBar } from "~/components/sticky-action-bar";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "~/components/ui/accordion";
import { Badge } from "~/components/ui/badge";
import { Button } from "~/components/ui/button";
import { formatMoney } from "~/features/organizations/dashboard/dashboard-format";

export type ProductDetailData = {
  id: string;
  name: string;
  description: string;
  sku: string | null;
  unit: string;
  currency: string;
  unitPriceMinor: number;
  taxRateBps: number;
  imageUrl: string;
  archivedAt: Date | string | null;
  createdAt: Date | string;
  updatedAt: Date | string;
};

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-1.5 text-sm">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="text-right font-medium">{value}</dd>
    </div>
  );
}

/**
 * A product the way a customer would meet it: the image, the price and what
 * it is, with the bookkeeping details folded away.
 */
export function ProductDetail({
  product,
  editTo,
}: {
  product: ProductDetailData;
  editTo: string;
}) {
  const { t, i18n } = useTranslation("products", { keyPrefix: "detail" });
  const statusFetcher = useFetcher();
  const isArchived = product.archivedAt !== null;
  const money = (amountMinor: number) =>
    formatMoney({
      amountMinor,
      currency: product.currency,
      locale: i18n.language,
    });
  const date = (value: Date | string) =>
    new Intl.DateTimeFormat(i18n.language, { dateStyle: "medium" }).format(
      new Date(value),
    );
  const taxMinor = Math.round(
    (product.unitPriceMinor * product.taxRateBps) / 10_000,
  );
  const taxPercent = product.taxRateBps / 100;

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
      <div className="flex aspect-square items-center justify-center overflow-hidden rounded-xl border bg-surface-sunken">
        {product.imageUrl ? (
          <img
            alt={product.name}
            className="size-full object-cover"
            src={product.imageUrl}
          />
        ) : (
          <PackageIcon
            aria-hidden="true"
            className="size-20 text-muted-foreground/50"
          />
        )}
      </div>

      <div className="flex flex-col gap-6 rounded-xl border bg-card p-6">
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={isArchived ? "secondary" : "outline"}>
              {isArchived ? t("archived") : t("active")}
            </Badge>
            {product.sku ? (
              <span className="font-mono text-muted-foreground text-xs">
                {t("skuLabel", { sku: product.sku })}
              </span>
            ) : null}
          </div>
          <h1 className="font-medium text-2xl tracking-tight">
            {product.name}
          </h1>
          <p className="flex items-baseline gap-2">
            <span className="font-medium text-3xl tabular-nums tracking-tight">
              {money(product.unitPriceMinor)}
            </span>
            <span className="text-muted-foreground text-sm">
              {t("perUnit", { unit: product.unit })}
            </span>
          </p>
          <div className="flex flex-wrap gap-2">
            <Badge variant="secondary">
              {product.taxRateBps > 0
                ? t("taxChip", { rate: taxPercent })
                : t("noTaxChip")}
            </Badge>
            <Badge variant="secondary">
              {t("unitChip", { unit: product.unit })}
            </Badge>
          </div>
        </div>

        <div className="space-y-1.5">
          <h2 className="font-medium text-sm">{t("description")}</h2>
          <p className="whitespace-pre-line text-muted-foreground text-sm">
            {product.description || t("noDescription")}
          </p>
        </div>

        <Accordion defaultValue={["details"]} type="multiple">
          <AccordionItem value="details">
            <AccordionTrigger>{t("detailsTitle")}</AccordionTrigger>
            <AccordionContent>
              <dl className="divide-y">
                <DetailRow
                  label={t("price")}
                  value={money(product.unitPriceMinor)}
                />
                {product.taxRateBps > 0 ? (
                  <DetailRow
                    label={t("priceWithTax")}
                    value={money(product.unitPriceMinor + taxMinor)}
                  />
                ) : null}
                <DetailRow label={t("unit")} value={product.unit} />
                <DetailRow label={t("currency")} value={product.currency} />
                <DetailRow label={t("taxRate")} value={`${taxPercent}%`} />
                <DetailRow label={t("sku")} value={product.sku ?? "—"} />
                <DetailRow label={t("added")} value={date(product.createdAt)} />
                <DetailRow
                  label={t("updated")}
                  value={date(product.updatedAt)}
                />
              </dl>
            </AccordionContent>
          </AccordionItem>
          <AccordionItem value="pricing">
            <AccordionTrigger>{t("pricingTitle")}</AccordionTrigger>
            <AccordionContent>
              <p className="text-muted-foreground text-sm">
                {t("pricingNote")}
              </p>
            </AccordionContent>
          </AccordionItem>
        </Accordion>
      </div>
      <StickyActionBar className="justify-end lg:col-span-2">
        <Button asChild className="flex-1 sm:flex-none">
          <Link to={editTo}>
            <PencilIcon aria-hidden="true" />
            {t("edit")}
          </Link>
        </Button>
        <statusFetcher.Form method="POST">
          <input name="productId" type="hidden" value={product.id} />
          <Button
            disabled={statusFetcher.state !== "idle"}
            name="intent"
            type="submit"
            value={isArchived ? RESTORE_PRODUCT_INTENT : ARCHIVE_PRODUCT_INTENT}
            variant="outline"
          >
            {isArchived ? (
              <ArchiveRestoreIcon aria-hidden="true" />
            ) : (
              <ArchiveIcon aria-hidden="true" />
            )}
            {isArchived ? t("restore") : t("archive")}
          </Button>
        </statusFetcher.Form>
      </StickyActionBar>
    </div>
  );
}
