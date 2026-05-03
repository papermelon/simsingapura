import "server-only";

import { buildSeedAgents, seedTowns, seedWorld } from "@/lib/seed";
import {
  applyBackgroundTick,
  applyPolicySimulation,
  makeFallbackEvaluation,
  makeFallbackPolicyEffect,
  makeFallbackFlipbookFrames
} from "@/lib/simulation";
import type {
  Agent,
  AppState,
  Event,
  FlipbookFrame,
  Policy,
  PolicyCreateInput,
  PolicyEvaluation,
  VoteType
} from "@/lib/types";
import {
  agentFromDb,
  agentToDb,
  evaluationFromDb,
  evaluationToDb,
  eventFromDb,
  eventToDb,
  frameFromDb,
  frameToDb,
  policyFromDb,
  policyToDb,
  townFromDb,
  townToDb,
  worldFromDb,
  worldToDb
} from "@/lib/dbMapping";
import { generatePolicyEffect, generatePolicyEvaluation } from "./openai";
import { getMemoryStore, makeId, resetMemoryStore, saveMemoryStore, snapshotMemoryStore } from "./memoryStore";
import { getSupabaseServiceClient } from "./supabase";

const now = () => new Date().toISOString();

function sortedEvents(events: Event[]) {
  return [...events].sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt)).slice(0, 80);
}

function sortPolicies(policies: Policy[]) {
  return [...policies].sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
}

function initialEvent(): Event {
  return {
    id: makeId(),
    eventType: "system",
    title: "Shared city seeded",
    description: "12 Towns and 48 persistent agents are ready for policy experiments.",
    sourceType: "seed",
    severity: "positive",
    townId: null,
    agentId: null,
    policyId: null,
    createdAt: now()
  };
}

async function selectStateFromSupabase(): Promise<AppState> {
  const supabase = getSupabaseServiceClient();
  if (!supabase) return snapshotMemoryStore();

  const [
    worldResult,
    townsResult,
    agentsResult,
    eventsResult,
    policiesResult,
    evaluationsResult,
    framesResult
  ] = await Promise.all([
    supabase.from("world_state").select("*").eq("id", "main").maybeSingle(),
    supabase.from("towns").select("*").order("name"),
    supabase.from("agents").select("*").order("id"),
    supabase.from("events").select("*").order("created_at", { ascending: false }).limit(80),
    supabase.from("policies").select("*").order("created_at", { ascending: false }).limit(30),
    supabase.from("policy_evaluations").select("*").order("created_at", { ascending: false }).limit(10),
    supabase.from("flipbook_frames").select("*").order("frame_index")
  ]);

  if (worldResult.error) throw worldResult.error;
  if (townsResult.error) throw townsResult.error;
  if (agentsResult.error) throw agentsResult.error;
  if (eventsResult.error) throw eventsResult.error;
  if (policiesResult.error) throw policiesResult.error;
  if (evaluationsResult.error) throw evaluationsResult.error;
  if (framesResult.error) throw framesResult.error;

  return {
    world: worldResult.data ? worldFromDb(worldResult.data) : null,
    towns: (townsResult.data ?? []).map(townFromDb),
    agents: (agentsResult.data ?? []).map(agentFromDb),
    events: (eventsResult.data ?? []).map(eventFromDb),
    policies: (policiesResult.data ?? []).map(policyFromDb),
    evaluations: (evaluationsResult.data ?? []).map(evaluationFromDb),
    flipbookFrames: (framesResult.data ?? []).map(frameFromDb)
  };
}

