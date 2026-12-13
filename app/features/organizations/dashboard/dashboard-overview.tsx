import { ArrowDownRightIcon, ArrowUpRightIcon, MinusIcon } from "lucide-react";
import type { ReactNode } from "react";
import { useEffect, useId, useRef, useState } from "react";
import { useTranslation } from "react-i18next";

import {
  formatMoney,
  formatPercentChange,
  formatShortDate,
  formatSignedNumber,
} from "./dashboard-format";
import type { FullDashboardData } from "./dashboard-helpers.server";
import { cn } from "~/lib/utils";

type Tone = "good" | "bad" | "neutral";

/** A white Moto card: hairline border, radius-xl, no shadow. */
export function DashboardSection({
  className,
  ...props
}: React.ComponentProps<"section">) {
  return (
    <section
      className={cn(
        "min-w-0 overflow-hidden rounded-xl border border-line bg-card",
        className,
      )}
      {...props}
    />
  );
}

/** The card's title row, ruled off from the body with a soft line. */
export function DashboardSectionHeader({
  className,
  ...props
}: React.ComponentProps<"div">) {
  return (
    <div
      className={cn(
        "flex min-h-14 flex-wrap items-center justify-between gap-x-3 gap-y-1 border-line-soft border-b px-5 py-3",
        className,
      )}
      {...props}
    />
  );
}

const deltaClasses: Record<Tone, string> = {
  bad: "bg-critical-soft text-critical-ink",
  good: "bg-positive-soft text-positive-ink",
  neutral: "bg-surface-muted text-ink-secondary",
};

const deltaIcons = {
  bad: ArrowDownRightIcon,
  good: ArrowUpRightIcon,
  neutral: MinusIcon,
} as const;

/** Moto DeltaBadge: change against the previous period, with a glyph. */
function DeltaBadge({ text, tone }: { text: string; tone: Tone }) {
  const Icon = deltaIcons[tone];
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center gap-1 rounded-[6px] px-[7px] py-[3px] font-medium text-caption",
        deltaClasses[tone],
      )}
    >
      <Icon aria-hidden="true" className="size-3.5" strokeWidth={2.25} />
      {text}
    </span>
  );
}

/**
 * Moto SegmentMeter: discrete segments so a reader can count toward the
 * total. One segment per item up to twelve, proportional after that.
 */
function SegmentMeter({ done, total }: { done: number; total: number }) {
  const segments = Math.min(Math.max(total, 1), 12);
  const on = total === 0 ? 0 : Math.round((done / total) * segments);
  return (
    <div aria-hidden="true" className="flex h-2 gap-0.5">
      {Array.from({ length: segments }, (_, index) => (
        <span
          className={cn(
            "flex-1 rounded-[2px]",
            index < on ? "bg-meter-fill" : "bg-surface-muted",
          )}
          // biome-ignore lint/suspicious/noArrayIndexKey: fixed-length meter
          key={index}
        />
      ))}
    </div>
  );
}

function KpiCell({
  label,
  value,
  delta,
  caption,
  children,
}: {
  label: string;
  value: string;
  delta?: { text: string; tone: Tone };
  caption: string;
  children?: ReactNode;
}) {
  return (
    <div className="flex min-w-0 flex-col gap-2.5 bg-surface-panel px-5 py-[18px]">
      <span className="text-ink-secondary text-sm">{label}</span>
      <div className="flex min-w-0 items-center gap-2">
        <span className="min-w-0 truncate text-kpi tabular-nums">{value}</span>
        {delta ? (
          <span className="ml-auto">
            <DeltaBadge text={delta.text} tone={delta.tone} />
          </span>
        ) : null}
      </div>
      {children}
      <span className="text-caption text-ink-subtle">{caption}</span>
    </div>
  );
}

function changeDelta(
  changePercent: number | null,
  locale: string,
): { text: string; tone: Tone } | undefined {
  if (changePercent === null) {
    return undefined;
  }
  return {
    text: formatPercentChange(changePercent, locale),
    tone: changePercent > 0 ? "good" : changePercent < 0 ? "bad" : "neutral",
  };
}

