"use client";

import {
  BadgeDollarSign,
  BrainCircuit,
  Check,
  Clock3,
  Filter,
  HeartPulse,
  Home,
  Hourglass,
  Landmark,
  Play,
  RefreshCcw,
  ShieldCheck,
  Sparkles,
  ThumbsDown,
  ThumbsUp,
  Users,
  Vote,
  Waves
} from "lucide-react";
import type { CSSProperties, Dispatch, ReactNode, SetStateAction } from "react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { getBrowserSupabase } from "@/lib/clientSupabase";
import type {
  AppState,
  Event,
  Policy,
  PolicyCreateInput,
  PolicyEvaluation,
  TargetScope,
  Town,
  VisualState
} from "@/lib/types";

const emptyState: AppState = {
  world: null,
  towns: [],
  agents: [],
  events: [],
  policies: [],
  evaluations: [],
  flipbookFrames: []
};

const presets = [
  {
    title: "Universal Basic Income",
    type: "policy" as const,
    description:
      "Monthly cash support for households, calibrated to reduce emergency cost pressure while monitoring SME wage and price effects."
  },
  {
    title: "4-day work week",
    type: "policy" as const,
    description:
      "A shorter work-week pilot with flexible rosters, wellbeing protections, and explicit contract-worker eligibility rules."
  },
  {
    title: "Housing subsidy shift",
    type: "policy" as const,
    description:
      "Retarget housing support toward young families, rental-flat households, and Towns with high housing pressure."
  }
];

const interventions = [
  {
    title: "AI job-matching programme",
    type: "intervention" as const,
    description:
      "Match workers to openings with retraining recommendations, human review, and shift-work constraints included."
  },
  {
    title: "Community mental health outreach",
    type: "intervention" as const,
    description:
      "Expand neighbourhood mental health outreach with social workers, schools, and grassroots referral channels."
  },
  {
    title: "Childcare and family support boost",
    type: "intervention" as const,
    description:
      "Increase childcare access, family support, and parent-facing service navigation in high-demand Towns."
  },
  {
    title: "Eldercare volunteer operations",
    type: "intervention" as const,
    description:
      "Coordinate volunteers, caregivers, and social workers to improve senior outreach and eldercare access."
  },
  {
    title: "Youth mentorship programme",
    type: "intervention" as const,
    description: "Pair students and young adults with mentors through schools, community clubs, and employers."
  },
  {
    title: "Social worker case triage AI",
    type: "intervention" as const,
    description:
      "Prioritise social-service cases with human override, appeal paths, and fairness monitoring for quiet households."
  },
  {
    title: "Volunteer operations surge",
    type: "intervention" as const,
    description:
      "Rapidly mobilise volunteers for Town blocks with rising service access, eldercare, or social trust pressure."
  }
];

const statusLabel: Record<VisualState, string> = {
  stable: "Stable",
  optimistic: "Optimistic",
  stressed: "Stressed",
  crisis: "Crisis",
  unequal: "Unequal",
  recovering: "Recovering"
};

const townPositions: Record<string, { x: number; y: number; size: "sm" | "md" | "lg" }> = {
  woodlands: { x: 220, y: 130, size: "lg" },
  yishun: { x: 355, y: 145, size: "md" },
  punggol: { x: 610, y: 125, size: "md" },
  "pasir-ris": { x: 735, y: 180, size: "md" },
  tampines: { x: 700, y: 260, size: "lg" },
  sengkang: { x: 560, y: 185, size: "md" },
  "toa-payoh": { x: 500, y: 285, size: "sm" },
  queenstown: { x: 420, y: 345, size: "sm" },
  clementi: { x: 315, y: 335, size: "sm" },
  jurong: { x: 205, y: 330, size: "lg" },
  bedok: { x: 620, y: 340, size: "md" },
  "bukit-merah-tiong-bahru": { x: 500, y: 395, size: "md" }
};

const statusColor: Record<VisualState, string> = {
  stable: "#69c779",
  optimistic: "#42c98f",
  stressed: "#f0ad4e",
  crisis: "#e65f5c",
  unequal: "#b66ee8",
  recovering: "#4ec8c1"
};