async function writeSimulationToSupabase(input: {
  world?: AppState["world"];
  towns?: AppState["towns"];
  agents?: Agent[];
  events?: Event[];
  evaluations?: PolicyEvaluation[];
  flipbookFrames?: FlipbookFrame[];
  policy?: Policy;
}) {
  const supabase = getSupabaseServiceClient();
  if (!supabase) return;

  if (input.world) {
    const { error } = await supabase.from("world_state").upsert(worldToDb(input.world));
    if (error) throw error;
  }

  if (input.towns?.length) {
    const { error } = await supabase.from("towns").upsert(input.towns.map(townToDb));
    if (error) throw error;
  }

  if (input.agents?.length) {
    const { error } = await supabase.from("agents").upsert(input.agents.map(agentToDb));
    if (error) throw error;
  }

  if (input.policy) {
    const { error } = await supabase.from("policies").upsert(policyToDb(input.policy));
    if (error) throw error;
  }

  if (input.events?.length) {
    const { error } = await supabase.from("events").insert(input.events.map(eventToDb));
    if (error) throw error;
  }

  if (input.evaluations?.length) {
    const { error } = await supabase
      .from("policy_evaluations")
      .upsert(input.evaluations.map(evaluationToDb));
    if (error) throw error;
  }

  if (input.flipbookFrames?.length) {
    const { error } = await supabase.from("flipbook_frames").upsert(input.flipbookFrames.map(frameToDb));
    if (error) throw error;
  }
}

async function deleteAllRows(table: string) {
  const supabase = getSupabaseServiceClient();
  if (!supabase) return;
  const { error } = await supabase.from(table).delete().not("id", "is", null);
  if (error) throw error;
}

export async function getState(): Promise<AppState> {
  return selectStateFromSupabase();
}

export async function seedDemoState(): Promise<AppState> {
  const supabase = getSupabaseServiceClient();
  if (!supabase) {
    resetMemoryStore();
    return snapshotMemoryStore();
  }

  await deleteAllRows("flipbook_frames");
  await deleteAllRows("policy_evaluations");
  await deleteAllRows("policy_votes");
  await deleteAllRows("events");
  await deleteAllRows("policies");
  await deleteAllRows("agents");
  await deleteAllRows("towns");
  await supabase.from("world_state").delete().eq("id", "main");

  const timestamp = now();
  const world = {
    ...seedWorld,
    lastTickAt: timestamp,
    updatedAt: timestamp
  };
  const towns = seedTowns.map((town) => ({ ...town, updatedAt: timestamp }));
  const agents = buildSeedAgents().map((agent) => ({ ...agent, updatedAt: timestamp }));
  const event = initialEvent();

  await writeSimulationToSupabase({
    world,
    towns,
    agents,
    events: [event]
  });

  return getState();
}

function validatePolicyInput(input: PolicyCreateInput): PolicyCreateInput {
  const title = input.title.trim().slice(0, 120);
  const description = input.description.trim().slice(0, 1000);

  if (!title) throw new Error("Policy title is required.");
  if (!description) throw new Error("Policy description is required.");
  if (!["policy", "intervention"].includes(input.type)) throw new Error("Invalid policy type.");
  if (!["town", "multiTown", "global"].includes(input.targetScope)) throw new Error("Invalid target scope.");
  if (input.targetScope !== "global" && input.townIds.length === 0) {
    throw new Error("Choose at least one Town or use global scope.");
  }

  return {
    title,
    description,
    type: input.type,
    targetScope: input.targetScope,
    townIds: input.targetScope === "global" ? [] : [...new Set(input.townIds)]
  };
}

