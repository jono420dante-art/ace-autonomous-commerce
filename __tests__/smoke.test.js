import { loadConfig } from "../agent-core/index.js";
import { kindToAction } from "../agent-core/ticket-system.js";

describe("ACE smoke", () => {
  test("loadConfig returns dry-run by default", () => {
    const cfg = loadConfig();
    expect(cfg.mode).toBe("dry-run");
    expect(cfg.plan.priceCents).toBeGreaterThan(0);
  });

  test("kindToAction maps ticket kinds", () => {
    expect(kindToAction("research:niche")).toBe("product-research");
    expect(kindToAction("store:deploy")).toBe("store-deployment");
    expect(kindToAction("billing:setup")).toBe("billing-arbitrage");
  });
});