/** Moto KpiGroup: the period's key numbers in one titled grey tray. */
export function DashboardKpis({
  stats,
  currency,
  period,
}: {
  stats: FullDashboardData["stats"];
  currency: string;
  period: number;
}) {
  const { t, i18n } = useTranslation("organizations", {
    keyPrefix: "dashboard.kpis",
  });
  const { t: tChart } = useTranslation("organizations", {
    keyPrefix: "dashboard.chart",
  });
  const locale = i18n.language;
  const money = (amountMinor: number) =>
    formatMoney({ amountMinor, currency, locale, whole: true });
  const unsent = stats.receipts.total - stats.receipts.sent;

  return (
    <section
      aria-label={t("label")}
      className="rounded-2xl bg-surface-group p-1"
    >
      <h2 className="px-3.5 pt-2.5 pb-3 font-normal text-body-l text-ink-secondary">
        {tChart("current", { count: period })}
      </h2>
      <div className="grid gap-px overflow-hidden rounded-[13px] border border-line bg-line-soft shadow-hairline sm:grid-cols-2 xl:grid-cols-4">
        <KpiCell
          caption={
            stats.collected.previousAmountMinor > 0
              ? t("collected.note", {
                  amount: money(stats.collected.previousAmountMinor),
                  count: period,
                })
              : t("collected.noPrevious", { count: period })
          }
          delta={changeDelta(stats.collected.changePercent, locale)}
          label={t("collected.title")}
          value={money(stats.collected.amountMinor)}
        />
        <KpiCell
          caption={t("payments.note", {
            failed: stats.payments.failed,
            refunded: stats.payments.refunded,
          })}
          delta={
            stats.payments.changeCount === 0
              ? undefined
              : {
                  text: formatSignedNumber(stats.payments.changeCount, locale),
                  tone: stats.payments.changeCount > 0 ? "good" : "bad",
                }
          }
          label={t("payments.title")}
          value={String(stats.payments.succeeded)}
        />
        <KpiCell
          caption={t("average.note")}
          delta={changeDelta(stats.average.changePercent, locale)}
          label={t("average.title")}
          value={money(stats.average.amountMinor)}
        />
        <KpiCell
          caption={
            stats.receipts.total === 0
              ? t("receipts.none")
              : unsent > 0
                ? t("receipts.unsent", { count: unsent })
                : t("receipts.allSent")
          }
          label={t("receipts.title")}
          value={t("receipts.value", {
            sent: stats.receipts.sent,
            total: stats.receipts.total,
          })}
        >
          <SegmentMeter
            done={stats.receipts.sent}
            total={stats.receipts.total}
          />
        </KpiCell>
      </div>
    </section>
  );
}

type Point = { x: number; y: number };

/**
 * A smooth line through the points that never overshoots them (monotone
 * cubic, Fritsch–Carlson), so a quiet day never dips below zero.
 */
export function monotonePath(points: Point[]) {
  const [first] = points;
  if (!first) return "";
  if (points.length === 1) return `M${first.x},${first.y}`;

  const xs = points.map((point) => point.x);
  const ys = points.map((point) => point.y);
  const x = (i: number) => xs[i] ?? 0;
  const y = (i: number) => ys[i] ?? 0;
  const segments = points.length - 1;

  const slopes = Array.from({ length: segments }, (_, i) => {
    const dx = x(i + 1) - x(i);
    return dx === 0 ? 0 : (y(i + 1) - y(i)) / dx;
  });
  const slope = (i: number) => slopes[i] ?? 0;
  const tangents = points.map((_, i) => {
    if (i === 0) return slope(0);
    if (i === segments) return slope(segments - 1);
    const before = slope(i - 1);
    const after = slope(i);
    return before * after <= 0 ? 0 : (before + after) / 2;
  });
  const tangent = (i: number) => tangents[i] ?? 0;
  for (let i = 0; i < segments; i++) {
    const m = slope(i);
    if (m === 0) {
      tangents[i] = 0;
      tangents[i + 1] = 0;
      continue;
    }
    const a = tangent(i) / m;
    const b = tangent(i + 1) / m;
    const s = a * a + b * b;
    if (s > 9) {
      const tau = 3 / Math.sqrt(s);
      tangents[i] = tau * a * m;
      tangents[i + 1] = tau * b * m;
    }
  }

  let d = `M${first.x},${first.y}`;
  for (let i = 0; i < segments; i++) {
    const third = (x(i + 1) - x(i)) / 3;
    d += ` C${x(i) + third},${y(i) + tangent(i) * third} ${x(i + 1) - third},${y(i + 1) - tangent(i + 1) * third} ${x(i + 1)},${y(i + 1)}`;
  }
  return d;
}

/** The smallest round number at or above `value`, for a tidy axis. */
export function niceCeiling(value: number) {
  if (value <= 0) return 1;
  const magnitude = 10 ** Math.floor(Math.log10(value));
  const step = [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].find(
    (candidate) => candidate * magnitude >= value,
  );
  return (step ?? 10) * magnitude;
}

