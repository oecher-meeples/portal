import { StatusPill } from "@/components/ui/status-pill";
import { formatDateTime } from "@/lib/utils/format";
import { CRON_JOB_LABELS, type CronJobName } from "@/lib/utils/cron-run-log";

export type CronRunLogGroup = {
  jobName: CronJobName;
  runs: {
    id: string;
    runAt: Date;
    summary: unknown;
    error: string | null;
  }[];
};

/** Rein lesendes Cron-Protokoll (#714): je Job die letzten Läufe mit
 * Zeitpunkt und Zusammenfassung bzw. Fehlertext. */
export function CronRunLogSection({ groups }: { groups: CronRunLogGroup[] }) {
  return (
    <div className="flex flex-col gap-3">
      <h2 className="font-serif text-lg font-bold">Cron-Protokoll</h2>
      {groups.map(({ jobName, runs }) => (
        <div
          key={jobName}
          className="flex flex-col gap-2 rounded-lg border p-3"
        >
          <h3 className="text-sm font-medium">{CRON_JOB_LABELS[jobName]}</h3>
          {runs.length === 0 ? (
            <p className="text-muted-foreground text-sm">
              Noch kein Lauf protokolliert.
            </p>
          ) : (
            <ul className="flex flex-col gap-2">
              {runs.map((run) => (
                <li key={run.id} className="flex flex-col gap-1 text-sm">
                  <div className="flex items-center gap-2">
                    <span className="text-muted-foreground">
                      {formatDateTime(run.runAt)}
                    </span>
                    <StatusPill
                      label={run.error ? "Fehler" : "ok"}
                      tone={run.error ? "negative" : "positive"}
                    />
                  </div>
                  <pre className="bg-muted/50 overflow-x-auto rounded p-2 text-xs">
                    {run.error ?? JSON.stringify(run.summary, null, 2)}
                  </pre>
                </li>
              ))}
            </ul>
          )}
        </div>
      ))}
    </div>
  );
}
