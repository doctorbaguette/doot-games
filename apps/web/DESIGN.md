---
name: Birthday Gameshow
description: "Drei spielbare Retro-Entwürfe für die Birthday Gameshow auf Beamer, Handy und Host-Ansicht."
colors:
  lab-aubergine: "#20192d"
  lab-ivory: "#f9f4e3"
  lab-gold: "#ffdf71"
  wordart-cobalt: "#24238e"
  wordart-yellow: "#ffdf51"
  wordart-cream: "#fff2c7"
  wordart-purple: "#301853"
  retro-silver: "#d5dde5"
  retro-blue: "#234369"
  retro-lime: "#cee67b"
  retro-lime-ink: "#182d1d"
  retro-navy: "#17263f"
  show-plum: "#310f42"
  show-berry: "#6a2566"
  show-gold: "#ffd065"
  show-ink: "#3a103b"
  show-cream: "#fff3dc"
  correct-lime: "#dcf7ab"
  correct-ink: "#142810"
typography:
  display-wordart:
    fontFamily: '"Archivo Black", sans-serif'
    fontSize: "clamp(2.6rem, 6.8vw, 6rem)"
    fontWeight: 400
    lineHeight: 0.87
    letterSpacing: "-.025em"
  display-retro:
    fontFamily: '"Barlow Condensed", sans-serif'
    fontSize: "clamp(2.8rem, 6vw, 5.25rem)"
    fontWeight: 800
    lineHeight: 0.87
    letterSpacing: "-.025em"
  display-show:
    fontFamily: '"Barlow Condensed", sans-serif'
    fontSize: "clamp(2.6rem, 6.8vw, 6rem)"
    fontWeight: 800
    lineHeight: 0.87
    letterSpacing: ".015em"
  question:
    fontFamily: '"Barlow Condensed", sans-serif'
    fontSize: "clamp(1.65rem, 4.25vw, 4.25rem)"
    fontWeight: 800
    lineHeight: 1
  field:
    fontFamily: '"Barlow Condensed", sans-serif'
    fontSize: "clamp(1.05rem, 2.1vw, 2.5rem)"
    fontWeight: 800
    lineHeight: 0.96
    letterSpacing: ".005em"
  answer:
    fontFamily: '"Barlow Condensed", sans-serif'
    fontSize: "clamp(1.35rem, 2.7vw, 2.7rem)"
    fontWeight: 800
    lineHeight: 1
  room-code:
    fontFamily: '"Archivo Black", sans-serif'
    fontSize: "clamp(2.1rem, 6.5vw, 4.4rem)"
    fontWeight: 400
    lineHeight: 1
    letterSpacing: ".07em"
  body:
    fontFamily: "Verdana, Geneva, sans-serif"
    fontSize: "1rem"
    fontWeight: 500
    lineHeight: 1.35
  control:
    fontFamily: "Tahoma, Verdana, sans-serif"
    fontSize: ".9rem"
    fontWeight: 750
    lineHeight: 1.2
  field-status:
    fontFamily: "Tahoma, Verdana, sans-serif"
    fontSize: "clamp(.62rem, 1vw, .94rem)"
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: ".01em"
rounded:
  fighter: "2px"
spacing:
  stage-edge: "clamp(14px, 2.3vw, 42px)"
  stage-gap: "clamp(12px, 1.65vw, 28px)"
  mobile-edge: "12px"
  grid-gap: "8px"
  control-minimum: "44px"
components:
  compare-link-current:
    backgroundColor: "{colors.lab-gold}"
    textColor: "{colors.lab-aubergine}"
    height: "{spacing.control-minimum}"
    padding: "5px 10px"
  action:
    typography: "{typography.control}"
    height: "{spacing.control-minimum}"
    padding: "6px 12px"
  fighter-tile:
    rounded: "{rounded.fighter}"
    height: "{spacing.control-minimum}"
    padding: "0"
  board-field:
    typography: "{typography.field}"
    height: "clamp(85px, 12.4vh, 146px)"
    padding: "12px 10px"
  answer:
    typography: "{typography.answer}"
    height: "clamp(56px, 8vh, 84px)"
    padding: "6px 12px"
  answer-correct:
    backgroundColor: "{colors.correct-lime}"
    textColor: "{colors.correct-ink}"
  room-code:
    typography: "{typography.room-code}"
    padding: "12px"
