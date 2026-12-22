# GEMINI.md — Canonical AI Agent & Gemini CLI Context (`WORLD-OF-METARANG/github-bale-router` · `REPO-010`)

> **Audit Release:** `AUDIT-v2026.12.19-R3` · **Baseline Commit:** `2cd784babb29c0be93b1f4ed50aaa70128201673`  
> **Forensic Vault Reference:** `WORLD-OF-METARANG/audit-engine/catalog/devops-cybersecurity/github-bale-router/FORENSIC_DOSSIER.md`

## 1. Repository Identity, 4D Taxonomy & Blast Radius
- **Repository:** `WORLD-OF-METARANG/github-bale-router` (`REPO-010` / operational alias `REPO-039`) · License `AGPL-3.0-only`
- **Science Branch:** `devops-cybersecurity`
- **Execution Plane:** `Edge-Worker` (`cloudflare-workers-kv-ai`)
- **Criticality Tier:** `Tier-1-Mission-Critical` (`90%` Audit Readiness Score)
- **Source Footprint:** `21` tracked files, `1,827` source/workflow LOC (`2,218` total code LOC), `2` test file(s) (`8` test cases), **`35` indexed symbols**.
- **Atomic-Lock Peers:** `task-hub`, `ci-actions`, `audit-engine`, `metarang-media`.

## 2. Ground-Truth Module Boundaries & Active Security Alerts
- **`.github/workflows/metarang-core.yml` (`60` LOC, `workflow`):** `MetaRang Unified Governance & CI`
- **`deploy.sh` (`65` LOC, `config_or_script`):** `deploy.sh`
- **`worker.js` (`1702` LOC, `javascript`):** `PROD_ISOLATE_SEMANTIC_LOCKS`, `ENV_KV_SEMANTIC_LOCKS`, `SEMANTIC_DEDUP_WINDOW_MS`, `computeSemanticBaleHash`, `getSynchronousLockMap`, `shouldSuppressDuplicateBaleMessage`, `INFRA_AUDIT_GROUP_ID`, `recordVerifiedBaleReceipt`

### Active Forensic Alerts (`AUDIT-v2026.12.19-R3`)
- **`SEC-BR-01` (CRITICAL)** — `worker.js:193-195,1472-1519`: Unauthenticated diagnostic endpoint `GET /?test=1&chat_id=<id>&bot=<1|2|3>` allows any anonymous caller to send arbitrary Bale messages via the production 3-bot pool, invoke Gemini/Workers AI translation, and disclose KV repo configs (`sample_kv_lookup`).
- **`SEC-BR-02` (HIGH)** — `worker.js:223-228`: Fail-open HMAC verification: `if (env.GITHUB_WEBHOOK_SECRET)` skips webhook signature verification completely when `GITHUB_WEBHOOK_SECRET` is unset or empty instead of failing closed with HTTP 500/401.
- **`SEC-BR-03` (HIGH)** — `worker.js:82-89,1433-1436`: `isAuthorizedAuditRequest()` uses non-constant-time `Array.includes()` and accepts `GITHUB_WEBHOOK_SECRET` as an audit read key (violating secret domain separation); `handleAdminSync()` uses non-constant-time `!==` against `ADMIN_API_SECRET`.
- **`SEC-BR-04` (HIGH)** — `kv-seed.json`: `kv-seed.json` omits `repo:audit-engine` (`REPO-040`) while keeping legacy `repo:security-gate`, violating the 100% active-repository KV coverage invariant in `AGENTS.md`.

## 3. Mandatory Verification & Governance Workflow
- **No Direct Main Commits:** Every change requires an approved `WORLD-OF-METARANG/task-hub` `Task-UID`, DCO sign-off (`git commit -s`), valid `Citizen-ID`, and `Closes WORLD-OF-METARANG/github-bale-router#<issue>`.
- **Mandatory Local Verification Command:**
  ```bash
  npm test
  ```
- **Zero-Override Invariants:** Enforce LF line endings, 40-char Commit SHA pinning for all third-party GitHub Actions, SHA-256 digests (`hashlib.sha256`), and zero inline SAST or secret-scanner bypass annotations.