export async function createPolicy(input: PolicyCreateInput): Promise<AppState> {
  const policyInput = validatePolicyInput(input);
  const timestamp = now();
  const policy: Policy = {
    id: makeId(),
    title: policyInput.title,
    description: policyInput.description,
    type: policyInput.type,
    targetScope: policyInput.targetScope,
    townIds: policyInput.townIds,
    status: "pending",
    supportCount: 0,
    vetoCount: 0,
    createdAt: timestamp,
    expiresAt: new Date(Date.now() + 30_000).toISOString(),
    appliedAt: null
  };
  const event: Event = {
    id: makeId(),
    eventType: "policy-submitted",
    title: `${policy.title} proposed`,
    description:
      policy.targetScope === "global"
        ? "A global policy enters the 30-second voting phase."
        : `A Town policy enters voting for ${policy.townIds.length} selected Town${policy.townIds.length === 1 ? "" : "s"}.`,
    sourceType: "policy",
    severity: "info",
    townId: policy.townIds[0] ?? null,
    agentId: null,
    policyId: policy.id,
    createdAt: timestamp
  };

  const supabase = getSupabaseServiceClient();
  if (!supabase) {
    const store = getMemoryStore();
    store.policies = sortPolicies([policy, ...store.policies]);
    store.events = sortedEvents([event, ...store.events]);
    saveMemoryStore(store);
    return snapshotMemoryStore();
  }

  const { error: policyError } = await supabase.from("policies").insert(policyToDb(policy));
  if (policyError) throw policyError;
  const { error: eventError } = await supabase.from("events").insert(eventToDb(event));
  if (eventError) throw eventError;

  return getState();
}

export async function castVote(policyId: string, sessionId: string, voteType: VoteType): Promise<AppState> {
  if (!sessionId) throw new Error("sessionId is required.");
  if (!["support", "veto"].includes(voteType)) throw new Error("Invalid vote type.");

  const supabase = getSupabaseServiceClient();
  const timestamp = now();

  if (!supabase) {
    const store = getMemoryStore();
    const policy = store.policies.find((candidate) => candidate.id === policyId);
    if (!policy) throw new Error("Policy not found.");
    if (policy.status !== "pending") return snapshotMemoryStore();
    const existing = store.votes.find((vote) => vote.policyId === policyId && vote.sessionId === sessionId);
    if (!existing) {
      store.votes.push({
        id: makeId(),
        policyId,
        sessionId,
        voteType,
        createdAt: timestamp
      });
    }
    policy.supportCount = store.votes.filter((vote) => vote.policyId === policyId && vote.voteType === "support").length;
    policy.vetoCount = store.votes.filter((vote) => vote.policyId === policyId && vote.voteType === "veto").length;
    store.events = sortedEvents([
      {
        id: makeId(),
        eventType: "policy-vote",
        title: voteType === "support" ? "Support registered" : "Veto registered",
        description: `A minister ${voteType === "support" ? "supports" : "vetoes"} ${policy.title}.`,
        sourceType: "vote",
        severity: voteType === "support" ? "positive" : "warning",
        townId: policy.townIds[0] ?? null,
        agentId: null,
        policyId,
        createdAt: timestamp
      },
      ...store.events
    ]);
    saveMemoryStore(store);
    return snapshotMemoryStore();
  }

  const { data: policyRow, error: policyError } = await supabase
    .from("policies")
    .select("*")
    .eq("id", policyId)
    .maybeSingle();
  if (policyError) throw policyError;
  if (!policyRow) throw new Error("Policy not found.");
  const policy = policyFromDb(policyRow);
  if (policy.status !== "pending") return getState();

  const { data: existingVote, error: existingError } = await supabase
    .from("policy_votes")
    .select("*")
    .eq("policy_id", policyId)
    .eq("session_id", sessionId)
    .maybeSingle();
  if (existingError) throw existingError;

  if (!existingVote) {
    const { error: insertError } = await supabase.from("policy_votes").insert({
      policy_id: policyId,
      vote_type: voteType,
      session_id: sessionId,
      created_at: timestamp
    });
    if (insertError) throw insertError;

    const event: Event = {
      id: makeId(),
      eventType: "policy-vote",
      title: voteType === "support" ? "Support registered" : "Veto registered",
      description: `A minister ${voteType === "support" ? "supports" : "vetoes"} ${policy.title}.`,
      sourceType: "vote",
      severity: voteType === "support" ? "positive" : "warning",
      townId: policy.townIds[0] ?? null,
      agentId: null,
      policyId,
      createdAt: timestamp
    };
    const { error: eventError } = await supabase.from("events").insert(eventToDb(event));
    if (eventError) throw eventError;
  }

  const { data: voteRows, error: voteError } = await supabase
    .from("policy_votes")
    .select("vote_type")
    .eq("policy_id", policyId);
  if (voteError) throw voteError;
  const supportCount = voteRows?.filter((vote) => vote.vote_type === "support").length ?? 0;
  const vetoCount = voteRows?.filter((vote) => vote.vote_type === "veto").length ?? 0;
  const { error: updateError } = await supabase
    .from("policies")
    .update({ support_count: supportCount, veto_count: vetoCount })
    .eq("id", policyId);
  if (updateError) throw updateError;

  return getState();
}

