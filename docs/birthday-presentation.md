# Birthday Gameshow – Regie und Präsentation

**Präsentation öffnen** zeigt die laufende Show unter `/presentation/RAUMCODE`.
Das Fenster ist für 1920 × 1080 gestaltet und kann über den Browser in den
Vollbildmodus wechseln. Die Regie bleibt im ursprünglichen Host-Fenster.

| Spiel | Öffentliche Darstellung |
| --- | --- |
| BRAINS | Frage, Optionen, Countdown, richtige Antwort und Erklärung im Reveal |
| DRAW OR DIE | Zeichenaufgabe, Countdown, anonyme Galerie zur Abstimmung und Zeichnungen mit Urhebern im Reveal |
| VERSUS / NIDHOGG | Paarung, Avatare, Turnierbaum, öffentliche Wettinformationen und Champion |
| TIER MATCH | Aufgabe, Objektbilder, Countdown, richtiges Ranking und Platzierungen |
| PHOTO ROYALE | Countdown, Fotoduelle, animierte Namens- und Stimmenthüllung, Turnierbaum und Champion |
| MAP ATTACK | Aufgabenstellung, Karte, Countdown, Lösungskarte, Pins mit Spielernamen und Avataren sowie Rangliste |

## Zuständigkeiten im Code

- **Regie** lädt mit `BirthdayBoardSession` die eingefrorene Vorlage aus dem
  Host-Tab. `buildSessionGame` bindet das ausgewählte Spiel in die vorhandene
  `RoomRuntime` ein. Die Regie öffnet und schließt Phasen und übernimmt
  Ergebnisse genau einmal pro Feld und Ausführung in die globale Wertung.
- **Präsentation** verbindet sich mit demselben CLASP-Raum als `presentation`
  und lädt öffentliche Konfiguration, Roster, Round-State, Deadline, Reveal
  und Ergebnis. Sie meldet keinen Teilnehmer an. Ein eigener Uhrentakt
  aktualisiert ausschließlich die angezeigte Restzeit aus derselben Deadline.
  Nach einem Refresh liefern gespeicherte Relay-Werte den aktuellen Stand.
- **Smartphone** verwendet weiterhin die Spielerrolle im selben Raum. Die
  Board- und Spielansichten folgen der aktiven Feld-ID und der dazugehörigen
  `sessionRunId`. Dieselbe Spieler-ID verbindet Eingaben, Punktestand und Avatar.

## Einen Spieltyp ergänzen

1. Den Inhalt und das Punktelimit im Board-Editor im passenden Spieldatensatz
   hinterlegen und in `birthdayGameForField` als normale Spielkomposition laden.
2. Je Block `HostDisplay` für Moderation, `PlayerInput` für die Smartphone-Eingabe
   und `Presentation` für die Zuschauer registrieren. Die Zuschauer-Komponente
   erhält `content`, `state` und `reveal` von `GamePresentation`. Sie kann
   gemeinsame UI-Komponenten für Karten, Bilder, Galerien und Ranglisten nutzen.
3. Private Inhaltsfelder vor der Veröffentlichung mit `redactContent` entfernen.
   `answerOf` bleibt beim Host. Laufzeitinhalte für Galerien und Abstimmungen
   veröffentlichen anonyme Optionen. Erst `revealSummary` darf die zur
   Entschlüsselung vorgesehenen Namen, Treffer oder Lösungen liefern. Für
   zusätzliche öffentliche Daten nur die vorgesehenen Kanäle der aktuellen
   `sessionRunId` abonnieren. PHOTO ROYALE nutzt zusätzlich einen lesenden
   GET-Endpunkt, der ausschließlich Fotos des aktuellen Duells freigibt.
4. Ausgabe, Punkte und Gewinner mit mehreren Spielern sowie nach einem
   Refresh testen. Eigene Countdown- und Reveal-Ansichten lesen den Host-
   beziehungsweise Serverzeitpunkt. Zustandsänderungen gehören in die Regie
   oder in den autoritativen Spielserver. Bot-Adapter nutzen die normalen
   Spieleraktionen. [Entwicklungstestraum](./birthday-testmodus.md)

## Live-Prüfung

Mit einem lokalen Entwicklungsserver, eigenen Testdatenbanken, Microsoft Edge
und dem CLASP-Relay lässt sich der Ablauf prüfen.

```powershell
$env:DOOT_PRESENTATION_E2E = '1'
$env:DOOT_BOARD_URL = 'http://127.0.0.1:3117'
pnpm.cmd test apps/web/app/utils/birthdayPresentation.browser.test.ts
```

Screenshots werden in `.data/birthday-presentation-screenshots` abgelegt.