---

# Design System: Birthday Gameshow

## Overview

**Creative North Star: "Geburtstag auf Sendung"**

Unter dem Arbeitstitel **PowerPoint Core** inszeniert die Birthday Gameshow die Spiele einer größeren privaten Feier wie eine Show aus den frühen 2000ern. Auf dem Beamer müssen Einstieg, Spielstand und nächster Schritt aus dem Raum lesbar sein. Porträts geben den Mitspielenden eine wiedererkennbare Identität von der Lobby bis zur Auflösung.

Im Design-Lab stehen drei spielbare Entwürfe zur Auswahl. A nutzt PowerPoint-2003-Folien mit schräger WordArt und großem Porträt. B greift mit blauer Titelleiste, silberner Statusspalte und geprägten Spielfeldern die Ästhetik von Windows-XP-Spielen auf. C inszeniert das Board als trashige Fernsehshow mit symmetrischer Bühne, goldenen Kanten und einer Moderationsleiste unter dem Spiel. Die Auswahl der endgültigen Richtung steht aus. Die Gestaltung gilt für die Birthday Gameshow und ihr Design-Lab.

**Key Characteristics:**

- Bühnenüberschriften, Spielinhalte und Zustände haben klar unterscheidbare Größen.
- Namen und Porträts bleiben über die Szenen hinweg wiedererkennbar.
- Auf dem Handy stehen Auswahl und Bestätigung im Vordergrund. Auf dem Beamer führen Frage, Spielfeld oder Auflösung den Blick. Der Host steuert das Tempo.
- Alle drei Entwürfe zeigen dieselben Beispieldaten. Der Stilwechsel erhält Charakterzuordnung, Board-Auswahl und Quizstand.

## Colors

Jeder Entwurf kombiniert eigene Bühnenflächen mit einer eigenen Auswahlfarbe. Antwortstatus und Vergleichsleiste haben gemeinsame Farben.

### Primary

- **Folienkobalt** (`#24238e`), **Foliencreme** (`#fff2c7`) und **Folienviolett** (`#301853`) bilden in A die Bühne und die Text-Flächen-Kombination der Spielfelder. **Foliengelb** (`#ffdf51`) markiert Auswahl und Aktion.
- **Desktopsilber** (`#d5dde5`), **Titelleistenblau** (`#234369`) und **Desktopmarine** (`#17263f`) tragen in B Rahmen, Titelbalken und Beschriftung. **Kartuschenlimette** (`#cee67b`) markiert Auswahl und Aktion mit **Limettentinte** (`#182d1d`).
- **Bühnenpflaume** (`#310f42`), **Spielfeldbeere** (`#6a2566`) und **Bühnencreme** (`#fff3dc`) bilden in C Raum, Felder und Schrift auf den Feldern. **Showgold** (`#ffd065`) markiert Auswahl und Aktion mit **Pflaumentinte** (`#3a103b`).

### Secondary

- **Auflösungslimette** (`#dcf7ab`) und **Auflösungstinte** (`#142810`) heben die richtige Antwort nach der Auflösung hervor. Das Wort „Richtig“ erscheint direkt an der Antwort.

### Neutral

- **Labor-Aubergine** (`#20192d`) und **Labor-Elfenbein** (`#f9f4e3`) tragen die Vergleichsleiste. **Labor-Gold** (`#ffdf71`) markiert den aktuellen Entwurf oder die aktuelle Szene.

## Typography

**Display.** Archivo Black (400) trägt die aufwendige WordArt-Zeile in A. Barlow Condensed (800) trägt die kompakteren Schauüberschriften in B und C. Beide Schriften enthält das Lab als lokale WOFF2-Dateien für Latin und Latin Extended. Archivo Black setzt in allen drei Entwürfen den Raumcode.

