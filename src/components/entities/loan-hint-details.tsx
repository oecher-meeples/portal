import { Smartphone } from "lucide-react";
import { GAME_COPY_CHECK_RESULT_LABELS } from "@/lib/ludothek/game-issue";
import type { LoanHint, OpenCheckReport } from "@/lib/ludothek/loan-hint-types";
import { formatDateTime } from "@/lib/utils/format";

/** Offene Kontrollmeldungen eines Exemplars (#1075), neueste zuerst. */
export function CheckReportList({ reports }: { reports: OpenCheckReport[] }) {
  return (
    <ul className="flex flex-col gap-2">
      {reports.map((report, index) => (
        <li key={index}>
          <p className="text-muted-foreground">
            {formatDateTime(report.checkedAt)}:{" "}
            {GAME_COPY_CHECK_RESULT_LABELS[report.result]}
            {report.fullyChecked && " (vollständig geprüft)"}
          </p>
          {report.note && <p>{report.note}</p>}
        </li>
      ))}
    </ul>
  );
}

/** App-Hinweis und offene Meldungen zu einem Exemplar. */
export function LoanHintDetails({ hint }: { hint: LoanHint }) {
  return (
    <>
      {hint.appRequired && (
        <div className="flex flex-col gap-1 rounded-md border p-3">
          <p className="flex items-center gap-2 font-semibold">
            <Smartphone className="size-4" />
            App erforderlich
          </p>
          {hint.appRequired.message && <p>{hint.appRequired.message}</p>}
        </div>
      )}
      {hint.reports.length > 0 && (
        <div className="flex max-h-60 flex-col gap-1 overflow-y-auto rounded-md border p-3">
          <p className="font-semibold">Kontrollmeldungen</p>
          <CheckReportList reports={hint.reports} />
        </div>
      )}
    </>
  );
}
