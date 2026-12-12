# EMBERFALL — The Ashen Descent

[![make.fun bounty](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600)
[![rank](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/Zhang-7706/roguelike-entry/rank.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600)
[![reward](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/Zhang-7706/roguelike-entry/reward.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600)

An original roguelike deckbuilder game built for the make.fun
"best roguelike deckbuilder game" bounty: https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600 Pure static files, no build
step, no network: open `game/index.html` in desktop Chrome (or serve
`game/` with any static HTTP server) and play with keyboard and mouse.

## How to play

- Descend a 9-floor branching map of fights, elites, rests, shops and
  events, ending at the Ashen Sovereign.
- Each turn you draw 5 cards and have 3 energy. Click a card to play
  it (click an enemy to target when asked), then End Turn (Space).
- Enemies show their intent — attack, block, buff or debuff, with
  numbers — before they act. Block, vulnerable, weak, strength,
  poison and burn all matter.
- After each fight, draft 1 of 3 cards (or skip). Rest to heal or
  forge an upgrade, spend gold in shops, collect relics and potions.
- Keys: 1–9 play a card, Space ends the turn, M map, D deck, H help.

31 cards, 11 enemy types, 8 relics and seeded runs: every descent
plays differently because of what you draw.

## Layout

- `game/` — the game (`index.html` plus ES modules in `game/src/`,
  split by job: cards, enemies, map, combat, render, audio, main)
- `main.ts` — Node 22 hand-in that copies `game/` and `screenshots/`
  to `/output` and writes `dossier.json` via `vendor/makefun-game.ts`
- `screenshots/` — real renders of the game (cover first)

MIT licensed. All names, art (hand-drawn SVG sprites) and sounds
(WebAudio synthesis) are original.
