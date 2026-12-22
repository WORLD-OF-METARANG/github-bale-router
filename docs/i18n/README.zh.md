<!-- METARANG-7LANG-HEADER-START -->
<!-- METARANG-DOC-REV: 2026-12-20T20:34:06Z | 8e96beff9210 -->
<div dir="ltr" lang="zh-CN" itemscope itemtype="https://schema.org/SoftwareSourceCode">
  <meta itemprop="name" content="WORLD-OF-METARANG / github-bale-router" />
  <meta itemprop="codeRepository" content="https://github.com/WORLD-OF-METARANG/github-bale-router" />
  <meta itemprop="programmingLanguage" content="JavaScript (Cloudflare Workers ESM), Shell, Node.js Test Runner" />
  <meta itemprop="version" content="AUDIT-v2026.12.19-R3" />
  <meta itemprop="inLanguage" content="zh-CN" />
</div>

![Audit Version](https://raw.githubusercontent.com/WORLD-OF-METARANG/audit-engine/main/badges/org-audit-version.svg) ![Org Repo Readiness](https://raw.githubusercontent.com/WORLD-OF-METARANG/audit-engine/main/badges/org-stability.svg) ![8 Operational Flows](https://raw.githubusercontent.com/WORLD-OF-METARANG/audit-engine/main/badges/org-operational-flows.svg)

**官方语言 (7/7):** [English](../../README.md) · [فارسی](README.fa.md) · [العربية](README.ar.md) · [Русский](README.ru.md) · [简体中文](README.zh.md) · [Türkçe](README.tr.md) · [日本語](README.ja.md)

> **架构角色 (`devops-cybersecurity` · `REPO-010`)：** 统一 Cloudflare 边缘 Worker（`metarang-github-bale-router`，运行别名 `REPO-039`，`v2.2.0`），负责将 **Metarang 国际开源元宇宙** 内经 HMAC 验签的 GitHub 组织 Webhook 及内部 `BaleRouterRPC` 分发调用路由至 Bale 群组（`tapi.bale.ai`），具备三机器人容灾池、双层语义去重、两阶段术语掩码波斯语翻译、22 列媒体简报与 HTTP 200 后 KV 送达回执。
<!-- METARANG-7LANG-HEADER-END -->

# `WORLD-OF-METARANG / github-bale-router` (`REPO-010`)

`github-bale-router` 是 **Metarang 国际开源元宇宙** 的无状态 **边缘神经系统 (Edge Nervous System)** 通知平面（`compatibility_date = "2026-12-01"`，通过 `ctx.waitUntil` 实现 `<100ms` Webhook 响应确认）。它接收来自 `WORLD-OF-METARANG` 组织的 GitHub Webhook 以及来自 `task-hub`、`ci-actions`、`audit-engine` 和 `metarang-media` 的 Cloudflare Service Binding RPC 调用，将标准化纯文本通知卡片分发至各团队工作群、中央治理频道与基础设施审计群（`6129972728`）。

---

## 1. 架构角色与四维治理分类体系 (4D Governance Taxonomy)

- **三机器人纯文本容灾池 (`BALE_BOT_TOKEN_1..3`)：** 在突发流量控制（`BURST_WINDOW_MS = 1500`）与 KV 冷却退避下均衡调用 `https://tapi.bale.ai/bot`，彻底移除 `parse_mode: "Markdown"`（消除 HTTP 400 错误），并在 `SAFE_TRUNCATE_LEN = 3950`（`MAX_BALE_LEN = 4096`）处安全截断。
- **双层语义去重 (`180s`)：** 结合内存 Isolate `Map`（`PROD_ISOLATE_SEMANTIC_LOCKS`）与分布式 KV 内容哈希锁（`sem_msg:<chatId>:<hash>`，`expirationTtl: 180`），通过 `computeSemanticBaleHash()` 拦截同毫秒到达的重复 `release` 与 `workflow_run` 推送。
- **两阶段术语掩码翻译：** 使用 `DEFAULT_GLOSSARY` 与 KV 词表覆盖保护专有术语，优先调用 Gemini（`GEMINI_API_KEY`）翻译并自动回退至 Workers AI（`@cf/meta/m2m100-1.2b`）。
- **HTTP 200 后 KV 送达回执与 22 列媒体简报：** 在 Bale 返回 HTTP 200 后写入 7 天（`604800s`）KV 凭证（`GET /audit/bale-receipts`），抑制 `metarang-media` 归档机器人噪声，生成 `Discussions_Queue` 22 列卡片（YouTube T 列、Metaverse University U 列），并监控 `ci-actions/configs/gate-status.json` 触发紧急熔断（Kill-Switch）横幅。

| 治理维度 | 源码核实真值 (Ground-Truth) | 权威证据来源 |
| :--- | :--- | :--- |
| **仓库 ID 与别名** | `REPO-010`（运行别名 `REPO-039`）· `WORLD-OF-METARANG/github-bale-router` | `audit-engine/catalog/index-40-repos.json` |
| **版本与运行时** | `v2.2.0`（`metarang-github-bale-router`，ESM `type: "module"`） | `package.json`, `wrangler.toml` |
| **维度 1 — 学科分支** | `devops-cybersecurity`（DNA 域：`notification-routing`） | `index-40-repos.json`, `metarang.dna.json` |
| **维度 2 — 执行平面** | `Edge-Worker`（`cloudflare-workers-kv-ai`） | `wrangler.toml`, `metarang.dna.json` |
| **维度 3 — 关键等级** | `Tier-1-Mission-Critical`（`tier-1-core-runtime`） | `audit-engine`, `AGENTS.md` |
| **维度 4 — 审计版本与就绪度** | `AUDIT-v2026.12.19-R3` · 就绪评分 **`90%`** | `audit-engine` 基线 |
| **基线提交 SHA** | `2cd784babb29c0be93b1f4ed50aaa70128201673`（`origin/main`） | `git rev-parse origin/main` |
| **许可证与负责人** | `AGPL-3.0-only` · `@hosseinqadiri` | `LICENSE`, `.github/CODEOWNERS` |
| **代码规模** | **21** 文件 · `worker.js` **1,702** LOC · **1,827** 源码 LOC · **2,218** 总代码 LOC | AST 与 Git 树扫描 |
| **索引符号与测试** | **35** 个 AST/工作流符号 · **2** 测试文件（`391` LOC，**8** 个 `node:test` 用例） | `code-graph`, `npm test` |
| **基础设施审计群** | `6129972728`（`INFRA_AUDIT_GROUP_ID`） | `worker.js:64,124` |
| **原子锁对等仓库** | `task-hub`, `ci-actions`, `audit-engine`, `metarang-media` | `code-graph` 爆炸半径图 |

---

## 2. 跨仓库架构与执行流

对 `wrangler.toml`、`BaleRouterRPC` 或 `kv-seed.json` 的破坏性变更会直接影响原子锁对等仓库（`task-hub`、`ci-actions`、`audit-engine`、`metarang-media`），合并前必须通过 `code-graph` 影响面验证。

### 2.1 跨仓库拓扑与爆炸半径流程图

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

### 2.2 运行时执行时序图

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

## 3. 代码库解剖、导出符号、HTTP 端点与 `BaleRouterRPC` 接口

### 3.1 仓库文件结构

| 文件路径 | LOC | 职责说明 |
| :--- | :---: | :--- |
| `worker.js` | `1,702` | 单体 ESM Worker：包含 `fetch()`、HMAC-SHA256 验签、双层去重、三机器人池、两阶段翻译、22 列媒体简报、Kill-Switch 监控、KV 回执与 `BaleRouterRPC`。 |
| `kv-seed.json` | `270` | `41` 条 KV 记录（`39` 个活跃仓库 + 历史别名 `repo:security-gate` -> `security-http3-api` + 术语词表），经 `/admin/sync-repos` 批量写入。 |
| `wrangler.toml` | `15` | 声明 Worker `metarang-github-bale-router`、`compatibility_date = "2026-12-01"`、KV `REPO_REGISTRY_KV`（`70b0f6ddd3694c09995fbe0a9b5aec7b`）、`AI` 绑定及兜底群号（`4812582801`）。 |
| `deploy.sh` | `65` | 5 步部署脚本：Wrangler 登录校验、创建 KV、交互录入 6 个密钥、执行 `wrangler deploy` 与 `curl` KV 同步。 |
| `tests/router.test.mjs` | `367` | `8` 个 `node:test` 用例，覆盖 39 仓库 KV 完整性、别名解析、RPC 分发、媒体简报、200 后回执与同毫秒并发去重。 |
| `tests/cf-loader.mjs` | `24` | `node:module` `registerHooks` 加载器垫片，模拟 `cloudflare:workers`（`WorkerEntrypoint`）以支持 Node.js 22 原生测试。 |
| `.github/workflows/metarang-core.yml` | `60` | 统一调用 `ci-actions@v2`（`governance`、`auto-ci`、`domain-pr-gates`、`security-gate`、`ai-spec-gate`、`semantic-release`、`issue-guard`）。 |

### 3.2 完整导出符号、HTTP 路由与 `BaleRouterRPC` 方法表

| 符号 / 路由 | 类型 | 签名 / 参数 | 职责 |
| :--- | :--- | :--- | :--- |
| `default.fetch` | 默认导出 | `fetch(request, env, ctx)` | 路由 `/audit/bale-receipts`、`/?test=1`、`/admin/sync-repos` 与 `POST /` Webhook（仅限 `WORLD-OF-METARANG`）。 |
| `BaleRouterRPC.notifyInfraAudit` | RPC 方法 | `notifyInfraAudit(text, meta)` | 通过三机器人池直接向基础设施审计群 `6129972728` 发送告警。 |
| `BaleRouterRPC.getAuditReceipts` | RPC 方法 | `getAuditReceipts()` | 从 KV 读取 `bale_recent_receipts` 与 `bale_failed_deliveries`。 |
| `BaleRouterRPC.notifyRepo` | RPC 方法 | `notifyRepo(repoName, text, meta)` | 通过 `resolveRepoConfig()` 解析目标仓库并推送至对应团队群。 |
| `BaleRouterRPC.notifySubIssueFanout` | RPC 方法 | `notifySubIssueFanout(payload)` | 向 `TASKS_AND_FEATURES`（`4894352955`）发汇总卡片，并按群去重分发子任务卡片。 |
| `resolveRepoConfig` | 具名导出 | `resolveRepoConfig(repoName, env)` | 查询 KV `repo:<name>`、解析 `alias_of`，并硬编码 `audit-engine` -> `6129972728`。 |
| `translateTitle` | 具名导出 | `translateTitle(title, env)` | 术语掩码、调用 Gemini 或 Workers AI `@cf/meta/m2m100-1.2b` 翻译并做波斯语后归一化。 |
| `cleanSnippet` | 具名导出 | `cleanSnippet(str, maxLen = 500)` | 清理 HTML 注释与 Markdown 标记并安全截断为纯文本 Bale 卡片内容。 |
| `verifyGitHubSignature` | 具名导出 | `verifyGitHubSignature(payload, sig, secret)` | 基于 Web Crypto 的 `HMAC-SHA256` 常量时间 XOR 验签。 |
| `CENTRAL_CHANNELS` | 具名导出 | `{ INFRA_AUDIT, TASKS_AND_FEATURES, RELEASES, SECURITY_AND_GATE, MAIN_PRS }` | 中央群组 ID：`6129972728`、`4894352955`、`6418993466`、`5598386950`、`6245759076`。 |
| `POST /` | HTTP 端点 | `X-GitHub-Event`, `X-Hub-Signature-256` | `<100ms` 确认 Webhook（`ping` -> `PONG`）并异步执行 `processGitHubEvent()`。 |
| `GET /audit/bale-receipts` | HTTP 端点 | `?disc=<num>` · `X-Audit-Key` / `Bearer` | 返回 HTTP 200 后 KV 送达回执与机器人就绪遥测数据。 |
| `POST /admin/sync-repos` | HTTP 端点 | `Authorization: Bearer <ADMIN_API_SECRET>` | 批量同步 `kv-seed.json`（`repo:*`、`config:*`）到 `REPO_REGISTRY_KV`。 |
| `GET /?test=1` | HTTP 端点 | `?chat_id=<id>&bot=<1\|2\|3>&repo=<slug>` | 诊断探测与测试发信端点（已记录在严重审计项 `SEC-BR-01`）。 |

`code-graph` 索引的内部核心符号（共 `35` 个）还包括 `computeSemanticBaleHash`、`getSynchronousLockMap`、`shouldSuppressDuplicateBaleMessage`、`recordVerifiedBaleReceipt`、`isAuthorizedAuditRequest`、`processGitHubEvent`、`sendWithThreeBotPool`、`getGlossary`、`handleKillSwitchBanner`、`detectAffectedModules`、`handleAdminSync`、`handleTestRequest` 与 `formatJalaliDateTime`。

---

## 4. 契约校验矩阵与生产集成代码片段

### 4.1 源码契约校验矩阵

| 契约属性 | 核实真值 | 校验与漂移说明 (Drift) |
| :--- | :--- | :--- |
| `kv_seed_total_entries` | `41` | `40` 个 `repo:*` 键 + `1` 个翻译术语表配置 |
| `kv_seed_repo_keys` | `40` | `39` 个活跃仓库 + `1` 个历史别名（`repo:security-gate`） |
| `kv_seed_has_audit_engine` | `false` | **漂移 (`SEC-BR-04`)：** 当前依赖 `worker.js:1401-1403` 硬编码回退 |
| `kv_seed_has_legacy_security_gate` | `true` | 通过 `alias_of` 指向 `security-http3-api`（`5598386950`） |
| `rpc_methods_exported` | `4` | `notifyInfraAudit`, `getAuditReceipts`, `notifyRepo`, `notifySubIssueFanout` |
| `named_exports` | `6` | `BaleRouterRPC`, `resolveRepoConfig`, `translateTitle`, `cleanSnippet`, `verifyGitHubSignature`, `CENTRAL_CHANNELS` |
| `http_endpoints` | `4` | `POST /`, `GET /audit/bale-receipts`, `POST /admin/sync-repos`, `GET /?test=1` |

### 4.2 真实调用示例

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
# 查询 Bale HTTP 200 后的已验证 KV 送达回执
curl -fsS "https://metarang-github-bale-router.<account>.workers.dev/audit/bale-receipts?disc=42" \
  -H "X-Audit-Key: ${AUDIT_API_KEY}" | jq '{ok, infra_audit_group_id, bots_configured}'

# 批量同步 kv-seed.json（41 条记录）至 REPO_REGISTRY_KV
curl -fsS -X POST "https://metarang-github-bale-router.<account>.workers.dev/admin/sync-repos" \
  -H "Authorization: Bearer ${ADMIN_API_SECRET}" \
  -H "Content-Type: application/json" \
  --data-binary @kv-seed.json
```

---

## 5. 安装、部署、KV 同步与测试命令

运行需要 **Node.js 22+** 与 **Wrangler CLI**。本地测试无需任何第三方 `node_modules` 依赖。

```bash
# 1. 运行强制 8 项单元测试（无需 npm install）
npm test
# Runs: node --import ./tests/cf-loader.mjs --test tests/router.test.mjs

# 2. 启动本地 Cloudflare Workers 开发预览
npx wrangler dev

# 3. 执行 5 步交互式生产部署（登录 -> KV -> 6 个密钥 -> 部署 -> KV 同步）
./deploy.sh

# 4. 手动配置密钥并部署 Worker
for s in BALE_BOT_TOKEN_1 BALE_BOT_TOKEN_2 BALE_BOT_TOKEN_3 GITHUB_WEBHOOK_SECRET GEMINI_API_KEY ADMIN_API_SECRET AUDIT_API_KEY; do
  npx wrangler secret put "$s"
done
npx wrangler deploy
```

---

## 6. 环境变量、绑定与密钥配置矩阵

严禁将凭证提交至仓库；所有密钥必须仅通过 `npx wrangler secret put` 写入。

| 名称 | 类型 | 必填 | 默认值 / 来源 | 运行用途 |
| :--- | :--- | :---: | :--- | :--- |
| `REPO_REGISTRY_KV` | KV 绑定 | 是 | `wrangler.toml`（`70b0f6ddd3694c09995fbe0a9b5aec7b`） | 存储 `repo:*` 映射、术语表、180s 去重锁、冷却标记与 7 天回执。 |
| `AI` | Workers AI | 是 | `wrangler.toml`（`[ai]`） | 在 Gemini 不可用时执行 `@cf/meta/m2m100-1.2b` 回退翻译。 |
| `FALLBACK_DEV_CHAT_ID` | 明文变量 | 是 | `"4812582801"` | 仓库无 KV 记录时的默认兜底 Bale 群 ID。 |
| `DEAD_LETTER_CHAT_ID` | 明文变量 | 是 | `"4812582801"` | 三个机器人重试均失败后的死信告警目标群。 |
| `BALE_BOT_TOKEN_1` | 加密密钥 | 是 | `wrangler secret put` | 三机器人池主机器人令牌（`<BALE_BOT_TOKEN_1>`）。 |
| `BALE_BOT_TOKEN_2` | 加密密钥 | 是 | `wrangler secret put` | 第二容灾机器人令牌（`<BALE_BOT_TOKEN_2>`）。 |
| `BALE_BOT_TOKEN_3` | 加密密钥 | 是 | `wrangler secret put` | 第三容灾机器人令牌（`<BALE_BOT_TOKEN_3>`）。 |
| `GITHUB_WEBHOOK_SECRET` | 加密密钥 | 是 | `wrangler secret put` | 校验 `POST /` 请求 `X-Hub-Signature-256` 的 HMAC-SHA256 密钥。 |
| `GEMINI_API_KEY` | 加密密钥 | 可选 | `wrangler secret put` | 第一阶段英译波斯语引擎；未配置时自动降级至 `AI` 绑定。 |
| `ADMIN_API_SECRET` | 加密密钥 | 是 | `wrangler secret put` | 授权 `POST /admin/sync-repos` 的 Bearer 令牌。 |
| `AUDIT_API_KEY` | 加密密钥 | 推荐 | `wrangler secret put` | `GET /audit/bale-receipts` 专用的 `X-Audit-Key` / `Bearer` 密钥。 |
| `WORKER_API_KEY` | 加密密钥 | 可选 | `wrangler secret put` | `isAuthorizedAuditRequest()` 接受的备用服务间密钥。 |

---

## 7. `ci-actions@v2` 四重零妥协质量门禁与法证审计态势

每个 PR 均由 `.github/workflows/metarang-core.yml` 强制执行 **ci-actions@v2 四重零妥协质量门禁**：

1. **`governance`：** 强制 Conventional Commits、DCO 签名（`git commit -s`）、`Citizen-ID`、`task-hub` 议题关联与许可协议勾选。
2. **`auto-ci` 与 `domain-pr-gates`：** 执行 `npm test`（`8/8`）、严格 `LF` 换行与 JSON/YAML 模式校验。
3. **`security-gate`：** 运行 Gitleaks、Semgrep SAST、Trivy 与 40 位提交 SHA 锁定，严禁任何内联扫描豁免标注与 `secrets: inherit`。
4. **`ai-spec-gate`：** 串行执行（`needs: [governance, security-gate]`），对照 `task-hub` 规范核查 PR 交付物。

### 当前活跃法证审计发现 (`AUDIT-v2026.12.19-R3`)

| 编号 | 严重性 | 代码位置 | 审计发现 | 修复任务 (`Task-UID`) |
| :--- | :---: | :--- | :--- | :--- |
| **`SEC-BR-01`** | **严重** | `worker.js:193-195,1472-1519` | 未鉴权的 `GET /?test=1&chat_id=<id>&bot=<1\|2\|3>` 允许匿名触发三机器人发信、消耗 AI 额度并泄露 `sample_kv_lookup`。 | `MR-BR-01-LOCK-TEST-ENDPOINT`（**P0**） |
| **`SEC-BR-02`** | **高危** | `worker.js:223-228` | HMAC 失效开放：当 `GITHUB_WEBHOOK_SECRET` 为空时直接跳过签名验证，而非失效关闭返回 `500`/`401`。 | `MR-BR-02-FAIL-CLOSED-HMAC`（**P0**） |
| **`SEC-BR-03`** | **高危** | `worker.js:82-89,1433-1436` | 使用非常量时间比较（`Array.includes()` / `!==`），且接受 `GITHUB_WEBHOOK_SECRET` 用于审计读取。 | `MR-BR-02-FAIL-CLOSED-HMAC`（**P0**） |
| **`SEC-BR-04`** | **高危** | `kv-seed.json` | 缺少 `repo:audit-engine`（`REPO-040`）却保留旧键 `repo:security-gate`，偏离 活跃仓库（41 个） KV 一致性约束。 | `MR-BR-03-KV-40REPO-PARITY`（**P1**） |
| **`SEC-BR-05`** | **中危** | `worker.js:161-251` | 在 `request.text()` / `JSON.parse()` 前缺少入站限流与请求体字节上限。 | `MR-BR-04-MODULARIZE-WORKER`（**P1**） |

技术债路线图同步跟踪拆分单体 `worker.js`（`PERF-BR-01` -> `MR-BR-04-MODULARIZE-WORKER`）、分片改造单键 `bale_recent_receipts` 读写（`PERF-BR-02` -> `MR-BR-05-RECEIPT-SHARDING`）及锁定 `wrangler` 版本（`DEBT-BR-01`）。

---

## 8. `task-hub` 议题优先流程、XP 归因与治理金库交叉引用

**Metarang 国际开源元宇宙** 将 **时间隧道统一身份认证 (Time-Tunnel SSO)**（`Citizen-ID`）与 **XP 贡献积分账本与国际工程履历** 深度绑定：

1. **议题优先入口 (Issue-First)：** 禁止直接向 `main` 提交。先在 [`WORLD-OF-METARANG/task-hub`](https://github.com/WORLD-OF-METARANG/task-hub) 登记或认领任务以获取 `Task-UID` 及镜像子议题。
2. **合并前爆炸半径核查：** 修改 `BaleRouterRPC`、`wrangler.toml` 或 `kv-seed.json` 前，检查 `code-graph/snapshots/repos/github-bale-router.symbols.json` 并调用 `dev_get_repo_topology_impact`（`ai-mcp-server`）或 `get_repo_evidence_pack("github-bale-router")`（`audit-engine`）。
3. **签名交付：** 在 `docs/tasks/<TASK-UID>/README.md` 撰写双语交付说明，确保 `npm test` 通过，使用 `git commit -s` 签名，并在 PR 正文中填写 `Task-UID`、`Citizen-ID`、`Parent Hub Issue`、`Closes WORLD-OF-METARANG/github-bale-router#<issue>` 及 DCO/许可复选框。
4. **XP 归因记账：** 通过全部 **ci-actions@v2 四重零妥协质量门禁** 并合并后，有效工程贡献自动计入您 **时间隧道统一身份认证 (Time-Tunnel SSO)** 档案下的 **XP 贡献积分账本与国际工程履历**。

### 跨仓库治理金库参考

| 金库 / 对等仓库 | 权威工件 | 生态角色 |
| :--- | :--- | :--- |
| [`audit-engine`](https://github.com/WORLD-OF-METARANG/audit-engine) | `catalog/devops-cybersecurity/github-bale-router/FORENSIC_DOSSIER.md` | 408 信号法证审计、Plane B 探针与实时 SVG 徽章。 |
| [`code-graph`](https://github.com/WORLD-OF-METARANG/code-graph) | `snapshots/repos/github-bale-router.symbols.json` | 35 符号 AST 快照与跨仓库爆炸半径图。 |
| [`repo-topology`](https://github.com/WORLD-OF-METARANG/repo-topology) | `topology/repos.json` 与 `agents-guides/github-bale-router.GEMINI.md` | 映射至 `kv-seed.json` 的 活跃仓库（41 个）权威拓扑注册表。 |
| [`task-hub`](https://github.com/WORLD-OF-METARANG/task-hub) | 主议题与 `BaleRouterRPC` 分发 Worker | `Task-UID` 治理与 XP 归因单一入口。 |
| [`ci-actions`](https://github.com/WORLD-OF-METARANG/ci-actions) | `@v2` 可复用工作流与 `configs/gate-status.json` | 四重零妥协门禁引擎与 Kill-Switch 事件源。 |
| [`metarang-media`](https://github.com/WORLD-OF-METARANG/metarang-media) | 讨论区与 22 列 `Discussions_Queue` | 22 列可执行媒体简报的上游数据源。 |
| [`i18n-engine`](https://github.com/WORLD-OF-METARANG/i18n-engine) 与 [`shared-contracts`](https://github.com/WORLD-OF-METARANG/shared-contracts) | 7 语种对等标准与共享契约 | 7 语言基线（`en, fa, ar, ru, zh, tr, ja`）与公共模式。 |

依据 **GNU Affero General Public License v3.0 (`AGPL-3.0-only`)** 开源发布。

---

<!-- METARANG-GOV-GRAPH:START -->
## 实时治理、跨仓库拓扑与主表（Master Sheet）图谱

![GOV-STAGE-11](https://img.shields.io/badge/Governance-PR_%E2%86%92_main_(ci--actions%40v2)-10b981)

- **规范角色与架构层:** `github-bale-router` · `edge` / `notification-routing` (`ci_profile: cloudflare-worker`) — Zero-KV Cloudflare Worker GitHub-to-Bale bilingual router & 3-bot failover | مسیریاب دوزبانه گیت‌هاب به بله با صفر نوشتن KV و افزونگی سه‌رباتی متارنگ
- **GOV-STAGE-11 交付路径:** 标准受控 `PR -> main` 流程 (`dokploy_stage_enabled: false`)
- **治理控制平面仓库:** [`.github`](https://github.com/WORLD-OF-METARANG/.github) · [`task-hub`](https://github.com/WORLD-OF-METARANG/task-hub) · [`ci-actions`](https://github.com/WORLD-OF-METARANG/ci-actions) · [`executive-specs`](https://github.com/WORLD-OF-METARANG/executive-specs) · [`repo-topology`](https://github.com/WORLD-OF-METARANG/repo-topology) · [`code-graph`](https://github.com/WORLD-OF-METARANG/code-graph) · [`audit-engine`](https://github.com/WORLD-OF-METARANG/audit-engine) · [`ai-mcp-server`](https://github.com/WORLD-OF-METARANG/ai-mcp-server) · [`github-bale-router`](https://github.com/WORLD-OF-METARANG/github-bale-router) · [`core-algorithms`](https://github.com/WORLD-OF-METARANG/core-algorithms) · [动态治理宪章 `v2.3.0`](https://github.com/WORLD-OF-METARANG/executive-specs/blob/main/constitution/governance-constitution.json)
- **上游提供方:** [`ci-actions`](https://github.com/WORLD-OF-METARANG/ci-actions)
- **下游消费方（`LOCKSTEP` 协同节点）:** [`code-graph`](https://github.com/WORLD-OF-METARANG/code-graph)
- **已编目核心算法（`GOV-ALGO-10`）:** [`ALG-SEC-05`](https://github.com/WORLD-OF-METARANG/github-bale-router/blob/main/worker.js#L208-L228) (shouldSuppressDuplicateBaleMessage) · [中央注册表](https://github.com/WORLD-OF-METARANG/core-algorithms/blob/main/catalog/algorithms-registry.json)
- **10 标签页主 Google Sheet 实时公开链接（Commenter 权限）:** [1. `Discussions_Queue`](https://docs.google.com/spreadsheets/d/1kl5UEoJtUgxh6dbB0bJGO4TcqtfdxfSO4j-r-L9JrFk/edit?usp=sharing&gid=1003#gid=1003) · [2. `Repo_Registry`](https://docs.google.com/spreadsheets/d/1kl5UEoJtUgxh6dbB0bJGO4TcqtfdxfSO4j-r-L9JrFk/edit?usp=sharing&gid=0#gid=0) · [3. `Issues_Queue`](https://docs.google.com/spreadsheets/d/1kl5UEoJtUgxh6dbB0bJGO4TcqtfdxfSO4j-r-L9JrFk/edit?usp=sharing&gid=1002#gid=1002) · [4. `Dashboard_Summary`](https://docs.google.com/spreadsheets/d/1kl5UEoJtUgxh6dbB0bJGO4TcqtfdxfSO4j-r-L9JrFk/edit?usp=sharing&gid=1001#gid=1001) · [5. `Repo_Readmes_Master`](https://docs.google.com/spreadsheets/d/1kl5UEoJtUgxh6dbB0bJGO4TcqtfdxfSO4j-r-L9JrFk/edit?usp=sharing&gid=656180027#gid=656180027) · [6. `Org_Audit_Snapshots`](https://docs.google.com/spreadsheets/d/1kl5UEoJtUgxh6dbB0bJGO4TcqtfdxfSO4j-r-L9JrFk/edit?usp=sharing&gid=1005#gid=1005) · [7. `Contributors_Master`](https://docs.google.com/spreadsheets/d/1kl5UEoJtUgxh6dbB0bJGO4TcqtfdxfSO4j-r-L9JrFk/edit?usp=sharing&gid=483767247#gid=483767247) · [8. `Forensic_Bugs_Tracker`](https://docs.google.com/spreadsheets/d/1kl5UEoJtUgxh6dbB0bJGO4TcqtfdxfSO4j-r-L9JrFk/edit?usp=sharing&gid=491700838#gid=491700838) · [9. `Historical_Tasks_Catalog`](https://docs.google.com/spreadsheets/d/1kl5UEoJtUgxh6dbB0bJGO4TcqtfdxfSO4j-r-L9JrFk/edit?usp=sharing&gid=25717900#gid=25717900) · [10. `Core_Algorithms_Registry`](https://docs.google.com/spreadsheets/d/1kl5UEoJtUgxh6dbB0bJGO4TcqtfdxfSO4j-r-L9JrFk/edit?usp=sharing&gid=1804485187#gid=1804485187)
<!-- METARANG-GOV-GRAPH:END -->