function sessionId() {
  const key = "simsingapura-session-id";
  let value = localStorage.getItem(key);
  if (!value) {
    value = crypto.randomUUID();
    localStorage.setItem(key, value);
  }
  return value;
}

async function requestState(url: string, init?: RequestInit): Promise<AppState> {
  const response = await fetch(url, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {})
    }
  });
  const payload = await response.json();
  if (!response.ok) {
    throw new Error(payload.error ?? "Request failed.");
  }
  return payload as AppState;
}

function secondsLeft(policy: Policy, nowMs: number) {
  return Math.min(30, Math.max(0, Math.ceil((Date.parse(policy.expiresAt) - nowMs) / 1000)));
}

function formatMetric(value: number, decimals = 0) {
  return value.toLocaleString("en-SG", {
    maximumFractionDigits: decimals,
    minimumFractionDigits: decimals
  });
}

function metricPercent(value: number, max = 100) {
  return `${Math.max(0, Math.min(100, (value / max) * 100))}%`;
}

function latestEvaluationForPolicy(policy: Policy | undefined, evaluations: PolicyEvaluation[]) {
  if (!policy) return evaluations[0];
  return evaluations.find((evaluation) => evaluation.policyId === policy.id) ?? evaluations[0];
}

function eventIcon(event: Event) {
  if (event.eventType.includes("policy")) return <Landmark size={18} />;
  if (event.eventType.includes("agent")) return <Users size={18} />;
  if (event.eventType.includes("tick")) return <Waves size={18} />;
  if (event.eventType.includes("friction")) return <HeartPulse size={18} />;
  return <Sparkles size={18} />;
}

