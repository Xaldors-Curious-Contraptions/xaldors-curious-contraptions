# Crumbwell's Campaign — web version

One self-contained folder: `index.html` plus the `assets/` art folder.
No build step, no dependencies, no server. Drop this folder into a
GitHub Pages site and it just works.

A tiny turn-based cookie RPG. Lead Sir Crumbwell, Princess Parfait,
Wizard Waffle, and Miso through a gingerbread village — Wafer Castle,
Brûlée Bakery, the Crumb & Coin shop, Nougat Inn, Fountain of Milk,
Jelly Lake, Choco Mine — in formation battles with true telegraphs,
speed-ordered turns, Perfect Guards, and weakness chains. Includes
idle away quests, hands-off Buttons-Passive dice battles, a Banana
Bounce bonus run, and a no-stakes Fighters' Training Grounds.

Progress saves itself as you play, in your browser's local storage
(this static edition keeps its save on your device instead of on a
server, so each browser/device has its own kingdom).

## Known issues (carried over from the pass-2 build)

These five were found by the pass-2 chaos runs and are slated for a
future rebuild — they are listed here so nobody is surprised:

1. **Party roster glitches under frantic tapping** — very rapid
   bench/add taps could, rarely, duplicate a hero or push the party
   outside its 2–4 size.
2. **Resetting mid-battle** — starting a new kingdom while a battle
   is still open lets that battle finish into the fresh save.
3. **Passive reveal stall** — hammering "Watch the dice roll" keeps
   restarting the reveal; it finishes the moment the tapping stops.
4. **Treasure double-claim** — under heavy batched input a crumb
   cache could be credited twice.
5. **One unreproduced battle freeze** — seen once in 15 chaos runs,
   never reproduced; reloading cleared it.

Part of Xaldor's Curious Contraptions — free to try;
tips help keep the contraptions coming and are always appreciated.
Ko-fi: https://ko-fi.com/xsaltbath/shop
itch.io: https://modernized-mages.itch.io
