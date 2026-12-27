# Birthday Gameshow – Board-Editor und Speicherung

Die Anleitungen für die neuen Felder stehen unter [TIER MATCH](./tier-match.md) und [PHOTO ROYALE](./photo-royale.md).

Die [Anleitung für den Entwicklungstestraum](./birthday-testmodus.md) erklärt, wie du neben automatischen Testspielern mit dem Smartphone mitspielen kannst.

## Erstellen und speichern

1. Doot lokal starten: `pnpm.cmd dev --host 0.0.0.0`.
2. Am Host-PC `http://localhost:3000/login` öffnen und mit deinem vorhandenen
   Doot-Konto anmelden oder dort ein Konto registrieren. Den vom Devserver
   angezeigten Port verwenden, falls er von 3000 abweicht.
3. `http://localhost:3000/boards/new` öffnen. Alternativ unter **Meine Gameshows &
   Playlists** (`/playlists`) auf **Gameshow-Board erstellen** klicken.
4. Den Gameshow-Namen eingeben und eine der 16 leeren Kacheln öffnen. Pro Feld
   legst du Spielname, Spieltyp, optional eine öffentliche Beschreibung und ein
   Vorschaubild fest. **Position auf dem Board** oder Ziehen auf eine andere Kachel
   vertauscht beide Positionen. Dasselbe Grundspiel kann auf mehreren Feldern mit
   eigenen Aufgaben stehen.
5. Einen Spieltyp auswählen:
   - **MAP ATTACK:** Orte auf einer interaktiven Karte markieren. [Kartenaufgaben vorbereiten](./map-attack.md)
   - **PHOTO ROYALE:** Galeriefotos einreichen und in einem K.-o.-Turnier darüber abstimmen.
   - **TIER MATCH:** ein geheimes Ranking rekonstruieren, mit eigenem Bilderpool und anteiligen Feldpunkten.
   - **BRAINS:** eine eigene Multiple-Choice-Frage mit vier Antworten.
   - **DRAW:** eine eigene Zeichenaufgabe mit anschließender Abstimmung.
   - **VERSUS:** das vollständige Nidhogg-Turnier inklusive Auslosung, Turnierbaum,
     Zuschauerwetten und Spielpunkten.
6. **Board speichern** drücken. Beim ersten Speichern erhält das Board eine eigene
   Adresse wie `/boards/pl_…`. Danach speichert derselbe Knopf Änderungen an genau
   dieser Vorlage. Leere Kacheln können in der Show nicht gestartet werden.

## Spiele aus einem bestehenden Board übernehmen

1. Das bisherige Board unter **Meine Gameshows & Playlists** zur Bearbeitung öffnen.
2. **Spiele in neues 4×4-Board übernehmen** aufklappen. Bis zu 16 Spiele aus der
   gespeicherten Vorlage in der gewünschten Reihenfolge anhaken.
3. **4×4-Kopie vorbereiten** wählen. Die ausgewählten Spielinhalte, bisherigen
   Punkte, Medienreferenzen und Spielercharaktere werden in die Kopie übernommen.
4. Nach Bedarf Positionen ändern und **Board speichern** wählen. Die Kopie
   erhält eine eigene Adresse. Das ursprüngliche Board bleibt mit allen Spielen
   unter seiner eigenen Adresse bearbeitbar und spielbar.

## Punkte und nächste Spielauswahl

Im Editor legst du das **Punktelimit für dieses Spiel** fest. Neue Felder starten
mit 100 als bearbeitbarem Vorgabewert. BRAINS vergibt das Limit pro richtiger
Antwort, DRAW an alle Zeichnungen mit den meisten gültigen Stimmen. VERSUS und
PHOTO ROYALE vergeben es an den Champion. TIER MATCH und MAP ATTACK verwenden
ihre bestehenden anteiligen Wertungen. Die Spielkacheln zeigen Titel und Status.

Nach dem Feldabschluss zeigt das Board die Gewinner mit Namen und Avatar. Bei
einem geteilten Sieg wählt der Host unter **Wer wählt als Nächstes?** einen der
Gewinner aus. Alle sehen den Hinweis auf die Spielauswahl. Der Host startet das
gewählte Feld weiterhin in der Regiezentrale.

