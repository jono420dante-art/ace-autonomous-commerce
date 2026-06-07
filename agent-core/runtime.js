/** Shared runtime context set once at AgentLoop startup. */
let runtime = null;

export function setRuntime(ctx) {
  runtime = ctx;
}

export function getRuntime() {
  if (!runtime) throw new Error("ACE runtime not initialized — call createContext() first.");
  return runtime;
}
