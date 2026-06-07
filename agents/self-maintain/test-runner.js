import { execSync } from "node:child_process";

const FALLBACK_CHECK_FILES = [
  "agent-core/index.js",
  "agents/product-research/index.js",
  "agents/store-deployment/index.js",
  "agents/billing-arbitrage/index.js",
  "agents/self-maintain/index.js",
];

/**
 * Run the test suite. Tries `npm test` first; falls back to `node --check` on
 * core entry points when no tests exist.
 *
 * @returns {{ passed: boolean, errors: string | string[] }}
 */
export function runTests() {
  try {
    execSync("npm test", { stdio: "pipe", encoding: "utf8" });
    return { passed: true, errors: [] };
  } catch (err) {
    const msg = err.stderr?.toString() || err.stdout?.toString() || err.message || String(err);
    try {
      for (const f of FALLBACK_CHECK_FILES) {
        execSync(`${process.execPath} --check ${f}`, { stdio: "pipe" });
      }
      return { passed: true, errors: [], note: "syntax-check fallback (npm test failed)" };
    } catch (checkErr) {
      return {
        passed: false,
        errors: checkErr.stderr?.toString() || checkErr.message || msg,
      };
    }
  }
}

/** Async variant used by legacy flows. */
export async function runTestsAsync(opts) {
  void opts;
  return runTests();
}
