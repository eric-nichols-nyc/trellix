"use client";

import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@repo/design-system/components/ui/alert-dialog";
import { Button } from "@repo/design-system/components/ui/button";
import { useCallback, useState } from "react";
import { signOut, useUser } from "@/lib/auth/client";

export function DeleteAccountButton() {
  const { isLoaded, user } = useUser();
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleOpenChange = useCallback(
    (next: boolean) => {
      if (!pending) {
        setOpen(next);
        if (!next) {
          setError(null);
        }
      }
    },
    [pending]
  );

  const handleDelete = useCallback(async () => {
    setError(null);
    setPending(true);
    try {
      const response = await fetch("/api/account", {
        method: "DELETE",
        credentials: "include",
        cache: "no-store",
      });
      const body: unknown = await response.json().catch(() => ({}));
      if (!response.ok) {
        const message =
          typeof body === "object" &&
          body !== null &&
          "error" in body &&
          typeof (body as { error: unknown }).error === "string"
            ? (body as { error: string }).error
            : "Could not delete your account";
        setError(message);
        return;
      }
      setOpen(false);
      if (!(await signOut())) {
        window.location.replace("/sign-in");
      }
    } catch {
      setError("Could not delete your account");
    } finally {
      setPending(false);
    }
  }, []);

  const disabled = !(isLoaded && user);

  return (
    <div className="space-y-2">
      <Button
        disabled={disabled}
        onClick={() => {
          setOpen(true);
        }}
        type="button"
        variant="destructive"
      >
        Delete account
      </Button>

      <AlertDialog onOpenChange={handleOpenChange} open={open}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete your account?</AlertDialogTitle>
            <AlertDialogDescription>
              This permanently deletes your Trellix account, workspaces, boards
              and cards and signs you out. You can’t undo this.
            </AlertDialogDescription>
          </AlertDialogHeader>
          {error ? (
            <p className="text-destructive text-sm" role="alert">
              {error}
            </p>
          ) : null}
          <AlertDialogFooter>
            <AlertDialogCancel disabled={pending} type="button">
              Cancel
            </AlertDialogCancel>
            <Button
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              disabled={pending}
              onClick={() => handleDelete()}
              type="button"
              variant="destructive"
            >
              {pending ? "Deleting…" : "Delete my account"}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
