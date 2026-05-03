import type {
  Agent,
  Event,
  FlipbookFrame,
  Policy,
  PolicyEvaluation,
  Town,
  WorldState
} from "./types";

type DbRecord = Record<string, unknown>;

export function worldToDb(world: WorldState): DbRecord {
  return {
    id: world.id,
    gdp: world.gdp,
    cost_of_living: world.costOfLiving,
    fertility_rate: world.fertilityRate,
    employment_rate: world.employmentRate,
    public_sentiment: world.publicSentiment,
    social_trust: world.socialTrust,
    city_pressure_fields: world.cityPressureFields,
    last_tick_at: world.lastTickAt,
    updated_at: world.updatedAt
  };
}

export function worldFromDb(row: DbRecord): WorldState {
  return {
    id: "main",
    gdp: Number(row.gdp),
    costOfLiving: Number(row.cost_of_living),
    fertilityRate: Number(row.fertility_rate),
    employmentRate: Number(row.employment_rate),
    publicSentiment: Number(row.public_sentiment),
    socialTrust: Number(row.social_trust),
    cityPressureFields: row.city_pressure_fields as WorldState["cityPressureFields"],
    lastTickAt: (row.last_tick_at as string | null) ?? null,
    updatedAt: String(row.updated_at)
  };
}

export function townToDb(town: Omit<Town, "updatedAt"> | Town): DbRecord {
  return {
    id: town.id,
    name: town.name,
    zone: town.zone,
    description: town.description,
    population_weight: town.populationWeight,
    gdp: town.gdp,
    cost_of_living: town.costOfLiving,
    fertility_rate: town.fertilityRate,
    employment_rate: town.employmentRate,
    public_sentiment: town.publicSentiment,
    social_trust: town.socialTrust,
    pressure_fields: town.pressureFields,
    profile_tags: town.profileTags,
    visual_state: town.visualState,
    latest_event: town.latestEvent,
    updated_at: "updatedAt" in town ? town.updatedAt : new Date().toISOString()
  };
}

export function townFromDb(row: DbRecord): Town {
  return {
    id: String(row.id),
    name: String(row.name),
    zone: String(row.zone),
    description: String(row.description),
    populationWeight: Number(row.population_weight),
    gdp: Number(row.gdp),
    costOfLiving: Number(row.cost_of_living),
    fertilityRate: Number(row.fertility_rate),
    employmentRate: Number(row.employment_rate),
    publicSentiment: Number(row.public_sentiment),
    socialTrust: Number(row.social_trust),
    pressureFields: row.pressure_fields as Town["pressureFields"],
    profileTags: row.profile_tags as string[],
    visualState: row.visual_state as Town["visualState"],
    latestEvent: (row.latest_event as string | null) ?? null,
    updatedAt: String(row.updated_at)
  };
}

export function agentToDb(agent: Omit<Agent, "updatedAt"> | Agent): DbRecord {
  return {
    id: agent.id,
    name: agent.name,
    age: agent.age,
    town_id: agent.townId,
    zone: agent.zone,
    archetype: agent.archetype,
    occupation: agent.occupation,
    household_type: agent.householdType,
    income: agent.income,
    savings: agent.savings,
    stress: agent.stress,
    happiness: agent.happiness,
    trust: agent.trust,
    attention_budget: agent.attentionBudget,
    memory_window: agent.memoryWindow,
    spotlight_score: agent.spotlightScore,
    beliefs: agent.beliefs,
    relationships: agent.relationships,
    memory: agent.memory,
    influence_factor: agent.influenceFactor,
    updated_at: "updatedAt" in agent ? agent.updatedAt : new Date().toISOString()
  };
}

export function agentFromDb(row: DbRecord): Agent {
  return {
    id: String(row.id),
    name: String(row.name),
    age: Number(row.age),
    townId: String(row.town_id),
    zone: String(row.zone),
    archetype: String(row.archetype),
    occupation: String(row.occupation),
    householdType: String(row.household_type),
    income: Number(row.income),
    savings: Number(row.savings),
    stress: Number(row.stress),
    happiness: Number(row.happiness),
    trust: Number(row.trust),
    attentionBudget: Number(row.attention_budget),
    memoryWindow: Number(row.memory_window),
    spotlightScore: Number(row.spotlight_score),
    beliefs: row.beliefs as Agent["beliefs"],
    relationships: row.relationships as string[],
    memory: row.memory as string[],
    influenceFactor: Number(row.influence_factor),
    updatedAt: String(row.updated_at)
  };
}

