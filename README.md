# ACE — Autonomous Commerce Engine

Self-performing, self-deploying, self-maintaining commerce engine for **Node.js 18+**.

```
                    ┌─────────────────────────────────────┐
  ace CLI ─────────►│  agent-core/  (AgentLoop heartbeat) │
                    │    ticket-system · inference · log  │
                    └──────────────┬──────────────────────┘
                                   │
         ┌─────────────────────────┼─────────────────────────┐
         ▼                         ▼                         ▼
  product-research          store-deployment          billing-arbitrage
         │                         │                         │
         └─────────────────────────┴────────► self-maintain ◄┘
```

**Location:** `C:\Users\Michelle\OneDrive\Desktop\ace-autonomous-commerce`

---

## Quick start

```bash
cd ace-autonomous-commerce
cp .env.example .env          # Windows: copy .env.example .env
npm install --ignore-scripts  # Windows: skip native build scripts if needed
cd platform && npm install && cd ..
npm test
npm run dev:all               # API + dashboard + agent loop
```

**Platform dashboard:** http://localhost:5173 — cyberpunk command center with live CoinGecko feed (SSE), portfolio hub (sync/merge all channels), task queue (auto-generated from hot arb signals), universal arbitrage scanner, tools registry, and full nav.

```bash
npm run api       # REST bridge on :3847
npm run platform  # Vite UI on :5173
npm start         # agent loop daemon
```

One-shot commands:

```bash
npx ace research-niche
npx ace deploy-store "Vape Kit" "vape accessories"
npx ace execute-arb
npx ace list-clients
npx ace pause-store book-bundles-book-set
```

---

## Project structure (PROMPT 1)

```
ace-autonomous-commerce/
├── agent-core/                 # Heartbeat loop, tickets, state, inference
│   ├── index.js                # AgentLoop (PROMPT 2)
│   ├── ticket-system.js
│   ├── state-manager.js
│   ├── inference.js
│   ├── error-handler.js
│   ├── logger.js
│   ├── base-agent.js
│   └── runtime.js
├── agents/
│   ├── product-research/       # PROMPT 3
│   ├── store-deployment/       # PROMPT 4
│   ├── billing-arbitrage/      # PROMPT 5
│   └── self-maintain/          # PROMPT 6
├── terminal/
│   └── index.js                # Commander CLI (PROMPT 7)
├── templates/
│   ├── store-template/         # Next.js storefront
│   └── landing-template/
├── cloud-config/               # Vercel, Supabase, Stripe, CoinGecko, Hetzner
├── cursor-prompts/             # LLM prompt templates
├── data/
│   ├── tickets.json
│   ├── clients.json
│   ├── products.json
│   ├── billing-log.json
│   ├── state.json
│   └── logs/agent-actions.log
├── docker/
│   ├── Dockerfile.agent
│   └── docker-compose.yml
├── api/server.js               # Express REST bridge for platform UI
├── integrations/
│   └── marketplace-gateway.js  # Shopify / Etsy / Whop / arbitrage gateway
├── platform/                   # Vite + React cyberpunk dashboard
├── .github/workflows/deploy.yml
├── package.json
├── .env.example
└── jest.config.js
```

---

## Prompt checklist

| # | Requirement | Implementation |
|---|-------------|----------------|
| **1** | Full project structure + deps | All dirs above; `package.json` v1.0.0 with axios, commander, stripe, supabase-js, vercel, pm2, jest |
| **2** | Agent loop forever, tickets, LLM, circuit breaker, 100-tick reset, logging | `agent-core/index.js` → `AgentLoop.loop()` while running; `inferAction()`; `circuitBreaker()`; `processTicket('reset-context')`; `data/logs/agent-actions.log` |
| **3** | CoinGecko niches, Walmart→Amazon gaps, crypto arb, products.json, ROI>50% tickets | `agents/product-research/index.js` + `niche-intel.js`, `price-gap.js`, `crypto-arbitrage.js` |
| **4** | Copy template, customize, Supabase, Vercel, Stripe, clients.json | `agents/store-deployment/index.js` → `stores/{name}/` |
| **5** | Monthly invoices R350, pause on fail, crypto arb >1%, billing-log.json | `agents/billing-arbitrage/index.js` → `data/billing-log.json` |
| **6** | npm test, AI fix, pm2 health, restart, log analysis | `agents/self-maintain/index.js` |
| **7** | Commander CLI: deploy, research, arb, list, pause, start, stop | `terminal/index.js` |

---

## Agent loop (PROMPT 2)

Each heartbeat tick:

1. **Circuit breaker** — stops after 5 consecutive errors
2. **`processTicket('get-next')`** — claim highest-priority ticket
3. **`inferAction(ticket)`** — LLM routing (live) or deterministic map (dry-run)
4. **`executeAction()`** — dispatch to agent `execute()`
5. **`processTicket('update')`** — mark completed + store result
6. **`logState()`** — persist to `data/state.json`
7. **Reset context** every 100 ticks

```bash
npm start          # CLI daemon
npm run agent      # agent-core only (no commander)
```

---

## Safety (production)

- **`ACE_MODE=dry-run`** (default) — all external APIs simulated; safe to run locally
- **`ACE_MODE=live`** — real Stripe / Vercel / Supabase calls (set credentials in `.env`)
- Crypto arb is **detect + simulate only** — no autonomous fund movement
- AI code fixes write to `agents/self-maintain/fix-applied.js` for human review

---

## Environment

See `.env.example`. Key variables:

| Variable | Purpose |
|----------|---------|
| `ACE_MODE` | `dry-run` or `live` |
| `ACE_HEARTBEAT_MS` | Loop interval (default 30000) |
| `STRIPE_SECRET_KEY` | Billing |
| `STRIPE_MONTHLY_PRICE_ID` | R350/mo invoice price |
| `VERCEL_TOKEN` | Deploy / pause |
| `SUPABASE_ACCESS_TOKEN` | Project creation |
| `OPENAI_API_KEY` / `CURSOR_API_KEY` | LLM inference + fixes |

---

## Docker

```bash
docker compose -f docker/docker-compose.yml up --build
```

---

## Tests

```bash
npm test    # Jest smoke tests
```
