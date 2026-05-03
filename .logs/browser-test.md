# Browser Test Log

## 2026-05-03

- Loaded `http://localhost:3001/` in the in-app browser using the Browser Use / Playwright workflow.
- Verified the app renders as a game shell: top HUD, central Town simulation map, floating policy console, Town overview mini-map, bottom action bar, and right live event feed.
- Verified the seed control is now labeled `Reset World`.
- Submitted a `Universal Basic Income` proposal and observed it enter the vote window.
- Submitted a `4-day work week` proposal, switched scope to `Town`, targeted `Jurong`, and clicked `Support`.
- Observed the vote count update from `0` to `1`.
- Observed the policy finalize and return the strip to `City ticking between policies`.
- Confirmed the Policy Eval panel produced a Jurong-specific 4-day-work-week verdict.
- Refreshed the page and confirmed the applied policy, live feed, Town overview, and reset control persisted after reload.

Notes:

- The in-app browser viewport in this run was narrow, so the responsive stacked layout was also exercised.
- `npm run build` passes after stopping the concurrent dev server. Running `next build` while `next dev` was active caused temporary `.next` page-data errors, which cleared with a clean build.
- Final verification order: clean `npm run build`, then `npm run typecheck` sequentially. Running typecheck at the exact same time as build can race while `.next/types` is regenerated.
