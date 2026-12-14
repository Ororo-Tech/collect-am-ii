import type { SubmissionResult } from "@conform-to/react/future";
import { useForm } from "@conform-to/react/future";
import { coerceFormValue } from "@conform-to/zod/v4/future";
import { ChevronRightIcon, ClipboardListIcon, PlugIcon } from "lucide-react";
import { useTranslation } from "react-i18next";
import { data, Form, href, Link, useNavigation } from "react-router";

import type { Route } from "./+types/connected._index";
import { Badge } from "~/components/ui/badge";
import { Button } from "~/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "~/components/ui/card";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
} from "~/components/ui/field";
import { Input, inputClassName } from "~/components/ui/input";
import { Spinner } from "~/components/ui/spinner";
import {
  BOOKING_FORM_SAMPLE_KEYS,
  COPY_FORM_PREFIX,
} from "~/features/bookings/booking-form-samples";
import {
  buildBookingFormAction,
  createBookingFormAction,
  deleteBookingFormAction,
} from "~/features/bookings/bookings-action.server";
import {
  BUILD_BOOKING_FORM_INTENT,
  CREATE_BOOKING_FORM_INTENT,
  DELETE_BOOKING_FORM_INTENT,
} from "~/features/bookings/bookings-constants";
import {
  retrieveActiveWorkflows,
  retrieveBookingSources,
} from "~/features/bookings/bookings-model.server";
import {
  buildBookingFormSchema,
  createBookingFormSchema,
} from "~/features/bookings/bookings-schemas";
import { DeleteFormButton } from "~/features/bookings/components/delete-form-button";
import { getInstance } from "~/features/localization/i18next-middleware.server";
import { organizationMembershipContext } from "~/features/organizations/organizations-middleware.server";
import { cn } from "~/lib/utils";
import { getPageTitle } from "~/utils/get-page-title.server";

export async function loader({ params, context }: Route.LoaderArgs) {
  const { organization, headers } = context.get(organizationMembershipContext);
  const i18n = getInstance(context);
  const [sources, workflows] = await Promise.all([
    retrieveBookingSources(organization.id),
    retrieveActiveWorkflows(organization.id),
  ]);

  return data(
    {
      breadcrumb: {
        title: i18n.t("bookings:formsBreadcrumb"),
        to: href("/organizations/:organizationSlug/forms/connected", {
          organizationSlug: params.organizationSlug,
        }),
      },
      pageTitle: getPageTitle(i18n.t.bind(i18n), "bookings:formsPageTitle"),
      sources: sources.map((source) => ({
        bookings: source._count.requests,
        id: source.id,
        kind: source.kind,
        lastReceivedAt: source.lastReceivedAt?.toISOString() ?? null,
        name: source.name,
        paused: source.pausedAt !== null,
        published: Boolean(source.form?.publishedVersionId),
        workflowName: source.workflow?.name ?? null,
      })),
      workflows,
    },
    { headers },
  );
}

export async function action(args: Route.ActionArgs) {
  const formData = await args.request.clone().formData();
  const intent = formData.get("intent");
  if (intent === DELETE_BOOKING_FORM_INTENT) {
    return await deleteBookingFormAction(
      args,
      String(formData.get("sourceId") ?? ""),
    );
  }
  return intent === BUILD_BOOKING_FORM_INTENT
    ? await buildBookingFormAction(args)
    : await createBookingFormAction(args);
}

export const meta: Route.MetaFunction = ({ loaderData }) => [
  { title: loaderData?.pageTitle },
];