export function policyFromDb(row: DbRecord): Policy {
  return {
    id: String(row.id),
    title: String(row.title),
    description: String(row.description),
    type: row.type as Policy["type"],
    targetScope: row.target_scope as Policy["targetScope"],
    townIds: row.town_ids as string[],
    status: row.status as Policy["status"],
    supportCount: Number(row.support_count),
    vetoCount: Number(row.veto_count),
    createdAt: String(row.created_at),
    expiresAt: String(row.expires_at),
    appliedAt: (row.applied_at as string | null) ?? null
  };
}

export function policyToDb(policy: Policy): DbRecord {
  return {
    id: policy.id,
    title: policy.title,
    description: policy.description,
    type: policy.type,
    target_scope: policy.targetScope,
    town_ids: policy.townIds,
    status: policy.status,
    support_count: policy.supportCount,
    veto_count: policy.vetoCount,
    created_at: policy.createdAt,
    expires_at: policy.expiresAt,
    applied_at: policy.appliedAt
  };
}

export function eventFromDb(row: DbRecord): Event {
  return {
    id: String(row.id),
    eventType: String(row.event_type),
    title: String(row.title),
    description: String(row.description),
    sourceType: String(row.source_type),
    severity: row.severity as Event["severity"],
    townId: (row.town_id as string | null) ?? null,
    agentId: (row.agent_id as string | null) ?? null,
    policyId: (row.policy_id as string | null) ?? null,
    createdAt: String(row.created_at)
  };
}

export function eventToDb(event: Event): DbRecord {
  return {
    id: event.id,
    event_type: event.eventType,
    title: event.title,
    description: event.description,
    source_type: event.sourceType,
    severity: event.severity,
    town_id: event.townId,
    agent_id: event.agentId,
    policy_id: event.policyId,
    created_at: event.createdAt
  };
}

export function evaluationFromDb(row: DbRecord): PolicyEvaluation {
  return {
    id: String(row.id),
    policyId: String(row.policy_id),
    plausibility: Number(row.plausibility),
    memoryConsistency: Number(row.memory_consistency),
    secondOrderEffects: Number(row.second_order_effects),
    equityImpact: Number(row.equity_impact),
    economicImpact: Number(row.economic_impact),
    socialTrustImpact: Number(row.social_trust_impact),
    verdict: String(row.verdict),
    risk: String(row.risk),
    surprisingEffect: String(row.surprising_effect),
    affectedTownHighlight: String(row.affected_town_highlight),
    createdAt: String(row.created_at)
  };
}

export function evaluationToDb(evaluation: PolicyEvaluation): DbRecord {
  return {
    id: evaluation.id,
    policy_id: evaluation.policyId,
    plausibility: evaluation.plausibility,
    memory_consistency: evaluation.memoryConsistency,
    second_order_effects: evaluation.secondOrderEffects,
    equity_impact: evaluation.equityImpact,
    economic_impact: evaluation.economicImpact,
    social_trust_impact: evaluation.socialTrustImpact,
    verdict: evaluation.verdict,
    risk: evaluation.risk,
    surprising_effect: evaluation.surprisingEffect,
    affected_town_highlight: evaluation.affectedTownHighlight,
    created_at: evaluation.createdAt
  };
}

export function frameFromDb(row: DbRecord): FlipbookFrame {
  return {
    id: String(row.id),
    policyId: String(row.policy_id),
    frameIndex: Number(row.frame_index),
    frameType: row.frame_type as FlipbookFrame["frameType"],
    prompt: String(row.prompt),
    imageUrl: (row.image_url as string | null) ?? null,
    caption: String(row.caption),
    createdAt: String(row.created_at)
  };
}

export function frameToDb(frame: FlipbookFrame): DbRecord {
  return {
    id: frame.id,
    policy_id: frame.policyId,
    frame_index: frame.frameIndex,
    frame_type: frame.frameType,
    prompt: frame.prompt,
    image_url: frame.imageUrl,
    caption: frame.caption,
    created_at: frame.createdAt
  };
}
