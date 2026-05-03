import "server-only";

import type { Agent, Policy, PolicyEffectVector, PolicyEvaluation, Town } from "@/lib/types";
import { makeFallbackEvaluation, makeFallbackPolicyEffect } from "@/lib/simulation";

type JsonSchema = Record<string, unknown>;

const openaiUrl = "https://api.openai.com/v1/chat/completions";

async function requestStructuredJson<T>(
  model: string,
  schemaName: string,
  schema: JsonSchema,
  messages: { role: "system" | "user"; content: string }[]
): Promise<T | null> {
  const key = process.env.OPENAI_API_KEY;
  if (!key) return null;

  try {
    const response = await fetch(openaiUrl, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        model,
        messages,
        response_format: {
          type: "json_schema",
          json_schema: {
            name: schemaName,
            strict: true,
            schema
          }
        }
      })
    });

    if (!response.ok) return null;
    const payload = (await response.json()) as {
      choices?: { message?: { content?: string } }[];
    };
    const content = payload.choices?.[0]?.message?.content;
    if (!content) return null;
    return JSON.parse(content) as T;
  } catch {
    return null;
  }
}

const townPressureDeltaSchema: JsonSchema = {
  type: "object",
  additionalProperties: false,
  required: [
    "townId",
    "costPressureDelta",
    "housingPressureDelta",
    "childcareDemandDelta",
    "eldercareDemandDelta",
    "jobInsecurityDelta",
    "socialTrustPressureDelta",
    "policyAwarenessDelta",
    "serviceAccessDelta",
    "inequalityPressureDelta",
    "productivityPressureDelta"
  ],
  properties: {
    townId: { type: "string" },
    costPressureDelta: { type: "number", minimum: -8, maximum: 8 },
    housingPressureDelta: { type: "number", minimum: -8, maximum: 8 },
    childcareDemandDelta: { type: "number", minimum: -8, maximum: 8 },
    eldercareDemandDelta: { type: "number", minimum: -8, maximum: 8 },
    jobInsecurityDelta: { type: "number", minimum: -8, maximum: 8 },
    socialTrustPressureDelta: { type: "number", minimum: -8, maximum: 8 },
    policyAwarenessDelta: { type: "number", minimum: -8, maximum: 8 },
    serviceAccessDelta: { type: "number", minimum: -8, maximum: 8 },
    inequalityPressureDelta: { type: "number", minimum: -8, maximum: 8 },
    productivityPressureDelta: { type: "number", minimum: -8, maximum: 8 }
  }
};

const policyEffectSchema: JsonSchema = {
  type: "object",
  additionalProperties: false,
  required: [
    "summary",
    "affectedTownIds",
    "affectedArchetypes",
    "gdpDelta",
    "costOfLivingDelta",
    "fertilityRateDelta",
    "employmentDelta",
    "publicSentimentDelta",
    "socialTrustDelta",
    "townPressureDeltas",
    "likelySecondOrderEffects"
  ],
  properties: {
    summary: { type: "string", maxLength: 260 },
    affectedTownIds: { type: "array", items: { type: "string" }, minItems: 1 },
    affectedArchetypes: { type: "array", items: { type: "string" }, minItems: 1, maxItems: 8 },
    gdpDelta: { type: "number", minimum: -5, maximum: 5 },
    costOfLivingDelta: { type: "number", minimum: -5, maximum: 5 },
    fertilityRateDelta: { type: "number", minimum: -0.08, maximum: 0.08 },
    employmentDelta: { type: "number", minimum: -2, maximum: 2 },
    publicSentimentDelta: { type: "number", minimum: -6, maximum: 6 },
    socialTrustDelta: { type: "number", minimum: -6, maximum: 6 },
    townPressureDeltas: { type: "array", items: townPressureDeltaSchema, minItems: 1, maxItems: 12 },
    likelySecondOrderEffects: { type: "array", items: { type: "string", maxLength: 140 }, minItems: 2, maxItems: 5 }
  }
};

