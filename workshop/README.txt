HANDHELD AUTOPLAY WORKSHOP — STANDALONE EDITION
================================================

The same workshop as the Muse app version, with no server and no
account: it runs from any static web host, or from a local file server
on your own machine.

RUN IT
------
Option A — put the whole folder on any static host (GitHub Pages,
Netlify, a home server…) and open index.html.

Option B — local file server, from inside this folder:

    python3 -m http.server 8000

then open http://localhost:8000 in your browser (Safari or Chrome on a
phone works well — a full browser gives the emulator more room than an
in-app webview).

Note: opening index.html straight from a file:// address will NOT
work — browsers block the emulator's local file fetches there. Use a
host or the local server above.

WHAT'S INSIDE
-------------
index.html / style.css / app.js — the workshop itself.
ejs/ — the EmulatorJS runtime and the mGBA (GBA) and Gambatte (GB/GBC)
cores, self-hosted. Nothing is fetched from a CDN at runtime.
TROUBLESHOOTING.md — "Problems & fixes": the field log of every
failure this workshop hit during development and what fixed each one.
It is also linked from the workshop page itself.

YOUR DATA
---------
Your cartridge shelf, field notes, save states, and saved layouts
live in the browser you use this edition in (IndexedDB/localStorage),
on that device only. Clearing that browser's site data erases them.
They do not sync with the Muse app version or other devices — keep
your original ROM files as your backup.

CONTROLS
--------
Auto-driver modes: Advance Dialogue, Wander/Explore, and an optional
Fly Brain mode (a stochastic, fly-brain-inspired input generator — a
watch-mode novelty, off by default; it does not understand the game).
Pad keys: A = X · B = Z · L = Q · R = W · START = Enter ·
SELECT = Shift · D-pad = arrow keys. Tap the on-screen controller to
press buttons yourself.

Save states freeze the whole machine at an instant and restore just
as instantly — far more useful for watching and testing than in-game
saves, which do not persist in this edition.
