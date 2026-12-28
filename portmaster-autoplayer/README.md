# Random Play — PortMaster Autoplayer

> ## ⚠️ WORK IN PROGRESS — NOT TESTED ON REAL HARDWARE ⚠️
>
> **This is a work in progress. It has NEVER been run on a real handheld device.**
> Everything verified below was verified headlessly, on a host computer, and under
> CPU emulation (qemu-user). Display, audio pacing, and controller feel on real
> hardware are **unproven**. Use at your own risk, expect rough edges, and please
> report what you find on a real device.
>
> **No PortMaster PR has been submitted.** This GitHub copy is a public
> work-in-progress snapshot, not a PortMaster release.

A PortMaster port that launches, picks a game at random from **your own**
Game Boy / Game Boy Color games, and starts playing it by itself — an
autoplayer you can watch. Touch the controls at any moment and you take
over instantly, playing from exactly where the autoplayer is, with no
reset. Leave it alone for 20 seconds (configurable) and the driver takes
back over.

The port ships the engine only. **No ROMs are included, ever** — you
supply your own `.gb` / `.gbc` files.

Download: `randomplay.zip` in this folder (552 KB, built by PortMaster's
own `build_release.py`). Full detail: `BUILD-REPORT.md` in this folder.

---

## What works (verified)

Verified headlessly in the build environment on 2026-12-28 — see
`BUILD-REPORT.md` for exactly how each item was checked:

- **Driver / picker unit tests: 22/22 pass** — step order and hold/wait
  timing for both driver programs (Advance dialogue, Wander), loop pause
  and restart, takeover on press, no input injection while the human
  plays, idle-resume at 20 s, no auto-resume when configured off,
  explicit hand-back, recursive ROM scan filtering, random spread,
  missing-directory handling.
- **Host end-to-end run, pixel-exact** — the x86-64 frontend + Gambatte
  core + a homebrew test ROM ran 900 frames headlessly; the dumped frame
  is pixel-exact against the test ROM's expected pattern.
- **Packaged aarch64 binaries boot-and-play under qemu-user,
  pixel-exact** — the exact binaries inside `randomplay.zip` ran a full
  boot-and-play session under CPU emulation, produced the same
  pixel-exact frame, and exited cleanly.
- **Launch script: shellcheck clean + dry-run exercised** — the
  unmodified `Random Play.sh` was run against a stub PortMaster
  `control.txt` in a real ports-folder layout: controls sourced,
  directories created, gptokeyb started, frontend launched, game booted,
  `pm_finish` ran, session captured in `log.txt`.
- **PortMaster official checker passes, zero warnings** —
  `build_release.py --do-check` from the PortMaster-New repo: passes
  with no warnings and `Broken: 0`.
- **Random pick + takeover + idle hand-back + per-game saves** — random
  pick at launch (and on SELECT+R1 for another random game), instant
  takeover on any real input with no reset, hand-back after 20 s idle
  (configurable, can be disabled), SELECT+START quits, and per-game
  battery saves (`.srm`) persist between sessions.
- **GB / GBC only** — the picker scans `.gb` / `.gbc` and the bundled
  core is Gambatte.

## What does NOT work / is unproven

Stated plainly, from `BUILD-REPORT.md` — do not read the section above
as stronger than this one:

- **Never run on a real device.** No handheld was available for this
  build. qemu-user proves the code runs and renders on the right CPU
  architecture — it does **not** prove display, audio pacing, or
  controller feel on hardware. Frame pacing on device leans on SDL
  audio queue depth; if a firmware's audio path behaves differently,
  pacing could run fast or stutter.
- **Depends on the firmware's SDL2.** The frontend links the CFW's
  `libSDL2-2.0.so.0` rather than bundling one. Every target CFW ships
  SDL2 and the calls used are old, stable API, but a specific CFW's
  SDL2 build is untested. If a device fails to start, this is the first
  suspect; the launch script already supports a bundled
  `randomplay/libs.aarch64/` fallback folder on `LD_LIBRARY_PATH`.
- **Screenshot captured from a homebrew test ROM.** The package's
  640×480 `screenshot.png` is a real capture of the actual UI running a
  32 KB test ROM written for this build — not a real game, and not
  captured on a device. It should be re-captured from a real game on a
  real device before any PortMaster submission.
- **GB / GBC only this pass.** No GBA. A GBA core is a config swap in
  principle, but the driver's steps and the ROM scan are GB-shaped and
  none of that was tested.
- **No PortMaster PR submitted.** PortMaster submission is a separate
  decision, and the screenshot re-capture above should happen first.
- **First device tester should check, in order:** (a) it boots from the
  Ports menu at all; (b) the picture fills the screen correctly at
  640×480 (and on 480×320 / 720×720 panels if available); (c) sound
  plays at the right speed (this also proves pacing); (d) a real
  controller takes over the instant a button is pressed, and
  SELECT+START quits; (e) the status-bar text is legible at device size.

## Controls

| Input | Effect |
| --- | --- |
| Any real gameplay input | Take over instantly — play from where the autoplayer is, no reset |
| 20 s with no input | Driver resumes (configurable; can be disabled) |
| SELECT + R1 | Skip to another random game |
| SELECT + X | Hand control back to the driver immediately |
| SELECT + START | Quit |

## Layout in this folder

- `randomplay.zip` — the release package (PortMaster format)
- `BUILD-REPORT.md` — the full build report, flaws first
- `README.md` — this file
