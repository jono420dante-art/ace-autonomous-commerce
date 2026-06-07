import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { kindToAction } from "./ticket-system.js";

const PROMPT_DIR = "cursor-prompts";

export class Inference {
  constructor({ apiKey, baseUrl, model, mode, logger } = {}) {
    this.apiKey = apiKey;
    this.baseUrl = baseUrl ?? "https://api.openai.com/v1";
    this.model = model ?? "gpt-4o-mini";
    this.mode = mode ?? "dry-run";
    this.log = logger?.child("inference");
    this._promptCache = new Map();
  }

  get live() {
    return this.mode === "live" && Boolean(this.apiKey);
  }

  async loadPrompt(name, vars = {}) {
    let template = this._promptCache.get(name);
    if (template === undefined) {
      try {
        template = await readFile(join(PROMPT_DIR, name), "utf8");
      } catch {
        template = "";
      }
      this._promptCache.set(name, template);
    }
    return template.replace(/\{\{(\w+)\}\}/g, (_, k) =>
      k in vars ? String(vars[k]) : `{{${k}}}`,
    );
  }

  async complete(prompt, opts = {}) {
    if (!this.live) return this._simulate(prompt, opts);
    const res = await fetch(`${this.baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        authorization: `Bearer ${this.apiKey}`,
        "content-type": "application/json",
      },
      body: JSON.stringify({
        model: this.model,
        temperature: opts.temperature ?? 0.7,
        ...(opts.json ? { response_format: { type: "json_object" } } : {}),
        messages: [
          ...(opts.system ? [{ role: "system", content: opts.system }] : []),
          { role: "user", content: prompt },
        ],
      }),
    });
    if (!res.ok) throw new Error(`Inference failed: ${res.status} ${await res.text()}`);
    const data = await res.json();
    return data.choices?.[0]?.message?.content ?? "";
  }

  _simulate(prompt, opts) {
    this.log?.debug("Simulating LLM completion (dry-run / no key).");
    if (opts.json) {
      return JSON.stringify({
        simulated: true,
        summary: "Simulated structured response.",
        promptPreview: prompt.slice(0, 80),
      });
    }
    return `// [simulated completion]\n// prompt: ${prompt.slice(0, 120).replace(/\n/g, " ")}`;
  }
}

/* ── Functional API (matches AgentLoop snippet) ─────────────────────────── */

let _inference = null;

export function bindInference(engine) {
  _inference = engine;
}

/**
 * Decide which agent should handle a ticket. Uses the LLM when live; otherwise
 * maps deterministically from ticket.kind → action type.
 *
 * @returns {Promise<{ type: string, reason: string, params?: object }>}
 */
export async function inferAction(ticket) {
  const fallback = {
    type: ticket.action ?? kindToAction(ticket.kind),
    reason: `Mapped from kind '${ticket.kind}'`,
    params: ticket.payload ?? {},
  };

  if (!_inference || !_inference.live) return fallback;

  try {
    const prompt = [
      "You route commerce-engine tasks to the correct agent.",
      "Return ONLY JSON: { \"type\": \"product-research|store-deployment|billing-arbitrage|self-maintain\", \"reason\": \"...\" }",
      `Ticket kind: ${ticket.kind}`,
      `Payload: ${JSON.stringify(ticket.payload ?? {})}`,
    ].join("\n");
    const out = await _inference.complete(prompt, {
      system: "You are a task router. Be concise.",
      json: true,
      temperature: 0,
    });
    const parsed = JSON.parse(out);
    if (parsed?.type) {
      return { type: parsed.type, reason: parsed.reason ?? "LLM routed", params: ticket.payload };
    }
  } catch (err) {
    _inference.log?.warn("inferAction fell back to kind map", err);
  }
  return fallback;
}
