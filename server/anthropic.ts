import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import type { z } from "zod";
import { extractJson } from "@/lib/ai-parse";
import { mockReply } from "./ai-mock";

export type AiRoute = "recipe" | "steps" | "import" | "rebalance" | "timeline" | "snacks";

export class AiError extends Error {
  constructor(public code: "cancelled" | "invalid_json" | "rate_limited" | "refused" | "unavailable" | "too_large" | "config", message: string) {
    super(message);
  }
}

export const AI_ERROR_COPY: Record<AiError["code"], string> = {
  cancelled: "Stopped.",
  invalid_json: "The answer came back in an unexpected shape. Try again.",
  rate_limited: "You've hit a usage limit. Wait a bit, then try again.",
  refused: "Claude couldn't help with that request. Try wording it differently.",
  unavailable: "Something went wrong reaching Claude. Try again.",
  too_large: "That's too much text. Try a shorter plan.",
  config: "Claude isn't set up on this server yet. Add ANTHROPIC_API_KEY to the environment.",
};

const MAX_TOKENS: Record<AiRoute, number> = { recipe: 8000, steps: 6000, import: 16000, rebalance: 6000, timeline: 8000, snacks: 2000 };
const TIMEOUT_MS: Record<AiRoute, number> = { recipe: 120_000, steps: 90_000, import: 180_000, rebalance: 90_000, timeline: 120_000, snacks: 45_000 };

/** Models that accept server-side refusal fallbacks (fallbacks: "default"). */
const FALLBACK_MODELS = /^claude-(opus-5|opus-5-5|sonnet-5-5|fable-5-1|fable-5-2)$/;

export const mockEnabled = () => process.env.AI_MOCK === "1" && process.env.VERCEL_ENV !== "production";

let client: Anthropic | null = null;
const getClient = () => (client ??= new Anthropic({ maxRetries: 1 }));

async function callOnce(route: AiRoute, prompt: string, signal: AbortSignal): Promise<string> {
  if (mockEnabled()) return mockReply(route, prompt, signal);
  if (!process.env.ANTHROPIC_API_KEY) throw new AiError("config", AI_ERROR_COPY.config);
  const model = (route === "snacks" ? process.env.ANTHROPIC_MODEL_FAST : process.env.ANTHROPIC_MODEL) || (route === "snacks" ? "claude-haiku-5-5" : "claude-opus-5-5");
  const withFallback = FALLBACK_MODELS.test(model);
  try {
    const res = await getClient().beta.messages.create(
      {
        model,
        max_tokens: MAX_TOKENS[route],
        messages: [{ role: "user", content: prompt }],
        output_config: { effort: route === "snacks" ? "low" : "medium" },
        ...(withFallback ? { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" as const } : {}),
      },
      { signal, timeout: TIMEOUT_MS[route] },
    );
    if (res.stop_reason === "refusal") throw new AiError("refused", AI_ERROR_COPY.refused);
    return res.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join("\n");
  } catch (e) {
    if (e instanceof AiError) throw e;
    if (signal.aborted || e instanceof Anthropic.APIUserAbortError) throw new AiError("cancelled", AI_ERROR_COPY.cancelled);
    if (e instanceof Anthropic.RateLimitError) throw new AiError("rate_limited", AI_ERROR_COPY.rate_limited);
    if (e instanceof Anthropic.AuthenticationError) throw new AiError("config", AI_ERROR_COPY.config);
    if (e instanceof Anthropic.BadRequestError && /too long|too large|prompt/i.test(e.message)) throw new AiError("too_large", AI_ERROR_COPY.too_large);
    console.error("anthropic call failed", route, e instanceof Anthropic.APIError ? e.status : "network");
    throw new AiError("unavailable", AI_ERROR_COPY.unavailable);
  }
}

/** Call Claude, parse JSON tolerantly, validate with zod. On a parse or shape failure, retry once. */
export async function askJson<S extends z.ZodType>(route: AiRoute, prompt: string, schema: S, signal: AbortSignal): Promise<z.output<S>> {
  for (let attempt = 0; attempt < 2; attempt++) {
    const text = await callOnce(route, prompt, signal);
    try {
      const parsed = schema.safeParse(extractJson(text));
      if (parsed.success) return parsed.data;
    } catch {
      /* not JSON: retry */
    }
  }
  throw new AiError("invalid_json", AI_ERROR_COPY.invalid_json);
}
