import { Trash2Icon } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { href, useFetcher, useNavigate } from "react-router";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "~/components/ui/alert-dialog";
import { Button } from "~/components/ui/button";
import { cn } from "~/lib/utils";

/**
 * A trash button that asks before deleting a chat. Deleting the chat that's
 * open goes back to a new one.
 */
export function DeleteChatButton({
  organizationSlug,
  conversationId,
  title,
  isCurrent,
  className,
  onDeleted,
}: {
  organizationSlug: string;
  conversationId: string;
  title: string;
  isCurrent: boolean;
  className?: string;
  onDeleted?: () => void;
}) {
  const { t } = useTranslation("assistant", { keyPrefix: "delete" });
  const [open, setOpen] = useState(false);
  const fetcher = useFetcher();
  const navigate = useNavigate();
  const busy = fetcher.state !== "idle";

  const remove = async () => {
    await fetcher.submit(null, {
      action: href(
        "/organizations/:organizationSlug/assistant/conversations/:conversationId",
        { conversationId, organizationSlug },
      ),
      method: "delete",
    });
    setOpen(false);
    onDeleted?.();
    if (isCurrent) {
      void navigate(
        href("/organizations/:organizationSlug/assistant", {
          organizationSlug,
        }),
      );
    }
  };

  return (
    <>
      <Button
        aria-label={t("label", { title })}
        className={cn(
          "text-muted-foreground hover:text-destructive",
          className,
        )}
        onClick={() => setOpen(true)}
        size="icon-sm"
        title={t("button")}
        type="button"
        variant="ghost"
      >
        <Trash2Icon aria-hidden="true" />
      </Button>
      <AlertDialog onOpenChange={setOpen} open={open}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("title")}</AlertDialogTitle>
            <AlertDialogDescription>
              {t("description", { title })}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("cancel")}</AlertDialogCancel>
            <AlertDialogAction
              disabled={busy}
              onClick={(event) => {
                event.preventDefault();
                void remove();
              }}
            >
              {t("confirm")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
