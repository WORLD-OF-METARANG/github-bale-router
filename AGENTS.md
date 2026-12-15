# AI Agent Engineering Guide — `WORLD-OF-METARANG/github-bale-router`

This repository is the unified Cloudflare Worker GitHub-to-Bale Enterprise Router (`v2.2.0`) for all 39 active **WORLD-OF-METARANG** repositories. Machine-readable metadata resides in `metarang.dna.json`.

## 1. Architectural Identity & Criticality
- **Layer / Group:** `edge` / `DevOps & Security`
- **Criticality Tier:** `tier-1-core-runtime`
- **Deployment Plane:** `cloudflare-workers-kv-ai`

## 2. Pre-Merge Atomic Refactor Guards
- **Atomic Lock Peers:** `task-hub`, `ci-actions`
- **Invariants:** `kv-seed.json` MUST cover 100% of active repositories in `repo-topology/topology/repos.json`, enforce 3-bot failover without `parse_mode: "Markdown"`, and expose `BaleRouterRPC` (`notifyRepo`, `notifySubIssueFanout`) for `task-hub` fan-out notifications.

## 3. Mandatory Verification Commands
- `npm test`
