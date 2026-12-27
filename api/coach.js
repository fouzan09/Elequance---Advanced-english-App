// Eloquence 90 — AI coach endpoint (Vercel serverless function).
// The browser never sees your API key: it posts a coaching prompt here,
// this function asks Claude, and sends back only the text of the answer.
//
// Environment variables (set them in your Vercel project settings):
//   ANTHROPIC_API_KEY     required. Your Claude API key.
//   COACH_MODEL           optional. Default claude-opus-5-6.
//   COACH_EFFORT          optional. low | medium | high. Default low (fast replies).
//   COACH_LIMIT_PER_HOUR  optional. Requests per visitor per hour. Default 60.
//   ALLOWED_ORIGIN        optional. e.g. https://your-app.vercel.app — blocks other sites from using your coach.

import Anthropic from "@anthropic-ai/sdk";

// Pasted keys sometimes carry spaces, a newline or quotes: clean them up.
const API_KEY = (process.env.ANTHROPIC_API_KEY || "").trim().replace(/^["']|["']$/g, "");
const client = new Anthropic({ apiKey: API_KEY || "missing" });
const MODEL = process.env.COACH_MODEL || "claude-opus-5-6";
const EFFORT = process.env.COACH_EFFORT || "low";
const LIMIT = Number(process.env.COACH_LIMIT_PER_HOUR || 60);
const MAX_PROMPT_CHARS = 12000;

// Server-side refusal fallback is available on these models only.
const HAS_FALLBACKS = /^claude-(fable-5-[12]|opus-5(-[56])?|sonnet-5-[56])$/.test(MODEL);

const SYSTEM =
  "You are the coach inside Eloquence 90, an app that helps people speak and write polished, superior English. " +
  "Only do English-learning tasks: feedback, corrections, rewrites, vocabulary, drills and role-play conversation practice. " +
  'If a request is not about learning English, reply with the JSON {"error":"off_topic"}. ' +
  "Always reply with only the JSON the task asks for.";

// Best-effort rate limit. Each server instance keeps its own count, so treat it
// as a speed bump, and set a monthly spend limit in the Claude Console as well.
const hits = new Map();
function limited(ip) {
  const now = Date.now();
  const recent = (hits.get(ip) || []).filter((t) => now - t < 3_600_000);
  recent.push(now);
  hits.set(ip, recent);
  if (hits.size > 5000) hits.clear();
  return recent.length > LIMIT;
}

export default async function handler(req, res) {
  const allowed = process.env.ALLOWED_ORIGIN;
  const origin = req.headers.origin;
  if (allowed && origin && origin !== allowed) {
    return res.status(403).json({ error: "forbidden" });
  }

  // The app calls GET first to see whether the coach is switched on.
  if (req.method === "GET") {
    if (!API_KEY) return res.status(200).json({ ok: false, reason: "no_key" });
    if (!API_KEY.startsWith("sk-ant-")) return res.status(200).json({ ok: false, reason: "key_format" });
    return res.status(200).json({ ok: true, model: MODEL });
  }
  if (req.method !== "POST") {
    res.setHeader("Allow", "GET, POST");
    return res.status(405).json({ error: "method_not_allowed" });
  }

  const prompt = req.body && req.body.prompt;
  if (typeof prompt !== "string" || !prompt.trim() || prompt.length > MAX_PROMPT_CHARS) {
    return res.status(400).json({ error: "bad_request" });
  }

  const ip = String(req.headers["x-forwarded-for"] || "").split(",")[0].trim() || "unknown";
  if (limited(ip)) return res.status(429).json({ error: "rate_limited" });

  try {
    const params = {
      model: MODEL,
      max_tokens: 16000,
      output_config: { effort: EFFORT },
      system: SYSTEM,
      messages: [{ role: "user", content: prompt }],
    };
    let response;
    if (HAS_FALLBACKS) {
      try {
        response = await client.beta.messages.create({
          ...params,
          betas: ["server-side-fallback-2026-07-01"],
          fallbacks: "default",
        });
      } catch (error) {
        // If the account can't use the fallback option, ask again without it.
        if (!(error instanceof Anthropic.BadRequestError)) throw error;
        response = await client.messages.create(params);
      }
    } else {
      response = await client.messages.create(params);
    }

    if (response.stop_reason === "refusal") {
      return res.status(422).json({ error: "declined" });
    }
    const text = response.content
      .filter((block) => block.type === "text")
      .map((block) => block.text)
      .join("");
    return res.status(200).json({ text, truncated: response.stop_reason === "max_tokens" });
  } catch (error) {
    // Tell the app exactly what went wrong, so the reason shows on screen.
    const detail = String((error && error.error && error.error.error && error.error.error.message) || (error && error.message) || "").slice(0, 300);
    console.error(`Coach: ${error && error.status ? `Claude API error ${error.status}: ` : ""}${detail}`);
    if (error instanceof Anthropic.AuthenticationError) return res.status(502).json({ error: "bad_key", detail });
    if (error instanceof Anthropic.PermissionDeniedError) return res.status(502).json({ error: "no_access", detail });
    if (error instanceof Anthropic.NotFoundError) return res.status(502).json({ error: "model_unavailable", detail });
    if (error instanceof Anthropic.RateLimitError) return res.status(429).json({ error: "rate_limited", detail });
    if (error instanceof Anthropic.BadRequestError) return res.status(502).json({ error: "rejected", detail });
    if (error instanceof Anthropic.APIConnectionError) return res.status(502).json({ error: "network", detail });
    if (error instanceof Anthropic.APIError) return res.status(502).json({ error: "busy", detail });
    return res.status(500).json({ error: "server_error", detail });
  }
}
