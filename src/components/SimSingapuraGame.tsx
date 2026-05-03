"use client";

import {
  Baby,
  BarChart3,
  BadgeDollarSign,
  BrainCircuit,
  BriefcaseBusiness,
  Bus,
  Check,
  Clock3,
  Factory,
  Filter,
  HeartPulse,
  Home,
  Hourglass,
  Landmark,
  Layers,
  Map,
  MoreHorizontal,
  Pause,
  Play,
  RefreshCcw,
  Settings,
  ShieldCheck,
  Sparkles,
  ThumbsDown,
  ThumbsUp,
  TreePine,
  Users,
  Vote,
  Waves,
  Zap
} from "lucide-react";
import type { CSSProperties, Dispatch, ReactNode, SetStateAction } from "react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { getBrowserSupabase } from "@/lib/clientSupabase";
import type {
  AppState,
  Event,
  FlipbookFrame,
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
  woodlands: { x: 18, y: 19, size: "md" },
  yishun: { x: 34, y: 24, size: "sm" },
  punggol: { x: 61, y: 18, size: "md" },
  "pasir-ris": { x: 77, y: 31, size: "sm" },
  tampines: { x: 72, y: 41, size: "lg" },
  sengkang: { x: 53, y: 31, size: "md" },
  "toa-payoh": { x: 48, y: 46, size: "sm" },
  queenstown: { x: 39, y: 58, size: "sm" },
  clementi: { x: 25, y: 55, size: "sm" },
  jurong: { x: 15, y: 65, size: "lg" },
  bedok: { x: 67, y: 55, size: "md" },
  "bukit-merah-tiong-bahru": { x: 50, y: 69, size: "md" }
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

function framesForPolicy(policy: Policy | undefined, frames: FlipbookFrame[]) {
  if (!policy) return frames.slice(0, 3);
  const matching = frames.filter((frame) => frame.policyId === policy.id);
  return (matching.length ? matching : frames).sort((a, b) => a.frameIndex - b.frameIndex).slice(0, 3);
}

function eventIcon(event: Event) {
  if (event.eventType.includes("policy")) return <Landmark size={18} />;
  if (event.eventType.includes("agent")) return <Users size={18} />;
  if (event.eventType.includes("tick")) return <Waves size={18} />;
  if (event.eventType.includes("friction")) return <Factory size={18} />;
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
  const flipbookFrames = framesForPolicy(latestAppliedPolicy, state.flipbookFrames);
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
    <main className="game-shell">
      <TopWorldBar state={state} loading={loading} liveLabel={liveLabel} onSeed={seed} />

      <section className="game-board">
        <SideToolbar />

        <section className="map-stage" aria-label="Town simulation">
          <CityCanvas
            towns={state.towns}
            policies={state.policies}
            selectedTownIds={selectedTownIds}
            onTownClick={toggleTown}
          />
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
          <PendingPolicyStrip policy={activePending} nowMs={nowMs} onVote={vote} />
          {selectedTown ? <TownInspector town={selectedTown} policies={state.policies} /> : null}
          <MiniMap towns={state.towns} selectedTownIds={selectedTownIds} onTownClick={toggleTown} />
          <BottomActionBar evaluation={latestEvaluation} frames={flipbookFrames} />
        </section>

        <RightLiveFeed
          events={state.events}
          towns={state.towns}
          collapsed={feedCollapsed}
          onToggle={() => setFeedCollapsed((value) => !value)}
        />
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
        <WorldMetric icon={<Baby size={18} />} label="Fertility" value={world ? formatMetric(world.fertilityRate, 2) : "--"} delta="rate" />
        <WorldMetric icon={<BriefcaseBusiness size={18} />} label="Jobs" value={world ? `${formatMetric(world.employmentRate, 1)}%` : "--"} delta="employment" />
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

function SideToolbar() {
  const tools = [
    [Map, "Town map"],
    [Layers, "Pressure layers"],
    [Users, "Agents"],
    [Factory, "Industry"],
    [Zap, "Utilities"],
    [TreePine, "Environment"],
    [ShieldCheck, "Policy risk"],
    [BarChart3, "Metrics"]
  ] as const;

  return (
    <nav className="side-toolbar" aria-label="Simulation tools">
      {tools.map(([Icon, label]) => (
        <button key={label} type="button" title={label} aria-label={label}>
          <Icon size={19} />
        </button>
      ))}
    </nav>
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

function MiniMap({
  towns,
  selectedTownIds,
  onTownClick
}: {
  towns: Town[];
  selectedTownIds: string[];
  onTownClick: (townId: string) => void;
}) {
  return (
    <section className="hud-panel mini-map" aria-label="Town overview">
      <div className="mini-map-title">
        <Map size={15} />
        <span>Town Overview</span>
      </div>
      <div className="mini-map-surface">
        {towns.map((town) => {
          const position = townPositions[town.id] ?? { x: 50, y: 50, size: "sm" as const };
          return (
            <button
              key={town.id}
              type="button"
              className={`${town.visualState} ${selectedTownIds.includes(town.id) ? "selected" : ""}`}
              style={{ "--x": position.x, "--y": position.y } as CSSProperties}
              title={town.name}
              onClick={() => onTownClick(town.id)}
            />
          );
        })}
      </div>
      <div className="mini-map-controls">
        <button type="button" title="Zoom out">-</button>
        <span>100%</span>
        <button type="button" title="Zoom in">+</button>
      </div>
    </section>
  );
}

function BottomActionBar({ evaluation, frames }: { evaluation?: PolicyEvaluation; frames: FlipbookFrame[] }) {
  const navItems = [
    [Home, "Zones"],
    [Factory, "Infrastructure"],
    [Bus, "Transport"],
    [Zap, "Utilities"],
    [TreePine, "Environment"],
    [BarChart3, "Economy"],
    [ShieldCheck, "Policies"],
    [MoreHorizontal, "More"]
  ] as const;

  return (
    <section className="bottom-action-bar" aria-label="Simulation action bar">
      <nav>
        {navItems.map(([Icon, label]) => (
          <button key={label} type="button" title={label}>
            <Icon size={19} />
            <span>{label}</span>
          </button>
        ))}
      </nav>
      <PolicyEvalPanel evaluation={evaluation} />
      <FlipbookPanel frames={frames} />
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
    <div className="city-canvas">
      <div className="city-map-art" aria-hidden="true">
        <div className="water-label north">Johor Strait</div>
        <div className="water-label south">Singapore Strait</div>
        <div className="island island-main" />
        <div className="island island-west" />
        <div className="island island-south" />
        <div className="island island-east" />
        <div className="route-line route-north" />
        <div className="route-line route-east" />
        <div className="route-line route-west" />
        <div className="route-line route-loop" />
        <div className="landmark cluster-downtown" />
        <div className="landmark cluster-port" />
        <div className="landmark cluster-air" />
      </div>
      <div className="town-grid map-pins">
        {towns.map((town, index) => (
          <TownTile
            key={town.id}
            town={town}
            index={index}
            selected={selectedTownIds.includes(town.id)}
            policies={policies}
            onClick={() => onTownClick(town.id)}
          />
        ))}
      </div>
    </div>
  );
}

function TownTile({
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

  return (
    <button
      type="button"
      className={`town-tile map-pin ${position.size} ${town.visualState} ${selected ? "selected" : ""}`}
      onClick={onClick}
      style={{ "--x": position.x, "--y": position.y, "--tile-delay": `${index * 20}ms` } as CSSProperties}
      title={`${town.name} Town`}
    >
      <div className="tile-roof">
        <span>{town.name}</span>
        <b>{statusLabel[town.visualState]}</b>
      </div>
      <div className="zone-label">Zone / {town.zone}</div>
      <div className="mini skyline" aria-hidden="true">
        <span />
        <span />
        <span />
        <span />
      </div>
      <div className="mini-metrics">
        <MiniMetric icon={<Users size={13} />} label="Sent." value={town.publicSentiment} max={100} />
        <MiniMetric icon={<ShieldCheck size={13} />} label="Trust" value={town.socialTrust} max={100} />
        <MiniMetric icon={<HeartPulse size={13} />} label="Pressure" value={stressIndex} max={100} reverse />
      </div>
      <p>{town.latestEvent}</p>
      <div className="policy-badges">
        {activePolicies.map((policy) => (
          <span key={policy.id}>{policy.status === "pending" ? "Voting" : "Applied"}</span>
        ))}
      </div>
    </button>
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

function FlipbookPanel({ frames }: { frames: FlipbookFrame[] }) {
  const fallbackFrames = frames.length
    ? frames
    : [
        {
          id: "fallback-before",
          frameType: "before",
          caption: "Before",
          prompt: "Town snapshot prompt appears after an applied policy."
        },
        {
          id: "fallback-impact",
          frameType: "impact",
          caption: "Impact",
          prompt: "Immediate policy impact prompt appears here."
        },
        {
          id: "fallback-medium",
          frameType: "medium_term",
          caption: "Medium term",
          prompt: "Medium-term outcome prompt appears here."
        }
      ];

  return (
    <section className="dock-panel flipbook-panel">
      <div className="panel-title">
        <Sparkles size={17} />
        <span>Policy Flipbook</span>
      </div>
      <div className="frame-row">
        {fallbackFrames.map((frame, index) => (
          <article key={frame.id} className={`flip-frame frame-${index}`}>
            <div className="frame-art">
              <span />
              <span />
              <span />
            </div>
            <strong>{frame.caption}</strong>
            <p>{frame.prompt}</p>
          </article>
        ))}
      </div>
    </section>
  );
}