## 4. Autonomous Gemini CLI & MCP Tooling
- Inspect `code-graph/snapshots/repos/github-bale-router.symbols.json` and call `get_repo_evidence_pack("github-bale-router")` on `audit-engine/mcp/polyrepo-stdio-server.mjs` or `dev_get_repo_topology_impact` on `ai-mcp-server` (`/mcp/dev`) before changing any contract, workflow, or policy boundary.

---

<!-- METARANG-GOV-GRAPH:START -->
## Live Governance Graph & Agent Preflight (`v2.3.0`)
- **Preflight CLI:** `python3 ../task-hub/scripts/metarang_preflight.py --repos github-bale-router --format markdown --live-leases`
- **Edge MCP Tool:** `metarang_get_live_governance_context({ "repos": ["github-bale-router"] })`
- **Living Constitution:** [`governance-constitution.json`](https://github.com/WORLD-OF-METARANG/executive-specs/blob/main/constitution/governance-constitution.json) (`v2.3.0` · `AE-MOD-01`, `AE-HC-02`, `GOV-STAGE-11`, `GOV-RCA-12`)
- **GOV-STAGE-11 Branch Rule:** Non-Dokploy repository (`dokploy_stage_enabled: false`): open DCO-signed PRs directly against `main` with `ci-actions@v2` gates.
- **Upstream Providers:** `ci-actions` · **Downstream `LOCKSTEP` Consumers:** `code-graph`
- **Cataloged `ALG-*` Guards (`CG-ALGO-01`):** `ALG-SEC-05` ([registry](https://github.com/WORLD-OF-METARANG/core-algorithms/blob/main/catalog/algorithms-registry.json))
- **Local Verification Commands:** `npm test`
- **Master Google Sheet (10 Live Commenter Tabs):** [Discussions_Queue](https://docs.google.com/spreadsheets/d/1kl5UEoJtUgxh6dbB0bJGO4TcqtfdxfSO4j-r-L9JrFk/edit?usp=sharing&gid=1003#gid=1003) · [Repo_Registry](https://docs.google.com/spreadsheets/d/1kl5UEoJtUgxh6dbB0bJGO4TcqtfdxfSO4j-r-L9JrFk/edit?usp=sharing&gid=0#gid=0) · [Issues_Queue](https://docs.google.com/spreadsheets/d/1kl5UEoJtUgxh6dbB0bJGO4TcqtfdxfSO4j-r-L9JrFk/edit?usp=sharing&gid=1002#gid=1002) · [Dashboard_Summary](https://docs.google.com/spreadsheets/d/1kl5UEoJtUgxh6dbB0bJGO4TcqtfdxfSO4j-r-L9JrFk/edit?usp=sharing&gid=1001#gid=1001) · [Repo_Readmes_Master](https://docs.google.com/spreadsheets/d/1kl5UEoJtUgxh6dbB0bJGO4TcqtfdxfSO4j-r-L9JrFk/edit?usp=sharing&gid=656180027#gid=656180027) · [Org_Audit_Snapshots](https://docs.google.com/spreadsheets/d/1kl5UEoJtUgxh6dbB0bJGO4TcqtfdxfSO4j-r-L9JrFk/edit?usp=sharing&gid=1005#gid=1005) · [Contributors_Master](https://docs.google.com/spreadsheets/d/1kl5UEoJtUgxh6dbB0bJGO4TcqtfdxfSO4j-r-L9JrFk/edit?usp=sharing&gid=483767247#gid=483767247) · [Forensic_Bugs_Tracker](https://docs.google.com/spreadsheets/d/1kl5UEoJtUgxh6dbB0bJGO4TcqtfdxfSO4j-r-L9JrFk/edit?usp=sharing&gid=491700838#gid=491700838) · [Historical_Tasks_Catalog](https://docs.google.com/spreadsheets/d/1kl5UEoJtUgxh6dbB0bJGO4TcqtfdxfSO4j-r-L9JrFk/edit?usp=sharing&gid=25717900#gid=25717900) · [Core_Algorithms_Registry](https://docs.google.com/spreadsheets/d/1kl5UEoJtUgxh6dbB0bJGO4TcqtfdxfSO4j-r-L9JrFk/edit?usp=sharing&gid=1804485187#gid=1804485187)
<!-- METARANG-GOV-GRAPH:END -->