export function SimSingapuraGame() {
  const [state, setState] = useState<AppState>(emptyState);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [targetScope, setTargetScope] = useState<TargetScope>("multiTown");
  const [selectedTownIds, setSelectedTownIds] = useState<string[]>(["punggol", "tampines"]);
  const [policyType, setPolicyType] = useState<PolicyCreateInput["type"]>("policy");
  const [title, setTitle] = useState("Universal Basic Income");
  const [description, setDescription] = useState(presets[0].description);
  const [nowMs, setNowMs] = useState(Date.now());
  const [feedCollapsed, setFeedCollapsed] = useState(false);

  const loadState = useCallback(async () => {
    const next = await requestState("/api/state");
    if (!next.world || next.towns.length === 0) {
      setState(await requestState("/api/seed", { method: "POST" }));
    } else {
      setState(next);
    }
  }, []);

  useEffect(() => {
    loadState()
      .catch((caught) => setError(caught instanceof Error ? caught.message : "Failed to load app."))
      .finally(() => setLoading(false));
  }, [loadState]);

  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    const supabase = getBrowserSupabase();
    if (!supabase) {
      const poll = window.setInterval(() => {
        loadState().catch(() => undefined);
      }, 6000);
      return () => window.clearInterval(poll);
    }

    const channel = supabase
      .channel("simsingapura-city")
      .on("postgres_changes", { event: "*", schema: "public", table: "events" }, () => loadState())
      .on("postgres_changes", { event: "*", schema: "public", table: "towns" }, () => loadState())
      .on("postgres_changes", { event: "*", schema: "public", table: "world_state" }, () => loadState())
      .on("postgres_changes", { event: "*", schema: "public", table: "policies" }, () => loadState())
      .on("postgres_changes", { event: "*", schema: "public", table: "policy_evaluations" }, () => loadState())
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [loadState]);

  useEffect(() => {
    const intervalMs = 11_000 + Math.round(Math.random() * 4_000);
    const timer = window.setInterval(async () => {
      try {
        const next = await requestState("/api/tick", { method: "POST" });
        setState(next);
      } catch {
        return undefined;
      }
    }, intervalMs);

    return () => window.clearInterval(timer);
  }, []);

  const pendingPolicies = useMemo(
    () => state.policies.filter((policy) => policy.status === "pending"),
    [state.policies]
  );
  const activePending = pendingPolicies[0];
  const latestAppliedPolicy = useMemo(
    () => state.policies.find((policy) => policy.status === "applied"),
    [state.policies]
  );
  const latestEvaluation = latestEvaluationForPolicy(latestAppliedPolicy, state.evaluations);
  const selectedTown = useMemo(
    () => state.towns.find((town) => selectedTownIds.includes(town.id)) ?? state.towns[0],
    [selectedTownIds, state.towns]
  );

  useEffect(() => {
    if (!activePending || secondsLeft(activePending, nowMs) > 0) return;
    const finalizeKey = `simsingapura-finalized-${activePending.id}`;
    if (sessionStorage.getItem(finalizeKey)) return;
    sessionStorage.setItem(finalizeKey, "1");
    requestState(`/api/policies/${activePending.id}/finalize`, { method: "POST" })
      .then(setState)
      .catch((caught) => setError(caught instanceof Error ? caught.message : "Failed to finalize policy."));
  }, [activePending, nowMs]);

  function toggleTown(townId: string) {
    if (targetScope === "global") return;
    if (targetScope === "town") {
      setSelectedTownIds([townId]);
      return;
    }

    setSelectedTownIds((current) =>
      current.includes(townId) ? current.filter((id) => id !== townId) : [...current, townId]
    );
  }

  function applyPreset(preset: (typeof presets)[number] | (typeof interventions)[number]) {
    setTitle(preset.title);
    setDescription(preset.description);
    setPolicyType(preset.type);
  }

  async function submitPolicy() {
    setSubmitting(true);
    setError(null);
    try {
      const townIds = targetScope === "global" ? [] : selectedTownIds;
      const next = await requestState("/api/policies", {
        method: "POST",
        body: JSON.stringify({
          title,
          description,
          type: policyType,
          targetScope,
          townIds
        })
      });
      setState(next);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Failed to submit policy.");
    } finally {
      setSubmitting(false);
    }
  }

  async function vote(policy: Policy, voteType: "support" | "veto") {
    setError(null);
    try {
      const next = await requestState(`/api/policies/${policy.id}/vote`, {
        method: "POST",
        body: JSON.stringify({
          voteType,
          sessionId: sessionId()
        })
      });
      setState(next);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Failed to vote.");
    }
  }

  async function seed() {
    setLoading(true);
    setError(null);
    try {
      setState(await requestState("/api/seed", { method: "POST" }));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Failed to seed.");
    } finally {
      setLoading(false);
    }
  }

  const liveLabel = getBrowserSupabase() ? "LIVE" : "LOCAL";

  return (
    <main className="game-shell focused-shell">
      <TopWorldBar state={state} loading={loading} liveLabel={liveLabel} onSeed={seed} />

      <section className="focused-layout">
        <PolicyConsole
          state={state}
          targetScope={targetScope}
          setTargetScope={setTargetScope}
          selectedTownIds={selectedTownIds}
          setSelectedTownIds={setSelectedTownIds}
          toggleTown={toggleTown}
          policyType={policyType}
          setPolicyType={setPolicyType}
          title={title}
          setTitle={setTitle}
          description={description}
          setDescription={setDescription}
          submitting={submitting}
          loading={loading}
          error={error}
          applyPreset={applyPreset}
          submitPolicy={submitPolicy}
        />

        <section className="map-stage focused-map-stage" aria-label="Town simulation">
          <PendingPolicyStrip policy={activePending} nowMs={nowMs} onVote={vote} />
          <CityCanvas
            towns={state.towns}
            policies={state.policies}
            selectedTownIds={selectedTownIds}
            onTownClick={toggleTown}
          />
          {selectedTown ? <TownInspector town={selectedTown} policies={state.policies} /> : null}
        </section>

        <aside className="focused-right-rail">
          <PolicyEvalPanel evaluation={latestEvaluation} />
          <RightLiveFeed
            events={state.events}
            towns={state.towns}
            collapsed={feedCollapsed}
            onToggle={() => setFeedCollapsed((value) => !value)}
          />
        </aside>
      </section>
    </main>
  );
}

