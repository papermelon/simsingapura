import "server-only";

import { existsSync, mkdirSync, readFileSync, writeFileSync } from "fs";
import { dirname } from "path";
import { buildSeedAgents, seedTowns, seedWorld } from "@/lib/seed";
import type {
  Agent,
  AppState,
  Event,
  FlipbookFrame,
  Policy,
  PolicyEvaluation,
  Town,
  WorldState
} from "@/lib/types";

type MemoryStore = AppState & {
  votes: { id: string; policyId: string; voteType: "support" | "veto"; sessionId: string; createdAt: string }[];
};

const uid = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(16).slice(2)}`;

let store: MemoryStore | null = null;
const storePath = process.env.SIMSINGAPURA_STORE_PATH ?? "/private/tmp/simsingapura-demo-store.json";

function writeStore(next: MemoryStore) {
  mkdirSync(dirname(storePath), { recursive: true });
  writeFileSync(storePath, JSON.stringify(next), "utf8");
}

function readStore(): MemoryStore | null {
  if (!existsSync(storePath)) return null;
  try {
    return JSON.parse(readFileSync(storePath, "utf8")) as MemoryStore;
  } catch {
    return null;
  }
}

export function resetMemoryStore(): MemoryStore {
  const now = new Date().toISOString();
  const towns: Town[] = seedTowns.map((town) => ({ ...town, updatedAt: now }));
  const agents: Agent[] = buildSeedAgents().map((agent) => ({ ...agent, updatedAt: now }));
  const world: WorldState = {
    ...seedWorld,
    lastTickAt: now,
    updatedAt: now
  };

  store = {
    world,
    towns,
    agents,
    events: [
      {
        id: uid(),
        eventType: "system",
        title: "SimSingapura seeded",
        description: "12 Towns and 48 persistent agents are live in the shared city.",
        sourceType: "seed",
        severity: "positive",
        townId: null,
        agentId: null,
        policyId: null,
        createdAt: now
      },
      {
        id: uid(),
        eventType: "town-trend",
        title: "Town simulation online",
        description: "Pressure fields are active across housing, childcare, eldercare, jobs, trust, and service access.",
        sourceType: "seed",
        severity: "info",
        townId: "punggol",
        agentId: null,
        policyId: null,
        createdAt: now
      }
    ],
    policies: [],
    evaluations: [],
    flipbookFrames: [],
    votes: []
  };

  writeStore(store);
  return store;
}

export function getMemoryStore(): MemoryStore {
  const diskStore = readStore();
  if (diskStore) {
    store = diskStore;
    return store;
  }

  if (!store) {
    return resetMemoryStore();
  }

  return store;
}

export function setMemoryStore(next: MemoryStore): MemoryStore {
  store = next;
  writeStore(store);
  return store;
}

export function saveMemoryStore(next: MemoryStore): MemoryStore {
  store = next;
  writeStore(store);
  return store;
}

export function snapshotMemoryStore(): AppState {
  const current = getMemoryStore();
  return {
    world: current.world,
    towns: current.towns,
    agents: current.agents,
    events: current.events.slice(0, 80),
    policies: current.policies,
    evaluations: current.evaluations,
    flipbookFrames: current.flipbookFrames
  };
}

export function makeId(): string {
  return uid();
}

export type { MemoryStore };
