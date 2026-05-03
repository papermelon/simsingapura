import type {
  Agent,
  AppState,
  Event,
  FlipbookFrame,
  Policy,
  PolicyEffectVector,
  PolicyEvaluation,
  PressureFields,
  Town,
  TownPressureDelta,
  VisualState,
  WorldState
} from "./types";

const metricBounds = {
  gdp: [0, 200],
  costOfLiving: [0, 200],
  fertilityRate: [0, 3],
  employmentRate: [0, 100],
  publicSentiment: [0, 100],
  socialTrust: [0, 100],
  pressure: [0, 100],
  belief: [0, 1],
  agentMood: [0, 100]
} as const;

const clamp = (value: number, min: number, max: number) =>
  Math.max(min, Math.min(max, Number(value.toFixed(3))));

const now = () => new Date().toISOString();

const uid = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(16).slice(2)}`;

function hash(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h >>> 0);
}

function seededNoise(seed: string, min: number, max: number): number {
  const n = hash(seed) / 4294967295;
  return min + (max - min) * n;
}

function includesAny(text: string, terms: string[]): boolean {
  return terms.some((term) => text.includes(term));
}

const pressureKeys: (keyof PressureFields)[] = [
  "costPressure",
  "housingPressure",
  "childcareDemand",
  "eldercareDemand",
  "jobInsecurity",
  "socialTrustPressure",
  "policyAwareness",
  "serviceAccess",
  "inequalityPressure",
  "productivityPressure"
];

function applyPressureDelta(fields: PressureFields, delta: TownPressureDelta, weight: number): PressureFields {
  return {
    costPressure: clamp(fields.costPressure + delta.costPressureDelta * weight, 0, 100),
    housingPressure: clamp(fields.housingPressure + delta.housingPressureDelta * weight, 0, 100),
    childcareDemand: clamp(fields.childcareDemand + delta.childcareDemandDelta * weight, 0, 100),
    eldercareDemand: clamp(fields.eldercareDemand + delta.eldercareDemandDelta * weight, 0, 100),
    jobInsecurity: clamp(fields.jobInsecurity + delta.jobInsecurityDelta * weight, 0, 100),
    socialTrustPressure: clamp(
      fields.socialTrustPressure + delta.socialTrustPressureDelta * weight,
      0,
      100
    ),
    policyAwareness: clamp(fields.policyAwareness + delta.policyAwarenessDelta * weight, 0, 100),
    serviceAccess: clamp(fields.serviceAccess + delta.serviceAccessDelta * weight, 0, 100),
    inequalityPressure: clamp(fields.inequalityPressure + delta.inequalityPressureDelta * weight, 0, 100),
    productivityPressure: clamp(
      fields.productivityPressure + delta.productivityPressureDelta * weight,
      0,
      100
    )
  };
}

function blankPressureDelta(townId: string): TownPressureDelta {
  return {
    townId,
    costPressureDelta: 0,
    housingPressureDelta: 0,
    childcareDemandDelta: 0,
    eldercareDemandDelta: 0,
    jobInsecurityDelta: 0,
    socialTrustPressureDelta: 0,
    policyAwarenessDelta: 2,
    serviceAccessDelta: 0,
    inequalityPressureDelta: 0,
    productivityPressureDelta: 0
  };
}

function affectedTownIdsFor(policy: Policy, towns: Town[]): string[] {
  if (policy.targetScope === "global" || policy.townIds.length === 0) {
    return towns.map((town) => town.id);
  }

  return policy.townIds.filter((id) => towns.some((town) => town.id === id));
}

export function makeFallbackPolicyEffect(policy: Policy, towns: Town[]): PolicyEffectVector {
  const text = `${policy.title} ${policy.description}`.toLowerCase();
  const affectedTownIds = affectedTownIdsFor(policy, towns);
  const townNames = affectedTownIds
    .map((id) => towns.find((town) => town.id === id)?.name)
    .filter(Boolean)
    .join(", ");

  let summary = `${policy.title} changes Town pressure and public expectations.`;
  let affectedArchetypes = ["public servant", "social worker"];
  let deltas = {
    gdpDelta: 0.5,
    costOfLivingDelta: 0.5,
    fertilityRateDelta: 0,
    employmentDelta: 0.1,
    publicSentimentDelta: 1.2,
    socialTrustDelta: 1.1
  };
  const pressurePatch: Partial<Omit<TownPressureDelta, "townId">> = {
    policyAwarenessDelta: 3,
    serviceAccessDelta: 1
  };
  let secondOrder = [
    "Some households wait to see if eligibility rules match their daily reality.",
    "Town awareness rises faster than service access in a few blocks."
  ];

  if (includesAny(text, ["ubi", "universal basic income", "cash", "income support"])) {
    summary = `Universal Basic Income lifts household security in ${townNames || "the city"} but may create wage and price pressure.`;
    affectedArchetypes = [
      "rental-flat household",
      "low-income single parent",
      "service worker",
      "hawker or SME owner",
      "gig worker"
    ];
    deltas = {
      gdpDelta: -0.8,
      costOfLivingDelta: 2,
      fertilityRateDelta: 0.03,
      employmentDelta: -0.2,
      publicSentimentDelta: 4.6,
      socialTrustDelta: 3.1
    };
    Object.assign(pressurePatch, {
      costPressureDelta: -4,
      inequalityPressureDelta: -6,
      productivityPressureDelta: 2,
      policyAwarenessDelta: 6,
      serviceAccessDelta: 1
    });
    secondOrder = [
      "Hawker and SME owners report mild wage and price pressure.",
      "Gig workers reduce emergency shifts but still worry about eligibility.",
      "Low-income households feel immediate relief before rent expectations adjust."
    ];
  } else if (includesAny(text, ["4-day", "four-day", "four day", "work week", "shorter week"])) {
    summary = `A 4-day work week improves wellbeing in ${townNames || "the city"} while raising productivity questions.`;
    affectedArchetypes = [
      "hawker or SME owner",
      "logistics worker",
      "mid-career PMET",
      "gig worker",
      "service worker"
    ];
    deltas = {
      gdpDelta: -1.8,
      costOfLivingDelta: 0.9,
      fertilityRateDelta: 0.02,
      employmentDelta: 0.2,
      publicSentimentDelta: 3.8,
      socialTrustDelta: 1.8
    };
    Object.assign(pressurePatch, {
      productivityPressureDelta: 6,
      jobInsecurityDelta: 2,
      socialTrustPressureDelta: -2,
      policyAwarenessDelta: 5,
      serviceAccessDelta: 0
    });
    secondOrder = [
      "Contract and shift workers are unsure whether shorter weeks apply to them.",
      "SME owners experiment with staggered rosters and complain about coordination costs.",
      "Some parents report better wellbeing even before wages adjust."
    ];
  } else if (includesAny(text, ["housing", "bto", "rent", "subsidy"])) {
    summary = `Housing support cools pressure in ${townNames || "the city"} but can redirect demand to popular Towns.`;
    affectedArchetypes = [
      "young couple considering children",
      "rental-flat household",
      "commuter parent",
      "young professional"
    ];
    deltas = {
      gdpDelta: -0.9,
      costOfLivingDelta: -2.4,
      fertilityRateDelta: 0.05,
      employmentDelta: 0,
      publicSentimentDelta: 4,
      socialTrustDelta: 2.8
    };
    Object.assign(pressurePatch, {
      housingPressureDelta: -7,
      inequalityPressureDelta: -2,
      costPressureDelta: -1,
      policyAwarenessDelta: 5,
      serviceAccessDelta: 2
    });
    secondOrder = [
      "Young couples become more optimistic, but demand concentrates in high-access Towns.",
      "Professionals and rental-flat households disagree over who benefits most.",
      "Application queues become a visible policy friction point."
    ];
  } else if (includesAny(text, ["job-matching", "job matching", "retraining", "career"])) {
    summary = `AI job matching raises employment confidence but older workers question fit and fairness.`;
    affectedArchetypes = ["logistics worker", "gig worker", "service worker", "mid-career PMET"];
    deltas = {
      gdpDelta: 2.8,
      costOfLivingDelta: 0.2,
      fertilityRateDelta: 0,
      employmentDelta: 1.4,
      publicSentimentDelta: 2,
      socialTrustDelta: 1.1
    };
    Object.assign(pressurePatch, {
      jobInsecurityDelta: -5,
      productivityPressureDelta: -2,
      policyAwarenessDelta: 4,
      serviceAccessDelta: 3,
      socialTrustPressureDelta: 1
    });
    secondOrder = [
      "Older workers ask whether AI recommendations understand shift-work constraints.",
      "Some gig workers try formal roles but worry about flexibility.",
      "Employers see better matching but more questions about data use."
    ];
  } else if (includesAny(text, ["mental health", "wellbeing", "counselling"])) {
    summary = `Mental health outreach improves trust and reduces visible household stress.`;
    affectedArchetypes = ["student", "social worker", "caregiver", "commuter parent", "service worker"];
    deltas = {
      gdpDelta: 0.4,
      costOfLivingDelta: 0,
      fertilityRateDelta: 0,
      employmentDelta: 0.2,
      publicSentimentDelta: 3.7,
      socialTrustDelta: 4.2
    };
    Object.assign(pressurePatch, {
      socialTrustPressureDelta: -5,
      serviceAccessDelta: 4,
      policyAwarenessDelta: 5,
      inequalityPressureDelta: -1
    });
    secondOrder = [
      "Demand for social workers rises as quiet cases become visible.",
      "Students and caregivers respond faster than SME owners.",
      "Trust improves most where outreach is face-to-face."
    ];
  } else if (includesAny(text, ["childcare", "family support", "fertility", "children"])) {
    summary = `Childcare and family support lifts optimism among young families but can expose staffing bottlenecks.`;
    affectedArchetypes = [
      "young couple considering children",
      "commuter parent",
      "teacher",
      "nurse or healthcare worker"
    ];
    deltas = {
      gdpDelta: 1.1,
      costOfLivingDelta: -0.8,
      fertilityRateDelta: 0.06,
      employmentDelta: 0.7,
      publicSentimentDelta: 4.8,
      socialTrustDelta: 3.1
    };
    Object.assign(pressurePatch, {
      childcareDemandDelta: -6,
      serviceAccessDelta: 5,
      policyAwarenessDelta: 6,
      costPressureDelta: -1
    });
    secondOrder = [
      "Punggol and Sengkang parents report oversubscription before new slots stabilize.",
      "Childcare workers feel valued but ask about staffing levels.",
      "Some young couples revise family plans upward."
    ];
  } else if (includesAny(text, ["eldercare", "elderly", "senior", "volunteer"])) {
    summary = `Eldercare operations increase trust among seniors while caregiver demand becomes more visible.`;
    affectedArchetypes = ["elderly retiree", "caregiver", "social worker", "public servant"];
    deltas = {
      gdpDelta: 0.1,
      costOfLivingDelta: -0.4,
      fertilityRateDelta: 0,
      employmentDelta: 0.1,
      publicSentimentDelta: 3.2,
      socialTrustDelta: 4.8
    };
    Object.assign(pressurePatch, {
      eldercareDemandDelta: -6,
      serviceAccessDelta: 5,
      socialTrustPressureDelta: -4,
      policyAwarenessDelta: 5
    });
    secondOrder = [
      "Seniors trust the scheme more when volunteers explain it in person.",
      "Caregivers report relief but ask for predictable weekday coverage.",
      "Social workers identify more hidden cases after outreach expands."
    ];
  } else if (includesAny(text, ["youth", "mentorship", "student"])) {
    summary = `Youth mentorship improves student confidence and trust, with slower economy-wide effects.`;
    affectedArchetypes = ["student", "teacher", "social worker", "young professional"];
    deltas = {
      gdpDelta: 0.5,
      costOfLivingDelta: 0,
      fertilityRateDelta: 0,
      employmentDelta: 0.2,
      publicSentimentDelta: 2.8,
      socialTrustDelta: 3.4
    };
    Object.assign(pressurePatch, {
      socialTrustPressureDelta: -3,
      serviceAccessDelta: 3,
      policyAwarenessDelta: 4,
      jobInsecurityDelta: -1
    });
    secondOrder = [
      "Students engage quickly, but families ask whether mentors are available after school hours.",
      "Teachers become important trust bridges.",
      "Youth optimism rises before employment metrics move."
    ];
  } else if (includesAny(text, ["triage", "case", "social worker ai", "casework"])) {
    summary = `Case triage AI improves service routing but creates fairness and privacy questions.`;
    affectedArchetypes = ["social worker", "rental-flat household", "caregiver", "public servant"];
    deltas = {
      gdpDelta: 0.6,
      costOfLivingDelta: 0,
      fertilityRateDelta: 0,
      employmentDelta: 0.1,
      publicSentimentDelta: 1.4,
      socialTrustDelta: 1.1
    };
    Object.assign(pressurePatch, {
      serviceAccessDelta: 5,
      policyAwarenessDelta: 4,
      socialTrustPressureDelta: 2,
      inequalityPressureDelta: -2
    });
    secondOrder = [
      "Social workers clear simple cases faster but worry about false negatives.",
      "Rental-flat households ask who can appeal algorithmic triage.",
      "Trust depends on human override visibility."
    ];
  }

  const townPressureDeltas = affectedTownIds.map((townId) => ({
    ...blankPressureDelta(townId),
    ...pressurePatch
  }));

  return {
    summary,
    affectedTownIds,
    affectedArchetypes,
    ...deltas,
    townPressureDeltas,
    likelySecondOrderEffects: secondOrder
  };
}

function townWeight(policy: Policy, town: Town, effect: PolicyEffectVector): number {
  if (effect.affectedTownIds.includes(town.id)) {
    if (policy.targetScope === "global") {
      const tagText = town.profileTags.join(" ").toLowerCase();
      const archetypeText = effect.affectedArchetypes.join(" ").toLowerCase();
      return tagText.split(" ").some((tag) => archetypeText.includes(tag)) ? 0.78 : 0.58;
    }
    return 1;
  }

  const affectedZones = effect.affectedTownIds
    .map((id) => town.id !== id && town.zone === effect.affectedTownIds.find((target) => target === id))
    .filter(Boolean);

  return affectedZones.length > 0 ? 0.16 : 0.08;
}

function deriveVisualState(town: Town): VisualState {
  const p = town.pressureFields;
  const highPressures = pressureKeys.filter((key) => p[key] >= 66).length;

  if (town.publicSentiment < 35 || town.socialTrust < 35 || highPressures >= 5) return "crisis";
  if (p.inequalityPressure >= 66) return "unequal";
  if (highPressures >= 2 || p.costPressure >= 64 || p.housingPressure >= 64) return "stressed";
  if (town.publicSentiment >= 66 && town.socialTrust >= 62 && highPressures === 0) return "optimistic";
  if (town.publicSentiment >= 59 && (p.costPressure >= 54 || p.housingPressure >= 54)) return "recovering";
  return "stable";
}

function relevanceScore(agent: Agent, town: Town, policy: Policy, effect: PolicyEffectVector): number {
  const text = `${agent.archetype} ${agent.occupation} ${agent.householdType}`.toLowerCase();
  const archetypeHit = effect.affectedArchetypes.some((archetype) =>
    text.includes(archetype.toLowerCase().split(" ")[0])
  );
  const targetHit = effect.affectedTownIds.includes(agent.townId);
  const lowIncome = agent.income < 3200 ? 7 : 0;
  const stress = agent.stress / 6;
  const spotlight = agent.spotlightScore * 12;
  const pressure =
    (town.pressureFields.costPressure +
      town.pressureFields.housingPressure +
      town.pressureFields.childcareDemand +
      town.pressureFields.jobInsecurity +
      town.pressureFields.inequalityPressure) /
    30;

  return (
    (targetHit ? 40 : policy.targetScope === "global" ? 12 : 0) +
    (archetypeHit ? 25 : 0) +
    lowIncome +
    stress +
    spotlight +
    pressure +
    seededNoise(`${policy.id}:${agent.id}`, 0, 4)
  );
}

function agentSensitivity(agent: Agent, town: Town, effect: PolicyEffectVector): number {
  const text = `${agent.archetype} ${agent.occupation} ${agent.householdType}`.toLowerCase();
  let sensitivity = effect.affectedTownIds.includes(agent.townId) ? 1 : 0.35;

  if (effect.affectedArchetypes.some((archetype) => text.includes(archetype.toLowerCase().split(" ")[0]))) {
    sensitivity += 0.55;
  }
  if (agent.income < 3000) sensitivity += 0.35;
  if (agent.stress > 65) sensitivity += 0.25;
  if (town.pressureFields.policyAwareness > 58) sensitivity += 0.15;

  return clamp(sensitivity, 0.2, 2.2);
}

function updateAgentForPolicy(
  agent: Agent,
  town: Town,
  policy: Policy,
  effect: PolicyEffectVector
): Agent {
  const sensitivity = agentSensitivity(agent, town, effect);
  const pressure = town.pressureFields;
  const costStress =
    (effect.costOfLivingDelta * 0.5 +
      pressure.costPressure / 100 +
      pressure.housingPressure / 130 +
      pressure.jobInsecurity / 160 -
      effect.socialTrustDelta * 0.12 -
      effect.publicSentimentDelta * 0.1) *
    sensitivity;
  const stressDelta = clamp(costStress, -8, 8);
  const happinessDelta = clamp(
    effect.publicSentimentDelta * 0.42 + effect.fertilityRateDelta * 10 - stressDelta * 0.28,
    -8,
    8
  );
  const trustAlignment = agent.beliefs.welfare >= 0.6 ? 1.1 : 0.82;
  const trustDelta = clamp(effect.socialTrustDelta * 0.36 * trustAlignment - pressure.socialTrustPressure / 140, -7, 7);
  const incomeDelta =
    effect.employmentDelta * 38 +
    effect.gdpDelta * 9 -
    (agent.archetype.includes("SME") || agent.archetype.includes("hawker")
      ? effect.costOfLivingDelta * 18
      : effect.costOfLivingDelta * 6);
  const savingsDelta = incomeDelta * 0.18 - Math.max(0, effect.costOfLivingDelta) * (agent.income < 3200 ? 24 : 10);

  const memory = `${policy.title} shifted ${town.name}: stress ${stressDelta >= 0 ? "+" : ""}${stressDelta.toFixed(1)}, trust ${trustDelta >= 0 ? "+" : ""}${trustDelta.toFixed(1)}.`;

  return {
    ...agent,
    stress: clamp(agent.stress + stressDelta, 0, 100),
    happiness: clamp(agent.happiness + happinessDelta, 0, 100),
    trust: clamp(agent.trust + trustDelta, 0, 100),
    income: clamp(agent.income + incomeDelta, 500, 20000),
    savings: clamp(agent.savings + savingsDelta, -5000, 250000),
    beliefs: {
      tax: clamp(agent.beliefs.tax + (effect.gdpDelta < -1 ? -0.015 : 0.006), 0, 1),
      welfare: clamp(agent.beliefs.welfare + (effect.publicSentimentDelta > 2 ? 0.018 : -0.004), 0, 1),
      work: clamp(agent.beliefs.work + (effect.employmentDelta > 0 ? 0.01 : -0.008), 0, 1),
      housing: clamp(agent.beliefs.housing + (pressure.housingPressure > 60 ? 0.012 : -0.003), 0, 1),
      technology: clamp(
        agent.beliefs.technology + (policy.title.toLowerCase().includes("ai") ? 0.014 : -0.001),
        0,
        1
      )
    },
    memory: [memory, ...agent.memory].slice(0, agent.memoryWindow),
    updatedAt: now()
  };
}

function eventForAgent(agent: Agent, town: Town, policy: Policy, effect: PolicyEffectVector): Event {
  const lower = policy.title.toLowerCase();
  let description = `${agent.name} notices ${policy.title} changing daily pressure in ${town.name}.`;
  let severity: Event["severity"] = "info";

  if (lower.includes("universal basic income") || lower.includes("ubi")) {
    if (agent.income < 3200) {
      description = `${agent.name} feels less emergency cash pressure after UBI reaches ${town.name}.`;
      severity = "positive";
    } else if (agent.archetype.includes("SME") || agent.archetype.includes("hawker")) {
      description = `${agent.name} worries UBI will lift wage expectations and stall prices.`;
      severity = "warning";
    }
  } else if (lower.includes("4-day") || lower.includes("work week")) {
    if (agent.archetype.includes("SME") || agent.archetype.includes("logistics")) {
      description = `${agent.name} says the 4-day week needs clearer shift and contract rules.`;
      severity = "warning";
    } else {
      description = `${agent.name} feels wellbeing improve as shorter work weeks become plausible.`;
      severity = "positive";
    }
  } else if (lower.includes("housing")) {
    description = `${agent.name} sees housing anxiety ease, but application queues become the new friction.`;
    severity = agent.income < 3200 ? "positive" : "info";
  } else if (lower.includes("childcare")) {
    description = `${agent.name} hears childcare support expanded, while popular slots remain tight.`;
    severity = "warning";
  } else if (lower.includes("eldercare")) {
    description = `${agent.name} trusts eldercare outreach more after volunteers explain the scheme.`;
    severity = "positive";
  } else if (lower.includes("ai") || lower.includes("job")) {
    description = `${agent.name} tries the AI job-matching pathway but asks whether shift-work constraints are understood.`;
    severity = "info";
  } else if (effect.socialTrustDelta > 3) {
    description = `${agent.name} sees neighbours talk more positively about Town support after ${policy.title}.`;
    severity = "positive";
  }

  return {
    id: uid(),
    eventType: "agent-reaction",
    title: `${agent.name} reacts`,
    description,
    sourceType: "simulation",
    severity,
    townId: town.id,
    agentId: agent.id,
    policyId: policy.id,
    createdAt: now()
  };
}

function groupEvents(policy: Policy, towns: Town[], effect: PolicyEffectVector): Event[] {
  const affected = effect.affectedTownIds
    .map((id) => towns.find((town) => town.id === id))
    .filter(Boolean) as Town[];
  const primary = affected[0] ?? towns[0];
  const second = affected[1] ?? affected[0] ?? towns[1];

  return [
    {
      id: uid(),
      eventType: "policy-impact",
      title: `${policy.title} applied`,
      description: effect.summary,
      sourceType: "simulation",
      severity: effect.publicSentimentDelta >= 0 ? "positive" : "warning",
      townId: primary?.id ?? null,
      agentId: null,
      policyId: policy.id,
      createdAt: now()
    },
    {
      id: uid(),
      eventType: "civic-friction",
      title: "Second-order effect",
      description: effect.likelySecondOrderEffects[0] ?? "Town pressure shifts faster than service access.",
      sourceType: "simulation",
      severity: "warning",
      townId: second?.id ?? null,
      agentId: null,
      policyId: policy.id,
      createdAt: now()
    }
  ];
}

export function applyPolicySimulation(
  state: AppState,
  policy: Policy,
  effect: PolicyEffectVector = makeFallbackPolicyEffect(policy, state.towns)
): {
  world: WorldState;
  towns: Town[];
  agents: Agent[];
  events: Event[];
  evaluation: PolicyEvaluation;
  flipbookFrames: FlipbookFrame[];
  effect: PolicyEffectVector;
} {
  const timestamp = now();
  const townDeltaById = new Map(effect.townPressureDeltas.map((delta) => [delta.townId, delta]));
  const affectedSet = new Set(effect.affectedTownIds);
  const baseWorld = state.world;

  if (!baseWorld) {
    throw new Error("World state is not seeded.");
  }

  const worldWeight = policy.targetScope === "global" ? 1 : policy.targetScope === "multiTown" ? 0.45 : 0.28;
  const world: WorldState = {
    ...baseWorld,
    gdp: clamp(baseWorld.gdp + effect.gdpDelta * worldWeight, 0, 200),
    costOfLiving: clamp(baseWorld.costOfLiving + effect.costOfLivingDelta * worldWeight, 0, 200),
    fertilityRate: clamp(baseWorld.fertilityRate + effect.fertilityRateDelta * worldWeight, 0, 3),
    employmentRate: clamp(baseWorld.employmentRate + effect.employmentDelta * worldWeight, 0, 100),
    publicSentiment: clamp(baseWorld.publicSentiment + effect.publicSentimentDelta * worldWeight, 0, 100),
    socialTrust: clamp(baseWorld.socialTrust + effect.socialTrustDelta * worldWeight, 0, 100),
    cityPressureFields: applyPressureDelta(
      baseWorld.cityPressureFields,
      effect.townPressureDeltas[0] ?? blankPressureDelta("main"),
      worldWeight * 0.45
    ),
    updatedAt: timestamp
  };

  const towns = state.towns.map((town) => {
    const ownDelta = townDeltaById.get(town.id) ?? {
      ...blankPressureDelta(town.id),
      policyAwarenessDelta: affectedSet.has(town.id) ? 3 : 0.5
    };
    const weight = affectedSet.has(town.id) ? townWeight(policy, town, effect) : 0.1;
    const nextTown: Town = {
      ...town,
      gdp: clamp(town.gdp + effect.gdpDelta * weight, 0, 200),
      costOfLiving: clamp(town.costOfLiving + effect.costOfLivingDelta * weight, 0, 200),
      fertilityRate: clamp(town.fertilityRate + effect.fertilityRateDelta * weight, 0, 3),
      employmentRate: clamp(town.employmentRate + effect.employmentDelta * weight, 0, 100),
      publicSentiment: clamp(town.publicSentiment + effect.publicSentimentDelta * weight, 0, 100),
      socialTrust: clamp(town.socialTrust + effect.socialTrustDelta * weight, 0, 100),
      pressureFields: applyPressureDelta(town.pressureFields, ownDelta, weight),
      latestEvent: affectedSet.has(town.id)
        ? `${policy.title}: ${effect.summary.slice(0, 110)}`
        : town.latestEvent,
      updatedAt: timestamp
    };
    return {
      ...nextTown,
      visualState: deriveVisualState(nextTown)
    };
  });

  const townById = new Map(towns.map((town) => [town.id, town]));
  const updatedAgents = state.agents.map((agent) =>
    updateAgentForPolicy(agent, townById.get(agent.townId) ?? towns[0], policy, effect)
  );

  const rankedAgents = updatedAgents
    .map((agent) => ({
      agent,
      score: relevanceScore(agent, townById.get(agent.townId) ?? towns[0], policy, effect)
    }))
    .sort((a, b) => b.score - a.score);

  const relevantCount = Math.min(18, Math.max(10, effect.affectedTownIds.length * 4));
  const relevant = rankedAgents.slice(0, relevantCount).map(({ agent }) => agent);
  const relevantIds = new Set(relevant.map((agent) => agent.id));
  const propagationCount = new Map<string, number>();

  const agentsAfterPropagation = updatedAgents.map((agent) => {
    let stressDelta = 0;
    let happinessDelta = 0;
    let trustDelta = 0;
    const memories: string[] = [];

    for (const source of relevant) {
      if (!source.relationships.includes(agent.id) || relevantIds.has(agent.id)) continue;
      const currentCount = propagationCount.get(agent.id) ?? 0;
      if (currentCount >= 2) continue;
      propagationCount.set(agent.id, currentCount + 1);
      stressDelta += clamp((source.stress - agent.stress) * 0.03, -1.8, 1.8);
      happinessDelta += clamp((source.happiness - agent.happiness) * 0.025, -1.5, 1.5);
      trustDelta += clamp((source.trust - agent.trust) * 0.02, -1.3, 1.3);
      memories.push(`Heard from ${source.name} about ${policy.title}.`);
    }

    if (memories.length === 0) return agent;

    return {
      ...agent,
      stress: clamp(agent.stress + stressDelta, 0, 100),
      happiness: clamp(agent.happiness + happinessDelta, 0, 100),
      trust: clamp(agent.trust + trustDelta, 0, 100),
      memory: [...memories, ...agent.memory].slice(0, agent.memoryWindow),
      updatedAt: timestamp
    };
  });

  const spotlightEvents = relevant
    .slice(0, Math.min(6, Math.max(3, relevant.length)))
    .map((agent) => eventForAgent(agent, townById.get(agent.townId) ?? towns[0], policy, effect));
  const events = [...groupEvents(policy, towns, effect), ...spotlightEvents];
  const evaluation = makeFallbackEvaluation(policy, effect, towns);
  const flipbookFrames = makeFallbackFlipbookFrames(policy, effect, towns);

  return {
    world,
    towns,
    agents: agentsAfterPropagation,
    events,
    evaluation,
    flipbookFrames,
    effect
  };
}

export function makeFallbackEvaluation(
  policy: Policy,
  effect: PolicyEffectVector,
  towns: Town[]
): PolicyEvaluation {
  const primaryTown =
    towns.find((town) => town.id === effect.affectedTownIds[0]) ?? towns.find((town) => policy.townIds.includes(town.id));
  const equity = effect.affectedArchetypes.some((archetype) =>
    ["rental-flat", "low-income", "service worker", "caregiver", "elderly"].some((term) =>
      archetype.toLowerCase().includes(term)
    )
  )
    ? 4
    : 3;
  const economy = effect.gdpDelta > 1 || effect.employmentDelta > 0.8 ? 4 : effect.gdpDelta < -1.5 ? 2 : 3;
  const socialTrust = effect.socialTrustDelta > 3.5 ? 5 : effect.socialTrustDelta > 1.5 ? 4 : 3;

  return {
    id: uid(),
    policyId: policy.id,
    plausibility: 4,
    memoryConsistency: 4,
    secondOrderEffects: effect.likelySecondOrderEffects.length >= 2 ? 5 : 3,
    equityImpact: equity,
    economicImpact: economy,
    socialTrustImpact: socialTrust,
    verdict: `${policy.title} improves visible pressure in ${primaryTown?.name ?? "targeted Towns"} while creating second-order coordination costs.`,
    risk:
      effect.gdpDelta < -1
        ? "SMEs and shift-heavy employers may absorb costs before benefits stabilize."
        : "Awareness may rise faster than service access, creating frustration in high-pressure blocks.",
    surprisingEffect:
      effect.likelySecondOrderEffects[0] ??
      "Residents respond more to implementation clarity than headline generosity.",
    affectedTownHighlight: primaryTown
      ? `${primaryTown.name} moved to ${primaryTown.visualState} with ${primaryTown.latestEvent ?? "new policy pressure"}.`
      : "Global policy pressure shifted across all Towns.",
    createdAt: now()
  };
}

export function makeFallbackFlipbookFrames(
  policy: Policy,
  effect: PolicyEffectVector,
  towns: Town[]
): FlipbookFrame[] {
  const affectedTownNames = effect.affectedTownIds
    .map((id) => towns.find((town) => town.id === id)?.name)
    .filter(Boolean)
    .join(", ");
  const basePrompt =
    "isometric Singapore-inspired Town, HDB blocks, hawker centre, MRT hints, greenery, modern tycoon simulation game aesthetic";

  return [
    {
      id: uid(),
      policyId: policy.id,
      frameIndex: 0,
      frameType: "before",
      prompt: `${basePrompt}, before ${policy.title}, visible Town pressure in ${affectedTownNames || "the city"}`,
      imageUrl: null,
      caption: "Before: Town pressure is visible but unresolved.",
      createdAt: now()
    },
    {
      id: uid(),
      policyId: policy.id,
      frameIndex: 1,
      frameType: "impact",
      prompt: `${basePrompt}, immediate impact of ${policy.title}, civic workers and residents reacting, no readable text`,
      imageUrl: null,
      caption: "Immediate impact: residents react and services absorb demand.",
      createdAt: now()
    },
    {
      id: uid(),
      policyId: policy.id,
      frameIndex: 2,
      frameType: "medium_term",
      prompt: `${basePrompt}, medium-term policy consequence, subtle social and economic cues, no photoreal map`,
      imageUrl: null,
      caption: "Medium term: second-order effects reshape Town mood.",
      createdAt: now()
    }
  ];
}

export function applyBackgroundTick(state: AppState): {
  world: WorldState;
  towns: Town[];
  agents: Agent[];
  events: Event[];
  skipped: boolean;
} {
  if (!state.world) {
    throw new Error("World state is not seeded.");
  }

  const lastTickAt = state.world.lastTickAt ? new Date(state.world.lastTickAt).getTime() : 0;
  const elapsedMs = Date.now() - lastTickAt;
  if (elapsedMs < 8000) {
    return {
      world: state.world,
      towns: state.towns,
      agents: state.agents,
      events: [],
      skipped: true
    };
  }

  const timestamp = now();
  const rankedTowns = state.towns
    .map((town) => {
      const pressure =
        town.pressureFields.costPressure +
        town.pressureFields.housingPressure +
        town.pressureFields.childcareDemand +
        town.pressureFields.eldercareDemand +
        town.pressureFields.jobInsecurity +
        town.pressureFields.inequalityPressure +
        town.pressureFields.productivityPressure;
      return { town, score: pressure + seededNoise(`${timestamp}:${town.id}`, 0, 40) };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, 3)
    .map(({ town }) => town);
  const selectedTownIds = new Set(rankedTowns.map((town) => town.id));

  const towns = state.towns.map((town) => {
    if (!selectedTownIds.has(town.id)) return town;
    const driftSeed = `${timestamp}:${town.id}`;
    const pressureDelta: TownPressureDelta = {
      townId: town.id,
      costPressureDelta: seededNoise(`${driftSeed}:cost`, -0.8, 1.1),
      housingPressureDelta: seededNoise(`${driftSeed}:housing`, -0.5, 0.9),
      childcareDemandDelta: seededNoise(`${driftSeed}:childcare`, -0.7, 1.2),
      eldercareDemandDelta: seededNoise(`${driftSeed}:eldercare`, -0.6, 1.1),
      jobInsecurityDelta: seededNoise(`${driftSeed}:job`, -0.9, 0.9),
      socialTrustPressureDelta: seededNoise(`${driftSeed}:trust`, -0.8, 0.8),
      policyAwarenessDelta: seededNoise(`${driftSeed}:awareness`, -0.2, 1.1),
      serviceAccessDelta: seededNoise(`${driftSeed}:access`, -0.4, 0.7),
      inequalityPressureDelta: seededNoise(`${driftSeed}:ineq`, -0.6, 1.0),
      productivityPressureDelta: seededNoise(`${driftSeed}:prod`, -0.8, 1.0)
    };
    const nextTown: Town = {
      ...town,
      publicSentiment: clamp(town.publicSentiment + seededNoise(`${driftSeed}:sentiment`, -0.4, 0.5), 0, 100),
      socialTrust: clamp(town.socialTrust + seededNoise(`${driftSeed}:social`, -0.35, 0.45), 0, 100),
      pressureFields: applyPressureDelta(town.pressureFields, pressureDelta, 1),
      latestEvent:
        town.pressureFields.serviceAccess < 48
          ? `${town.name} residents report service access queues during the background tick.`
          : town.latestEvent,
      updatedAt: timestamp
    };

    return {
      ...nextTown,
      visualState: deriveVisualState(nextTown)
    };
  });

  const selectedAgents = state.agents
    .map((agent) => ({
      agent,
      score:
        (selectedTownIds.has(agent.townId) ? 30 : 0) +
        agent.stress / 3 +
        agent.spotlightScore * 10 +
        seededNoise(`${timestamp}:${agent.id}`, 0, 10)
    }))
    .sort((a, b) => b.score - a.score)
    .slice(0, 9)
    .map(({ agent }) => agent);
  const selectedAgentIds = new Set(selectedAgents.map((agent) => agent.id));

  const agents = state.agents.map((agent) => {
    if (!selectedAgentIds.has(agent.id)) return agent;
    const drift = seededNoise(`${timestamp}:${agent.id}:drift`, -1.2, 1.4);
    const town = towns.find((candidate) => candidate.id === agent.townId);
    const pressure = town
      ? (town.pressureFields.costPressure + town.pressureFields.housingPressure + town.pressureFields.jobInsecurity) /
        180
      : 1;
    const stressDelta = clamp(drift + pressure - 0.8, -2, 2);
    const happinessDelta = clamp(-stressDelta * 0.45 + seededNoise(`${timestamp}:${agent.id}:happy`, -0.4, 0.7), -2, 2);
    const trustDelta = clamp(seededNoise(`${timestamp}:${agent.id}:trust`, -0.5, 0.6), -1.2, 1.2);

    return {
      ...agent,
      stress: clamp(agent.stress + stressDelta, 0, 100),
      happiness: clamp(agent.happiness + happinessDelta, 0, 100),
      trust: clamp(agent.trust + trustDelta, 0, 100),
      memory:
        Math.abs(stressDelta) > 1.2
          ? [`Background pressure in ${town?.name ?? "the city"} shifted daily stress.`, ...agent.memory].slice(
              0,
              agent.memoryWindow
            )
          : agent.memory,
      updatedAt: timestamp
    };
  });

  const eventTown = rankedTowns[0];
  const eventAgent = selectedAgents[0];
  const tickEvents: Event[] = [
    {
      id: uid(),
      eventType: "background-tick",
      title: `${eventTown.name} pressure shifts`,
      description:
        eventTown.visualState === "unequal"
          ? `${eventTown.name} residents see inequality pressure shape service demand.`
          : `${eventTown.name} Town pressure drifts as residents adapt between policy actions.`,
      sourceType: "tick",
      severity: eventTown.visualState === "crisis" ? "critical" : eventTown.visualState === "stressed" ? "warning" : "info",
      townId: eventTown.id,
      agentId: null,
      policyId: null,
      createdAt: timestamp
    },
    {
      id: uid(),
      eventType: "agent-action",
      title: `${eventAgent.name} adapts`,
      description: `${eventAgent.name} adjusts routines after hearing neighbours discuss Town pressure.`,
      sourceType: "tick",
      severity: "info",
      townId: eventAgent.townId,
      agentId: eventAgent.id,
      policyId: null,
      createdAt: timestamp
    }
  ];

  const world: WorldState = {
    ...state.world,
    publicSentiment: clamp(
      state.world.publicSentiment + tickEvents.reduce((sum, event) => sum + (event.severity === "warning" ? -0.08 : 0.05), 0),
      0,
      100
    ),
    socialTrust: clamp(state.world.socialTrust + seededNoise(`${timestamp}:world-trust`, -0.12, 0.14), 0, 100),
    lastTickAt: timestamp,
    updatedAt: timestamp
  };

  return {
    world,
    towns,
    agents,
    events: tickEvents,
    skipped: false
  };
}