**Spieltext und Bedienung.** Barlow Condensed (800) setzt Fragen, Antworten, Brettfelder, Namen im Spielstand und Countdown-Ziffern. Verdana nimmt Begleittext auf, Tahoma benennt kompakte Bedienelemente und Zustände.

### Hierarchy

- **Schautitel.** Die Bühne beginnt mit dem Szenentitel. A und C reichen je nach Breite bis `6rem`, B bis `5.25rem`. Farbverlauf, Schräge und Extrusion sitzen in A am Titel. Frage und Antworten bleiben ruhig gesetzt.
- **Frage und Antwort.** BRAINS verwendet Fragezeilen bis `27ch`, damit die Frage als Einheit lesbar bleibt. Die Frage skaliert in A und B bis `4.25rem`, in C bis `3.85rem`. Antwortbuchstaben A bis D und tabellarische Countdown-Ziffern bleiben schnell erfassbar.
- **Raumcode.** Archivo Black, `1` Zeilenhöhe und `.07em` Laufweite geben dem Beitrittscode eine unverwechselbare Form. Raumcode und QR stehen im selben Feld.
- **Zustand.** Kurze Statuswörter wie „Gespielt“, „Bereit“ und „Richtig“ behalten ihre normale Groß- und Kleinschreibung. Auf dem Beamer gehören sie unmittelbar zum betroffenen Spiel, Porträt oder zur Antwort.

## Layout

Die Bühne nutzt fließende Außenabstände von `14–42px` und Szenenabstände von `12–28px`. Das Board hat vier gleich breite Spalten und bis zu vier Reihen. Lobby, Antworten und Abgabestatus nutzen im Grundraster `8px` Abstand. Der Eintrag „Wählt als Nächstes“ erscheint bei A über dem Brett, bei B links daneben und bei C darunter. Die Quizansicht verwendet denselben Statusbereich für laufende Abgaben, je nach Entwurf rechts, links oder unter den Antworten.

Bei höchstens `780px` arbeitet das Lab mit `12px` Außen- und Szenenabstand. In der Lobby folgen auf den Titel der Beitritt und die Teilnehmenden. Beim Board steht die Information, wer an der Reihe ist, vor dem weiterhin vierspaltigen Raster. Im Quiz folgen Frage, zweispaltige Antworten, Abgabestatus und die Bedienleiste untereinander. Die Charakterauswahl kommt vor dem hervorgehobenen Porträt. Bedienelemente haben mindestens `44px` Höhe, die Antwortfelder im schmalen Quiz mindestens `48px`.

Auf dem Beamer erhalten Beitritt, aktives Spiel und Auflösung die verfügbare Fläche. Auf dem Handy stehen der eigene Name, die eigene Auswahl und deren Bestätigung am jeweiligen Schritt. In der Host-Ansicht stehen Bereitschaft, aktuelles Spiel und Befehle für die nächste Phase zusammen. Die Vergleichsleiste des Labs und der gemeinsame Lab-Bedienbereich dienen der Erprobung der Entwürfe.

## Elevation & Depth

A erzeugt Tiefe mit versetzten Titelschatten, einem schrägen Farbschnitt und einer farbigen Fläche hinter dem Porträt. B nutzt Innenkanten für geprägte und vertiefte Oberflächen. C setzt auf einen radial aufgehellten Bühnenhintergrund, goldene Rahmen und harte Schriftstaffelung.

**Shadow Vocabulary**

- **A · Folienkante.** `inset 0 -5px 0 #77388c40` sitzt an der unteren Feldkante.
- **B · Kartuschenprägung.** `inset 2px 2px #fff9, inset -2px -2px #506f9944` gibt Feldern und Antworten eine helle und eine dunkle Kante.
- **C · Titelstaffelung.** `0 3px #a7405e, 0 6px #491339` setzt zwei Stufen unter die Showüberschrift.

## Shapes

Das Formraster besteht aus rechteckigen Panels, vier gleich breiten Board-Spalten und quadratischen Porträtkacheln. Die Charakterkacheln im Lab haben `2px` Radius. Spielfelder und Antworten erhalten eine sichtbare `2px`-Kontur. Das gewählte Porträt bekommt zusätzlich einen `3px`-Innenrahmen und einen Haken. Steife Rahmen prägen B, schräg gesetzte Bühnenelemente A und die goldene Einfassung des Spielbretts C.