Im Birthday-Modus kostet jeder Zuschauertipp 10 globale Punkte. Richtige Tipps
geben insgesamt 20 zurück (+10 netto), falsche verlieren 10. Es gibt kein
Startguthaben: zum Testen zuerst BRAINS spielen und richtige Antworten abgeben,
danach VERSUS öffnen. In der Wettansicht stehen der verfügbare Punktestand und
die live berechnete globale Rangliste. Ein gespeicherter Einsatz wird sofort
abgezogen; Tippänderungen kosten keinen zweiten Einsatz. Duellteilnehmer bleiben
von der eigenen Wette ausgeschlossen.

Die Wertung wird aus den abgeschlossenen Board-Beiträgen und dem vorhandenen
laufenden Turnierstand abgeleitet, nicht durch wiederholte Gutschriften.
Korrekturen vor dem Feldabschluss rechnen die Gewinne neu aus; zurückgesetzte
Folgematches erstatten ihre entfernten Einsätze. Wurden frühere Gewinne schon
eingesetzt, kann eine Korrektur einen negativen Stand ergeben. Neue Tipps benötigen
weiterhin mindestens 10 verfügbare Punkte. Refreshs gelten innerhalb der bisherigen
Wiederherstellungsgrenzen. Bereits vor dieser Änderung abgeschlossene Felder werden
nicht rückwirkend umgerechnet; für einen sauberen Wechsel eine neue Gameshow starten.

Klicke auf eine Kachel, um die spielspezifischen Einstellungen zu öffnen.

- **BRAINS** bietet Fragetext, Antworten A–D, richtige Antwort, optionales Bild,
  Countdown und Erklärung. Die Regie kann die Lösung nachschlagen. Smartphones
  und Zuschauer sehen die Erklärung mit der Auflösung.
- **DRAW OR DIE** bietet Zeichenprompt, optionales Referenzbild und eigene Zeiten
  für Zeichnen und Abstimmen. Für die Zeichenphase gibt es **Ohne Zeitlimit**.
- **VERSUS:** Turniertitel und Beschreibung. Auslosung, Turnierbaum, Freilose,
  Korrekturen, Zuschauerwetten und Punkteberechnung verwenden dieselbe bestehende
  Implementierung.

**Öffentliche Feldbeschreibung** und **Vorschaubild** sind schon vor Spielstart
für die Gäste verfügbar. Fragen, Antwortschlüssel und Erklärungen gehören in die
BRAINS-Einstellungen. Beim Wechsel des Spieltyps bleiben bereits eingetragene
Inhalte für den vorherigen Typ erhalten. Gespeicherte Custom Games sind weiterhin
nicht auswählbar.

## Bilder hochladen und wiederverwenden

### Spielercharaktere

Öffne **Spielercharaktere** unter dem Gameshow-Namen. Wähle **Avatar-Ordner importieren**, um einen lokalen Ordner wie `private-assets/avatars/` auszuwählen. **Charakterbilder hochladen** nimmt auch einzelne oder mehrere Dateien an. PNG, JPEG, WebP und GIF bis 5 MB sind möglich. Der Dateiname ohne Endung wird zum Charakternamen. Der Import überspringt vorhandene Namen und Charakterbilder und verwendet identische Bilder aus der Mediathek wieder. **Charakterbild austauschen** ersetzt ein Bild am gewünschten Charakter gezielt. Speichere anschließend das Board. Es unterstützt bis zu 100 Charaktere. Das Verzeichnis `private-assets/` im Repository ist von Git ausgeschlossen.

Öffne das gespeicherte Board mit **Gameshow öffnen**. Die Regie öffnet die Lobby für den aktuellen Raum. Mit **Neuen Raum erstellen** erhältst du einen frischen Raumcode. Öffne **Präsentation öffnen**, damit die Teilnehmer QR-Code, Raumcode und Bereitschaft sehen. Nach Eingabe ihres Namens sehen sie in **CHOOSE YOUR FIGHTER**, welche Charaktere vergeben sind. **Charakter bestätigen** führt in die Wartelobby. Erst **Gameshow starten** blendet das Board auf allen Geräten ein.

