import { HelpDialog } from "@/components/ui/help-dialog";
import { ratioColor } from "@/lib/events/helper-overview";

/** Beispiel-Eintrag der Legende: Grundfarbe (Rahmen), Füllung von links. */
function Sample({
  ratio,
  fillPercent,
  children,
}: {
  ratio: number;
  fillPercent: number;
  children: string;
}) {
  return (
    <span
      className="inline-block rounded border px-2 py-1 text-xs font-medium"
      style={{
        borderColor: ratioColor(ratio),
        background: `linear-gradient(to right, ${ratioColor(ratio, 0.28)} ${fillPercent}%, transparent ${fillPercent}%)`,
      }}
    >
      {children}
    </span>
  );
}

function Dot({ ratio }: { ratio: number }) {
  return (
    <span
      aria-hidden
      className="inline-block size-2.5 rounded-full align-middle"
      style={{ backgroundColor: ratioColor(ratio) }}
    />
  );
}

/** Hilfe zum Schichtplan (#916): Legende der drei Indikatoren der Helfer-
 * Einträge und die Bedienung per Drag & Drop, Rechtsklick und (Listenrollen,
 * #923) Doppelklick. Einmal für alle Tag-Tabs. */
export function ShiftPlanHelpDialog() {
  return (
    <HelpDialog
      title="Schichtplan: Farben und Bedienung"
      contentClassName="sm:max-w-[min(48rem,calc(100%-2rem))]"
    >
      <section className="flex flex-col gap-2">
        <h3 className="font-semibold">Legende der Helfer-Einträge</h3>
        <p>
          <Dot ratio={0} /> <Dot ratio={0.5} /> <Dot ratio={1} />{" "}
          <strong>Punkt:</strong> Gesamtauslastung über alle Tage im Vergleich
          zum Durchschnitt aller Helfer. Rot = weit darunter, Grün = gleich oder
          darüber.
        </p>
        <p>
          <strong>Grundfarbe (Rahmen):</strong> wie viel Zeit die Person an
          diesem Tag verfügbar ist, relativ zu den anderen Helfern des Tages.
          Grün = am meisten, Rot = am wenigsten.
        </p>
        <div className="flex flex-wrap justify-center gap-2">
          <Sample ratio={1} fillPercent={0}>
            8 h verfügbar, 0 h verplant
          </Sample>
          <Sample ratio={0.5} fillPercent={50}>
            4 h verfügbar, 2 h verplant
          </Sample>
          <Sample ratio={0} fillPercent={100}>
            2 h verfügbar, 2 h verplant
          </Sample>
        </div>
        <p>
          <strong>Füllung:</strong> der verplante Anteil der verfügbaren Zeit
          füllt den Eintrag von links nach rechts. Die Zahlen stehen im Tooltip.
        </p>
      </section>
      <section className="flex flex-col gap-2">
        <h3 className="font-semibold">Bedienung</h3>
        <ul className="list-disc pl-5">
          <li>Person aus dem Pool per Drag &amp; Drop in einen Slot ziehen.</li>
          <li>
            Einträge im Kalender verschieben oder am Rand in der Größe ändern.
          </li>
          <li>
            Rechtsklick (Touch: lang drücken) auf einen Slot öffnet das
            Slot-Kontextmenü mit den verfügbaren Personen.
          </li>
          <li>
            Rollen ohne Schichtplanung (Listen unter dem Kalender): Helfer per
            Drag &amp; Drop auf die jeweils andere Seite ziehen oder per
            Doppelklick (Touch: Doppeltipp) zwischen „verfügbar“ und
            „zugewiesen“ wechseln.
          </li>
        </ul>
      </section>
    </HelpDialog>
  );
}