function TopWorldBar({
  state,
  loading,
  liveLabel,
  onSeed
}: {
  state: AppState;
  loading: boolean;
  liveLabel: string;
  onSeed: () => void;
}) {
  const world = state.world;
  return (
    <header className="top-bar">
      <div className="brand-block">
        <div className="flag-mark">SG</div>
        <div>
          <h1>SimSingapura</h1>
          <span>{liveLabel} shared city</span>
        </div>
      </div>
      <div className="world-metrics">
        <WorldMetric icon={<BadgeDollarSign size={18} />} label="GDP" value={world ? formatMetric(world.gdp, 1) : "--"} delta="index" />
        <WorldMetric icon={<Home size={18} />} label="Cost" value={world ? formatMetric(world.costOfLiving, 1) : "--"} delta="index" />
        <WorldMetric icon={<Users size={18} />} label="Sentiment" value={world ? `${formatMetric(world.publicSentiment, 0)}%` : "--"} delta="public" />
        <WorldMetric icon={<ShieldCheck size={18} />} label="Trust" value={world ? `${formatMetric(world.socialTrust, 0)}%` : "--"} delta="social" />
      </div>
      <button
        className="seed-button"
        type="button"
        onClick={onSeed}
        disabled={loading}
        title="Reset and repopulate the shared demo world"
      >
        <RefreshCcw size={17} />
        Reset World
      </button>
    </header>
  );
}

function PolicyConsole({
  state,
  targetScope,
  setTargetScope,
  selectedTownIds,
  setSelectedTownIds,
  toggleTown,
  policyType,
  setPolicyType,
  title,
  setTitle,
  description,
  setDescription,
  submitting,
  loading,
  error,
  applyPreset,
  submitPolicy
}: {
  state: AppState;
  targetScope: TargetScope;
  setTargetScope: Dispatch<SetStateAction<TargetScope>>;
  selectedTownIds: string[];
  setSelectedTownIds: Dispatch<SetStateAction<string[]>>;
  toggleTown: (townId: string) => void;
  policyType: PolicyCreateInput["type"];
  setPolicyType: Dispatch<SetStateAction<PolicyCreateInput["type"]>>;
  title: string;
  setTitle: Dispatch<SetStateAction<string>>;
  description: string;
  setDescription: Dispatch<SetStateAction<string>>;
  submitting: boolean;
  loading: boolean;
  error: string | null;
  applyPreset: (preset: (typeof presets)[number] | (typeof interventions)[number]) => void;
  submitPolicy: () => void;
}) {
  return (
    <aside className="hud-panel policy-console" aria-label="Policy controls">
      <div className="panel-title">
        <Vote size={18} />
        <span>Minister Console</span>
      </div>

      <div className="preset-rail">
        {presets.map((preset) => (
          <button key={preset.title} type="button" onClick={() => applyPreset(preset)} title={preset.title}>
            <Landmark size={16} />
            <span>{preset.title}</span>
          </button>
        ))}
      </div>

      <div className="field-stack">
        <label htmlFor="policy-title">Proposal</label>
        <input
          id="policy-title"
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          maxLength={120}
        />
      </div>

      <div className="field-stack compact-field">
        <label htmlFor="policy-description">Policy text</label>
        <textarea
          id="policy-description"
          value={description}
          onChange={(event) => setDescription(event.target.value)}
          rows={3}
          maxLength={1000}
        />
      </div>

      <div className="segmented" aria-label="Policy type">
        <button
          className={policyType === "policy" ? "active" : ""}
          type="button"
          onClick={() => setPolicyType("policy")}
        >
          <Landmark size={16} /> Policy
        </button>
        <button
          className={policyType === "intervention" ? "active" : ""}
          type="button"
          onClick={() => setPolicyType("intervention")}
        >
          <HeartPulse size={16} /> Intervention
        </button>
      </div>

      <div className="intervention-row">
        {interventions.map((preset) => (
          <button key={preset.title} type="button" onClick={() => applyPreset(preset)} title={preset.title}>
            <Sparkles size={14} />
            <span>{preset.title}</span>
          </button>
        ))}
      </div>

      <div className="segmented target-mode" aria-label="Target scope">
        {(["global", "town", "multiTown"] as TargetScope[]).map((scope) => (
          <button
            key={scope}
            type="button"
            className={targetScope === scope ? "active" : ""}
            onClick={() => {
              setTargetScope(scope);
              if (scope === "town") {
                setSelectedTownIds((current) => {
                  const firstTownId = current[0] ?? state.towns[0]?.id;
                  return firstTownId ? [firstTownId] : [];
                });
              }
            }}
          >
            {scope === "global" ? <Waves size={16} /> : scope === "town" ? <Home size={16} /> : <Users size={16} />}
            {scope === "multiTown" ? "Multi-Town" : scope[0].toUpperCase() + scope.slice(1)}
          </button>
        ))}
      </div>

      <div className="town-chip-grid">
        {state.towns.map((town) => (
          <button
            key={town.id}
            type="button"
            className={selectedTownIds.includes(town.id) ? "selected" : ""}
            onClick={() => toggleTown(town.id)}
            disabled={targetScope === "global"}
            title={`Target ${town.name}`}
          >
            {town.name}
          </button>
        ))}
      </div>

      <button className="command-button" type="button" onClick={submitPolicy} disabled={submitting || loading}>
        <Play size={18} />
        {submitting ? "Submitting" : "Propose"}
      </button>

      {error ? <div className="error-banner">{error}</div> : null}
    </aside>
  );
}

