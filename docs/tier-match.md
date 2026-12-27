# TIER MATCH

## South-Park-Ranking importieren

1. Starte Doot mit `pnpm.cmd --filter @doot-games/web dev --host 0.0.0.0` und melde dich an.
2. Öffne `/boards/new` oder ein Board unter **Meine Gameshows & Playlists**. Wähle ein Feld, stelle **Spieltyp** auf **TIER MATCH** und klicke **Spielinhalt anlegen**.
3. Wähle unter **Tierlist-Ordner importieren** den übergeordneten Ordner mit dieser Struktur.

   ```text
   Mein-Ranking/
     characters.json
     characters/
       stan.webp
       kyle.webp
     PRIVATE-answer-key.json
     PRIVATE-reference.webp
   ```

   `characters.json` enthält eine Liste mit eindeutigen IDs, Namen und Bildreferenzen. Alternativ kann die Liste unter `characters` stehen. Bildreferenzen können mit `characters/` beginnen oder relativ zu diesem Unterordner sein.

   ```json
   [
     { "id": "stan", "name": "Stan", "image": "characters/stan.webp" },
     { "id": "kyle", "name": "Kyle", "image": "characters/kyle.webp" }
   ]
   ```

   `PRIVATE-answer-key.json` enthält pro ID genau eine Zuordnung zu S, A, B, C oder D. Ein Objekt mit dem Schlüssel `assignments` wird ebenfalls unterstützt. Die folgende Zuordnung dient als Formatbeispiel.

   ```json
   { "stan": "A", "kyle": "B" }
   ```

   `PRIVATE-reference.webp` ist optional. Der Import legt die Bilder in der Mediathek ab und übernimmt das Ranking in den Editor. Bewahre den Ordner außerhalb des Git-Arbeitsverzeichnisses auf. Die private Lösung und die Medienreferenzen werden beim Speichern in SQLite hinterlegt.

4. Lege unter **Wert** die maximalen Punkte fest, passe Titel, Beschreibung, Aufgabenstellung und Zeitlimit an und klicke **Board speichern**. Der Standard sind 180 Sekunden.

Für eine bestehende Tierlist öffne **Bilderordner zuordnen**. Benenne die Bilddateien nach ihrer stabilen Objekt-ID oder nach dem Charakternamen, etwa `cartman.png` oder `Eric Cartman.png`. Der Import ergänzt fehlende Bildreferenzen und meldet fehlende oder mehrdeutige Zuordnungen. Aktiviere **Vorhandene Bilder bei eindeutiger Zuordnung ersetzen**, wenn du bewusst neue Bilder verwenden möchtest. Reihenfolge, Objekt-IDs, Tier-Zuordnungen und das separate Auflösungsbild bleiben erhalten. Klicke anschließend **Board speichern**.

## Weitere Tierlists erstellen

Lege ein weiteres TIER MATCH-Feld an und importiere einen anderen Ordner oder klicke **Objekt hinzufügen**. Gib für jedes Objekt einen Namen an, wähle ein Bild aus der Mediathek und ordne es über das Raster oder die Auswahlliste einem Tier zu. Die Anzahl ist dynamisch. Mit **Objekt entfernen** oder durch Auswahl eines anderen Bildes kannst du die Liste später ändern. Ein separates Auflösungsbild kannst du optional ergänzen.

## Spielen und testen

- Öffne am Desktop über **Gameshow öffnen** das gespeicherte Board. Lass Gäste zuerst per QR-Code oder unter `/play/RAUMCODE` beitreten. Wähle das Feld und klicke **TIER MATCH starten**.
- Öffne die Show im WLAN über die Netzwerkadresse des Host-PCs, damit sie auch auf Smartphones erreichbar ist. Teste mit zwei verschiedenen Spielern. Ziehe Karten aus dem Pool in die Reihen und zurück. Du kannst auch zuerst eine Karte und dann ein Tier antippen.
- Bestätige ein vollständiges Ranking, öffne es erneut zur Bearbeitung und lade die Seite neu. Die letzte an den Raum übermittelte Zuordnung wird wieder geladen. Die Runde endet automatisch am Zeitlimit oder über **Eingabe beenden**. Danach erscheinen Lösung, Treffer, Punkte und die einzelnen Rankings.
- Wähle **Final results** und anschließend **Zurück zum Board · Feld abschließen**, um die Punkte in die Gameshow-Wertung zu übernehmen. Gewertet wird `Math.round(Feldwert × Treffer / Objektanzahl)`.
- Für eine Vorschau ohne Raum und private Daten verwende `/dev/tier-match?count=30` im Entwicklungsserver.

Laufende Rankings verwenden Doots bestehenden temporären Raumzustand. Die private Board-Vorlage bleibt dauerhaft in SQLite. Nach der Auflösung enthält die Reveal-Nachricht des Raums die Lösung, die Einzelrankings und gegebenenfalls den Link zum Originalranking.
