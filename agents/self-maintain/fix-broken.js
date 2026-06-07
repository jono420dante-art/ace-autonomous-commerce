import { mkdir, writeFile } from "node:fs/promises";
import { getRuntime } from "../../agent-core/runtime.js";

const FIX_FILE = "agents/self-maintain/fix-applied.js";

/**
 * Call Cursor-compatible AI (or OpenAI inference fallback) to propose a fix.
 */
export async function callCursorAI(prompt) {
  const ctx = getRuntime();
  const cursorKey = process.env.CURSOR_API_KEY;

  if (cursorKey) {
    try {
      const res = await fetch("https://api.cursor.com/v1/generate", {
        method: "POST",
        headers: {
          authorization: `Bearer ${cursorKey}`,
          "content-type": "application/json",
        },
        body: JSON.stringify({ prompt, model: "cursor-pro" }),
      });
      if (res.ok) {
        const data = await res.json();
        return data.generated_code ?? data.code ?? JSON.stringify(data);
      }
    } catch (err) {
      ctx.logger.warn("[fix] Cursor API unavailable, using local inference.", err);
    }
  }

  const template = await ctx.inference.loadPrompt("fix-broken-code.prompt", {
    filePath: "agent-core",
    errorText: prompt,
  });
  return ctx.inference.complete(
    template || prompt,
    { system: "You are a senior engineer. Return a minimal fix as code.", temperature: 0.2 },
  );
}

/**
 * AI fix for broken code — writes suggestion to fix-applied.js for review.
 * Does not auto-patch production source files.
 */
export async function fixBrokenCode(errors) {
  const ctx = getRuntime();
  const errorText = Array.isArray(errors) ? errors.join("\n") : String(errors);
  const prompt = `Fix these errors:\n${errorText}`;
  const fix = await callCursorAI(prompt);

  await mkdir("agents/self-maintain", { recursive: true });
  await writeFile(
    FIX_FILE,
    `// Auto-generated fix suggestion — review before applying\n// ${new Date().toISOString()}\n\n${fix}\n`,
    "utf8",
  );

  ctx.state.record("fix-applied", { error: errorText, file: FIX_FILE });
  return { error: errorText, fix, file: FIX_FILE };
}

/** Legacy review-only helper. */
export async function proposeFix(ctx, { filePath, errorText }) {
  const fix = await callCursorAI(`Fix ${filePath}:\n${errorText}`);
  ctx.state.record("fix-suggestion", { filePath, errorText, suggestion: fix });
  return { filePath, suggestion: fix, applied: false };
}