export async function finalizePolicy(policyId: string, options: { fast?: boolean } = {}): Promise<AppState> {
  const supabase = getSupabaseServiceClient();
  const timestamp = now();

  if (!supabase) {
    const store = getMemoryStore();
    const policy = store.policies.find((candidate) => candidate.id === policyId);
    if (!policy) throw new Error("Policy not found.");
    if (policy.status === "applied" || policy.status === "vetoed") return snapshotMemoryStore();

    const passes = policy.supportCount + policy.vetoCount === 0 || policy.vetoCount < policy.supportCount + 1;
    if (!passes) {
      policy.status = "vetoed";
      store.events = sortedEvents([
        {
          id: makeId(),
          eventType: "policy-vetoed",
          title: `${policy.title} vetoed`,
          description: "The proposal fails after Town concerns outnumber support.",
          sourceType: "policy",
          severity: "warning",
          townId: policy.townIds[0] ?? null,
          agentId: null,
          policyId,
          createdAt: timestamp
        },
        ...store.events
      ]);
      saveMemoryStore(store);
      return snapshotMemoryStore();
    }

    policy.status = "applied";
    policy.appliedAt = timestamp;
    const effect = options.fast
      ? makeFallbackPolicyEffect(policy, store.towns)
      : await generatePolicyEffect(policy, store.towns);
    const simulation = applyPolicySimulation(snapshotMemoryStore(), policy, effect);
    const evaluation = options.fast
      ? makeFallbackEvaluation(policy, simulation.effect, simulation.towns)
      : await generatePolicyEvaluation(policy, simulation.effect, simulation.towns, simulation.agents);
    store.world = simulation.world;
    store.towns = simulation.towns;
    store.agents = simulation.agents;
    store.evaluations = [evaluation, ...store.evaluations];
    store.flipbookFrames = [...simulation.flipbookFrames, ...store.flipbookFrames];
    store.events = sortedEvents([
      ...simulation.events,
      {
        id: makeId(),
        eventType: "policy-eval",
        title: "Policy eval complete",
        description: evaluation.verdict,
        sourceType: "evaluation",
        severity: "info",
        townId: policy.townIds[0] ?? null,
        agentId: null,
        policyId,
        createdAt: timestamp
      },
      ...store.events
    ]);
    saveMemoryStore(store);
    return snapshotMemoryStore();
  }

  const { data: row, error } = await supabase.from("policies").select("*").eq("id", policyId).maybeSingle();
  if (error) throw error;
  if (!row) throw new Error("Policy not found.");
  const policy = policyFromDb(row);
  if (policy.status === "applied" || policy.status === "vetoed") return getState();

  const passes = policy.supportCount + policy.vetoCount === 0 || policy.vetoCount < policy.supportCount + 1;
  if (!passes) {
    const vetoedPolicy: Policy = {
      ...policy,
      status: "vetoed"
    };
    await writeSimulationToSupabase({
      policy: vetoedPolicy,
      events: [
        {
          id: makeId(),
          eventType: "policy-vetoed",
          title: `${policy.title} vetoed`,
          description: "The proposal fails after Town concerns outnumber support.",
          sourceType: "policy",
          severity: "warning",
          townId: policy.townIds[0] ?? null,
          agentId: null,
          policyId,
          createdAt: timestamp
        }
      ]
    });
    return getState();
  }

  const appliedPolicy: Policy = {
    ...policy,
    status: "applied",
    appliedAt: timestamp
  };
  const state = await getState();
  const effect = options.fast
    ? makeFallbackPolicyEffect(appliedPolicy, state.towns)
    : await generatePolicyEffect(appliedPolicy, state.towns);
  const simulation = applyPolicySimulation(state, appliedPolicy, effect);
  const evaluation = options.fast
    ? makeFallbackEvaluation(appliedPolicy, simulation.effect, simulation.towns)
    : await generatePolicyEvaluation(
        appliedPolicy,
        simulation.effect,
        simulation.towns,
        simulation.agents
      );
  const evalEvent: Event = {
    id: makeId(),
    eventType: "policy-eval",
    title: "Policy eval complete",
    description: evaluation.verdict,
    sourceType: "evaluation",
    severity: "info",
    townId: appliedPolicy.townIds[0] ?? null,
    agentId: null,
    policyId,
    createdAt: timestamp
  };

  await writeSimulationToSupabase({
    world: simulation.world,
    towns: simulation.towns,
    agents: simulation.agents,
    events: [...simulation.events, evalEvent],
    evaluations: [evaluation],
    flipbookFrames: simulation.flipbookFrames,
    policy: appliedPolicy
  });

  return getState();
}