const evaluationSchema: JsonSchema = {
  type: "object",
  additionalProperties: false,
  required: [
    "plausibility",
    "memoryConsistency",
    "secondOrderEffects",
    "equityImpact",
    "economicImpact",
    "socialTrustImpact",
    "verdict",
    "risk",
    "surprisingEffect",
    "affectedTownHighlight"
  ],
  properties: {
    plausibility: { type: "integer", minimum: 1, maximum: 5 },
    memoryConsistency: { type: "integer", minimum: 1, maximum: 5 },
    secondOrderEffects: { type: "integer", minimum: 1, maximum: 5 },
    equityImpact: { type: "integer", minimum: 1, maximum: 5 },
    economicImpact: { type: "integer", minimum: 1, maximum: 5 },
    socialTrustImpact: { type: "integer", minimum: 1, maximum: 5 },
    verdict: { type: "string", maxLength: 180 },
    risk: { type: "string", maxLength: 140 },
    surprisingEffect: { type: "string", maxLength: 140 },
    affectedTownHighlight: { type: "string", maxLength: 140 }
  }
};

export async function generatePolicyEffect(
  policy: Policy,
  towns: Town[]
): Promise<PolicyEffectVector> {
  const fallback = makeFallbackPolicyEffect(policy, towns);
  const model = process.env.OPENAI_MODEL || "gpt-5.5";
  const compactTowns = towns.map((town) => ({
    id: town.id,
    name: town.name,
    zone: town.zone,
    profileTags: town.profileTags,
    visualState: town.visualState,
    pressureFields: town.pressureFields,
    metrics: {
      gdp: town.gdp,
      costOfLiving: town.costOfLiving,
      fertilityRate: town.fertilityRate,
      employmentRate: town.employmentRate,
      publicSentiment: town.publicSentiment,
      socialTrust: town.socialTrust
    }
  }));

  const generated = await requestStructuredJson<PolicyEffectVector>(model, "policy_effect_vector", policyEffectSchema, [
    {
      role: "system",
      content:
        "You convert social policy proposals into bounded simulation deltas for a Singapore-inspired hackathon game. Use only synthetic, illustrative effects. Keep deltas small and include civic friction."
    },
    {
      role: "user",
      content: JSON.stringify({
        policy,
        availableTownIds: towns.map((town) => town.id),
        compactTowns,
        fallbackShape: fallback
      })
    }
  ]);

  if (!generated) return fallback;
  const allowedTownIds = new Set(towns.map((town) => town.id));
  const affectedTownIds = generated.affectedTownIds.filter((id) => allowedTownIds.has(id));

  if (affectedTownIds.length === 0) return fallback;

  return {
    ...generated,
    summary: generated.summary.slice(0, 260),
    affectedTownIds,
    townPressureDeltas: generated.townPressureDeltas
      .filter((delta) => allowedTownIds.has(delta.townId))
      .slice(0, 12),
    likelySecondOrderEffects: generated.likelySecondOrderEffects.slice(0, 5)
  };
}

export async function generatePolicyEvaluation(
  policy: Policy,
  effect: PolicyEffectVector,
  towns: Town[],
  agents: Agent[]
): Promise<PolicyEvaluation> {
  const fallback = makeFallbackEvaluation(policy, effect, towns);
  const model = process.env.OPENAI_EVAL_MODEL || process.env.OPENAI_MODEL || "gpt-5.5";
  const generated = await requestStructuredJson<Omit<PolicyEvaluation, "id" | "policyId" | "createdAt">>(
    model,
    "policy_evaluation",
    evaluationSchema,
    [
      {
        role: "system",
        content:
          "You evaluate a synthetic social policy simulation for plausibility, memory consistency, second-order effects, equity, economy, and social trust. Scores are 1 to 5. Be concise."
      },
      {
        role: "user",
        content: JSON.stringify({
          policy,
          effect,
          towns: towns
            .filter((town) => effect.affectedTownIds.includes(town.id))
            .map((town) => ({
              id: town.id,
              name: town.name,
              visualState: town.visualState,
              latestEvent: town.latestEvent,
              pressureFields: town.pressureFields
            })),
          sampledAgentMemories: agents.slice(0, 18).map((agent) => ({
            name: agent.name,
            townId: agent.townId,
            archetype: agent.archetype,
            memory: agent.memory.slice(0, 3)
          }))
        })
      }
    ]
  );

  if (!generated) return fallback;

  return {
    ...fallback,
    ...generated,
    id: fallback.id,
    policyId: policy.id,
    createdAt: fallback.createdAt
  };
}