function BuildFormCard({
  workflows,
  connectedForms,
  lastResult,
}: {
  workflows: { id: string; name: string }[];
  /** Google Forms already connected, which a new form can copy. */
  connectedForms: { id: string; name: string }[];
  lastResult?: SubmissionResult;
}) {
  const { t } = useTranslation("bookings", { keyPrefix: "forms" });
  const navigation = useNavigation();
  const creating =
    navigation.state !== "idle" &&
    navigation.formData?.get("intent") === BUILD_BOOKING_FORM_INTENT;
  const { form, fields } = useForm(coerceFormValue(buildBookingFormSchema), {
    id: "build-booking-form",
    lastResult,
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("build.title")}</CardTitle>
        <CardDescription>{t("build.description")}</CardDescription>
      </CardHeader>
      <CardContent>
        <Form className="flex flex-col gap-4" method="POST" {...form.props}>
          <input
            name="intent"
            type="hidden"
            value={BUILD_BOOKING_FORM_INTENT}
          />
          <div className="grid gap-4 sm:grid-cols-3">
            <Field data-invalid={fields.name.ariaInvalid}>
              <FieldLabel htmlFor={fields.name.id}>{t("name")}</FieldLabel>
              <Input {...fields.name.inputProps} autoComplete="off" />
              <FieldError
                errors={fields.name.errors}
                id={fields.name.errorId}
              />
            </Field>
            <Field>
              <FieldLabel htmlFor={fields.sample.id}>
                {t("build.sample")}
              </FieldLabel>
              <select
                {...fields.sample.inputProps}
                className={cn(inputClassName, "read-only:opacity-100")}
                defaultValue="eventBooking"
              >
                <optgroup label={t("build.samplesGroup")}>
                  {BOOKING_FORM_SAMPLE_KEYS.map((key) => (
                    <option key={key} value={key}>
                      {t(`build.samples.${key}`)}
                    </option>
                  ))}
                </optgroup>
                {connectedForms.length > 0 ? (
                  <optgroup label={t("build.copyGroup")}>
                    {connectedForms.map((source) => (
                      <option
                        key={source.id}
                        value={`${COPY_FORM_PREFIX}${source.id}`}
                      >
                        {t("build.copyOf", { name: source.name })}
                      </option>
                    ))}
                  </optgroup>
                ) : null}
              </select>
            </Field>
            <Field>
              <FieldLabel htmlFor={fields.workflowId.id}>
                {t("workflow")}
              </FieldLabel>
              <select
                {...fields.workflowId.inputProps}
                className={cn(inputClassName, "read-only:opacity-100")}
                defaultValue=""
              >
                <option value="">{t("noWorkflow")}</option>
                {workflows.map((workflow) => (
                  <option key={workflow.id} value={workflow.id}>
                    {workflow.name}
                  </option>
                ))}
              </select>
            </Field>
          </div>
          <Button className="self-start" disabled={creating} type="submit">
            {creating ? <Spinner /> : <ClipboardListIcon aria-hidden="true" />}
            {creating ? t("build.creating") : t("build.create")}
          </Button>
        </Form>
      </CardContent>
    </Card>
  );
}

function ConnectFormCard({
  workflows,
  lastResult,
}: {
  workflows: { id: string; name: string }[];
  lastResult?: SubmissionResult;
}) {
  const { t } = useTranslation("bookings", { keyPrefix: "forms" });
  const navigation = useNavigation();
  const creating =
    navigation.state !== "idle" &&
    navigation.formData?.get("intent") === CREATE_BOOKING_FORM_INTENT;
  const { form, fields } = useForm(coerceFormValue(createBookingFormSchema), {
    id: "connect-booking-form",
    lastResult,
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("addTitle")}</CardTitle>
        <CardDescription>{t("addDescription")}</CardDescription>
      </CardHeader>
      <CardContent>
        <Form className="flex flex-col gap-4" method="POST" {...form.props}>
          <input
            name="intent"
            type="hidden"
            value={CREATE_BOOKING_FORM_INTENT}
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <Field data-invalid={fields.name.ariaInvalid}>
              <FieldLabel htmlFor={fields.name.id}>{t("name")}</FieldLabel>
              <Input {...fields.name.inputProps} autoComplete="off" />
              <FieldError
                errors={fields.name.errors}
                id={fields.name.errorId}
              />
            </Field>
            <Field>
              <FieldLabel htmlFor={fields.workflowId.id}>
                {t("workflow")}
              </FieldLabel>
              <select
                {...fields.workflowId.inputProps}
                className={cn(inputClassName, "read-only:opacity-100")}
                defaultValue=""
              >
                <option value="">{t("noWorkflow")}</option>
                {workflows.map((workflow) => (
                  <option key={workflow.id} value={workflow.id}>
                    {workflow.name}
                  </option>
                ))}
              </select>
              <FieldDescription>{t("workflowHint")}</FieldDescription>
            </Field>
          </div>
          <Button className="self-start" disabled={creating} type="submit">
            {creating ? <Spinner /> : <PlugIcon aria-hidden="true" />}
            {creating ? t("creating") : t("create")}
          </Button>
        </Form>
      </CardContent>
    </Card>
  );
}

