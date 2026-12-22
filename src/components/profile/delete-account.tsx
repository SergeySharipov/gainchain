"use client";

import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ROUTES } from "@/constants";
import { apiFetch } from "@/lib/api-client";
import { clearPersistedQueryCache } from "@/lib/query-persister";

const CONFIRM_WORD = "gain";

/** Deletes the account and all its data, once the user has typed the confirm word. */
export function DeleteAccount() {
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState("");
  const deleteAccount = useMutation({
    mutationFn: () => apiFetch<void>("/api/profile", { method: "DELETE" }),
    meta: { errorMessage: "Couldn't delete your account. Check your connection and try again." },
    onSuccess: async () => {
      await clearPersistedQueryCache();
      // A full page load, so nothing of the deleted account stays in memory.
      window.location.href = ROUTES.SIGN_IN;
    },
  });
  // Stays busy after success, until the page has gone.
  const busy = deleteAccount.isPending || deleteAccount.isSuccess;
  const confirmed = typed.trim().toLowerCase() === CONFIRM_WORD;

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (busy) return;
        setOpen(next);
        setTyped("");
      }}
    >
      <DialogTrigger
        render={
          <Button
            variant="ghost"
            className="w-full text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
          />
        }
      >
        Delete account
      </DialogTrigger>
      <DialogContent showCloseButton={false}>
        <DialogHeader>
          <DialogTitle>Delete your account?</DialogTitle>
          <DialogDescription>
            This permanently deletes your account with all your workouts, measurements and goals. It
            can&apos;t be undone.
          </DialogDescription>
        </DialogHeader>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (confirmed && !busy) deleteAccount.mutate();
          }}
        >
          <div className="space-y-2">
            <Label htmlFor="delete-confirm">Type “{CONFIRM_WORD}” to confirm</Label>
            <Input
              id="delete-confirm"
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              disabled={busy}
              autoComplete="off"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <Button
              type="button"
              variant="secondary"
              className="h-11"
              disabled={busy}
              onClick={() => {
                setOpen(false);
                setTyped("");
              }}
            >
              Cancel
            </Button>
            <Button type="submit" variant="destructive" className="h-11" pending={busy} disabled={!confirmed}>
              {busy ? "Deleting…" : "Delete account"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
