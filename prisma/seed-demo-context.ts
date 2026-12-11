/** Was die Demo-Bereiche aus dem Grund-Seed brauchen. */
export type DemoContext = {
  /** Meeple-Id je Schlüssel („lea“, „spielewart“ …), wirft bei Tippfehlern. */
  meeple: (key: string) => string;
  cashierMeepleId: string;
  /** Mitglied, dessen Mitgliedschaft in Kürze endet. */
  leavingMemberId: string;
  memberIds: string[];
  adminUserId: string;
};
