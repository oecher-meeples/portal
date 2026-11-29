"use client";

import { Card } from "@/components/ui/card";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { TextField } from "@/components/ui/field";
import { useAction } from "@/components/ui/use-action";
import { MAX_INVITE_DAYS } from "@/lib/members/invite-format";
import { updateDefaultInviteDays } from "@/components/feature/admin-settings/actions";

export function InviteSettingsForm({ defaultDays }: { defaultDays: number }) {
  const [days, setDays] = useState(defaultDays);
  const { run, pending, error } = useAction({ refresh: true });

  return (
    <Card className="gap-4">
      <TextField
        id="default-invite-days"
        label="Standard-Gültigkeitsdauer (Tage)"
        type="number"
        fieldClassName="sm:max-w-xs"
        min={0}
        max={MAX_INVITE_DAYS}
        step={0.5}
        value={days}
        onChange={(event) => setDays(Number(event.target.value))}
      />
      {error && <p className="text-destructive text-sm">{error}</p>}
      <Button
        disabled={pending}
        onClick={() => run(() => updateDefaultInviteDays(days))}
        className="self-start"
      >
        {pending ? "Speichere…" : "Speichern"}
      </Button>
    </Card>
  );
}