export async function simulatePolicy(policyId: string): Promise<AppState> {
  return finalizePolicy(policyId);
}

export async function runBackgroundTick(): Promise<AppState & { skipped?: boolean }> {
  const state = await getState();
  const tick = applyBackgroundTick(state);

  if (tick.skipped) {
    return {
      ...state,
      skipped: true
    };
  }

  const supabase = getSupabaseServiceClient();
  if (!supabase) {
    const store = getMemoryStore();
    store.world = tick.world;
    store.towns = tick.towns;
    store.agents = tick.agents;
    store.events = sortedEvents([...tick.events, ...store.events]);
    saveMemoryStore(store);
    return {
      ...snapshotMemoryStore(),
      skipped: false
    };
  }

  await writeSimulationToSupabase({
    world: tick.world,
    towns: tick.towns,
    agents: tick.agents,
    events: tick.events
  });

  return {
    ...(await getState()),
    skipped: false
  };
}

export async function evaluatePolicy(policyId: string): Promise<AppState> {
  const state = await getState();
  const existing = state.evaluations.find((evaluation) => evaluation.policyId === policyId);
  if (existing) return state;
  const policy = state.policies.find((candidate) => candidate.id === policyId);
  if (!policy) throw new Error("Policy not found.");
  const effect = await generatePolicyEffect(policy, state.towns);
  const evaluation = await generatePolicyEvaluation(policy, effect, state.towns, state.agents);

  const supabase = getSupabaseServiceClient();
  if (!supabase) {
    const store = getMemoryStore();
    store.evaluations = [evaluation, ...store.evaluations];
    saveMemoryStore(store);
    return snapshotMemoryStore();
  }

  await writeSimulationToSupabase({ evaluations: [evaluation] });
  return getState();
}

export async function createFlipbook(policyId: string): Promise<AppState> {
  const state = await getState();
  const existing = state.flipbookFrames.some((frame) => frame.policyId === policyId);
  if (existing) return state;
  const policy = state.policies.find((candidate) => candidate.id === policyId);
  if (!policy) throw new Error("Policy not found.");
  const effect = await generatePolicyEffect(policy, state.towns);
  const frames = makeFallbackFlipbookFrames(policy, effect, state.towns);

  const supabase = getSupabaseServiceClient();
  if (!supabase) {
    const store = getMemoryStore();
    store.flipbookFrames = [...frames, ...store.flipbookFrames];
    saveMemoryStore(store);
    return snapshotMemoryStore();
  }

  await writeSimulationToSupabase({ flipbookFrames: frames });
  return getState();
}