Bis zum Gameshow-Start können Spieler ihren Charakter wechseln. Danach können neu beigetretene Spieler freie Charaktere wählen. Die Regie kann bei Bedarf zwischen Feldern unter **Charakterzuordnung korrigieren** eingreifen. Wer mit demselben Namen in denselben Raum zurückkehrt, behält die Zuordnung.

**Mit Initialen spielen** bleibt auch bei einer vollen Charakterliste verfügbar. Alte Boards ohne Charakterliste verwenden automatisch Initialen. Vorschau mit Beispieldaten unter `/dev/avatars`. Im Entwicklungstestraum erhalten Bots nach Möglichkeit unterschiedliche freie Charaktere und geben sie beim Entfernen wieder frei.

Die Beispielporträts der Entwicklervorschau liegen in `apps/web/app/assets/birthday-demo`. Sie entstanden mit der integrierten Bildgenerierung aus diesem Prompt.

> Use case: stylized-concept. A single square sprite atlas for a local development-only gameshow character picker. Precisely 2 columns by 2 rows, four equal square panels with no gutters. Each panel holds one original game character, centered bust portrait, unmistakable silhouette, bold graphic editorial 3D illustration, softly rim-lit on nearly black colored backdrop. Top-left: copper-haired human pilot with flight goggles on head, amber. Top-right: purple-haired human synth musician with one silver ear cup, violet. Bottom-left: orange fox explorer with black scarf, teal. Bottom-right: small blue service android with pill-shaped amber eyes, dark blue. Face and shoulder silhouette within the central 70% of each panel, nothing crossing the central halves. No letters, no borders, no logos, no weapons. Cohesive high-contrast quality at thumbnail size.

### Bilder für Spielfelder

1. Im Feld **Vorschaubild auswählen / hochladen** für die Kachel wählen.
   Für ein Bild in der Aufgabe die Mediathek im jeweiligen Spielabschnitt öffnen.
2. **Neues Bild hochladen** wählen. Unterstützt werden PNG, JPEG, GIF und WebP,
   maximal 5 MB und 40 Megapixel (maximal 16.000 Pixel je Kante). SVG und andere
   Dateitypen werden nicht akzeptiert. Der Server prüft MIME, Dateisignatur,
   Bildheader und Größenlimits; auch Uploads ohne Content-Length sind begrenzt.
3. Nach dem Upload ist das Bild ausgewählt und erscheint als Vorschau im Editor.
   Für ein weiteres Feld dieselbe Mediathek öffnen und das vorhandene Bild
   antippen. Es wird wiederverwendet, ohne eine weitere Kopie hochzuladen.
4. **Board speichern** sichert die Bildreferenzen zusammen mit den Spielinhalten.
   **Bild entfernen** löst nur die Zuordnung zum Feld; das Bild bleibt wiederverwendbar.

Die bisherigen allgemeinen Doot-Uploads verwenden S3/MinIO. Die neue lokale
Board-Mediathek benötigt diesen zusätzlichen Dienst nicht: Bilddaten und Metadaten
liegen in einer zusätzlichen Tabelle `media_assets` in derselben SQLite-Datenbank
wie die Board-Vorlagen. Die Tabelle wird additiv angelegt. Bilder und Verknüpfungen
überstehen Browser- und Server-/PC-Neustarts, wenn dieselbe Datenbank weiterverwendet
wird. Die bestehende `.gitignore` schließt diese Datenbank samt Begleitdateien aus;
es werden keine privaten Bilder im Quellcodeverzeichnis erzeugt.

Die Mediathek ist nur für den Eigentümer zugänglich. Kachelbilder und ausgewählte
Avatare verwenden Freigabe-URLs für Gäste. Aufgabenbilder folgen mit dem
Spielwechsel, Lösungsbilder mit der Auflösung. Der vollständige Link erlaubt
den Abruf des jeweiligen Bilds ohne Konto.

Es gibt vorerst keine Bildbearbeitung, automatisch verkleinerte Bilddateien oder
Löschfunktion für die Mediathek. Die Galerie zeigt Bilder in Vorschaugröße; gespeichert
bleiben die Originaldateien. Unbenutzte Uploads bleiben in der Datenbank. Für ein
Backup deshalb die bestehende Datenbank einschließlich der Medien sichern.

