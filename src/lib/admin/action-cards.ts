import { PendingChangeKind } from "@prisma/client";
import {
  ageUrgency,
  checksUrgency,
  oldestDate,
  type ActionCard,
  type Urgency,
} from "@/lib/admin/action-needed";

type Open = { count: number; since: Date | null };

/**
 * Die Karten im Bereich „Handlungsbedarf" (#858), je nach Rechten (#440).
 * Eine Karte ohne offenen Vorgang entfällt.
 */
export function buildActionCards(
  input: {
    pendingChanges: { kind: PendingChangeKind; requestedAt: Date }[];
    canReadBank: boolean;
    canManageMembers: boolean;
    canManageGames: boolean;
    openChecks: number;
    unconfirmed: Open;
    anonymous: Open;
    openDisputes: number;
  },
  now: Date = new Date(),
) {
  const actionCards: ActionCard[] = [];
  const coveredAreas: string[] = [];
  const consider = (
    allowed: boolean,
    card: Omit<ActionCard, "urgency">,
    urgency: Urgency | null,
  ) => {
    if (!allowed) return;
    coveredAreas.push(card.label);
    if (urgency) actionCards.push({ ...card, urgency });
  };
  const changes = (kinds: PendingChangeKind[]): Open => {
    const matching = input.pendingChanges.filter((c) => kinds.includes(c.kind));
    return {
      count: matching.length,
      since: oldestDate(matching.map((c) => c.requestedAt)),
    };
  };
  const aged = (open: Open) => ageUrgency(open.count, open.since, now);

  consider(
    input.canManageGames,
    {
      key: "disputes",
      label: "Abgelehnte Buchungen",
      count: input.openDisputes,
      href: "/admin/bestand/klaerung",
    },
    // Sofort kritisch: das Spiel muss gesucht werden.
    input.openDisputes > 0 ? "danger" : null,
  );
  const iban = changes([PendingChangeKind.IBAN]);
  consider(
    input.canReadBank,
    {
      key: "iban",
      label: "Offene IBAN-Änderungen",
      count: iban.count,
      href: "/admin/bank",
    },
    aged(iban),
  );
  const stammdaten = changes([
    PendingChangeKind.MEMBER_STAMMDATEN,
    PendingChangeKind.MEMBER_EMAIL,
  ]);
  consider(
    input.canManageMembers,
    {
      key: "stammdaten",
      label: "Offene Stammdaten-Änderungen",
      count: stammdaten.count,
      href: "/admin/mitglieder",
    },
    aged(stammdaten),
  );
  consider(
    input.canManageGames,
    {
      key: "unconfirmed",
      label: "Offene Spiele-Übergaben",
      count: input.unconfirmed.count,
      href: "/admin/bestand/unbestaetigt",
    },
    aged(input.unconfirmed),
  );
  consider(
    input.canManageGames,
    {
      key: "anonymous",
      label: "Anonymer Meeple",
      count: input.anonymous.count,
      href: "/admin/bestand/ausleihen",
    },
    aged(input.anonymous),
  );
  consider(
    true,
    {
      key: "checks",
      label: "Prüfungen offen",
      count: input.openChecks,
      href: "/admin/bestand?filter=ungeprueft",
    },
    checksUrgency(input.openChecks),
  );

  return { actionCards, coveredAreas };
}