/** Tracks an element's width so the chart draws in real pixels. */
function useWidth<T extends HTMLElement>(fallback: number) {
  const ref = useRef<T>(null);
  const [width, setWidth] = useState(fallback);
  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    setWidth(element.clientWidth);
    const observer = new ResizeObserver(([entry]) => {
      if (entry) setWidth(entry.contentRect.width);
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  return [ref, width] as const;
}

const CHART_HEIGHT = 248;
/** Room above the highest point for the callout. */
const PAD_TOP = 64;
const PAD_BOTTOM = 4;

/**
 * Collected per day, drawn the Moto way: a thin line at 60% strength over a
 * light fill with a dot texture, the previous period as a dashed grey line,
 * and a dashed guide with a small white callout on the highlighted day.
 */
export function CollectedChart({
  daily,
  currency,
  period,
}: {
  daily: FullDashboardData["stats"]["daily"];
  currency: string;
  period: number;
}) {
  const { t, i18n } = useTranslation("organizations", {
    keyPrefix: "dashboard.chart",
  });
  const locale = i18n.language;
  const patternId = `dots${useId().replace(/[^\w-]/g, "")}`;
  const [plotRef, width] = useWidth<HTMLDivElement>(640);
  const [activeIndex, setActiveIndex] = useState<number | null>(null);

  const peakIndex = daily.reduce(
    (best, day, index) =>
      day.amountMinor > (daily[best]?.amountMinor ?? -1) ? index : best,
    0,
  );
  const total = daily.reduce((sum, day) => sum + day.amountMinor, 0);
  const hasPrevious = daily.some((day) => day.previousAmountMinor > 0);
  const rawMax = Math.max(
    ...daily.map((day) =>
      Math.max(day.amountMinor, hasPrevious ? day.previousAmountMinor : 0),
    ),
    1,
  );
  const axisMax = niceCeiling(rawMax / 3) * 3;
  const ticks = [1, 2 / 3, 1 / 3, 0];

  const plotHeight = CHART_HEIGHT - PAD_TOP - PAD_BOTTOM;
  const baseY = CHART_HEIGHT - PAD_BOTTOM;
  const yFor = (amountMinor: number) =>
    baseY - (amountMinor / axisMax) * plotHeight;
  const xFor = (index: number) =>
    daily.length <= 1 ? width / 2 : (index / (daily.length - 1)) * width;

  const current = daily.map((day, index) => ({
    x: xFor(index),
    y: yFor(day.amountMinor),
  }));
  const previous = daily.map((day, index) => ({
    x: xFor(index),
    y: yFor(day.previousAmountMinor),
  }));
  const line = monotonePath(current);
  const firstPoint = current[0];
  const lastPoint = current[current.length - 1];
  const area =
    firstPoint && lastPoint
      ? `${line} L${lastPoint.x},${baseY} L${firstPoint.x},${baseY} Z`
      : "";

  const shownIndex = activeIndex ?? peakIndex;
  const shown = daily[shownIndex];
  const shownPoint = current[shownIndex];
  const labelEvery = Math.ceil(daily.length / 5);
  const labels = daily
    .map((day, index) => ({ date: day.date, index }))
    .filter(
      ({ index }) =>
        (index % labelEvery === 0 &&
          daily.length - 1 - index >= labelEvery / 2) ||
        index === daily.length - 1,
    );
  const money = (amountMinor: number, compact = false) =>
    formatMoney({ amountMinor, compact, currency, locale, whole: true });

  return (
    <DashboardSection
      aria-labelledby="collected-chart-title"
      className="flex flex-col"
    >
      <DashboardSectionHeader>
        <div>
          <h2 className="font-medium text-title-s" id="collected-chart-title">
            {t("title")}
          </h2>
          <p className="text-caption text-ink-muted">{t("description")}</p>
        </div>
        <div className="flex gap-4 text-caption text-ink-subtle">
          <span className="flex items-center gap-1.5">
            <span className="h-0.5 w-3.5 rounded-full bg-meter-fill" />
            {t("current", { count: period })}
          </span>
          {hasPrevious ? (
            <span className="flex items-center gap-1.5">
              <span className="w-3.5 border-icon border-t-2 border-dashed" />
              {t("previous", { count: period })}
            </span>
          ) : null}
        </div>
      </DashboardSectionHeader>

      {total === 0 || !shown || !shownPoint ? (
        <p className="m-5 flex h-56 items-center justify-center rounded-lg border border-line border-dashed bg-surface-sunken text-ink-muted">
          {t("empty")}
        </p>
      ) : (
        <div className="flex gap-3 px-5 pt-2 pb-4">
          <div
            aria-hidden="true"
            className="relative w-11 shrink-0 text-micro text-ink-subtle tabular-nums"
            style={{ height: CHART_HEIGHT }}
          >
            {ticks.map((fraction) => (
              <span
                className="absolute right-0 -translate-y-1/2"
                key={fraction}
                style={{ top: yFor(axisMax * fraction) }}
              >
                {money(Math.round(axisMax * fraction), true)}
              </span>
            ))}
          </div>

          <div className="flex min-w-0 flex-1 flex-col gap-2">
            <div
              aria-label={t("summary", {
                amount: money(daily[peakIndex]?.amountMinor ?? 0),
                count: period,
                date: formatShortDate(daily[peakIndex]?.date ?? "", locale),
              })}
              className="relative"
              onPointerLeave={() => setActiveIndex(null)}
              ref={plotRef}
              role="img"
              style={{ height: CHART_HEIGHT }}
            >
              <svg
                aria-hidden="true"
                className="absolute inset-0 size-full overflow-visible"
                preserveAspectRatio="none"
                viewBox={`0 0 ${width} ${CHART_HEIGHT}`}
              >
                <defs>
                  <pattern
                    height={7}
                    id={patternId}
                    patternUnits="userSpaceOnUse"
                    width={7}
                  >
                    <circle
                      className="fill-meter-fill"
                      cx={2}
                      cy={2}
                      fillOpacity={0.28}
                      r={0.9}
                    />
                  </pattern>
                </defs>

                {ticks.slice(0, -1).map((fraction) => (
                  <line
                    className="stroke-line-soft"
                    key={fraction}
                    strokeDasharray="3 4"
                    x1={0}
                    x2={width}
                    y1={yFor(axisMax * fraction)}
                    y2={yFor(axisMax * fraction)}
                  />
                ))}
                <line
                  className="stroke-line"
                  x1={0}
                  x2={width}
                  y1={baseY}
                  y2={baseY}
                />

                {hasPrevious ? (
                  <path
                    className="fill-none stroke-icon"
                    d={monotonePath(previous)}
                    strokeDasharray="4 4"
                    strokeLinecap="round"
                    strokeOpacity={0.7}
                    strokeWidth={1.5}
                  />
                ) : null}

                <path className="fill-meter-fill" d={area} fillOpacity={0.1} />
                <path d={area} fill={`url(#${patternId})`} />
                <path
                  className="fill-none stroke-meter-fill"
                  d={line}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeOpacity={0.75}
                  strokeWidth={1.75}
                />

                <line
                  className="stroke-icon"
                  strokeDasharray="2 3"
                  x1={shownPoint.x}
                  x2={shownPoint.x}
                  y1={shownPoint.y}
                  y2={baseY}
                />
                <circle
                  className="fill-surface-panel stroke-meter-fill"
                  cx={shownPoint.x}
                  cy={shownPoint.y}
                  r={4.5}
                  strokeWidth={2}
                />
              </svg>

              <div
                aria-hidden="true"
                className="pointer-events-none absolute flex -translate-x-1/2 -translate-y-full flex-col whitespace-nowrap rounded-[10px] border border-line bg-surface-panel px-2.5 py-1.5 shadow-float"
                style={{
                  left: Math.min(Math.max(shownPoint.x, 64), width - 64),
                  top: shownPoint.y - 12,
                }}
              >
                <span className="text-micro text-ink-muted">
                  {formatShortDate(shown.date, locale)}
                </span>
                <span className="font-medium text-sm tabular-nums">
                  {money(shown.amountMinor)}
                </span>
              </div>

              <div aria-hidden="true" className="absolute inset-0 flex">
                {daily.map((day, index) => (
                  <div
                    className="h-full flex-1"
                    key={day.date}
                    onPointerDown={() => setActiveIndex(index)}
                    onPointerEnter={() => setActiveIndex(index)}
                  />
                ))}
              </div>
            </div>

            <div
              aria-hidden="true"
              className="relative h-4 text-micro text-ink-subtle"
            >
              {labels.map(({ date, index }) => (
                <span
                  className={cn(
                    "absolute whitespace-nowrap",
                    index === 0
                      ? ""
                      : index === daily.length - 1
                        ? "-translate-x-full"
                        : "-translate-x-1/2",
                  )}
                  key={date}
                  style={{ left: xFor(index) }}
                >
                  {formatShortDate(date, locale)}
                </span>
              ))}
            </div>
          </div>
        </div>
      )}
    </DashboardSection>
  );
}
