# Handheld Autoplay Workshop — Problems We Hit, and What Fixed Them

A field log for anyone building or running a browser-based handheld emulator
inside an app webview. Every entry below is a real failure from this project's
first day (2026-12-27), written down so the next person doesn't have to
rediscover it the hard way.

## 1. Stage stuck on "LOADING CARTRIDGE…" forever
**Symptom:** The game never appears. No picture, no sound, just the loading
text — while the auto-driver happily keeps stepping inputs into nothing.
**Cause:** The page fetched the whole ROM (8 MB) in a single request. Inside
the Muse app, the page runs in a shell where responses travel one message at
a time, and the single whole-file transfer never completed. The old code also
swallowed the failure, so the loading screen hung silently.
**Fix:** Download the cartridge in small slices (256 KB HTTP Range requests),
verify the assembled bytes against the stored size, show live progress, and
put a plain error message with a RETRY button on the stage when a download
fails. Never let a loader fail silently.

## 2. The emulator itself never starts (external CDN)
**Symptom:** Cartridge downloads fine, but the stage stays black — no visuals,
no audio, ever.
**Cause:** The emulator core (EmulatorJS) was loaded from a public CDN
(cdn.emulatorjs.org). The app webview could not reliably reach outside hosts,
so the core never arrived.
**Fix:** Self-host everything. Bundle the complete emulator runtime — loader,
UI, localization, decompression workers, and the core archives — with the page
itself and hand it to the emulator as local files/Blob URLs. A browser
emulator that must phone home will eventually be stranded by something.

## 3. Emulator crashes before any game can boot (controller map)
**Symptom:** Still no boot, even with the core bundled.
**Cause:** Our custom controller map defined only player 1. EmulatorJS's
constructor expects a full four-player `EJS_defaultControls` map with its own
key names, and crashed in `setupKeys` before starting. Two smaller traps rode
along: the 7z decompression worker file was missing (core archives never
unpacked), and a localization lookup used the wrong key form.
**Fix:** Mirror the built-in four-player control structure exactly, with
EmulatorJS's own key names; bundle every worker the loader asks for; and let
the stage forward the emulator's real error messages somewhere you can read
them — every one of these was found from the emulator's own error stack, not
by guessing.

## 4. In-game saves don't survive
**Symptom:** Saving inside the game works, but the save is gone after a
reload.
**Cause:** The app webview's origin storage is opaque and unreliable for the
emulator's save data.
**Fix:** Don't rely on in-game saves. Use **save states** instead — the
emulator serializes the whole machine (CPU, RAM, video, audio) via
`gameManager.getState()` and restores it instantly with
`gameManager.loadState()`. Store the state files somewhere durable: on the
server in the hosted edition, in IndexedDB in the standalone edition. Save
states are also simply better for watching/testing: they work anywhere, at
any moment, with no save point required.

## 5. The page itself hangs on the app's loading spinner
**Symptom:** Opening the workshop shows a black screen and a spinner that
never finishes. Desktop browsers load the same page fine.
**Cause:** The self-hosted emulator had been base64-inlined into the page's
single JavaScript bundle — one document of about 7 MB. The app delivers the
page as one document; a delivery that size never completes on the phone.
**Fix:** Ship the emulator payloads as separate asset files beside the page,
not inside it. Keep the page document small so it renders immediately, and
fetch the emulator files in slices only when a game goes on stage.

## 6. It runs, but it's very laggy on the phone
**Symptom:** Games boot and play, but with heavy stutter on a phone.
**Likely causes:** An in-app webview is a tighter space than a full browser
(fewer resources, stricter throttling), and full-screen filtered rendering of
a small native-resolution game screen is expensive.
**Fixes that help:** Render at the game's native resolution and let CSS do
the scaling; keep screen effects (scanlines, shaders) light or off on small
screens; prefer the emulator's legacy/lighter core variant on mobile. And
the simplest one: run the standalone edition in the phone's real browser
(Safari/Chrome) instead of inside an app — same page, noticeably more room
to breathe.

## 7. Big ROMs won't go on the shelf through chat
**Symptom:** A 16 MB GBA game (e.g. Fire Emblem, Golden Sun) fails to save,
while an 8 MB one succeeds.
**Cause:** Passing files through the assistant's artifact actions caps out
around 12 MB per request.
**Fix:** Load large ROMs through the page's own loader (it stores the file
directly), or implement chunked upload. The 8 MB Mega Man Zero went in fine;
the two 16 MB games needed the page route.

## 8. No sound until you tap
**Symptom:** The game runs silently at first.
**Cause:** Browser autoplay policy — audio contexts can't start until the
user interacts with the page. This is the browser protecting you, not a bug.
**Fix:** Tap the stage once. Any emulator page should say so on its stage
instead of letting people think the sound is broken.

---

*Kept with the project so the fixes travel with the code. If you hit a
problem that isn't in this log, the pattern that solved all of these was the
same: make the failure visible (real error text, on the stage, with a retry),
then read what it actually says before changing anything.*
