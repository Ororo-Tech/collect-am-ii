import { Trash2Icon } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Form, useNavigation } from "react-router";

import { DELETE_BOOKING_FORM_INTENT } from "../bookings-constants";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "~/components/ui/alert-dialog";
import { Button } from "~/components/ui/button";

/**
 * Deletes a form after asking. A form nobody has answered goes for good;
 * one with responses goes offline and keeps them, and the dialog says which.
 */
export function DeleteFormButton({
  sourceId,
  name,
  responses,
  compact = false,
  action,
}: {
  sourceId: string;
  name: string;
  responses: number;
  /** An icon button, for a row in a list. */
  compact?: boolean;
  /** The route that handles the delete, when it isn't the current one. */
  action?: string;
}) {
  const { t } = useTranslation("bookings", { keyPrefix: "forms.delete" });
  const [open, setOpen] = useState(false);
  const navigation = useNavigation();
  const deleting =
    navigation.state !== "idle" &&
    navigation.formData?.get("intent") === DELETE_BOOKING_FORM_INTENT &&
    navigation.formData?.get("sourceId") === sourceId;

  return (
    <>
      {compact ? (
        <Button
          aria-label={t("buttonFor", { name })}
          className="shrink-0 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
          onClick={() => setOpen(true)}
          size="icon-sm"
          type="button"
          variant="ghost"
        >
          <Trash2Icon aria-hidden="true" />
        </Button>
      ) : (
        <Button onClick={() => setOpen(true)} type="button" variant="outline">
          <Trash2Icon aria-hidden="true" />
          {t("button")}
        </Button>
      )}
      <AlertDialog onOpenChange={setOpen} open={open}>
        <AlertDialogContent>
          <Form action={action} method="POST">
            <input
              name="intent"
              type="hidden"
              value={DELETE_BOOKING_FORM_INTENT}
            />
            <input name="sourceId" type="hidden" value={sourceId} />
            <AlertDialogHeader>
              <AlertDialogTitle>{t("title", { name })}</AlertDialogTitle>
              <AlertDialogDescription>
                {responses === 0
                  ? t("bodyEmpty")
                  : t("bodyKept", { count: responses })}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter className="pt-4">
              <AlertDialogCancel type="button">{t("cancel")}</AlertDialogCancel>
              <Button disabled={deleting} type="submit" variant="destructive">
                {deleting ? t("deleting") : t("confirm")}
              </Button>
            </AlertDialogFooter>
          </Form>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
