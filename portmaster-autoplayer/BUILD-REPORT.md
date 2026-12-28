# Random Play — PortMaster build report (2026-12-28)

The PortMaster random-play autoplayer, built per the user's APD allow.
Package: `randomplay/` (repo layout) + `randomplay.zip` (release zip
built by PortMaster's own `build_release.py`). Source: `src/`.

## Flaws and unproven things — first, per house rules

1. **Never run on a real device.** No handheld was available. The
   aarch64 binaries were executed under qemu-user (user-mode CPU
   emulation) with dummy SDL drivers — that proves the code runs and
   renders on the right architecture, not that it performs, displays,
   or hears correctly on a handheld. Frame pacing on device leans on
   SDL audio queue depth; if a CFW's audio path behaves differently,
   pacing could run fast or stutter. **First device tester should
   check, in order:** (a) it boots from the Ports menu at all;
   (b) the picture fills the screen correctly at 640×480 and on a
   480×320 / 720×720 panel if available; (c) sound plays at the
   right speed (this also proves pacing); (d) a real controller
   takes over the instant a button is pressed, and SELECT+START
   quits through gptokeyb as well as the in-app combo; (e) the
   status-bar text is legible at device size.
2. **Firmware SDL2 is assumed, not bundled.** The frontend links
   against the CFW's `libSDL2-2.0.so.0` (built here against SDL
   2.30.0 headers). Every target CFW ships SDL2, and the calls used
   are old, stable API — but a specific CFW's SDL2 build is untested.
   If a device fails to start, this is the first suspect; the fix
   would be bundling the aarch64 SDL2 built during this session into
   `randomplay/libs.aarch64/` (the launch script already adds that
   folder to `LD_LIBRARY_PATH` when present).
3. **The screenshot is a homebrew test ROM, not a real game.** We
   ship and bundle no games, so the 640×480 `screenshot.png` is a
   real capture of the actual UI (status bar included) running a
   32 KB test ROM written for this build. It honestly shows the
   port's main function, but before any PortMaster PR it should be
   replaced with a capture of a real game running on a device.
4. **GB/GBC only.** The picker scans `.gb`/`.gbc` and the bundled
   core is Gambatte. The workshop also drove GBA; a GBA core
   (e.g. mGBA) is a config swap away in principle (`core=` in
   `randomplay.cfg`), but the driver's shoulder-button steps and
   the ROM scan extensions are GB-shaped, and none of that was
   tested. Not in scope for this pass.
5. **The CGB test artifact.** The homebrew test ROM renders washed
   out in GBC mode because it never sets CGB palettes (real GBC
   games set them at boot). Test-harness artifact, not a frontend
   bug — DMG rendering is verified pixel-exact, and the frontend
   passes frames through untouched either way.
6. **Takeover granularity.** Any physical press — including an
   analog stick nudge past the deadzone — hands over control, by
   design ("touch it and it's yours"). Combo presses (SELECT+R1
   etc.) are stripped of SELECT before reaching the driver so
   using a combo doesn't look like gameplay input, but a bare
   SELECT press alone does nothing in most games and still counts
   as "watching" — SELECT is excluded from the takeover mask
   entirely, which means SELECT alone never takes over. Documented
   in the README controls table only implicitly; first tester
   should confirm this feels right.
7. **gptokeyb runs without a mapping file** (the frontend reads the
   SDL controller directly), purely for the standard kill combo.
   That matches PortMaster practice for SDL-native ports, but the
   exact gptokeyb behaviour varies by CFW version and is untested.
8. **Known compiler warnings:** a handful of `-Wformat-truncation`
   warnings on fixed-size path buffers in `autoplayer.c`. Paths are
   bounded and NUL-terminated; cosmetic, not suppressed.

## What was built

- **Frontend** (`src/autoplayer.c`, ~750 lines of C): a minimal
  libretro host — dlopens the core, implements the environment /
  video / audio / input callbacks, SDL2 window with integer-scaled
  picture and a status bar (game name + driver step, or
  "YOU ARE PLAYING"), battery-save (`.srm`) persistence per game,
  config file, and the takeover/skip/hand-back/quit combos.
