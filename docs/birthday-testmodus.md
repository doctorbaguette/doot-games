# Birthday Gameshow im Entwicklungstestraum testen

1. Starte Doot mit `pnpm.cmd --filter @doot-games/web dev --host 0.0.0.0`.
2. Öffne am PC Doot über seine Netzwerkadresse und melde dich mit dem Konto an, dem das gespeicherte Board gehört. Öffne die normale Hostansicht des Boards und wähle **Entwicklungstestraum öffnen**. Um vorbereitete Avatar- und Spielbilder zu prüfen, wähle **Testraum mit Originalbildern öffnen**.
3. Im markierten Testraum **Präsentation öffnen** anklicken. Scanne mit dem Smartphone den QR-Code im Zuschauerfenster oder unter **Mit dem Smartphone beitreten** in der Regie.
4. Lege unter **Charakterplätze für manuelle Spieler** fest, wie viele Menschen mitspielen. Wähle **3**, **5**, **7** oder **15** Bots und klicke **Bot-Anzahl anwenden**. Bots wählen freie Charaktere und halten die eingestellte Anzahl an Plätzen für manuelle Spieler frei. Weitere Bots spielen mit Initialen. Entfernte Bots geben ihre Charaktere wieder frei.
5. Gib am Smartphone deinen Namen ein, bestätige unter **CHOOSE YOUR FIGHTER** einen freien Charakter oder wähle **Mit Initialen spielen**. Die Präsentation zeigt dich in der Lobby als bereit. Klicke in der Regie **Gameshow starten**, um das Board einzublenden, und wähle anschließend ein Feld. Mit **Automatische Antworten** pausierst du die Bots. **Bots jetzt antworten lassen** löst einmalig eine Aktion im offenen Eingabefenster aus. **Sofort**, **Schnell** und **Realistisch** steuern die Wartezeit der Bots.
6. Zwischen den Feldern kannst du die Anzahl ändern oder alle Bots entfernen. Über **Testraum verlassen** kommst du zurück zur Übersicht. Dabei werden Bot-Verbindungen und anstehende Aktionen beendet. Beim Aktualisieren desselben Host-Tabs verbinden sich die konfigurierten Bots erneut. Die Zuschauerpräsentation hat keine Bot-Steuerung.

## Spielaktionen

- **BRAINS** wählt zufällig eine gültige Antwort.
- **TIER MATCH** gibt eine vollständige bestätigte Zufallszuordnung für die konfigurierten Objekte ab.
- **DRAW OR DIE** reicht eine einfache Vektorzeichnung ein und wählt später eine fremde Zeichnung.
- **VERSUS** nutzt die normalen Turnierplätze und setzt bei genügend Gameshow-Punkten gültige Zuschauerwetten. Der Host trägt die Duellergebnisse ein. Die Teilnehmerzahl muss für VERSUS weiterhin gerade sein.
- **PHOTO ROYALE** erzeugt nummerierte PNGs und nutzt den normalen temporären Upload. Die automatische Freigabe läuft über die Raumverbindung. Bei fremden Foto-Duellen wählen die Bots zufällig A oder B.
- **MAP ATTACK** setzt plausible Pins im konfigurierten Kartenausschnitt und bestätigt sie über das normale verschlüsselte Eingabeformat.

Normaler Raum, Standard-Testraum und Testraum mit Originalbildern verwenden getrennte Raumcodes und getrennten Browser-Showzustand. Gespeicherte Boards werden lesend geöffnet. Der Standard-Testraum zeigt Platzhalter für die Board-Bilder und Initialen als Charakterporträts. Der Testraum mit Originalbildern gibt die Bilder für die Teilnehmer dieses Raums frei. Bei PHOTO ROYALE gelten die normalen temporären Aufbewahrungsregeln. Der Testmodus ist serverseitig auf den Entwicklungsserver und den Eigentümer des Boards beschränkt.

## Weitere Adapter

In `apps/web/app/utils/birthdayBots.ts` ordnet `inputAdapters` Block-IDs den normalen Doot-Eingabeformaten zu. Ergänze einen Eintrag, der öffentlichen Rundeninhalt in eine gültige Eingabe umsetzt. Die Host-Komponente führt ihn nur in einer offenen passenden Runde aus und speichert pro Bot und Runde höchstens eine abgeschlossene Aktion.

Spiele mit eigenen Eingabefenstern können dem Muster von VERSUS oder `birthdayPhotoBot.ts` folgen. Verwende pro Fenster oder Duell einen eindeutigen Aktionsschlüssel, prüfe die übliche Berechtigung und sende über denselben Kanal oder Endpunkt wie ein Spieler. Beende Abonnements und ausstehende Requests beim Feldwechsel. Die Zufallsquelle startet mit Raumcode und Bot-Name als Seed.

Der opt-in Playwright-Test `birthdayBots.browser.test.ts` läuft mit `DOOT_BOTS_E2E=1` und `DOOT_BOARD_URL` gegen einen Devserver mit separaten Testdatenbanken. Er verwendet das Live-Relay.
