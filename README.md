<!-- METARANG-7LANG-HEADER-START -->
<!-- METARANG-DOC-REV: 2026-12-20T20:34:06Z | 8e96beff9210 -->
<div itemscope itemtype="https://schema.org/SoftwareSourceCode">
  <meta itemprop="name" content="WORLD-OF-METARANG / github-bale-router" />
  <meta itemprop="codeRepository" content="https://github.com/WORLD-OF-METARANG/github-bale-router" />
  <meta itemprop="programmingLanguage" content="JavaScript (Cloudflare Workers ESM), Shell, Node.js Test Runner" />
  <meta itemprop="version" content="AUDIT-v2026.12.19-R3" />
  <meta itemprop="inLanguage" content="en-US" />
</div>

![Audit Version](https://raw.githubusercontent.com/WORLD-OF-METARANG/audit-engine/main/badges/org-audit-version.svg) ![Org Repo Readiness](https://raw.githubusercontent.com/WORLD-OF-METARANG/audit-engine/main/badges/org-stability.svg) ![8 Operational Flows](https://raw.githubusercontent.com/WORLD-OF-METARANG/audit-engine/main/badges/org-operational-flows.svg)

**Official Languages (7/7):** [English](https://github.com/WORLD-OF-METARANG/github-bale-router/blob/main/README.md) · [فارسی](https://github.com/WORLD-OF-METARANG/github-bale-router/blob/main/docs/i18n/README.fa.md) · [العربية](https://github.com/WORLD-OF-METARANG/github-bale-router/blob/main/docs/i18n/README.ar.md) · [Русский](https://github.com/WORLD-OF-METARANG/github-bale-router/blob/main/docs/i18n/README.ru.md) · [简体中文](https://github.com/WORLD-OF-METARANG/github-bale-router/blob/main/docs/i18n/README.zh.md) · [Türkçe](https://github.com/WORLD-OF-METARANG/github-bale-router/blob/main/docs/i18n/README.tr.md) · [日本語](https://github.com/WORLD-OF-METARANG/github-bale-router/blob/main/docs/i18n/README.ja.md)

> **Architectural Role (`devops-cybersecurity` · `REPO-010`):** Unified Cloudflare Edge Worker (`metarang-github-bale-router`, alias `REPO-039`, `v2.2.0`) routing HMAC-verified GitHub webhooks and `BaleRouterRPC` fan-out calls across **WORLD-OF-METARANG** to Bale Messenger (`tapi.bale.ai`) with 3-bot failover, dual-layer semantic deduplication, 2-stage glossary-masked Persian translation, 22-column Media Briefs, and post-HTTP-200 KV delivery receipts.
<!-- METARANG-7LANG-HEADER-END -->

# `WORLD-OF-METARANG / github-bale-router` (`REPO-010`)

`github-bale-router` is the stateless **Edge Nervous System** notification plane for **WORLD-OF-METARANG** (`compatibility_date = "2026-12-01"`, `<100ms` webhook ACK via `ctx.waitUntil`). It ingests `WORLD-OF-METARANG` GitHub webhooks and Cloudflare Service Binding RPC calls from `task-hub`, `ci-actions`, `audit-engine`, and `metarang-media`, dispatching normalized plain-text cards to team working groups, central channels, and the Infrastructure Audit Group (`6129972728`).

---

## 1. Architectural Role & 4D Governance Taxonomy

- **3-Bot Plain-Text Failover Pool (`BALE_BOT_TOKEN_1..3`):** Distributes outbound `https://tapi.bale.ai/bot` calls with burst control (`BURST_WINDOW_MS = 1500`), KV cooldowns, zero `parse_mode: "Markdown"` errors, and `SAFE_TRUNCATE_LEN = 3950` (`MAX_BALE_LEN = 4096`).
- **Dual-Layer Semantic Deduplication (`180s`):** Combines an isolate `Map` (`PROD_ISOLATE_SEMANTIC_LOCKS`) with KV lock keys (`sem_msg:<chatId>:<hash>`, `expirationTtl: 180`) via `computeSemanticBaleHash()`, preventing duplicate concurrent `release` and `workflow_run` posts.
- **2-Stage Glossary-Masked Translation:** Masks protected terms (`DEFAULT_GLOSSARY` / KV overrides) and translates via Gemini (`GEMINI_API_KEY`) with Workers AI (`@cf/meta/m2m100-1.2b`) fallback.
- **Post-HTTP-200 KV Receipts & 22-Column Media Briefs:** Records 7-day (`604800s`) delivery receipts after Bale HTTP 200 (`GET /audit/bale-receipts`), suppresses `metarang-media` archive-bot noise, formats `Discussions_Queue` 22-column cards (YouTube Col T, Metaverse University Col U), and watches `ci-actions/configs/gate-status.json` for Kill-Switch alerts.

| Governance Dimension | Verified Ground-Truth Value | Evidence Source |
| :--- | :--- | :--- |
| **Repo ID & Alias** | `REPO-010` (alias `REPO-039`) · `WORLD-OF-METARANG/github-bale-router` | `audit-engine/catalog/index-40-repos.json` |
| **Version & Runtime** | `v2.2.0` (`metarang-github-bale-router`, ESM `type: "module"`) | `package.json`, `wrangler.toml` |
| **Dim 1 — Science Branch** | `devops-cybersecurity` (DNA: `notification-routing`) | `index-40-repos.json`, `metarang.dna.json` |
| **Dim 2 — Execution Plane** | `Edge-Worker` (`cloudflare-workers-kv-ai`) | `wrangler.toml`, `metarang.dna.json` |
| **Dim 3 — Criticality Tier** | `Tier-1-Mission-Critical` (`tier-1-core-runtime`) | `audit-engine`, `AGENTS.md` |
| **Dim 4 — Audit & Readiness** | `AUDIT-v2026.12.19-R3` · **`90%`** Readiness Score | `audit-engine` baseline |
| **Baseline Commit SHA** | `2cd784babb29c0be93b1f4ed50aaa70128201673` (`origin/main`) | `git rev-parse origin/main` |
| **License & Owner** | `AGPL-3.0-only` · `@hosseinqadiri` | `LICENSE`, `.github/CODEOWNERS` |
| **Code Footprint** | **21** files · `worker.js` **1,702** LOC · **1,827** source LOC · **2,218** total code LOC | AST & git tree scan |
| **Indexed Symbols & Tests** | **35** AST/workflow symbols · **2** test files (`391` LOC, **8** `node:test` cases) | `code-graph`, `npm test` |
| **Infra Audit Group** | `6129972728` (`INFRA_AUDIT_GROUP_ID`) | `worker.js:64,124` |
| **Atomic-Lock Peers** | `task-hub`, `ci-actions`, `audit-engine`, `metarang-media` | `code-graph` blast-radius |

---

## 2. Cross-Repository Architecture & Execution Flows

Breaking changes to `wrangler.toml`, `BaleRouterRPC`, or `kv-seed.json` impact atomic-lock peers (`task-hub`, `ci-actions`, `audit-engine`, `metarang-media`) and require `code-graph` verification.

### 2.1 Cross-Repository Topology & Blast-Radius Flowchart

```mermaid
flowchart LR
    subgraph Producers["Upstream Event & RPC Producers"]
        GH["GitHub Org Webhooks\n(Active WORLD-OF-METARANG Repos · 41)"]
        TH["task-hub Worker\n(Service Binding -> BaleRouterRPC)"]
        AE["audit-engine\n(Plane B Probes & Escalations)"]
    end

    subgraph EdgeWorker["github-bale-router v2.2.0 (Tier-1 · REPO-010)"]
        ING["fetch() Ingress\nHMAC-SHA256 · /admin/sync-repos · /audit/bale-receipts"]
        DEDUP["2-Layer Semantic Dedup\n180s Isolate Map + KV Hash Lock"]
        TR["2-Stage Translator\nGlossary Mask -> Gemini -> Workers AI m2m100"]
        POOL["3-Bot Failover Pool\nBALE_BOT_TOKEN_1..3 (Plain Text)"]
        RPC["BaleRouterRPC (WorkerEntrypoint)\nnotifyRepo · notifySubIssueFanout · notifyInfraAudit"]
        KV[("Cloudflare KV\nREPO_REGISTRY_KV")]
    end

    subgraph Destinations["Bale Messenger Groups (tapi.bale.ai)"]
        TEAM["Team Working Groups\n(Per-Repo Routing)"]
        MEDIA["Media & Central Channels\n(22-Column News Cards)"]
        INFRA["Infra Audit Group\n(6129972728)"]
    end

    GH -->|"POST / + X-Hub-Signature-256"| ING
    TH -->|"Cloudflare RPC"| RPC
    AE -->|"GET /audit/bale-receipts"| ING
    ING --> DEDUP --> TR --> POOL
    RPC --> POOL
    ING <--> KV
    POOL <--> KV
    POOL --> TEAM
    POOL --> MEDIA
    POOL --> INFRA
```

### 2.2 Operational Execution Sequence Diagram

```mermaid
sequenceDiagram
    autonumber
    participant GH as GitHub Org Webhook
    participant W as worker.js (Cloudflare Edge)
    participant KV as REPO_REGISTRY_KV
    participant AI as Gemini / Workers AI (m2m100)
    participant Bale as Bale Bot API (3-Bot Pool)

    GH->>W: POST / (X-GitHub-Event, X-Hub-Signature-256)
    W->>W: verifyGitHubSignature() (HMAC-SHA256 constant-time XOR)
    W-->>GH: 200 OK { accepted: true } (<100ms, ctx.waitUntil)
    W->>KV: resolveRepoConfig(repoName) & check semantic dedup lock (180s)
    W->>AI: translateTitle() with pre-masked glossary tokens
    AI-->>W: Normalized Persian technical summary
    W->>Bale: sendWithThreeBotPool() (Bot 1 -> Bot 2 -> Bot 3, no parse_mode)
    Bale-->>W: HTTP 200 { ok: true, result.message_id }
    W->>KV: recordVerifiedBaleReceipt() (7-day TTL)
```

---

## 3. Codebase Anatomy, Exported Symbols, HTTP Endpoints & `BaleRouterRPC`

### 3.1 Repository File Anatomy

| File Path | LOC | Role |
| :--- | :---: | :--- |
| `worker.js` | `1,702` | Monolithic ESM Worker: `fetch()`, HMAC-SHA256 auth, 2-layer dedup, 3-bot pool, 2-stage translator, 22-column Media Briefs, Kill-Switch watcher, KV receipts, and `BaleRouterRPC`. |
| `kv-seed.json` | `270` | `41` KV entries (`39` active repos + `repo:security-gate` alias -> `security-http3-api` + glossary config) synced via `/admin/sync-repos`. |
| `wrangler.toml` | `15` | Worker `metarang-github-bale-router`, `compatibility_date = "2026-12-01"`, KV `REPO_REGISTRY_KV` (`70b0f6ddd3694c09995fbe0a9b5aec7b`), `AI` binding, fallback IDs (`4812582801`). |
| `deploy.sh` | `65` | 5-step installer: Wrangler login, KV provisioning, 6 interactive secrets, `wrangler deploy`, and `curl` KV sync. |
| `tests/router.test.mjs` | `367` | `8` `node:test` cases verifying 39-repo KV coverage, aliases, RPC fan-out, Media Briefs, post-200 receipts, and same-millisecond dedup. |
| `tests/cf-loader.mjs` | `24` | `node:module` `registerHooks` shim mocking `cloudflare:workers` (`WorkerEntrypoint`) for native Node.js 22 testing. |
| `.github/workflows/metarang-core.yml` | `60` | Calls `ci-actions@v2` (`governance`, `auto-ci`, `domain-pr-gates`, `security-gate`, `ai-spec-gate`, `semantic-release`, `issue-guard`). |

### 3.2 Exported Symbols, HTTP Routes & `BaleRouterRPC` Methods

| Symbol / Route | Kind | Signature / Parameters | Responsibility |
| :--- | :--- | :--- | :--- |
| `default.fetch` | Default Export | `fetch(request, env, ctx)` | Routes `/audit/bale-receipts`, `/?test=1`, `/admin/sync-repos`, and `POST /` webhooks (`WORLD-OF-METARANG` only). |
| `BaleRouterRPC.notifyInfraAudit` | RPC Method | `notifyInfraAudit(text, meta)` | Delivers audit alerts directly to Group `6129972728` via the 3-bot pool. |
| `BaleRouterRPC.getAuditReceipts` | RPC Method | `getAuditReceipts()` | Returns `bale_recent_receipts` and `bale_failed_deliveries` from KV. |
| `BaleRouterRPC.notifyRepo` | RPC Method | `notifyRepo(repoName, text, meta)` | Resolves `repoName` via `resolveRepoConfig()` and notifies its team group. |
| `BaleRouterRPC.notifySubIssueFanout` | RPC Method | `notifySubIssueFanout(payload)` | Posts summary to `TASKS_AND_FEATURES` (`4894352955`) plus deduplicated per-chat cards. |
| `resolveRepoConfig` | Named Export | `resolveRepoConfig(repoName, env)` | Looks up `repo:<name>` in KV, resolves `alias_of`, hardcodes `audit-engine` -> `6129972728`. |
| `translateTitle` | Named Export | `translateTitle(title, env)` | Masks glossary terms, translates via Gemini or Workers AI `@cf/meta/m2m100-1.2b`, normalizes Persian. |
| `cleanSnippet` | Named Export | `cleanSnippet(str, maxLen = 500)` | Strips HTML comments/Markdown syntax and truncates safely for plain-text Bale cards. |
| `verifyGitHubSignature` | Named Export | `verifyGitHubSignature(payload, sig, secret)` | Web Crypto `HMAC-SHA256` verification using constant-time XOR comparison. |
| `CENTRAL_CHANNELS` | Named Export | `{ INFRA_AUDIT, TASKS_AND_FEATURES, RELEASES, SECURITY_AND_GATE, MAIN_PRS }` | Group IDs: `6129972728`, `4894352955`, `6418993466`, `5598386950`, `6245759076`. |
| `POST /` | HTTP Endpoint | `X-GitHub-Event`, `X-Hub-Signature-256` | ACKs webhooks (`ping` -> `PONG`) in `<100ms`; executes `processGitHubEvent()` async. |
| `GET /audit/bale-receipts` | HTTP Endpoint | `?disc=<num>` · `X-Audit-Key` / `Bearer` | Exposes verified post-200 KV delivery receipts and bot readiness telemetry. |
| `POST /admin/sync-repos` | HTTP Endpoint | `Authorization: Bearer <ADMIN_API_SECRET>` | Bulk-upserts `kv-seed.json` (`repo:*`, `config:*`) into `REPO_REGISTRY_KV`. |
| `GET /?test=1` | HTTP Endpoint | `?chat_id=<id>&bot=<1\|2\|3>&repo=<slug>` | Diagnostic health/bot probe (tracked under critical finding `SEC-BR-01`). |

Internal symbols indexed in `code-graph` (`35` total) also include `computeSemanticBaleHash`, `getSynchronousLockMap`, `shouldSuppressDuplicateBaleMessage`, `recordVerifiedBaleReceipt`, `isAuthorizedAuditRequest`, `processGitHubEvent`, `sendWithThreeBotPool`, `getGlossary`, `handleKillSwitchBanner`, `detectAffectedModules`, `handleAdminSync`, `handleTestRequest`, and `formatJalaliDateTime`.

---

## 4. Contract Verification Matrix & Usage Snippets

### 4.1 Ground-Truth Contract Verification Matrix

| Contract Property | Ground-Truth Value | Drift & Verification Notes |
| :--- | :--- | :--- |
| `kv_seed_total_entries` | `41` | `40` `repo:*` keys + `1` glossary config entry |
| `kv_seed_repo_keys` | `40` | `39` active repos + `1` legacy alias (`repo:security-gate`) |
| `kv_seed_has_audit_engine` | `false` | **Drift (`SEC-BR-04`):** relies on hardcoded fallback (`worker.js:1401-1403`) |
| `kv_seed_has_legacy_security_gate` | `true` | Points via `alias_of` to `security-http3-api` (`5598386950`) |
| `rpc_methods_exported` | `4` | `notifyInfraAudit`, `getAuditReceipts`, `notifyRepo`, `notifySubIssueFanout` |
| `named_exports` | `6` | `BaleRouterRPC`, `resolveRepoConfig`, `translateTitle`, `cleanSnippet`, `verifyGitHubSignature`, `CENTRAL_CHANNELS` |
| `http_endpoints` | `4` | `POST /`, `GET /audit/bale-receipts`, `POST /admin/sync-repos`, `GET /?test=1` |

### 4.2 Production Integration Snippets

```javascript
// Service Binding in consumer wrangler.toml:
// [[services]]
// binding = "BALE_ROUTER"
// service = "metarang-github-bale-router"
// entrypoint = "BaleRouterRPC"

export async function dispatchGovernanceFanout(env) {
  const fanout = await env.BALE_ROUTER.notifySubIssueFanout({
    task_uid: "MR-README-01-WAVE1",
    title: "7-Language README & AUDIT-v2026.12.19-R3 Rollout",
    fanout_mode: "SPLIT_PER_REPO",
    hub_issue_url: "https://github.com/WORLD-OF-METARANG/task-hub/issues/98",
    mirrored: [
      { repo: "WORLD-OF-METARANG/github-bale-router", url: "https://github.com/WORLD-OF-METARANG/github-bale-router/issues/13" }
    ]
  });
  const audit = await env.BALE_ROUTER.notifyInfraAudit(
    "AUDIT-v2026.12.19-R3: Plane B verification passed.",
    { audit_version: "AUDIT-v2026.12.19-R3" }
  );
  return { fanout, audit };
}
```

```bash
# Query verified post-HTTP-200 Bale receipts
curl -fsS "https://metarang-github-bale-router.<account>.workers.dev/audit/bale-receipts?disc=42" \
  -H "X-Audit-Key: ${AUDIT_API_KEY}" | jq '{ok, infra_audit_group_id, bots_configured}'

# Sync kv-seed.json (41 entries) to REPO_REGISTRY_KV
curl -fsS -X POST "https://metarang-github-bale-router.<account>.workers.dev/admin/sync-repos" \
  -H "Authorization: Bearer ${ADMIN_API_SECRET}" \
  -H "Content-Type: application/json" \
  --data-binary @kv-seed.json
```

---

## 5. Install, Deploy, KV Sync & Test Commands

Requires **Node.js 22+** and **Wrangler CLI**. Zero external `node_modules` dependencies are needed for tests.

```bash
# 1. Run mandatory 8-case test suite (zero npm install required)
npm test
# Runs: node --import ./tests/cf-loader.mjs --test tests/router.test.mjs

# 2. Local Cloudflare Workers dev preview
npx wrangler dev

# 3. Guided 5-step deployment (Wrangler auth -> KV -> 6 secrets -> deploy -> KV sync)
./deploy.sh

# 4. Manual secret provisioning & Worker deployment
for s in BALE_BOT_TOKEN_1 BALE_BOT_TOKEN_2 BALE_BOT_TOKEN_3 GITHUB_WEBHOOK_SECRET GEMINI_API_KEY ADMIN_API_SECRET AUDIT_API_KEY; do
  npx wrangler secret put "$s"
done
npx wrangler deploy
```

---

## 6. Environment, Bindings & Secret Configuration Matrix

Never commit credentials. Store all secrets via `npx wrangler secret put`.

| Variable / Binding | Type | Required | Default / Source | Purpose |
| :--- | :--- | :---: | :--- | :--- |
| `REPO_REGISTRY_KV` | KV Binding | Yes | `wrangler.toml` (`70b0f6ddd3694c09995fbe0a9b5aec7b`) | Repo mappings (`repo:*`), glossary, 180s dedup locks, cooldowns, 7-day receipts. |
| `AI` | Workers AI | Yes | `wrangler.toml` (`[ai]`) | Runs `@cf/meta/m2m100-1.2b` fallback translation when Gemini is unavailable. |
| `FALLBACK_DEV_CHAT_ID` | Plain Var | Yes | `"4812582801"` | Fallback Bale group ID when a repo has no KV entry. |
| `DEAD_LETTER_CHAT_ID` | Plain Var | Yes | `"4812582801"` | Dead-letter destination if all 3 bots exhaust retries. |
| `BALE_BOT_TOKEN_1` | Secret | Yes | `wrangler secret put` | Primary bot token (`<BALE_BOT_TOKEN_1>`) in 3-bot failover pool. |
| `BALE_BOT_TOKEN_2` | Secret | Yes | `wrangler secret put` | Secondary failover bot token (`<BALE_BOT_TOKEN_2>`). |
| `BALE_BOT_TOKEN_3` | Secret | Yes | `wrangler secret put` | Tertiary failover bot token (`<BALE_BOT_TOKEN_3>`). |
| `GITHUB_WEBHOOK_SECRET` | Secret | Yes | `wrangler secret put` | HMAC-SHA256 secret verifying `X-Hub-Signature-256` on `POST /`. |
| `GEMINI_API_KEY` | Secret | Optional | `wrangler secret put` | Primary English-to-Persian translator; falls back to `AI` binding if omitted. |
| `ADMIN_API_SECRET` | Secret | Yes | `wrangler secret put` | Bearer secret authorizing `POST /admin/sync-repos`. |
| `AUDIT_API_KEY` | Secret | Recommended | `wrangler secret put` | Dedicated `X-Audit-Key` / `Bearer` token for `GET /audit/bale-receipts`. |
| `WORKER_API_KEY` | Secret | Optional | `wrangler secret put` | Alternate service-to-service key accepted by `isAuthorizedAuditRequest()`. |

---

## 7. Zero-Override 4-Gate `ci-actions@v2` Governance & Forensic Audit

Every PR runs `.github/workflows/metarang-core.yml` against the **Zero-Override CI Gates** (`ci-actions@v2`):

1. **`governance`:** Enforces Conventional Commits, `git commit -s` DCO, `Citizen-ID`, `task-hub` issue link, and license checkboxes.
2. **`auto-ci` & `domain-pr-gates`:** Executes `npm test` (`8/8`), strict `LF` line endings, and JSON/YAML schema checks.
3. **`security-gate`:** Runs Gitleaks, Semgrep SAST, Trivy, and 40-char Action SHA pinning with zero inline scanner suppression annotations and zero `secrets: inherit`.
4. **`ai-spec-gate`:** Runs sequentially (`needs: [governance, security-gate]`) to validate PR changes against the linked `task-hub` specification.

### Active Forensic Audit Findings (`AUDIT-v2026.12.19-R3`)

| Finding ID | Severity | Location | Forensic Observation | Remediation Task-UID |
| :--- | :---: | :--- | :--- | :--- |
| **`SEC-BR-01`** | **CRITICAL** | `worker.js:193-195,1472-1519` | Unauthenticated `GET /?test=1&chat_id=<id>&bot=<1\|2\|3>` lets anonymous callers trigger 3-bot Bale messages, consume AI quota, and read `sample_kv_lookup`. | `MR-BR-01-LOCK-TEST-ENDPOINT` (**P0**) |
| **`SEC-BR-02`** | **HIGH** | `worker.js:223-228` | Fail-open HMAC check skips signature verification when `GITHUB_WEBHOOK_SECRET` is empty instead of failing closed (`500`/`401`). | `MR-BR-02-FAIL-CLOSED-HMAC` (**P0**) |
| **`SEC-BR-03`** | **HIGH** | `worker.js:82-89,1433-1436` | Non-constant-time `Array.includes()` / `!==` comparisons and secret domain reuse (`GITHUB_WEBHOOK_SECRET` accepted on audit reads). | `MR-BR-02-FAIL-CLOSED-HMAC` (**P0**) |
| **`SEC-BR-04`** | **HIGH** | `kv-seed.json` | Omits `repo:audit-engine` (`REPO-040`) while keeping legacy `repo:security-gate`, drifting from 41-repo KV parity. | `MR-BR-03-KV-40REPO-PARITY` (**P1**) |
| **`SEC-BR-05`** | **MEDIUM** | `worker.js:161-251` | No inbound rate-limit or payload-size cap before `request.text()` / `JSON.parse()`. | `MR-BR-04-MODULARIZE-WORKER` (**P1**) |

Roadmap debt items also track modularizing monolithic `worker.js` (`PERF-BR-01` -> `MR-BR-04-MODULARIZE-WORKER`), sharding single-key `bale_recent_receipts` RMW updates (`PERF-BR-02` -> `MR-BR-05-RECEIPT-SHARDING`), and pinning `wrangler` (`DEBT-BR-01`).

---

## 8. `task-hub` Issue-First Workflow, XP Attribution & Governance Vaults

**WORLD-OF-METARANG** links **Time-Tunnel SSO** identity (`Citizen-ID`) to the **XP Equity Ledger**:

1. **Issue-First Intake:** Never commit directly to `main`. Register or claim an issue in [`WORLD-OF-METARANG/task-hub`](https://github.com/WORLD-OF-METARANG/task-hub) to receive a `Task-UID` and mirrored sub-issue.
2. **Pre-Merge Blast-Radius Check:** Inspect `code-graph/snapshots/repos/github-bale-router.symbols.json` and call `dev_get_repo_topology_impact` (`ai-mcp-server`) or `get_repo_evidence_pack("github-bale-router")` (`audit-engine`) before modifying `BaleRouterRPC`, `wrangler.toml`, or `kv-seed.json`.
3. **Signed Delivery:** Document changes in `docs/tasks/<TASK-UID>/README.md`, pass `npm test`, sign with `git commit -s`, and include `Task-UID`, `Citizen-ID`, `Parent Hub Issue`, `Closes WORLD-OF-METARANG/github-bale-router#<issue>`, and DCO/License checkboxes in the PR body.
4. **XP Attribution:** Passing all 4 `ci-actions@v2` gates credits verified contributions in the **XP Equity Ledger** under your **Time-Tunnel SSO** profile.

### Cross-Repository Governance Vault References

| Vault / Peer | Artifact | Ecosystem Role |
| :--- | :--- | :--- |
| [`audit-engine`](https://github.com/WORLD-OF-METARANG/audit-engine) | `catalog/devops-cybersecurity/github-bale-router/FORENSIC_DOSSIER.md` | 408-signal forensic audit, Plane B probes, live SVG badges. |
| [`code-graph`](https://github.com/WORLD-OF-METARANG/code-graph) | `snapshots/repos/github-bale-router.symbols.json` | 35-symbol AST snapshot & blast-radius graph. |
| [`repo-topology`](https://github.com/WORLD-OF-METARANG/repo-topology) | `topology/repos.json` & `agents-guides/github-bale-router.GEMINI.md` | Canonical 41-repo topology registry mirrored in `kv-seed.json`. |
| [`task-hub`](https://github.com/WORLD-OF-METARANG/task-hub) | Master Issues & `BaleRouterRPC` Fan-Out Worker | Single point of entry for `Task-UID` governance & XP attribution. |
| [`ci-actions`](https://github.com/WORLD-OF-METARANG/ci-actions) | `@v2` Reusable Workflows & `configs/gate-status.json` | Zero-Override 4-gate engine & Kill-Switch source. |
| [`metarang-media`](https://github.com/WORLD-OF-METARANG/metarang-media) | Discussions & 22-Col `Discussions_Queue` | Source for translated 22-column Actionable Media Briefs. |
| [`i18n-engine`](https://github.com/WORLD-OF-METARANG/i18n-engine) & [`shared-contracts`](https://github.com/WORLD-OF-METARANG/shared-contracts) | 7-Locale Parity & Canonical Contracts | 7-language standard (`en, fa, ar, ru, zh, tr, ja`) and shared schemas. |

Licensed under **GNU Affero General Public License v3.0 (`AGPL-3.0-only`)**.

---

<!-- METARANG-GOV-GRAPH:START -->
## Live Governance, Cross-Repo Topology & Master Sheet Graph

![GOV-STAGE-11](https://img.shields.io/badge/Governance-PR_%E2%86%92_main_(ci--actions%40v2)-10b981)

- **Canonical Role & Layer:** `github-bale-router` · `edge` / `notification-routing` (`ci_profile: cloudflare-worker`) — Zero-KV Cloudflare Worker GitHub-to-Bale bilingual router & 3-bot failover | مسیریاب دوزبانه گیت‌هاب به بله با صفر نوشتن KV و افزونگی سه‌رباتی متارنگ
- **GOV-STAGE-11 Delivery Route:** Direct governance-gated `PR -> main` (`dokploy_stage_enabled: false`)
- **Governance Control Plane:** [`.github`](https://github.com/WORLD-OF-METARANG/.github) · [`task-hub`](https://github.com/WORLD-OF-METARANG/task-hub) · [`ci-actions`](https://github.com/WORLD-OF-METARANG/ci-actions) · [`executive-specs`](https://github.com/WORLD-OF-METARANG/executive-specs) · [`repo-topology`](https://github.com/WORLD-OF-METARANG/repo-topology) · [`code-graph`](https://github.com/WORLD-OF-METARANG/code-graph) · [`audit-engine`](https://github.com/WORLD-OF-METARANG/audit-engine) · [`ai-mcp-server`](https://github.com/WORLD-OF-METARANG/ai-mcp-server) · [`github-bale-router`](https://github.com/WORLD-OF-METARANG/github-bale-router) · [`core-algorithms`](https://github.com/WORLD-OF-METARANG/core-algorithms) · [Living Constitution `v2.3.0`](https://github.com/WORLD-OF-METARANG/executive-specs/blob/main/constitution/governance-constitution.json)
- **Upstream Providers:** [`ci-actions`](https://github.com/WORLD-OF-METARANG/ci-actions)
- **Downstream Consumers (`LOCKSTEP` Peers):** [`code-graph`](https://github.com/WORLD-OF-METARANG/code-graph)
- **Cataloged Core Algorithms (`GOV-ALGO-10`):** [`ALG-SEC-05`](https://github.com/WORLD-OF-METARANG/github-bale-router/blob/main/worker.js#L208-L228) (shouldSuppressDuplicateBaleMessage) · [Central Registry](https://github.com/WORLD-OF-METARANG/core-algorithms/blob/main/catalog/algorithms-registry.json)
- **Live 10-Tab Master Google Sheet (Public Commenter Deep-Links):** [1. `Discussions_Queue`](https://docs.google.com/spreadsheets/d/1kl5UEoJtUgxh6dbB0bJGO4TcqtfdxfSO4j-r-L9JrFk/edit?usp=sharing&gid=1003#gid=1003) · [2. `Repo_Registry`](https://docs.google.com/spreadsheets/d/1kl5UEoJtUgxh6dbB0bJGO4TcqtfdxfSO4j-r-L9JrFk/edit?usp=sharing&gid=0#gid=0) · [3. `Issues_Queue`](https://docs.google.com/spreadsheets/d/1kl5UEoJtUgxh6dbB0bJGO4TcqtfdxfSO4j-r-L9JrFk/edit?usp=sharing&gid=1002#gid=1002) · [4. `Dashboard_Summary`](https://docs.google.com/spreadsheets/d/1kl5UEoJtUgxh6dbB0bJGO4TcqtfdxfSO4j-r-L9JrFk/edit?usp=sharing&gid=1001#gid=1001) · [5. `Repo_Readmes_Master`](https://docs.google.com/spreadsheets/d/1kl5UEoJtUgxh6dbB0bJGO4TcqtfdxfSO4j-r-L9JrFk/edit?usp=sharing&gid=656180027#gid=656180027) · [6. `Org_Audit_Snapshots`](https://docs.google.com/spreadsheets/d/1kl5UEoJtUgxh6dbB0bJGO4TcqtfdxfSO4j-r-L9JrFk/edit?usp=sharing&gid=1005#gid=1005) · [7. `Contributors_Master`](https://docs.google.com/spreadsheets/d/1kl5UEoJtUgxh6dbB0bJGO4TcqtfdxfSO4j-r-L9JrFk/edit?usp=sharing&gid=483767247#gid=483767247) · [8. `Forensic_Bugs_Tracker`](https://docs.google.com/spreadsheets/d/1kl5UEoJtUgxh6dbB0bJGO4TcqtfdxfSO4j-r-L9JrFk/edit?usp=sharing&gid=491700838#gid=491700838) · [9. `Historical_Tasks_Catalog`](https://docs.google.com/spreadsheets/d/1kl5UEoJtUgxh6dbB0bJGO4TcqtfdxfSO4j-r-L9JrFk/edit?usp=sharing&gid=25717900#gid=25717900) · [10. `Core_Algorithms_Registry`](https://docs.google.com/spreadsheets/d/1kl5UEoJtUgxh6dbB0bJGO4TcqtfdxfSO4j-r-L9JrFk/edit?usp=sharing&gid=1804485187#gid=1804485187)
<!-- METARANG-GOV-GRAPH:END -->