function RightLiveFeed({
  events,
  towns,
  collapsed,
  onToggle
}: {
  events: Event[];
  towns: Town[];
  collapsed: boolean;
  onToggle: () => void;
}) {
  return (
    <aside className={`hud-panel right-panel ${collapsed ? "collapsed" : ""}`} aria-label="Live feed">
      <div className="panel-title feed-title">
        <BrainCircuit size={18} />
        <span>Live Event Feed</span>
        <small>LIVE</small>
        <button type="button" title="Toggle feed" onClick={onToggle} aria-label="Toggle feed">
          {collapsed ? <Check size={16} /> : <Filter size={16} />}
        </button>
      </div>
      <div className="feed-list">
        {events.map((event) => (
          <article key={event.id} className={`feed-event ${event.severity}`}>
            <div className="event-icon">{eventIcon(event)}</div>
            <div>
              <div className="event-meta">
                <span>{event.title}</span>
                <time>{new Date(event.createdAt).toLocaleTimeString("en-SG", { hour: "2-digit", minute: "2-digit" })}</time>
              </div>
              <p>{event.description}</p>
              {event.townId ? <small>{towns.find((town) => town.id === event.townId)?.name ?? event.townId}</small> : null}
            </div>
          </article>
        ))}
      </div>
    </aside>
  );
}

function pressureScore(town: Town) {
  const pressure = town.pressureFields;
  return Math.round(
    (pressure.costPressure +
      pressure.housingPressure +
      pressure.childcareDemand +
      pressure.eldercareDemand +
      pressure.jobInsecurity +
      pressure.inequalityPressure) /
      6
  );
}

function TownInspector({ town, policies }: { town: Town; policies: Policy[] }) {
  const activePolicies = policies
    .filter(
      (policy) =>
        ["pending", "applied"].includes(policy.status) &&
        (policy.targetScope === "global" || policy.townIds.includes(town.id))
    )
    .slice(0, 3);

  return (
    <section className={`hud-panel town-inspector ${town.visualState}`} aria-label={`${town.name} Town inspector`}>
      <div className="panel-title">
        <Home size={17} />
        <span>{town.name}</span>
      </div>
      <p>{town.description}</p>
      <div className="inspector-grid">
        <MiniMetric icon={<Users size={13} />} label="Sent." value={town.publicSentiment} max={100} />
        <MiniMetric icon={<ShieldCheck size={13} />} label="Trust" value={town.socialTrust} max={100} />
        <MiniMetric icon={<Home size={13} />} label="Cost" value={town.costOfLiving} max={160} reverse />
        <MiniMetric icon={<HeartPulse size={13} />} label="Pressure" value={pressureScore(town)} max={100} reverse />
      </div>
      <div className="inspector-badges">
        <span>{statusLabel[town.visualState]}</span>
        {activePolicies.map((policy) => (
          <span key={policy.id}>{policy.title}</span>
        ))}
      </div>
    </section>
  );
}

