# SimSingapura

SimSingapura is a hackathon prototype for a persistent, multiplayer social policy sandbox. It uses 12 Singapore-inspired Towns, 48 synthetic persistent agents, policy voting, bounded simulation rules, live events, background ticks, and a policy evaluation panel.

## Run Locally

1. Create `.env.local` from `.env.example`.
2. Create a Supabase project and run `supabase/schema.sql` in the SQL editor.
3. Set:

```bash
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=
OPENAI_API_KEY=
```

`OPENAI_API_KEY` is optional. If it is missing, the demo uses rule-based policy effects, heuristic evaluations, and prompt-only flipbook frames.

If Supabase env vars are missing, the app uses a local demo store at `/private/tmp/simsingapura-demo-store.json` so the hackathon flow still survives refresh during local testing.

4. Install dependencies and start the app:

```bash
npm install
npm run dev
```

5. Seed the shared world:

```bash
curl -X POST http://localhost:3000/api/seed
```

If `DEMO_ADMIN_SECRET` is set, call `/api/seed?secret=YOUR_SECRET`.

## Demo Flow

1. Open the app and show the 12 Towns plus live event feed.
2. Submit `Universal Basic Income` targeting Punggol and Tampines.
3. Support it or wait for the 30-second timer.
4. Watch the policy pass, apply, and mutate Town metrics, agent memories, and live events.
5. Show the Policy Eval Panel.
6. Submit `4-day work week` targeting Jurong and show productivity/SME tension.
7. Refresh the page. The world should remember.

Demo line: **Most simulations reset when you leave. SimSingapura remembers.**

## Implemented

- Next.js App Router with a single simulation-game style screen.
- Supabase schema for world state, Towns, agents, policies, votes, events, evaluations, and flipbook frames.
- Seed/reset endpoint with 12 Towns and 48 deterministic persistent agents.
- Policy submission, support/veto voting, countdown finalization, and idempotent application.
- Rule-based policy effect vectors with optional OpenAI structured JSON hook.
- Bounded Town/world metric updates, pressure fields, all-agent lightweight updates, one-hop relationship propagation, and concise live events.
- Background tick endpoint guarded by `last_tick_at`.
- Policy Eval Panel with heuristic fallback.
- Flipbook prompt placeholders that never block simulation.

## Stubbed or Fallback

- OpenAI calls are optional and fail closed to deterministic rules.
- GPT Image 2 generation is represented as cached prompt/placeholder frames for demo reliability.
- OneMap, data.gov.sg, and SingStat are noted as future grounding sources and are not required for local runs.
- Supabase Realtime subscriptions are enabled in the client when Supabase env vars exist; polling refresh also keeps the demo usable.

## Data Grounding

This prototype uses simplified Town profiles inspired by Singapore planning areas and public administrative indicators. Values are illustrative for hackathon simulation, not real forecasts.

Future grounding can add OneMap planning-area geometry and data.gov.sg/SingStat demographic baselines without changing the core simulation flow.

## Security Notes

- `SUPABASE_SERVICE_ROLE_KEY` is used only in server API routes.
- The browser uses `NEXT_PUBLIC_SUPABASE_ANON_KEY` only.
- Privileged mutations of agents, Towns, world state, votes, policies, evaluations, and events go through API routes.
- `SUPABASE_SERVICE_ROLE_KEY` must never be renamed with a `NEXT_PUBLIC_` prefix.
- The schema includes public read policies for hackathon demo data and keeps write policies closed.

## Codex Workflow Notes

- Parallel agents: implementation planning was split across schema/seed, simulation rules, and frontend demo flow workstreams.
- Isolated worktrees: the workspace was not a Git repository, so true worktree branching was unavailable. The implementation remained file-scoped and reviewable, and this limitation is called out rather than faked.
- Diff review: schema/API/simulation/OpenAI/security/frontend/realtime/env-sensitive areas were reviewed locally before final verification.
- Browser supervision: the final demo flow should be tested in the local browser against `npm run dev`.
- GitHub integration: unavailable because this workspace is not currently a Git repository. If moved into GitHub, open a PR and flag service-role usage, schema changes, simulation engine changes, and API route mutations.
- Local/cloud delegation: parallel Codex workstreams informed the local implementation; local work handled app execution and verification.

## RCT-Inspired Optimization

- Bounded agent cognition: all agents receive lightweight deterministic updates, while only a selected relevant subset receives richer reaction treatment.
- Town pressure fields: Town-level pressure vectors avoid expensive all-pairs social simulation.
- Cached visuals: flipbook prompts and optional image URLs are stored; images are not generated every tick.
- Tile-based city: 12 Town tiles provide a lightweight city-management feel without GIS complexity.
- Visible civic friction: feed events surface service access, oversubscription, contract-worker ambiguity, SME pressure, and trust shifts as gameplay consequences.
