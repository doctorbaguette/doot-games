# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Doot is for people hosting live games in a shared room and the people joining from their phones. The Birthday Gameshow prioritizes a larger private celebration with a projector. The moderator prepares the show, the audience follows the projection, and players join and interact from their seats.

## Product Purpose

Doot makes a room playable from the browser. The Birthday Gameshow lets one moderator prepare a board of personal challenges and run a complete show while participants keep their names and chosen characters across games.

## Positioning

A self-hostable, open-source second-screen game platform. A reusable board combines different game types, private authored content, and live host pacing. The projection, the host controls, and the phones follow the same room state.

## Operating Context

| Surface | Job |
| --- | --- |
| Presentation | Show the join code, readiness, board, active game and reveal across a room. |
| Phone | Join by QR link or code, enter a name, choose and confirm a character, answer and reconnect. |
| Host | Prepare a private board and media, monitor readiness, start the show, choose games and control their phases. |

## Capabilities and Constraints

- Participants join from a browser without installation or a player account. Saving a private Birthday board requires the owner's account.
- The host starts the show explicitly. Character claims are exclusive, and returning with the same name restores the player's identity in the room. Initials are available as a fallback.
- The 4×4 Birthday board has up to sixteen named games. The host can keep track of completed fields and who chooses next.
- Saved boards, media, and solutions are durable. The design lab uses synthetic data. Visual changes preserve game rules, scoring, synchronization, and saved content.
- The general Doot app retains its existing themes. Birthday art direction applies to Birthday surfaces and their design lab.

## Evidence on Hand

- [Birthday board editor](../../docs/birthday-board-editor.md)
- [Host and projection workflow](../../docs/birthday-presentation.md)
- [Development test room](../../docs/birthday-testmodus.md)

## Product Principles

- Give the moderator control of pacing.
- Put the next action and current status where the audience can find them from across a room.
- Keep joining, choosing, and answering clear on a phone.
- Keep the presentation playful and the host controls predictable.

## Accessibility & Inclusion

Keep projected text readable from audience distance. Pair color with a label or shape, preserve visible keyboard focus and clear accessible names, and respect reduced motion.