function WorldMetric({
  icon,
  label,
  value,
  delta
}: {
  icon: ReactNode;
  label: string;
  value: string;
  delta: string;
}) {
  return (
    <div className="world-metric">
      {icon}
      <div>
        <strong>{value}</strong>
        <span>{label} / {delta}</span>
      </div>
    </div>
  );
}

function PendingPolicyStrip({
  policy,
  nowMs,
  onVote
}: {
  policy?: Policy;
  nowMs: number;
  onVote: (policy: Policy, voteType: "support" | "veto") => void;
}) {
  if (!policy) {
    return (
      <div className="pending-strip idle">
        <Clock3 size={18} />
        <span>City ticking between policies</span>
      </div>
    );
  }

  const remaining = secondsLeft(policy, nowMs);

  return (
    <div className="pending-strip active">
      <Hourglass size={18} />
      <div className="pending-copy">
        <strong>{policy.title}</strong>
        <span>{remaining}s vote window</span>
      </div>
      <div className="vote-count">
        <ThumbsUp size={16} /> {policy.supportCount}
      </div>
      <div className="vote-count">
        <ThumbsDown size={16} /> {policy.vetoCount}
      </div>
      <button type="button" title="Support policy" onClick={() => onVote(policy, "support")}>
        <ThumbsUp size={17} />
        Support
      </button>
      <button type="button" title="Veto policy" onClick={() => onVote(policy, "veto")}>
        <ThumbsDown size={17} />
        Veto
      </button>
    </div>
  );
}

function CityCanvas({
  towns,
  policies,
  selectedTownIds,
  onTownClick
}: {
  towns: Town[];
  policies: Policy[];
  selectedTownIds: string[];
  onTownClick: (townId: string) => void;
}) {
  return (
    <div className="city-canvas focused-city-canvas">
      <svg className="singapore-map" viewBox="0 0 1000 520" role="img" aria-label="Interactive Singapore Town map">
        <defs>
          <filter id="mapShadow" x="-20%" y="-20%" width="140%" height="140%">
            <feDropShadow dx="0" dy="12" stdDeviation="10" floodColor="#061018" floodOpacity="0.34" />
          </filter>
        </defs>
        <rect className="map-water" width="1000" height="520" rx="28" />
        <text className="map-water-label" x="620" y="72">JOHOR STRAIT</text>
        <text className="map-water-label south" x="510" y="476">SINGAPORE STRAIT</text>
        <path
          className="singapore-mainland"
          filter="url(#mapShadow)"
          d="M54 322 C78 236 140 166 234 128 C319 94 389 73 487 82 C570 89 623 118 688 145 C763 176 843 196 927 248 C960 270 944 328 890 342 C827 358 775 356 718 383 C657 413 595 430 520 414 C452 400 413 377 346 398 C257 426 181 405 118 371 C78 350 48 354 54 322 Z"
        />
        <path
          className="singapore-coast-detail"
          d="M115 333 C184 278 275 250 378 258 C481 264 560 293 650 292 C746 291 820 301 900 324"
        />
        <path className="offshore-island sentosa" d="M402 453 C439 430 492 432 530 455 C505 481 433 482 402 453 Z" />
        <path className="offshore-island ubin" d="M792 128 C828 112 878 117 908 144 C876 168 821 163 792 128 Z" />
        <path className="offshore-island tekong" d="M894 166 C929 151 969 164 984 195 C952 216 903 206 894 166 Z" />
        <path className="mrt-line east-west" d="M168 331 C282 300 383 302 503 319 C616 336 707 313 822 276" />
        <path className="mrt-line north-east" d="M514 386 C518 312 548 244 620 139" />
        <path className="mrt-line north-south" d="M332 342 C366 274 365 202 320 126" />
        <path className="mrt-line circle" d="M398 350 C430 290 496 254 572 267 C642 279 664 335 622 376 C574 423 456 410 398 350 Z" />
        {towns.map((town, index) => (
          <TownMarker
            key={town.id}
            town={town}
            index={index}
            selected={selectedTownIds.includes(town.id)}
            policies={policies}
            onClick={() => onTownClick(town.id)}
          />
        ))}
      </svg>
    </div>
  );
}

