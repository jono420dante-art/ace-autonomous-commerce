const ERROR_THRESHOLD = 5;

export async function withRetry(fn, { attempts = 3, baseDelayMs = 250, onRetry } = {}) {
  let lastErr;
  for (let i = 1; i <= attempts; i++) {
    try {
      return await fn(i);
    } catch (err) {
      lastErr = err;
      if (i >= attempts) break;
      const delay = baseDelayMs * 2 ** (i - 1);
      if (onRetry) onRetry(err, i, delay);
      await sleep(delay);
    }
  }
  throw lastErr;
}

export function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Returns true when the loop should stop (circuit open).
 * Matches the AgentLoop snippet: circuitBreaker(errorCount).
 */
export function circuitBreaker(errorCount, threshold = ERROR_THRESHOLD) {
  return errorCount >= threshold;
}

/** Log and record an error; optionally requeue the ticket. */
export function handleError(error, { ticketId, logger, state } = {}) {
  const msg = error instanceof Error ? error.message : String(error);
  logger?.error(`Agent loop error: ${msg}`, error);
  state?.record("error", { ticketId, message: msg });
  return { handled: true, message: msg };
}

export class CircuitBreaker {
  constructor({ failureThreshold = 5, cooldownMs = 30_000 } = {}) {
    this.failureThreshold = failureThreshold;
    this.cooldownMs = cooldownMs;
    this.state = "closed";
    this.failures = 0;
    this.openedAt = 0;
  }

  canPass() {
    if (this.state === "open") {
      if (Date.now() - this.openedAt >= this.cooldownMs) {
        this.state = "half-open";
        return true;
      }
      return false;
    }
    return true;
  }

  recordSuccess() {
    this.failures = 0;
    this.state = "closed";
  }

  recordFailure() {
    this.failures += 1;
    if (this.failures >= this.failureThreshold) {
      this.state = "open";
      this.openedAt = Date.now();
    }
  }

  async run(fn) {
    if (!this.canPass()) throw new Error(`Circuit open (cooling down ${this.cooldownMs}ms).`);
    try {
      const result = await fn();
      this.recordSuccess();
      return result;
    } catch (err) {
      this.recordFailure();
      throw err;
    }
  }
}
