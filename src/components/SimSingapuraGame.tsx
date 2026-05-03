"use client";

import {
  BadgeDollarSign,
  BrainCircuit,
  Check,
  Filter,
  HeartPulse,
  Home,
  Landmark,
  Play,
  RefreshCcw,
  ShieldCheck,
  Sparkles,
  Users,
  Waves
} from "lucide-react";
import type { Dispatch, ReactNode, SetStateAction } from "react";
import { useCallback, useEffect, useMemo, useState } from "react";
import type {
  AppState,
  Agent,
  Event,
  Policy,
  PolicyEvaluation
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
      "Retarget housing support toward young families, rental-flat households, and people facing high housing pressure."
  }
];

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
  const [title, setTitle] = useState("Universal Basic Income");
  const [description, setDescription] = useState(presets[0].description);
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
    const poll = window.setInterval(() => {
      loadState().catch(() => undefined);
    }, 20_000);
    return () => window.clearInterval(poll);
  }, [loadState]);

  useEffect(() => {
    const intervalMs = 24_000 + Math.round(Math.random() * 6_000);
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

  const latestAppliedPolicy = useMemo(
    () => state.policies.find((policy) => policy.status === "applied"),
    [state.policies]
  );
  const latestEvaluation = latestEvaluationForPolicy(latestAppliedPolicy, state.evaluations);
  const spotlightAgents = useMemo(
    () =>
      [...state.agents]
        .sort((a, b) => b.spotlightScore - a.spotlightScore || b.stress - a.stress)
        .slice(0, 10),
    [state.agents]
  );

  function applyPreset(preset: (typeof presets)[number]) {
    setTitle(preset.title);
    setDescription(preset.description);
  }

  async function submitPolicy() {
    setSubmitting(true);
    setError(null);
    try {
      const created = await requestState("/api/policies", {
        method: "POST",
        body: JSON.stringify({
          title,
          description,
          type: "policy",
          targetScope: "global",
          townIds: []
        })
      });
      setState(created);
      const pendingPolicy =
        created.policies.find((policy) => policy.status === "pending" && policy.title === title) ??
        created.policies.find((policy) => policy.status === "pending");
      if (!pendingPolicy) {
        throw new Error("Policy was created but no pending simulation was returned.");
      }
      const simulated = await requestState(`/api/policies/${pendingPolicy.id}/finalize`, {
        method: "POST",
        body: JSON.stringify({ fast: true })
      });
      setState(simulated);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Failed to run simulation.");
    } finally {
      setSubmitting(false);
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

  const liveLabel = "LIVE";

  return (
    <main className="game-shell persona-shell">
      <TopWorldBar state={state} loading={loading} liveLabel={liveLabel} onSeed={seed} />

      <section className="persona-layout">
        <PolicyLauncher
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

        <PersonaBoard agents={spotlightAgents} latestPolicy={latestAppliedPolicy} />

        <aside className="persona-right-rail">
          <PolicyEvalPanel evaluation={latestEvaluation} compact />
          <RightLiveFeed
            events={state.events}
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

function PolicyLauncher({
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
  title: string;
  setTitle: Dispatch<SetStateAction<string>>;
  description: string;
  setDescription: Dispatch<SetStateAction<string>>;
  submitting: boolean;
  loading: boolean;
  error: string | null;
  applyPreset: (preset: (typeof presets)[number]) => void;
  submitPolicy: () => void;
}) {
  return (
    <aside className="hud-panel persona-launcher" aria-label="Policy simulation launcher">
      <div className="panel-title">
        <Sparkles size={18} />
        <span>Policy Lab</span>
      </div>

      <div className="launcher-step">Pick one policy and run it across the persona society.</div>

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

      <details className="custom-policy-details">
        <summary>Custom text</summary>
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
      </details>

      <button className="command-button" type="button" onClick={submitPolicy} disabled={submitting || loading}>
        <Play size={18} />
        {submitting ? "Running" : "Run Simulation"}
      </button>

      {error ? <div className="error-banner">{error}</div> : null}
    </aside>
  );
}

function PersonaBoard({ agents, latestPolicy }: { agents: Agent[]; latestPolicy?: Policy }) {
  return (
    <section className="persona-board" aria-label="Persona reactions">
      <div className="persona-board-header">
        <div>
          <span>Persistent Personas</span>
          <h2>Who feels the policy first?</h2>
        </div>
        <div className="run-state">
          <BrainCircuit size={17} />
          {latestPolicy ? `Last run: ${latestPolicy.title}` : "Waiting for first run"}
        </div>
      </div>
      <div className="persona-grid">
        {agents.map((agent) => (
          <PersonaCard key={agent.id} agent={agent} />
        ))}
      </div>
    </section>
  );
}

function PersonaCard({ agent }: { agent: Agent }) {
  const latestMemory = agent.memory[0] ?? "No recent memory yet.";
  const incomeBand = agent.income < 3200 ? "lower-income" : agent.income > 7600 ? "higher-income" : "middle-income";

  return (
    <article className="persona-card">
      <div className="persona-card-top">
        <div className="persona-avatar" aria-hidden="true">
          {agent.name.slice(0, 1)}
        </div>
        <div>
          <h3>{agent.name}</h3>
          <span>{agent.age} / {agent.archetype}</span>
        </div>
      </div>
      <p>{agent.occupation} in a {agent.householdType.toLowerCase()} household. Represents {agent.influenceFactor.toLocaleString("en-SG")} similar residents.</p>
      <div className="persona-stats">
        <MiniMetric icon={<HeartPulse size={13} />} label="Stress" value={agent.stress} max={100} reverse />
        <MiniMetric icon={<Sparkles size={13} />} label="Happy" value={agent.happiness} max={100} />
        <MiniMetric icon={<ShieldCheck size={13} />} label="Trust" value={agent.trust} max={100} />
      </div>
      <div className="persona-memory">
        <strong>{incomeBand}</strong>
        <span>{latestMemory}</span>
      </div>
    </article>
  );
}

function RightLiveFeed({
  events,
  collapsed,
  onToggle
}: {
  events: Event[];
  collapsed: boolean;
  onToggle: () => void;
}) {
  const relevantEvents = events.filter((event) => event.agentId || event.policyId || !event.townId);
  const compactEvents = (relevantEvents.length ? relevantEvents : events).slice(0, 6);
  return (
    <aside className={`hud-panel right-panel ${collapsed ? "collapsed" : ""}`} aria-label="Outcome feed">
      <div className="panel-title feed-title">
        <BrainCircuit size={18} />
        <span>Outcomes</span>
        <small>LIVE</small>
        <button type="button" title="Toggle feed" onClick={onToggle} aria-label="Toggle feed">
          {collapsed ? <Check size={16} /> : <Filter size={16} />}
        </button>
      </div>
      <div className="feed-list">
        {compactEvents.map((event) => (
          <article key={event.id} className={`feed-event ${event.severity}`}>
            <div className="event-icon">{eventIcon(event)}</div>
            <div>
              <div className="event-meta">
                <span>{event.title}</span>
                <time>{new Date(event.createdAt).toLocaleTimeString("en-SG", { hour: "2-digit", minute: "2-digit" })}</time>
              </div>
              <p>{event.description.replaceAll(" Town", "").replaceAll("Towns", "communities")}</p>
            </div>
          </article>
        ))}
      </div>
    </aside>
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

function PolicyEvalPanel({ evaluation, compact }: { evaluation?: PolicyEvaluation; compact?: boolean }) {
  if (!evaluation) {
    return (
      <section className="dock-panel eval-panel persona-eval empty">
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
    ["Equity", evaluation.equityImpact],
    ["Trust", evaluation.socialTrustImpact]
  ] as const;

  return (
    <section className="dock-panel eval-panel persona-eval">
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
      {compact ? <small>Risk: {evaluation.risk}</small> : null}
    </section>
  );
}