export default function BookingFormsRoute({
  loaderData,
  actionData,
  params,
}: Route.ComponentProps) {
  const { t, i18n } = useTranslation("bookings", { keyPrefix: "forms" });
  const { sources, workflows } = loaderData;
  const organizationSlug = params.organizationSlug;
  const dateFormat = new Intl.DateTimeFormat(i18n.language, {
    dateStyle: "medium",
  });
  const lastResult =
    actionData && "result" in actionData
      ? (actionData.result as SubmissionResult)
      : undefined;
  const lastIntent = (
    lastResult as { payload?: { intent?: string } } | undefined
  )?.payload?.intent;

  return (
    <div className="mx-auto flex w-full max-w-[900px] flex-1 flex-col gap-6 px-4 py-6 lg:px-6">
      <header className="space-y-1">
        <h1 className="font-medium text-2xl tracking-tight">{t("title")}</h1>
        <p className="max-w-2xl text-muted-foreground">{t("description")}</p>
      </header>

      {sources.length === 0 ? (
        <p className="rounded-xl border border-dashed px-6 py-8 text-center text-muted-foreground text-sm">
          {t("empty")}
        </p>
      ) : (
        <ul className="divide-y rounded-xl border bg-card">
          {sources.map((source) => (
            <li className="flex items-center gap-1 pr-2" key={source.id}>
              <Link
                className="flex min-w-0 flex-1 items-center gap-3 px-4 py-3 hover:bg-accent/50"
                to={
                  source.kind === "native"
                    ? href(
                        "/organizations/:organizationSlug/forms/build/:sourceId",
                        {
                          organizationSlug,
                          sourceId: source.id,
                        },
                      )
                    : href(
                        "/organizations/:organizationSlug/forms/connected/:sourceId",
                        { organizationSlug, sourceId: source.id },
                      )
                }
              >
                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="truncate font-medium">{source.name}</span>
                    <Badge variant="outline">
                      {source.kind === "native"
                        ? t("kindNative")
                        : t("kindGoogle")}
                    </Badge>
                    <Badge
                      variant={
                        source.paused ||
                        (source.kind === "native" && !source.published)
                          ? "outline"
                          : "secondary"
                      }
                    >
                      {source.paused
                        ? t("statusPaused")
                        : source.kind === "native" && !source.published
                          ? t("statusDraft")
                          : t("statusActive")}
                    </Badge>
                  </div>
                  <p className="truncate text-muted-foreground text-xs">
                    {[
                      source.workflowName,
                      t("bookingsCount", { count: source.bookings }),
                      source.lastReceivedAt
                        ? t("lastReceived", {
                            date: dateFormat.format(
                              new Date(source.lastReceivedAt),
                            ),
                          })
                        : t("never"),
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                </div>
                <span className="hidden text-muted-foreground text-sm sm:inline">
                  {source.kind === "native" ? t("edit") : t("open")}
                </span>
                <ChevronRightIcon
                  aria-hidden="true"
                  className="size-4 shrink-0 text-muted-foreground"
                />
              </Link>
              <DeleteFormButton
                compact
                name={source.name}
                responses={source.bookings}
                sourceId={source.id}
              />
            </li>
          ))}
        </ul>
      )}

      <BuildFormCard
        connectedForms={sources.filter(
          (source) => source.kind === "googleForm",
        )}
        lastResult={
          actionData &&
          "result" in actionData &&
          lastIntent === BUILD_BOOKING_FORM_INTENT
            ? lastResult
            : undefined
        }
        workflows={workflows}
      />
      <ConnectFormCard
        lastResult={
          lastIntent === BUILD_BOOKING_FORM_INTENT ? undefined : lastResult
        }
        workflows={workflows}
      />
    </div>
  );
}