function TownMarker({
  town,
  index,
  selected,
  policies,
  onClick
}: {
  town: Town;
  index: number;
  selected: boolean;
  policies: Policy[];
  onClick: () => void;
}) {
  const activePolicies = policies
    .filter(
      (policy) =>
        ["pending", "applied"].includes(policy.status) &&
        (policy.targetScope === "global" || policy.townIds.includes(town.id))
    )
    .slice(0, 2);

  const position = townPositions[town.id] ?? { x: 50, y: 50, size: "sm" as const };
  const stressIndex = pressureScore(town);
  const radius = position.size === "lg" ? 42 : position.size === "md" ? 36 : 30;
  const labelYOffset = radius + 20;
  const activePolicy = activePolicies[0];

  return (
    <g
      className={`town-node ${town.visualState} ${selected ? "selected" : ""}`}
      role="button"
      tabIndex={0}
      onClick={onClick}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          onClick();
        }
      }}
      style={
        {
          "--state-color": statusColor[town.visualState],
          "--tile-delay": `${index * 20}ms`
        } as CSSProperties
      }
      aria-label={`${town.name} Town, ${statusLabel[town.visualState]}, pressure ${stressIndex}`}
    >
      <circle className="town-region" cx={position.x} cy={position.y} r={radius} />
      <circle className="town-core" cx={position.x} cy={position.y} r={Math.max(10, radius - 18)} />
      <rect className="town-label-bg" x={position.x - 70} y={position.y + labelYOffset - 19} width="140" height="38" rx="8" />
      <text className="town-label" x={position.x} y={position.y + labelYOffset - 4}>
        {town.name}
      </text>
      <text className="town-sub-label" x={position.x} y={position.y + labelYOffset + 12}>
        {statusLabel[town.visualState]} / P{stressIndex}
      </text>
      {activePolicy ? (
        <text className="town-policy-dot" x={position.x + radius - 2} y={position.y - radius + 8}>
          {activePolicy.status === "pending" ? "V" : "✓"}
        </text>
      ) : null}
    </g>
  );
}

function MiniMetric({
  icon,
  label,
  value,
  max,
  reverse
}: {
  icon: ReactNode;
  label: string;
  value: number;
  max: number;
  reverse?: boolean;
}) {
  const percent = metricPercent(value, max);
  return (
    <div className={`mini-metric ${reverse ? "reverse" : ""}`}>
      <span>
        {icon}
        {label}
      </span>
      <i>
        <b style={{ width: percent }} />
      </i>
    </div>
  );
}

function PolicyEvalPanel({ evaluation }: { evaluation?: PolicyEvaluation }) {
  if (!evaluation) {
    return (
      <section className="dock-panel eval-panel empty">
        <div className="panel-title">
          <ShieldCheck size={17} />
          <span>Policy Eval</span>
        </div>
        <p>No applied policy yet.</p>
      </section>
    );
  }

  const scores = [
    ["Plausibility", evaluation.plausibility],
    ["Memory", evaluation.memoryConsistency],
    ["2nd Order", evaluation.secondOrderEffects],
    ["Equity", evaluation.equityImpact],
    ["Economy", evaluation.economicImpact],
    ["Trust", evaluation.socialTrustImpact]
  ] as const;

  return (
    <section className="dock-panel eval-panel">
      <div className="panel-title">
        <ShieldCheck size={17} />
        <span>Policy Eval</span>
      </div>
      <div className="score-grid">
        {scores.map(([label, score]) => (
          <div key={label} className="score-pill">
            <span>{label}</span>
            <strong>{score}/5</strong>
          </div>
        ))}
      </div>
      <p>{evaluation.verdict}</p>
      <small>Risk: {evaluation.risk}</small>
      <small>Surprise: {evaluation.surprisingEffect}</small>
    </section>
  );
}