- **Driver** (`src/driver.c`): the Autoplay Workshop's two scripted
  programs — *Advance dialogue* (9 steps) and *Wander / explore*
  (11 steps) — ported step for step with identical hold/wait
  timings and labels, plus the workshop's loop pause. On top:
  instant takeover on any real input, idle-resume after a
  configurable 20 s (or never), explicit hand-back. The workshop's
  optional fly-brain novelty driver was deliberately **not**
  ported — scope discipline; the two real programs are the
  workshop's driver.
- **Picker** (`src/picker.c`): recursive scan (3 levels) of the
  port's `roms/` folder plus any `rom_dirs` from config,
  xorshift-seeded random pick at launch and on SELECT+R1.
- **Core**: Gambatte (gambatte-libretro, current master) compiled
  from source twice — x86-64 for host testing and aarch64 with
  `aarch64-linux-gnu-gcc` for the package. GPLv2 license included.
- **Package** per current PortMaster format: `port.json`
  (arch `aarch64`, `rtr: false` — it needs the user's own games),
  `Random Play.sh` (control.txt sourcing, `get_controls`,
  gptokeyb, `pm_platform_helper`/`pm_finish`, log tee),
  `README.md`, `gameinfo.xml`, 640×480 `screenshot.png`, cover,
  `licenses/` (Gambatte GPLv2, SDL2 zlib, our MIT), default
  `conf/randomplay.cfg`, and an empty `roms/` with a
  "put your games here" note. No ROMs anywhere in the package.

## What was verified, and how

- **Driver/picker unit tests: 22/22 pass** (`src/driver_test.c`,
  run via `make test`) — step order and hold/wait timing for both
  programs, loop pause and restart, takeover on press, no
  injection while the human plays, idle-resume at 20 s, no
  auto-resume when configured 0, explicit hand-back, recursive
  scan filtering, random spread, missing-directory handling.
- **Host end-to-end run**: x86-64 frontend + x86-64 Gambatte +
  homebrew test ROM, headless SDL — core loads, 900 frames run,
  dumped frame is pixel-exact against the test ROM's expected
  pattern (17,920 dark + 5,120 light pixels at 160×144).
- **aarch64 end-to-end run**: the exact packaged aarch64 frontend
  and aarch64 Gambatte core under qemu-user — same boot, same
  pixel-exact frame, clean exit. (CPU emulation only; see flaw 1.)
- **Launch script dry-run**: the unmodified `Random Play.sh` run
  against a stub `control.txt` in a ports-folder layout — sources
  controls, creates dirs, starts gptokeyb, launches the frontend,
  game boots, `pm_finish` runs, `log.txt` captures the session.
  `shellcheck` is clean (two disables, both for variables and
  idioms that come from PortMaster's own `control.txt`/template).
- **Official PortMaster checker**: `tools/build_release.py
  --do-check` from the PortMaster-New repo — first run flagged one
  warning (genre `utility` isn't in PortMaster's list; changed to
  `other`), second run passes with no warnings and `Broken: 0`.
  `randomplay.zip` in this folder is the checker's own
  `--quick-build` output from the final files.

## The honest line

Everything that can be proven without hardware is proven: package
format (by PortMaster's own tooling), script correctness
(shellcheck + stub dry-run), driver logic (unit tests), and the
shipping aarch64 binaries executing a full boot-and-play session
under CPU emulation. What cannot be proven here is everything
with a screen, a speaker, a battery, or a D-pad: real-device
display, audio pacing, controller feel, and CFW-by-CFW quirks
(ArkOS vs ROCKNIX vs Knulli vs muOS). That is the first device
tester's list, in flaw 1.

**No PR was submitted.** PortMaster submission is a separate
decision for the user, and the screenshot should be re-captured
from a real game on a real device before it happens.
