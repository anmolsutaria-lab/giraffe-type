# giraffetype

A personal fork of [Monkeytype](https://github.com/monkeytypegame/monkeytype) (GPL-3.0) with extra game modes and a green theme.

## Game modes

Each mode is a funbox. Turn it on from the funbox menu in settings, or open the command line with `esc` and type "funbox".

### 1. boss_fight

- Correct keys hit the boss. Damage scales with your live wpm and your combo multiplier (1x, 1.5x at 15, 2x at 30, 3x at 50).
- Every 25th key in a row is a crit (5x damage).
- Typos reset your combo and the boss hits you back (harder each level).
- Killing a boss heals you 15 hp and spawns a tougher one.
- 0 hp means the test fails.
- The result chart shows how many bosses you killed and your max combo.

Code: `frontend/src/ts/test/engine/funbox/boss-fight.ts` (logic), `frontend/src/ts/components/pages/test/BossFight.tsx` (HUD).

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
3. Add the env var `RECAPTCHA_SITE_KEY`. Google's public test key works: `6LeIxAcTAAAAAJcZVRqyHh71UMIEGNQ_MXjiZKhI`.
4. Deploy.