## Später wieder öffnen

Nach einem Browser- oder PC-Neustart denselben lokalen Doot-Server mit derselben
Datenbank starten, anmelden und `/playlists` öffnen. Dein Board erscheint mit der
Anzahl seiner Felder. **Board bearbeiten** öffnet den Editor, **Host** die Show.
Du kannst auch die gespeicherte Editor-Adresse direkt wieder öffnen.

Die Vorlage liegt dauerhaft in der bestehenden SQLite-Datenbank, nicht nur im
Browser. Ohne `DATABASE_URL` ist das Doots normale `.data/doot.sqlite` relativ zum
Server-Arbeitsverzeichnis, beim üblichen pnpm-Start also unter `apps/web/.data`.
Die bestehende Playlist-Tabelle bekommt automatisch eine optionale Spalte
`board_config`. Die Migration fügt nur diese Spalte hinzu; sie löscht keine
Datenbank, Tabelle oder vorhandene Playlist. Normale lineare Playlists bleiben
nutzbar. Bestehende Doot-Benutzerkonten und Zugriffsprüfungen werden weiterverwendet.

## Eine Show starten und währenddessen bearbeiten

Nach dem Speichern **Gameshow öffnen** wählen. In **Host Control** findest du
Board, Regie, Beitrittscode und private Lösungen. **Präsentation öffnen** öffnet
das separate Zuschauerfenster. Ziehe es auf Fernseher oder Beamer und verwende
bei Bedarf den Vollbildmodus des Browsers. Über den QR-Code am Anfang der
Präsentation oder unter **Beitritt** in der Regie betreten Spieler denselben Raum.
Smartphones im lokalen WLAN verwenden die Netzwerkadresse des PCs.

Beim ersten Öffnen wird eine feste Kopie der gespeicherten Board-Konfiguration
für den Abend erstellt. Positionen, Spielnamen, Punkteparameter, Inhalte und
Bildfreigaben stammen aus dieser Kopie. Bearbeitest du die Vorlage
anschließend in einem anderen Tab, verändert das die laufende Show auch nach
einem Host-Refresh nicht.

**Gameshow öffnen** setzt in derselben Host-Registerkarte gegebenenfalls die
bereits begonnene Show fort. Soll ausdrücklich der inzwischen geänderte
Speicherstand verwendet werden, zwischen den Spielen **Neuen Raum erstellen**
wählen und die Sicherheitsabfrage bestätigen. Das erzeugt einen neuen Raumcode
und einen neuen Fortschritt ohne alte Session-Punkte. Die Vorlage bleibt
gespeichert; Gäste müssen dem neuen Raum beitreten.

Die dauerhafte Vorlage und der laufende Fortschritt sind getrennt. Fortschritt
und die private Abend-Kopie liegen im `sessionStorage` desselben Host-Tabs.
Bei einem Refresh lädt dieser Tab außerdem den aktuellen Spielstand vom Relay.
Ist ein laufender Stand abgelaufen oder unvollständig, kann der Host das
betroffene Feld neu starten.

## Private und öffentliche Daten

Gespeicherte Boards sind in dieser Version privat und nur für ihr Eigentümer-Konto
les- und bearbeitbar. Sie werden nicht in öffentlichen Playlist-Listen angeboten.
Die öffentliche Board-Ansicht enthält Spielnamen, öffentliche Beschreibungen,
Kachelbilder und Fortschritt. Private Spielkonfigurationen bleiben in der
Regie. Die Präsentation bezieht öffentliche Rundeninhalte, Deadlines und
Auflösungen und ist über die Raum-URL aufrufbar. Die Präsentation kann deshalb
jederzeit neu geöffnet oder aktualisiert werden. Schließen wirkt sich auf den
Raum und die Spieler nicht aus. Details zur [Integration neuer Spiele](./birthday-presentation.md).

Der Drei-Felder-Prototyp unter `/host/birthday` bleibt ohne gespeicherte Vorlage
und ohne Konto spielbar. Seine Klickwege stehen in `birthday-board-prototype.md`.

## Smartphone-Ansicht und Turnierbaum ausprobieren

