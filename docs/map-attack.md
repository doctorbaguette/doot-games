# MAP ATTACK

## Aufgabe vorbereiten

1. Öffne das gespeicherte Birthday-Board im Editor. Wähle ein Feld und den Spieltyp **MAP ATTACK**. Der **Wert** des Felds sind die maximalen globalen Gameshow-Punkte.
2. Gib Titel und Aufgabenstellung ein. Ergänze bei Bedarf eine Beschreibung und ein Hinweisbild aus der Mediathek. Wähle **PINPOINT** oder **FIND THEM ALL** und passe das Zeitlimit an, falls die standardmäßigen 120 Sekunden nicht passen.
3. Lege Startbreite, Startlänge und Zoom fest, wähle **Nürnberg** oder **Deutschland**, oder navigiere auf der Karte und wähle **Aktuellen Kartenausschnitt als Startansicht übernehmen**. Host und Smartphones verwenden diesen Ausschnitt beim Öffnen und bei **Startausschnitt**. Der optionale Spielbereich markiert, wo Pins zulässig sind. Du kannst darüber hinaus auf der Karte navigieren.
4. Tippe auf die Karte, um richtige Standorte zu setzen. Ziehe einen Pin zum Verschieben. Wähle einen Pin und klicke **Pin löschen** oder nutze die Schaltfläche beim jeweiligen Standort. Alternativ füge einen Standort über **Standort per Koordinaten hinzufügen** hinzu und bearbeite seine Werte. Standortnamen sind optional und erscheinen in der Auflösung.
5. Für PINPOINT brauchst du genau einen Standort. FIND THEM ALL braucht zwei bis 32 unterschiedliche Standorte. Die Zahl der verfügbaren Spieler-Pins ergibt sich daraus. Mit **Trefferradien anzeigen** prüfst du die Abdeckung im Editor.
6. Speichere das Board. Eröffne eine neue Gameshow, damit die Änderungen in die beim Start eingefrorene Board-Konfiguration übernommen werden.

## Spielen und werten

Alle Teilnehmer wechseln beim Start eines Felds automatisch aus dem Board auf die Karte. **MAP ATTACK starten** öffnet die Eingabe und startet den Countdown. Spieler können Pins setzen, ziehen, löschen und Kartenaktionen rückgängig machen. Eine vollständige Antwort kann bestätigt und vor Ablauf wieder zur Bearbeitung geöffnet werden. Für die Wertung zählt der letzte gültige Stand, den der Host bis zur Sperre empfangen hat.

- **PINPOINT** gibt bis zur Volltrefferdistanz volle Punkte, standardmäßig bis 25 m. Zwischen dieser Distanz und der Nullpunktdistanz sinkt der Anteil linear. Ab der Nullpunktdistanz, standardmäßig 500 m, gibt es null Punkte. Bei gleicher Punktzahl entscheidet die kürzere tatsächliche Luftlinie.
- **FIND THEM ALL** wertet jeden eindeutig getroffenen Standort gleich. Ein Pin innerhalb oder auf der Radiusgrenze zählt als Treffer, standardmäßig bis 200 m. Bei überlappenden Radien maximiert das Matching zuerst die Zahl der Treffer und minimiert dann deren summierte Entfernung. Die Punkte entsprechen dem Feldwert mal Trefferanteil, einmal am Ende gerundet. Bei gleich vielen Treffern entscheidet die kürzere summierte Entfernung. Identische Summen und null Treffer ergeben einen Gleichstand.

**Eingabe beenden** sperrt die Runde vorzeitig. **Auflösung starten** zeigt die Lösungsstandorte. Die Pin-Beschriftungen zeigen Punkte, Spielernamen und Avatare. Bei eng beieinanderliegenden Pins kannst du einen Spieler aus der Rangliste auswählen. Bei FIND THEM ALL zeigt diese Auswahl seine Pins, Entfernungen und fehlenden Standorte. **Runde abschließen · zum Board** übernimmt die Rundenergebnisse einmalig und führt alle zurück. **MAP ATTACK abbrechen · ohne Punkte zurück** lässt das Feld für einen neuen Versuch offen.

## Entwicklungstest

Die eigenständige Entwicklervorschau liegt unter [`/dev/map-attack`](http://localhost:3000/dev/map-attack). Variante, Phase und Ansicht sind direkt umschaltbar. Die Vorschau enthält Testdaten aus Nürnberg und verwendet die echte Karte.

Für den Multiplayer-Test öffnest du die normale Hostansicht eines gespeicherten Boards und klickst **Entwicklungstestraum öffnen**. Wähle 3, 5, 7 oder 15 Bots und wende die Zahl an. Scanne mit dem Smartphone den QR-Code des Testraums. Für einen lokal gestarteten Doot-Server verwende `pnpm.cmd --filter @doot-games/web dev --host 0.0.0.0` und öffne die Hostseite über die LAN-Adresse des Rechners. Öffne das Feld und gib die Runde frei. Die Bots bestätigen im eingestellten Antworttempo vollständige Zufallsantworten aus dem öffentlichen Bereich oder dem öffentlichen Startausschnitt.

Der Playwright-Test `apps/web/app/utils/mapAttack.browser.test.ts` läuft mit `DOOT_MAP_ATTACK_E2E=1` und `DOOT_BOARD_URL` gegen einen Devserver mit separaten Testdatenbanken. Er verwendet Edge und legt Screenshots standardmäßig in `.data/map-attack-screenshots` ab.

## Kartenverbindung und Grenzen

Host, Editor und Smartphones benötigen WebGL und ausgehenden HTTPS-Zugriff auf `tiles.openfreemap.org` für Stil, Vektorkacheln, Schriftdateien und Symbole. Die Karte behält die OpenFreeMap- und OpenStreetMap-Attribution bei. Ohne erreichbaren Kartendienst erscheint eine Fehlermeldung mit Wiederholungsschaltfläche. Die Spielverbindung benötigt zusätzlich das konfigurierte CLASP-Relay. [OpenFreeMap Quick Start](https://openfreemap.org/quick_start/) · [MapLibre GL JS](https://maplibre.org/maplibre-gl-js/docs/)

Mercator begrenzt die Breite auf rund ±85,05°. Rechteckige Spielgrenzen können nicht über den 180°-Meridian laufen. Nach einem Refresh verbindest du dich im selben Browser-Tab mit deinem bisherigen Namen. Der Tab braucht seinen Sitzungsspeicher und das Relay den zuletzt gespeicherten Stand, damit die Abgabe wieder erscheint. Auf einem neuen Gerät stehen die bisherigen Koordinaten zum Weiterbearbeiten nicht zur Verfügung.
