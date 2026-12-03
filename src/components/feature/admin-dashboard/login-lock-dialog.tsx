"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useAction } from "@/components/ui/use-action";
import {
  releaseLoginLock,
  sendLockPasswordReset,
} from "@/lib/auth/login-lock-actions";
import { IGNORE_LOCK_HOURS } from "@/lib/admin/action-needed";
import type { LoginLock } from "@/lib/auth/rate-limit-alerts";

/** Eine Login-Sperre prüfen: freigeben, Reset-Mail senden oder ignorieren. */
export function LoginLockDialog({
  lock,
  onClose,
  onIgnore,
}: {
  lock: LoginLock;
  onClose: () => void;
  onIgnore: () => void;
}) {
  const router = useRouter();
  const [confirmManual, setConfirmManual] = useState(false);
  const [sent, setSent] = useState(false);
  const { run, pending, error } = useAction({ refresh: false });

  async function release() {
    if (lock.isManuallyLocked && !confirmManual) {
      setConfirmManual(true);
      return;
    }
    const ok = await run(() =>
      releaseLoginLock(lock.email, { liftManualLock: confirmManual }),
    );
    if (!ok) return;
    onClose();
    router.refresh();
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{lock.name}</DialogTitle>
          <DialogDescription>
            Login gesperrt nach {lock.failCount} Fehlversuchen.
          </DialogDescription>
        </DialogHeader>
        {confirmManual && (
          <p className="text-destructive text-sm">
            Dieses Konto ist zusätzlich von Hand gesperrt, etwa weil es
            übernommen wurde. „Freigeben“ hebt auch diese Sperre auf — erneut
            antippen, um das zu bestätigen.
          </p>
        )}
        {sent && <p className="text-sm">Die Reset-Mail wurde verschickt.</p>}
        {error && <p className="text-destructive text-sm">{error}</p>}
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" disabled={pending} onClick={release}>
            {confirmManual ? "Auch manuelle Sperre aufheben" : "Freigeben"}
          </Button>
          <Button
            variant="outline"
            disabled={pending || !lock.hasAccount || sent}
            onClick={async () => {
              if (await run(() => sendLockPasswordReset(lock.email))) {
                setSent(true);
              }
            }}
          >
            Password-Reset senden
          </Button>
          <Button variant="outline" disabled={pending} onClick={onIgnore}>
            Ignorieren
          </Button>
        </div>
        <p className="text-muted-foreground text-xs">
          „Ignorieren“ blendet diese Person in diesem Browser für{" "}
          {IGNORE_LOCK_HOURS} Stunden aus. Die Sperre bleibt bestehen.
        </p>
      </DialogContent>
    </Dialog>
  );
}
