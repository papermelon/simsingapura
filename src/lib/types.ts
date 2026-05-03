export type VisualState =
  | "stable"
  | "optimistic"
  | "stressed"
  | "crisis"
  | "unequal"
  | "recovering";

export type PolicyType = "policy" | "intervention";
export type TargetScope = "town" | "multiTown" | "global";
export type PolicyStatus = "pending" | "passed" | "vetoed" | "applied";
export type VoteType = "support" | "veto";

export type PressureFields = {
  costPressure: number;
  housingPressure: number;
  childcareDemand: number;
  eldercareDemand: number;
  jobInsecurity: number;
  socialTrustPressure: number;
  policyAwareness: number;
  serviceAccess: number;
  inequalityPressure: number;
  productivityPressure: number;
};

export type Beliefs = {
  tax: number;
  welfare: number;
  work: number;
  housing: number;
  technology: number;
};

export type WorldState = {
  id: "main";
  gdp: number;
  costOfLiving: number;
  fertilityRate: number;
  employmentRate: number;
  publicSentiment: number;
  socialTrust: number;
  cityPressureFields: PressureFields;
  lastTickAt: string | null;
  updatedAt: string;
};

export type Town = {
  id: string;
  name: string;
  zone: string;
  description: string;
  populationWeight: number;
  gdp: number;
  costOfLiving: number;
  fertilityRate: number;
  employmentRate: number;
  publicSentiment: number;
  socialTrust: number;
  pressureFields: PressureFields;
  profileTags: string[];
  visualState: VisualState;
  latestEvent: string | null;
  updatedAt: string;
};

export type Agent = {
  id: string;
  name: string;
  age: number;
  townId: string;
  zone: string;
  archetype: string;
  occupation: string;
  householdType: string;
  income: number;
  savings: number;
  stress: number;
  happiness: number;
  trust: number;
  attentionBudget: number;
  memoryWindow: number;
  spotlightScore: number;
  beliefs: Beliefs;
  relationships: string[];
  memory: string[];
  influenceFactor: number;
  updatedAt: string;
};

export type Policy = {
  id: string;
  title: string;
  description: string;
  type: PolicyType;
  targetScope: TargetScope;
  townIds: string[];
  status: PolicyStatus;
  supportCount: number;
  vetoCount: number;
  createdAt: string;
  expiresAt: string;
  appliedAt: string | null;
};

export type Event = {
  id: string;
  eventType: string;
  title: string;
  description: string;
  sourceType: string;
  severity: "info" | "positive" | "warning" | "critical";
  townId: string | null;
  agentId: string | null;
  policyId: string | null;
  createdAt: string;
};

export type PolicyEvaluation = {
  id: string;
  policyId: string;
  plausibility: number;
  memoryConsistency: number;
  secondOrderEffects: number;
  equityImpact: number;
  economicImpact: number;
  socialTrustImpact: number;
  verdict: string;
  risk: string;
  surprisingEffect: string;
  affectedTownHighlight: string;
  createdAt: string;
};

export type FlipbookFrame = {
  id: string;
  policyId: string;
  frameIndex: number;
  frameType: "before" | "impact" | "medium_term";
  prompt: string;
  imageUrl: string | null;
  caption: string;
  createdAt: string;
};

export type TownPressureDelta = {
  townId: string;
  costPressureDelta: number;
  housingPressureDelta: number;
  childcareDemandDelta: number;
  eldercareDemandDelta: number;
  jobInsecurityDelta: number;
  socialTrustPressureDelta: number;
  policyAwarenessDelta: number;
  serviceAccessDelta: number;
  inequalityPressureDelta: number;
  productivityPressureDelta: number;
};

export type PolicyEffectVector = {
  summary: string;
  affectedTownIds: string[];
  affectedArchetypes: string[];
  gdpDelta: number;
  costOfLivingDelta: number;
  fertilityRateDelta: number;
  employmentDelta: number;
  publicSentimentDelta: number;
  socialTrustDelta: number;
  townPressureDeltas: TownPressureDelta[];
  likelySecondOrderEffects: string[];
};

export type AppState = {
  world: WorldState | null;
  towns: Town[];
  agents: Agent[];
  events: Event[];
  policies: Policy[];
  evaluations: PolicyEvaluation[];
  flipbookFrames: FlipbookFrame[];
};

export type PolicyCreateInput = {
  title: string;
  description: string;
  type: PolicyType;
  targetScope: TargetScope;
  townIds: string[];
};
