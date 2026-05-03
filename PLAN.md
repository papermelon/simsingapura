# PLAN.md

## Goal

Refactor SimSingapura from a form-first dashboard into a browser-game style civic simulation, using the provided reference image as the visual target:

- full-screen Singapore-inspired city map as the dominant surface
- top HUD with city identity, metrics, clock, and reset control
- right-side live event feed
- bottom game navigation/action bar
- floating policy controls instead of a long static form
- mini-map and selected Town inspector
- visible Town labels and status markers on the map

## Current Issue

The app works functionally, but the first pass reads as a stacked dashboard/form. The reference image implies a SimCity/RollerCoaster Tycoon-style management game where the city is the first visual signal and controls orbit it.

Also, the `Seed` button is unclear. It should be labeled as a reset/demo-world control.

## Implementation Steps

1. Keep existing simulation, API, persistence, policies, votes, ticks, and eval behavior intact. Status: done.
2. Refactor `SimSingapuraGame.tsx` layout into:
   - `TopWorldBar`
   - `CityCanvas`
   - floating `PolicyConsole`
   - floating selected Town inspector
   - `RightLiveFeed`
   - bottom navigation/action bar
   - mini-map
   Status: done.
3. Rework `globals.css` so desktop looks like a browser game:
   - central map fills the viewport
   - panels are dark translucent HUD surfaces
   - Town tiles become map pins/isometric districts
   - live feed mirrors the reference image
   Status: done.
4. Keep mobile fallback usable with stacked panels. Status: done.
5. Add logs:
   - `.logs/work-log.md`
   - `.logs/merge-risks.md`
   - `.logs/openai-docs.md`
   - `.logs/imagegen.md`
   - `.logs/browser-test.md`
   Status: done.
6. Verify:
   - `npm run typecheck`
   - `npm run build`
   - in-app browser at localhost
   - submit/vote/finalize policy still works
   - reset control is understandable
   Status: done.

## Tooling Notes

- `$openai-docs`: used to confirm GPT-5.5 guidance around outcome-first prompts, structured outputs, and hosted/image tools.
- `$imagegen`: used for asset direction and prompt planning. For this pass, the city map is code-native CSS/HTML so simulation remains responsive and demo-safe; image generation remains optional and non-blocking.
- `$playwright-interactive`: implemented through the in-app browser Browser Use/Playwright workflow available in this environment.

## Constraints

- Do not change backend/schema unless required.
- Do not expose service role keys.
- Do not block the demo on generated images.
- Keep the diff reviewable.
- No git worktree is available because this directory is not a Git repository; log that as a merge risk.