Das mobile 4×4-Board ordnet die 16 Positionen in zwei Spalten an. Oben erscheinen
der eigene Punktestand und der Avatar. Namen bleiben lesbar, gespielte Felder
haben ein Häkchen, und optionale Details lassen sich antippen. Beim Spielwechsel
öffnet das Smartphone automatisch das aktive Spiel.

Das mobile Turnier zeigt die aktuelle Runde, abgeschlossene Duelle und einen
Fortschrittsbalken. Runden-Schaltflächen führen zu gut lesbaren Paarungen, Gewinnern,
Freilosen und dem weiteren Weg zum Finale. Nach einem Rundenwechsel wird automatisch
die aktuelle Runde geöffnet. Ein Tap auf ein Match öffnet zusätzliche Informationen.
Das laufende Duell steht oberhalb der Wette; Tipps haben große Schaltflächen.
Die Desktop-Ansicht behält den klassischen verbundenen Turnierbaum.

Zum vollständigen Testen:

1. Ein Board mit eigener Quizfrage (beispielsweise C als richtige Antwort), Erklärung,
   Bild und einer eigenen DRAW-Aufgabe speichern, erneut öffnen und die Inhalte prüfen.
2. **Gameshow öffnen**; vier Browserkontexte oder Smartphones mit eigenen Namen über
   `/play/RAUMCODE` beitreten lassen. Smartphones verwenden die IP-Adresse des PCs.
3. BRAINS spielen: vor **Reveal** keine Lösung/Erklärung, danach richtige Rückmeldung
   und Erklärung. **Final results → Zurück zum Board · Feld abschließen** wählen.
4. DRAW spielen: **Collect answers**, alle zeichnen und bestätigen, **Start the vote →**,
   **Open voting**, fremde Zeichnung wählen, bestätigen, auflösen und zum Board zurück.
5. VERSUS spielen: Turnier erstellen, zwei Zuschauer tippen lassen, Duell starten,
   Sieger bestätigen. Drei Matches bis zum Champion durchführen. Danach Turnier und
   Spiel regulär abschließen. Ausgeschiedene Teilnehmer dürfen weiter tippen.
6. Im Browser über F12 die Geräteansicht bei 320, 375, 390 und 430 px im Hochformat
   prüfen; den Host zusätzlich bei 1440 px. Boardfelder und Turnierrunden antippen.

Ohne 16 Geräte lässt sich der Turnierbaum im Entwicklungsmodus unter
`/dev/birthday-preview?players=16` mit Beispieldaten prüfen. `players=4`, `6` (Freilose)
oder `8`, `&stage=finished` (Siegerehrung) und `&host=1` (Host-Rahmen) sind ebenfalls
möglich. Die Vorschau erzeugt keine Räume und ist im Produktionsbuild ausgeschlossen.

## Technische Prüfungen

```powershell
pnpm.cmd typecheck
pnpm.cmd test
```

Die SQLite-Tests starten mit einer alten Playlist-Tabelle, führen die additive
Migration mehrfach aus und prüfen Speichern und erneutes Öffnen einer separaten
temporären Dateidatenbank. Weitere Tests prüfen Eigentümerschutz, öffentliche
Projektion, unterstützte Ziele, Reihenfolge, Session-Wertung und unveränderliche
Abend-Kopien.

Der optionale `savedBoard.browser.test.ts` prüft Editor, echte Doot-Anmeldung,
erneutes Anmelden, Zugriffsschutz und die Trennung zwischen einer bearbeiteten
Vorlage und laufender Show. Dafür einen Devserver mit eigener temporärer
`DATABASE_URL` und passender `PUBLIC_BASE_URL` starten; der Test erstellt eigene
Testkonten. Anschließend:

```powershell
$env:DOOT_SAVED_BOARD_E2E = '1'
pnpm.cmd test apps/web/app/utils/savedBoard.browser.test.ts
```

Standardmäßig verwendet er `http://127.0.0.1:3107`, bei Bedarf über
`DOOT_BOARD_URL` überschreibbar, sowie Microsoft Edge im unsichtbaren Modus.

Die responsive Browserprüfung verwendet echte Komponenten in Host- und Smartphone-
Rahmen. Sie prüft 16 Positionen, Touchflächen, Felddialoge, Rundenumschaltung,
Freilose und Siegerehrung bei 320/375/390/430 sowie 1440 px und 4/8/16 Teilnehmern:

