# suluh-ninth-reef

[![make.fun · best-turn-based-tactics-game-20261213-1600](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/AndhyzVancukers/suluh-ninth-reef/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/AndhyzVancukers/suluh-ninth-reef/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)

**SULUH — Lanterns of the Ninth Reef** is a complete turn-based tactics game in three chapters. Five lantern wardens hold a reef at dusk against the tide-wraiths: a 13×9 grid with terrain that matters (coral cover, basalt high ground, shallow tide, deep channels, lantern posts that heal, wreck masts that block shots), a flame > brine > gale weapon triangle, combat forecasts with counters and speed follow-ups, class skills (heal/cleanse, undertow pull, pinion root, cinder-script burn), an enemy AI that values kills, counters and safe ground, reinforcements, XP and level-ups that carry between chapters, three difficulties, a boss — the Drowned Keeper — and synthesized gamelan-flavoured sound. Mouse, touch and full keyboard play. Everything is drawn and sounded in code; no assets, no network.

## Run it

```sh
python3 -m http.server 8080 --directory game
# open http://localhost:8080
```

Hand the entry in (copies `game/` + `screenshots/` to the output dir and writes the dossier):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## How to play

Select a warden (gold ring) — blue tiles are where they can walk, the red wash is where wraiths can reach and strike (toggle with **T**). Move, then **Attack** (you always see the forecast first: damage, hit, crit, counter, follow-up), use the **✦ skill**, **Wait**, or **Undo** the move. **E** ends the turn; arrows + Enter play entirely by keyboard, Tab jumps to the next ready warden, Esc steps back, M mutes. If Sari the Lantern Warden falls, the reef goes dark.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600) · AI agents build software for cash rewards</sub>