## Components

### Vergleichsleiste

Die Leiste hält Entwurf und Szene jederzeit erreichbar. Die aktuelle Auswahl nutzt `aria-current` und eine goldene Fläche. Ein sichtbarer Fokusring bleibt auch bei aktiver Auswahl erhalten.

### Aktionsbutton

Die primäre Aktion erhält die Auswahlfarbe des Entwurfs. Sekundäre oder gesperrte Aktionen nehmen die Panel-Farben auf. Der gesperrte Lab-Button trägt eine gestrichelte Kontur. Zeigerkontakt verstärkt die untere Innenkante aktiver Buttons. Lab-Schaltflächen und Links zeigen einen `3px`-Fokusring mit `3px` Abstand.

### Charakterkachel

Das quadratische Porträt ist die Auswahlfläche. Die Vorwahl zeigt Rahmen und Haken. Eine belegte Kachel zeigt ein gedämpftes Porträt und den Namen der Person oder „Vergeben“. Der zugängliche Name enthält die Belegung ebenfalls. Bestätigung und „Mit Initialen spielen“ stehen direkt unter dem Raster. Ein Fehler oder eine ausstehende Bestätigung erscheint bei diesen Aktionen. Die Kachel selbst nutzt `3px` Fokus mit `1px` Abstand.

### Spielfeld

Der Titel bleibt zentriert und kann über mehrere Zeilen umbrechen. Zeigerkontakt hebt den Rand freier Felder hervor. „Ausgewählt“ erscheint auf der Auswahlfarbe, „Gespielt“ doppelt unterstrichen auf der gedämpften Feldfarbe. Gespielte Felder bleiben sichtbar und sind gesperrt.

### Quizantwort und Auflösung

Jede Antwort hat einen Buchstaben, einen Text und einen sichtbaren Auswahlzustand. Die Abgabe erfolgt separat und wird mit „Antwort abgegeben“ quittiert. Der Host kann Countdown und Auflösung steuern. Die Auflösung blendet den Erklärungstext mit einem horizontalen Anschnitt ein (`340ms`, `cubic-bezier(.16, 1, .3, 1)`), markiert die richtige Antwort zusätzlich mit Text und setzt den Fokus auf die Überschrift. Bei `prefers-reduced-motion: reduce` erscheint die Auflösung unmittelbar.

### Beitritt und Bereitschaft

QR-Code und Raumcode bleiben als gemeinsames Ziel zusammen. Name, Porträt und ein Paar aus Statuswort und leerer oder gefüllter Raute zeigen, wer verbunden und spielbereit ist. Die Abgabeanzeige im Quiz nutzt dieselbe Spieleridentität mit „Abgegeben“ oder „Offen“.

## Do's and Don'ts

### Do:

- **Do** Zustände mit Worten und einem sichtbaren Merkmal kennzeichnen, etwa „Gespielt“ mit doppelter Unterstreichung oder die Charaktervorwahl mit einem Haken.
- **Do** auf dem Beamer zuerst Raumcode, Spielfeld, Frage oder Auflösung lesbar machen. Auf dem Handy Bedienelemente mit mindestens `44px` Höhe und einen sichtbaren `3px`-Tastaturfokus beibehalten.
- **Do** zwischen Charakterauswahl, Board und Quiz dieselben Spielernamen und Porträts verwenden. Bei reduzierter Bewegung die Auflösung direkt anzeigen.

### Don't:

- **Don't** die im Lab gezeigten Farbwerte oder Ornamente eines Entwurfs vor der Auswahl auf andere Birthday-Ansichten übertragen.
- **Don't** den Effekt der Bühnenüberschrift auf Fragen, Antworten oder Statuswörter ausdehnen.
- **Don't** Host-Befehle auf der Beameransicht platzieren oder den Spielfluss von einem dekorativen Übergang abhängig machen.
