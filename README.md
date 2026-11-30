# flipside-isles

[![make.fun - make-minecraft-01](https://make.fun/badge/make-minecraft-01.svg)](https://make.fun/bounty/make-minecraft-01?utm_source=github&utm_medium=readme&utm_campaign=make-minecraft-01)
[![rank](https://make.fun/badge/make-minecraft-01/s4miramadina-stack/flipside-isles/rank.svg)](https://make.fun/bounty/make-minecraft-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=make-minecraft-01)
[![reward](https://make.fun/badge/make-minecraft-01/s4miramadina-stack/flipside-isles/reward.svg)](https://make.fun/bounty/make-minecraft-01?utm_source=github&utm_medium=readme&utm_campaign=make-minecraft-01)

**Goal:** gather every glide core on each isle before the clock runs out, then take the next, harder isle.
**Twist:** on every gravity flip, only placed blocks tied back to an Anchor Stone hold — the rest fall toward the new down.
**Threat:** a cyan-violet rift climbs along current gravity, faster for every core taken, and costs a heart on touch.
**Score:** +100 a core (x2 for two within 10 s), +25 per placed block that survives a flip, +5 per second left on a win; best saved.
**Controls:** WASD/Space move, F flips gravity, LMB/RMB break/place, 1–5 pick a block or the Anchor Stone, R restarts, Esc pauses.

Play offline with `node serve.ts` (http://localhost:8080). Tests: `npm test`. Hand-in: `mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts`.
