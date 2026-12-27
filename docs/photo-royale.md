# PHOTO ROYALE

## Board konfigurieren

Melde dich in Doot an und öffne `/boards/new` oder ein vorhandenes Board unter **Meine Gameshows & Playlists**. Wähle ein Feld, stelle **Spieltyp** auf **PHOTO ROYALE** und klicke **Spielinhalt anlegen**. Lege Titel, Aufgabenstellung und Feldwert fest. Standard sind 180 Sekunden für Fotosuche und Upload, 20 Sekunden pro Abstimmung und Gewicht 3 für die Host-Stimme. Speichere das Board und öffne es über **Gameshow öffnen**.

Der Spieltyp ist auch als eigenständiges Spiel im Doot-Katalog registriert. Board-Feldwerte gelten in der Birthday-Gameshow. Sie fließen beim Abschluss des Feldes vollständig an den Champion.

## Mit echten Smartphones spielen

1. Starte lokal mit `pnpm.cmd --filter @doot-games/web dev --host 0.0.0.0`. Öffne Doot am Host-PC über dessen LAN-IP, zum Beispiel `http://192.168.1.20:3000`. Tritt auf mindestens zwei Smartphones im selben WLAN dem normalen Doot-Raum bei.
2. Starte das Feld. Die bereits verbundenen Spieler landen automatisch bei PHOTO ROYALE. Der Host gleicht die Anfragen im Hintergrund mit seiner Raumliste ab. Benutze beim Testen am PC für unterschiedliche Spieler separate Browserprofile.
3. Wähle ein Foto aus der Galerie, prüfe die Vorschau und tippe **Foto einreichen**. Wähle und bestätige ein anderes Bild, um es vor Ende der Uploadphase zu ersetzen. Nach einem Refresh wieder mit demselben Namen in denselben Doot-Raum eintreten. Der gespeicherte PHOTO-ROYALE-Zugang bleibt in demselben Browserprofil verfügbar.
4. Öffne während des Uploads **Einreichungen prüfen** und schließe bei Bedarf einzelne Bilder aus. Beim Ablauf des Timers oder über **Upload beenden** werden die gültigen Fotos automatisch ausgelost und das erste Duell beginnt. Falls weniger als zwei gültige Bilder vorliegen, kannst du den Upload erneut öffnen oder ohne Punkte zum Board zurückkehren.
5. Die beiden Bildbesitzer setzen im aktuellen Duell aus. Alle übrigen angemeldeten Spieler können einmal abstimmen. Der Host gibt eine gewichtete Stimme ab. Nach Ende der Abstimmung startet **Ergebnis enthüllen** zuerst die Namenseinblendung und deckt danach etwa alle 850 ms eine Stimme auf. **Enthüllung überspringen** zeigt den Endstand. Bei Gleichstand entscheidet der Host. Das nächste Duell startet erst nach einem Klick.
6. Zeige das Finale auf der Leinwand, klicke **Runde abschließen**. Doot übernimmt die Punkte und zeigt das Board auf allen Geräten. Der Host kann die Bilder am Turnierende sofort löschen. Ohne manuelle Löschung endet der Zugriff 24 Stunden nach Rundenstart. Der Server räumt abgelaufene Einträge regelmäßig auf.

## Vorschau und Medien

Die Entwicklungsvorschau unter `/dev/photo-royale` zeigt zuerst einen simulierten Upload und nutzt zwei Beispielbilder. Wechsle zum Duell, beende die simulierte Abstimmung, enthülle das Ergebnis und wechsle bei Bedarf in die Handyansicht. Die Vorschau verwendet dasselbe Duell- und Turnierbaum-UI wie das echte Spiel.

JPEG, PNG und WebP werden im Browser komprimiert und am Server vollständig dekodiert und als JPEG ohne Bildmetadaten neu gespeichert. Auf iPhones kann Safari ab Version 17 HEIC im Browser lesen. HEIC und HEIF werden angenommen, soweit der Browser die jeweilige Datei decodieren kann. Bei einem Fehler exportiere das Foto als JPEG. [WebKit zu Safari 17](https://webkit.org/blog/14445/#heic)

Fotos und Abstimmungen liegen in `.data/photo-royale.sqlite`, getrennt von der Host-Mediathek und der regulären Doot-Datenbank. `DOOT_PHOTO_ROYALE_DB` überschreibt den Pfad. Bei einem Deployment muss diese Datei auf einem persistenten Volume liegen. Im normalen Spiel bleiben Foto- und Abstimmungszugriffe auf die authentifizierte Runde beschränkt. Die automatische Freigabe bindet einen privaten Browser-Schlüssel an die vorhandene Doot-Spieler-ID. Der Relay-Kanal enthält dafür nur den Prüfwert. Das Verfahren übernimmt das Vertrauensmodell der bestehenden Doot-Raumliste. Verwende für private Fotos außerhalb eines vertrauenswürdigen lokalen WLANs eine HTTPS-Adresse. Bereits gezeigte Bilder können Zuschauer wiedererkennen.
