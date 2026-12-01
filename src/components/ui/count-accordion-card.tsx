"use client";

import type { ReactNode } from "react";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import {
  Accordion,
  AccordionItem,
  AccordionPanel,
  AccordionTrigger,
} from "@/components/ui/accordion";

/** Zugeklappte Karte mit Zähler-Badge vor der Überschrift („[3] Offene
 * Spielergesuche") — der Inhalt erscheint erst nach dem Aufklappen. Gemeinsame
 * Hülle der Listen-Karten (Spieledetailseite, Dashboard „Offene Vorgänge"). */
export function CountAccordionCard({
  count,
  label,
  icon,
  className,
  children,
}: {
  count: number;
  label: string;
  /** Optionales Symbol vor dem Badge, z. B. für Handlungsbedarf (#855). */
  icon?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <Card className={className}>
      <Accordion>
        <AccordionItem value="content" className="border-b-0">
          <AccordionTrigger className="font-serif text-lg">
            <span className="flex items-center gap-2">
              {icon}
              <Badge>{count}</Badge>
              {label}
            </span>
          </AccordionTrigger>
          <AccordionPanel>{children}</AccordionPanel>
        </AccordionItem>
      </Accordion>
    </Card>
  );
}