```powershell
$env:DOOT_MOBILE_E2E = '1'
pnpm.cmd test apps/web/app/utils/birthdayMobile.browser.test.ts
```

Screenshots liegen im Windows-Temp-Verzeichnis als `doot-mobile-*.png` und
`doot-phone-board-*.png`, nicht im Repository. Die drei Browserprüfungen lassen
sich zusammen mit `DOOT_BOARD_E2E`, `DOOT_SAVED_BOARD_E2E` und `DOOT_MOBILE_E2E`
ausführen. Der gespeicherte Board-Test legt Testkonten, Boards und Bilder an;
dafür immer einen separaten Testserver mit temporärer Datenbank benutzen.

## Betroffene Dateien dieser Erweiterung

| Bereich | Dateien (jeweils relativ zum Repository) |
| --- | --- |
| Board und Editor | `apps/web/app/components/BirthdayBoard.vue`, `BirthdayBoardEditor.vue`, `BoardMediaPicker.vue` im selben Verzeichnis |
| Show-Kopie und Start | `apps/web/app/components/BirthdayBoardSession.vue`, `SessionHostRoom.client.vue`; `apps/web/app/pages/host/playlist/[id].vue`; `apps/web/app/utils/birthdayBoardGames.ts`, `birthdayShowSnapshot.ts` |
| Inhaltsmodell | `packages/sdk/src/board.ts` |
| SQLite und Bildrechte | `apps/web/server/utils/db.ts`, `playlists-repo.ts`, `media-repo.ts` |
| Bild-API | `apps/web/server/api/media/index.get.ts`, `index.post.ts`, `[id]/image.get.ts` |
| Quiz-Auflösung und Geheimhaltung | `packages/games/src/blocks/guess/block.ts`, `GuessHost.vue`, `GuessReveal.vue`; `packages/games/src/catalog.ts` |
| Turnierdarstellung | `packages/games/src/blocks/external-challenge/TournamentBracket.vue`, `ChallengePlayer.vue`, `ChallengeHost.vue`, `BettingPanel.vue` |
| Mobiler Rahmen und Zeichenwerkzeuge | `packages/ui/src/components/PhoneShell.vue`, `DrawToolbar.vue` |
| Browser- und Speichertests | `apps/web/app/utils/birthdayContents.test.ts`, `birthdayMobile.browser.test.ts`, `birthdayBoard.browser.test.ts`, `savedBoard.browser.test.ts`; `apps/web/server/utils/media-repo.test.ts` |
| Visuelle Testseite und Anleitung | `apps/web/app/pages/dev/birthday-preview.vue`; `docs/birthday-board-editor.md` |

Die globale Birthday-Wertung verwendet zusätzlich `apps/web/app/utils/birthdayPoints.test.ts`
und `packages/games/src/blocks/external-challenge/globalBetting.ts`. Der vorhandene
Session-Adapter stellt dem Turnier die Board-Punkte bereit; der Turnierhost prüft
die Einsatzdeckung. Engine, Turnier-Zustandsmodell, Auslosung und die Punkteformel
normaler Sessions bleiben unverändert. Bestehende Boards bleiben spielbar.

## Board-Editor: Raster und Feldansicht

Im Raster eine Kachel antippen. Auf dem Desktop erscheint rechts die Feldansicht,
auf dem Smartphone füllt sie den Bildschirm. Auf einer leeren Position legt der
Editor ein Spiel an, dessen Namen und Inhalt du eingibst. **Feld leeren** gibt
eine Position wieder frei. Im alten Editor bleiben Kategorien und Feldwerte
bearbeitbar.

**Vorheriges Feld** und **Nächstes Feld** wechseln zwischen Feldern; **Zurück zum
Board** schließt die Ansicht. Änderungen bleiben dabei im Editor erhalten und werden
erst mit **Board speichern** dauerhaft gesichert. Beim Verlassen der Seite mit
ungespeicherten Änderungen erscheint eine Warnung. Zum Testen auf einem Smartphone
im selben WLAN die Netzwerkadresse des Entwicklungsrechners anstelle von localhost
verwenden; alternativ die Geräteansicht des Browsers öffnen.
