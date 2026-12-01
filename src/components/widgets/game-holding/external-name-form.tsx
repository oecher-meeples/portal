"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

/** Freitext-Name für „An extern weitergegeben" (#333b). Bewusst ohne Scan:
 * externe Personen haben keinen QR-Code. */
export function ExternalNameForm({
  pending,
  onSubmit,
}: {
  pending: boolean;
  onSubmit: (name: string) => void;
}) {
  const [name, setName] = useState("");
  return (
    <form
      className="flex gap-2"
      onSubmit={(event) => {
        event.preventDefault();
        if (name.trim()) onSubmit(name);
      }}
    >
      <Input
        value={name}
        onChange={(event) => setName(event.target.value)}
        placeholder="Vor- und Nachname"
      />
      <Button type="submit" size="sm" disabled={pending || !name.trim()}>
        Weitergeben
      </Button>
    </form>
  );
}
