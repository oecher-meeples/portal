# Patchnotes

Eine Datei pro PR, Name = Branch-Name mit `-` statt `/` (z. B. `feat-system-updates.md`).
Eine Datei pro PR vermeidet Merge-Konflikte zwischen parallelen PRs.

Beim Release übernimmt `.github/workflows/release.yml` alle seit dem letzten Tag
**neu angelegten** Dateien in das GitHub Release (Abschnitt zwischen
`<!-- patchnotes:start -->` und `<!-- patchnotes:end -->`). Die Seite
`/system-updates` zeigt diesen Abschnitt; die Versionsnummer kommt vom Tag.
Dateien werden nicht gelöscht und nach dem Release nicht mehr geändert.

## Schreiben

- Markdown-Stichpunkte, Du-Form, aus Sicht der Mitglieder.
- Was ist neu, was geht jetzt besser, was wurde behoben. Keine Dateinamen,
  Commit-Präfixe oder Issue-Nummern.
- Optional eine fett gesetzte Überschriftszeile pro Bereich.

```md
- **Ludothek:** Du kannst jetzt im Exemplar sehen, welche Erweiterungen in der Schachtel liegen.
- Behoben: Der Handscanner kürzt Short-Links in Suchfeldern wieder richtig.
```
