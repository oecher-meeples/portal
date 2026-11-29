"use client";

import { Badge } from "@/components/ui/badge";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import { HistoryList } from "@/components/ui/history-list";
import { formatTimePlain } from "@/lib/utils/format";

export type InfoOpenLoan = {
  id: string;
  title: string;
  copyLabel: string | null;
  issuedAt: Date;
  predictedReturnAt: Date | null;
};

export type InfoScanEntry = {
  id: string;
  title: string;
  at: Date;
  direction: "out" | "in";
  meepleName: string;
  correction: boolean;
};

function minutesSince(from: Date, now: Date) {
  return Math.max(0, Math.round((now.getTime() - from.getTime()) / 60_000));
}

/**
 * Info-Tab (#723): links wer gerade was hat (mit voraussichtlicher Rückkehr),
 * rechts das Scan-Log. `now` kommt vom Server, damit Rendering und
 * Hydration dieselbe Dauer zeigen.
 */
export function EventInfoTab({
  openLoans,
  scanLog,
  now,
}: {
  openLoans: InfoOpenLoan[];
  scanLog: InfoScanEntry[];
  now: Date;
}) {
  return (
    <div className="grid gap-4 md:grid-cols-2">
      <Card>
        <CardHeader>
          <CardTitle>Ausgeliehen</CardTitle>
          <Badge>{openLoans.length}</Badge>
        </CardHeader>
        {openLoans.length === 0 ? (
          <p className="text-muted-foreground text-sm">
            Gerade ist nichts ausgeliehen.
          </p>
        ) : (
          <ul className="flex flex-col divide-y text-sm">
            {openLoans.map((loan) => (
              <li key={loan.id} className="flex flex-col gap-0.5 py-2">
                <span className="font-medium">{loan.title}</span>
                <span className="text-muted-foreground">
                  {loan.copyLabel && `${loan.copyLabel} · `}seit{" "}
                  {minutesSince(loan.issuedAt, now)} min
                  {loan.predictedReturnAt &&
                    ` · zurück ca. ${formatTimePlain(loan.predictedReturnAt)}`}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Card>
      <Card>
        <HistoryList
          title="Scan-Log"
          items={scanLog}
          visibleCount={10}
          renderItem={(entry) => (
            <>
              <span className="flex items-center gap-2">
                <span className="text-muted-foreground tabular-nums">
                  {formatTimePlain(entry.at)}
                </span>
                <span className="font-medium">
                  {entry.direction === "out" ? "raus" : "rein"}
                </span>
                {entry.correction && <Badge variant="outline">Korrektur</Badge>}
              </span>
              <span>{entry.title}</span>
              <span className="text-muted-foreground">{entry.meepleName}</span>
            </>
          )}
        />
      </Card>
    </div>
  );
}
