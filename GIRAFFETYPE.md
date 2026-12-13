# giraffetype

A personal fork of [Monkeytype](https://github.com/monkeytypegame/monkeytype) (GPL-3.0) with extra game modes and a green theme.

## Game modes

Open the **gamemodes** tab (gamepad icon in the header) and hit play. Each mode runs on a funbox under the hood, hidden from the normal funbox menus. Runs are endless: they end when you die, and Tab restarts with fresh words.

### boss fight

Correct keys hit the boss, typos hit you. Combos, fever, blocks and perfect counters, power words, relics, bounties, minion waves, overdrive, 14 mutators, 9 bosses, enrage and heat. Full rules are on the gamemodes page.

Code: `frontend/src/ts/test/engine/funbox/boss-fight.ts` (logic), `frontend/src/ts/components/pages/test/BossFight.tsx` (HUD), `frontend/static/funbox/boss_fight.css`.

### landmines

Words ahead get armed. A typo on a mine word blows it up and costs a life (3 to start). Type mine words clean to defuse them for points. 6 mine types, 5 pickups, a radar, 9 zones that change the rules every 25 words, 8 hazards, shrapnel and heat. Full rules are on the gamemodes page.

Code: `frontend/src/ts/test/engine/funbox/landmines.ts` (logic), `frontend/src/ts/components/pages/test/Landmines.tsx` (HUD), `frontend/src/ts/components/pages/test/landmines/minefield.ts` (word marking), `frontend/static/funbox/landmines.css`.

Both modes share the effects in `frontend/src/ts/components/pages/test/boss-fight/` (particles, backgrounds, vibes, sound and music).

## Theme

The default theme is `giraffe`: dark green-black background with a muted sage accent. You can find it in the theme picker too.

## Run it locally (frontend only)

1. Install Node 24 and pnpm.
2. Run `pnpm i`.
3. Copy `frontend/src/ts/constants/firebase-config-example.ts` to `firebase-config.ts` in the same folder. You can leave it blank.
4. Run `pnpm dev-fe` and open http://localhost:3000.

The "auth provider failed" and "backend not running" warnings are expected, since this setup skips the backend.

## Deploy on Vercel

`vercel.json` deploys the frontend only (no backend, so no accounts or leaderboards).

1. Import the repo on Vercel.
2. In the project settings, set Node.js to 24.x.
3. Deploy. No env vars needed.
