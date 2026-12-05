import Link from "next/link";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import { GameZustandPill } from "@/components/entities/game-zustand-pill";
import { copyLabelFor } from "@/lib/ludothek/copy-label";
import type { IncludingCopy } from "@/lib/ludothek/copy-expansion-read";

/** Seite eines Erweiterungstitels: in welchen Basisspiel-Exemplaren er liegt
 * und ob die gerade verfügbar sind (#1068). */
export function IncludedInCopiesCard({ copies }: { copies: IncludingCopy[] }) {
  if (copies.length === 0) return null;
  return (
    <Card>
      <CardHeader>
        <CardTitle>Im Basisspiel enthalten</CardTitle>
      </CardHeader>
      <ul className="flex flex-col gap-2">
        {copies.map((copy) => (
          <li
            key={copy.copyId}
            className="flex flex-wrap items-center gap-2 text-sm"
          >
            <span>
              enthalten in{" "}
              {copyLabelFor(copy.inventoryNumber)
                ? `Exemplar ${copyLabelFor(copy.inventoryNumber)}`
                : "einem Exemplar"}{" "}
              von{" "}
              <Link href={`/ludothek/${copy.baseSlug}`} className="link-brand">
                {copy.baseTitle}
              </Link>
            </span>
            <GameZustandPill zustand={copy.zustand} />
          </li>
        ))}
      </ul>
    </Card>
  );
}
