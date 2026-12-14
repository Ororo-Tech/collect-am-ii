import { CalendarOffIcon, XIcon } from "lucide-react";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { useFetcher } from "react-router";

import { Button } from "~/components/ui/button";
import { Input, inputClassName } from "~/components/ui/input";
import { Label } from "~/components/ui/label";
import { Spinner } from "~/components/ui/spinner";
import { cn } from "~/lib/utils";

export const SAVE_AVAILABILITY_INTENT = "saveAvailability";
export const USE_AVAILABILITY_INTENT = "useAvailability";

export type BuilderAvailability = {
  id: string;
  name: string;
  perDay: number | null;
  blockedDates: string[];
  formCount: number;
};

const NEW = "new";

/**
 * Which days a form can be booked for. An availability is shared: forms
 * that book the same people or things use the same one, so a day that's
 * full is full on all of them.
 */
export function BookingFormAvailability({
  availabilities,
  availabilityId,
  today,
}: {
  availabilities: BuilderAvailability[];
  availabilityId: string | null;
  today: string;
}) {
  const { t, i18n } = useTranslation("bookings", {
    keyPrefix: "builder.availability",
  });
  const fetcher = useFetcher<{ ok: boolean; error?: string }>();
  const [choice, setChoice] = useState(availabilityId ?? "");
  const current =
    availabilities.find((availability) => availability.id === choice) ?? null;
  const [name, setName] = useState(current?.name ?? "");
  const [perDay, setPerDay] = useState(current?.perDay?.toString() ?? "");
  const [blocked, setBlocked] = useState<string[]>(current?.blockedDates ?? []);
  const [day, setDay] = useState("");

  // Start again from what the server has whenever the choice or data changes.
  useEffect(() => {
    setChoice(availabilityId ?? "");
  }, [availabilityId]);
  useEffect(() => {
    const found = availabilities.find((entry) => entry.id === choice);
    setName(found?.name ?? (choice === NEW ? t("defaultName") : ""));
    setPerDay(found?.perDay?.toString() ?? "");
    setBlocked(found?.blockedDates ?? []);
  }, [choice, availabilities, t]);

  const busy = fetcher.state !== "idle";
  const use = (id: string) =>
    fetcher.submit(
      { availabilityId: id, intent: USE_AVAILABILITY_INTENT },
      { method: "POST" },
    );

  const formatDay = (value: string) =>
    new Intl.DateTimeFormat(i18n.language, {
      dateStyle: "medium",
      timeZone: "UTC",
    }).format(new Date(`${value}T00:00:00Z`));

  const save = () => {
    const formData = new FormData();
    formData.set("intent", SAVE_AVAILABILITY_INTENT);
    formData.set("availabilityId", choice === NEW ? "" : choice);
    formData.set("name", name);
    formData.set("perDay", perDay.trim());
    for (const value of blocked) formData.append("blockedDates", value);
    fetcher.submit(formData, { method: "POST" });
  };

  const editing = choice === NEW || current !== null;
  const changed =
    choice === NEW ||
    (current !== null &&
      (name !== current.name ||
        perDay !== (current.perDay?.toString() ?? "") ||
        blocked.join() !== current.blockedDates.join()));

  return (
    <section
      aria-labelledby="form-availability"
      className="flex flex-col gap-4 rounded-xl border bg-card p-4"
    >
      <div className="flex flex-col gap-1">
        <h2 className="font-medium" id="form-availability">
          {t("title")}
        </h2>
        <p className="text-muted-foreground text-xs">{t("hint")}</p>
      </div>
      <div className="flex flex-col gap-1.5 sm:max-w-sm">
        <Label htmlFor="availability-choice">{t("select")}</Label>
        <select
          className={cn(inputClassName, "h-9 read-only:opacity-100")}
          disabled={busy}
          id="availability-choice"
          onChange={(event) => {
            const next = event.target.value;
            setChoice(next);
            if (next !== NEW) use(next);
          }}
          value={choice}
        >
          <option value="">{t("none")}</option>
          {availabilities.map((availability) => (
            <option key={availability.id} value={availability.id}>
              {availability.name}
            </option>
          ))}
          <option value={NEW}>{t("newOne")}</option>
        </select>
        {current && current.formCount > 1 ? (
          <p className="text-muted-foreground text-xs">
            {t("sharedWith", { count: current.formCount })}
          </p>
        ) : null}
      </div>

      {editing ? (
        <div className="flex flex-col gap-4 border-t pt-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="availability-name">{t("name")}</Label>
              <Input
                id="availability-name"
                maxLength={100}
                onChange={(event) => setName(event.target.value)}
                value={name}
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="availability-per-day">{t("perDay")}</Label>
              <Input
                id="availability-per-day"
                inputMode="numeric"
                max={1000}
                min={1}
                onChange={(event) => setPerDay(event.target.value)}
                type="number"
                value={perDay}
              />
              <p className="text-muted-foreground text-xs">{t("perDayHint")}</p>
            </div>
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="availability-day">{t("blocked")}</Label>
            <div className="flex flex-wrap items-center gap-2">
              <Input
                className="w-44"
                id="availability-day"
                min={today}
                onChange={(event) => setDay(event.target.value)}
                type="date"
                value={day}
              />
              <Button
                disabled={!day || day < today || blocked.includes(day)}
                onClick={() => {
                  setBlocked([...blocked, day].sort());
                  setDay("");
                }}
                size="sm"
                type="button"
                variant="outline"
              >
                <CalendarOffIcon aria-hidden="true" />
                {t("addBlocked")}
              </Button>
            </div>
            {blocked.length > 0 ? (
              <ul className="flex flex-wrap gap-1.5">
                {blocked.map((value) => (
                  <li
                    className="flex items-center gap-1 rounded-md border bg-muted py-0.5 pr-0.5 pl-2 text-xs"
                    key={value}
                  >
                    {formatDay(value)}
                    <Button
                      aria-label={t("removeBlocked", {
                        date: formatDay(value),
                      })}
                      className="size-6"
                      onClick={() =>
                        setBlocked(blocked.filter((entry) => entry !== value))
                      }
                      size="icon-sm"
                      type="button"
                      variant="ghost"
                    >
                      <XIcon aria-hidden="true" />
                    </Button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-muted-foreground text-xs">{t("noBlocked")}</p>
            )}
          </div>
          <div className="flex items-center gap-3">
            <Button
              disabled={busy || !changed}
              onClick={save}
              size="sm"
              type="button"
            >
              {busy ? <Spinner /> : null}
              {busy ? t("saving") : t("save")}
            </Button>
            {fetcher.data && !fetcher.data.ok ? (
              <p className="text-destructive text-xs" role="alert">
                {t("saveFailed")}
              </p>
            ) : null}
          </div>
        </div>
      ) : null}
    </section>
  );
}
