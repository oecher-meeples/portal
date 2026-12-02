-- #979: Anzahl der Termine im Abschnitt „Nächste Termine“ der Ansicht „Alle“ auf /news.
ALTER TABLE "site_settings" ADD COLUMN "newsUpcomingCount" INTEGER NOT NULL DEFAULT 3;
