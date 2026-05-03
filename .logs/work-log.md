# Work Log

## 2026-05-03

- Clarified that `Seed` means resetting and repopulating the shared demo world.
- Received visual reference: full-screen Singapore city map with top HUD, right live feed, bottom toolbar, mini-map, and map labels.
- Created `PLAN.md`.
- Started UI refactor toward browser-game layout while preserving existing simulation/API behavior.
- Refactored `src/components/SimSingapuraGame.tsx` into a map-first browser-game shell with top HUD, side toolbar, floating policy console, Town inspector, mini-map, bottom action bar, and right live event feed.
- Reworked `src/app/globals.css` so desktop uses the provided reference pattern and narrow viewports fall back to readable stacked Town cards.
- Renamed the visible seed control to `Reset World` and clarified its title text.
- Kept backend, schema, simulation, OpenAI, and Supabase access behavior unchanged.
- Verified `npm run build` after stopping the stale dev server on port 3001; the first build attempt failed because the running dev server was sharing `.next`.
- Re-ran `npm run typecheck` by itself after the clean build; it passed. A concurrent typecheck/build run can race on `.next/types`, so final verification was run sequentially.
- Restarted the app at `http://localhost:3001`.
- Browser-tested policy submission, Town targeting, support vote, finalization, eval update, live feed, and refresh persistence.

## 2026-05-03 Persona MVP Simplification

- Streamlined the active UI away from Town targeting and voting into a persona-first MVP.
- Removed the visible Town map, Town selector, vote countdown, support/veto controls, Town inspector, bottom toolbar, and flipbook from the active screen.
- Reframed the first screen around four world metrics, one Policy Lab panel, persistent persona reaction cards, a compact Policy Eval panel, and a short Outcomes feed.
- Removed the old Town/voting React components from `src/components/SimSingapuraGame.tsx` so they cannot accidentally reappear.
- Changed policy runs from a 30-second voting flow to one-click global simulation for the MVP.
- Added a fast deterministic finalization option for the browser demo so OpenAI calls do not block the core policy test flow.
- Kept Supabase-backed persistence and the full API surface in place for later expansion.
- Reduced client update noise by replacing Supabase realtime subscriptions with light polling and slower deterministic background ticks in the MVP UI.
- Verified `npm run typecheck` and a clean `npm run build`.
