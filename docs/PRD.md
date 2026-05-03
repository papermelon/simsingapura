# SimSingapura PRD

## Product

SimSingapura is a persistent, multiplayer, AI-powered social policy simulation. Users act as civic ministers in a Singapore-inspired shared city, propose policies or social interventions, vote on them, and watch Towns and persistent agents change over time.

The demo should feel like a compact civic tycoon game: a living city, shared consequences, visible Town pressure, autonomous agent reactions, and a live civic event feed.

## Demo Goals

1. Persistence: refreshing the page preserves Towns, agents, policies, events, and metrics.
2. Realtime updates: live feed and policy state update without manual refresh where Supabase Realtime is configured.
3. Agent simulation: 48 persistent agents evolve through memories, trust, stress, happiness, relationships, and Town pressure fields.
4. Visible consequences: Town tiles change state, metrics move, and live events explain policy ripple effects.
5. Evaluation: each applied policy receives a concise GPT-style evaluation with structured scores and fallback heuristics.
6. Reliability: the 3-minute hackathon demo works without OpenAI, image generation, OneMap, or data.gov.sg.

## Non-Goals

- Do not build a generic analytics dashboard.
- Do not claim official forecasts or real policy predictions.
- Do not regenerate agents on page load.
- Do not call OpenAI for every background tick.
- Do not expose `SUPABASE_SERVICE_ROLE_KEY` to the browser.
- Do not block policy simulation on image generation.

## Towns

The product uses "Town" in the UI. The 12 seeded Towns are:

1. Tampines
2. Bedok
3. Pasir Ris
4. Woodlands
5. Yishun
6. Punggol
7. Sengkang
8. Jurong
9. Clementi
10. Toa Payoh
11. Queenstown
12. Bukit Merah / Tiong Bahru

Each Town stores zone, description, population weight, metrics, pressure fields, profile tags, visual state, and latest event.

Town pressure fields:

- costPressure
- housingPressure
- childcareDemand
- eldercareDemand
- jobInsecurity
- socialTrustPressure
- policyAwareness
- serviceAccess
- inequalityPressure
- productivityPressure

Visual states:

- stable
- optimistic
- stressed
- crisis
- unequal
- recovering

## Agents

Seed 48 persistent synthetic agents, 4 per Town. Each agent represents a cluster of residents via `influenceFactor`.

Agents include:

- demographics and work/household archetype
- income and savings
- stress, happiness, trust
- attention budget and spotlight score
- beliefs about tax, welfare, work, housing, and technology
- 2-3 relationship links
- bounded memory strings

Agent memories and beliefs evolve after policies and background ticks. Relationship propagation is one hop only.

## Policy Flow

Users can submit custom text, preset policies, or preset interventions:

- Universal Basic Income
- 4-day work week
- Housing subsidy shift
- AI job-matching programme
- community mental health outreach
- childcare and family support boost
- eldercare volunteer operations
- youth mentorship programme
- social worker case triage AI
- volunteer operations surge

Target scope can be global, one Town, or multiple Towns.

Submitted policies enter a 30-second voting window. Pass logic:

- with no votes, pass by default
- otherwise pass if `vetoes < supports + 1`
- finalization is idempotent and must not apply twice

## Simulation Engine

On approval:

1. Translate policy to a structured effect vector using OpenAI if available, otherwise rule-based fallback.
2. Apply bounded metric changes to world and affected Towns.
3. Apply lightweight deterministic updates to all 48 agents.
4. Select 10-18 relevant agents for richer reactions; use fallback templates if OpenAI fails.
5. Propagate one-hop relationship influence to connected agents.
6. Generate concise live events for individual reactions, group trends, system updates, civic friction, and second-order effects.
7. Create a policy evaluation and flipbook prompt placeholders.

Background ticks run every 8-15 seconds in demo mode through `/api/tick`, guarded by `world_state.last_tick_at`. Ticks do not call OpenAI by default.

## OpenAI Usage

OpenAI is optional for the local demo and must have structured JSON outputs when used:

- `PolicyEffectVector`
- agent reaction batch
- policy evaluation
- flipbook plan

Fallbacks:

- rule-based policy effects
- deterministic background ticks
- heuristic evaluator
- prompt-only flipbook cards

Environment variables:

- `OPENAI_API_KEY`
- `OPENAI_MODEL`
- `OPENAI_EVAL_MODEL`
- `OPENAI_IMAGE_MODEL`

## Database

Minimum tables:

- `world_state`
- `towns`
- `agents`
- `policies`
- `events`
- `policy_votes`
- `policy_evaluations`
- `flipbook_frames`

The browser uses the Supabase anon key for reads and realtime. Server API routes use the service role key for privileged writes.

## API

Required routes:

- `POST /api/seed`
- `GET /api/state`
- `POST /api/policies`
- `POST /api/policies/[id]/vote`
- `POST /api/policies/[id]/finalize`
- `POST /api/simulate`
- `POST /api/tick`
- `POST /api/evaluate`
- `POST /api/flipbook`

## UI

Single game-like screen:

- left panel: policy creation, presets, target scope and Town selector
- center: 12 Town tile city with status badges, mini metrics, active policy badges, latest event snippets
- right panel: realtime civic live feed
- top: world metrics as compact game indicators
- bottom/top strip: pending policy countdown and vote controls
- evaluation panel: latest applied policy scores
- flipbook: three placeholder or generated frames

The interface should use compact floating panels, status icons, color-coded Town states, and a tile-based city layout.

## Demo Script

1. Open SimSingapura.
2. Show 12 Towns and live feed.
3. Submit Universal Basic Income targeting Punggol and Tampines.
4. Show countdown and support/veto.
5. Let it pass.
6. Show global and targeted Town metrics change.
7. Show agent reactions and civic friction events.
8. Show policy evaluation.
9. Submit 4-day work week targeting Jurong.
10. Refresh page and show the world remembers.

Demo line: "Most simulations reset when you leave. SimSingapura remembers."

## Responsible Data Note

This prototype uses simplified Town profiles inspired by Singapore planning areas and public administrative indicators. Values are illustrative for hackathon simulation, not real forecasts.
