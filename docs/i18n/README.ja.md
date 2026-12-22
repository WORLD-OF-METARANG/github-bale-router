<!-- METARANG-7LANG-HEADER-START -->
<!-- METARANG-DOC-REV: 2026-12-20T20:34:06Z | 8e96beff9210 -->
<div dir="ltr" lang="ja-JP" itemscope itemtype="https://schema.org/SoftwareSourceCode">
  <meta itemprop="name" content="WORLD-OF-METARANG / github-bale-router" />
  <meta itemprop="codeRepository" content="https://github.com/WORLD-OF-METARANG/github-bale-router" />
  <meta itemprop="programmingLanguage" content="JavaScript (Cloudflare Workers ESM), Shell, Node.js Test Runner" />
  <meta itemprop="version" content="AUDIT-v2026.12.19-R3" />
  <meta itemprop="inLanguage" content="ja-JP" />
</div>

![Audit Version](https://raw.githubusercontent.com/WORLD-OF-METARANG/audit-engine/main/badges/org-audit-version.svg) ![Org Repo Readiness](https://raw.githubusercontent.com/WORLD-OF-METARANG/audit-engine/main/badges/org-stability.svg) ![8 Operational Flows](https://raw.githubusercontent.com/WORLD-OF-METARANG/audit-engine/main/badges/org-operational-flows.svg)

**公式言語 (7/7):** [English](../../README.md) · [فارسی](README.fa.md) · [العربية](README.ar.md) · [Русский](README.ru.md) · [简体中文](README.zh.md) · [Türkçe](README.tr.md) · [日本語](README.ja.md)

> **アーキテクチャ上の役割 (`devops-cybersecurity` · `REPO-010`):** **Metarang オープンソースメタバース**全体の HMAC 検証済み GitHub Webhook および内部 `BaleRouterRPC` ファンアウト呼び出しを、3ボット・フェイルオーバープール、2層セマンティック重複排除、用語マスク付き2段階ペルシャ語翻訳、22列メディアブリーフ、HTTP 200 後の KV 配信レシート付きで Bale グループ（`tapi.bale.ai`）へ配送する統合 Cloudflare Edge Worker（`metarang-github-bale-router`、運用エイリアス `REPO-039`、`v2.2.0`）。
<!-- METARANG-7LANG-HEADER-END -->

# `WORLD-OF-METARANG / github-bale-router` (`REPO-010`)

`github-bale-router` は、**Metarang オープンソースメタバース**のためのステートレスな **エッジ神経系（Edge Nervous System）** 通知プレーンです（`compatibility_date = "2026-12-01"`、`ctx.waitUntil` により `100ms` 未満で Webhook を即時応答）。`WORLD-OF-METARANG` 組織の GitHub Webhook および `task-hub`、`ci-actions`、`audit-engine`、`metarang-media` からの Cloudflare Service Binding RPC 呼び出しを受信し、正規化されたプレーンテキストカードをチーム作業グループ、中央ガバナンスチャンネル、インフラ監査グループ（`6129972728`）へ配信します。

---

## 1. アーキテクチャ上の役割と 4D ガバナンス分類体系

- **3ボット・プレーンテキスト・フェイルオーバープール (`BALE_BOT_TOKEN_1..3`):** バースト制御（`BURST_WINDOW_MS = 1500`）と KV クールダウンを用いて `https://tapi.bale.ai/bot` 呼び出しを負荷分散し、`parse_mode: "Markdown"` 起因の HTTP 400 エラーを根絶するとともに、`SAFE_TRUNCATE_LEN = 3950`（`MAX_BALE_LEN = 4096`）で安全に切り詰めます。
- **2層セマンティック重複排除 (`180s`):** メモリ内 Isolate `Map`（`PROD_ISOLATE_SEMANTIC_LOCKS`）と分散 KV コンテンツハッシュロック（`sem_msg:<chatId>:<hash>`、`expirationTtl: 180`）を `computeSemanticBaleHash()` で統合し、同一ミリ秒に届く `release` や `workflow_run` の重複投稿を防止します。
- **用語マスク付き2段階技術翻訳:** 保護用語（`DEFAULT_GLOSSARY` および KV 上書き）をマスクし、Gemini（`GEMINI_API_KEY`）で翻訳、利用不可時は Workers AI（`@cf/meta/m2m100-1.2b`）へ自動フォールバックします。
- **HTTP 200 後 KV レシートと 22列メディアブリーフ:** Bale の HTTP 200 応答後に7日間（`604800s`）の配信証明を記録し（`GET /audit/bale-receipts`）、`metarang-media` アーカイブボットのノイズを抑制、22列 `Discussions_Queue` カード（YouTube T列、Metaverse University U列）を生成し、Kill-Switch 通知のため `ci-actions/configs/gate-status.json` を監視します。

| ガバナンス次元 | ソースコード検証済みの事実値 | 権威ある根拠ソース |
| :--- | :--- | :--- |
| **リポジトリ ID とエイリアス** | `REPO-010`（運用エイリアス `REPO-039`）· `WORLD-OF-METARANG/github-bale-router` | `audit-engine/catalog/index-40-repos.json` |
| **バージョンとランタイム** | `v2.2.0`（`metarang-github-bale-router`、ESM `type: "module"`） | `package.json`, `wrangler.toml` |
| **次元 1 — 科学分野** | `devops-cybersecurity`（DNA ドメイン: `notification-routing`） | `index-40-repos.json`, `metarang.dna.json` |
| **次元 2 — 実行プレーン** | `Edge-Worker`（`cloudflare-workers-kv-ai`） | `wrangler.toml`, `metarang.dna.json` |
| **次元 3 — 重要度ティア** | `Tier-1-Mission-Critical`（`tier-1-core-runtime`） | `audit-engine`, `AGENTS.md` |
| **次元 4 — 監査版と成熟度** | `AUDIT-v2026.12.19-R3` · 準備スコア **`90%`** | `audit-engine` ベースライン |
| **ベースライン Commit SHA** | `2cd784babb29c0be93b1f4ed50aaa70128201673`（`origin/main`） | `git rev-parse origin/main` |
| **ライセンスと所有者** | `AGPL-3.0-only` · `@hosseinqadiri` | `LICENSE`, `.github/CODEOWNERS` |
| **コードフットプリント** | **21** ファイル · `worker.js` **1,702** LOC · **1,827** ソース LOC · **2,218** 総コード LOC | AST および Git ツリー走査 |
| **索引シンボルとテスト** | **35** AST/ワークフローシンボル · **2** テストファイル（`391` LOC、**8** `node:test` 件） | `code-graph`, `npm test` |
| **インフラ監査グループ** | `6129972728`（`INFRA_AUDIT_GROUP_ID`） | `worker.js:64,124` |
| **アトミックロック・ピア** | `task-hub`, `ci-actions`, `audit-engine`, `metarang-media` | `code-graph` 影響範囲グラフ |

---

## 2. リポジトリ横断アーキテクチャと実行フロー

`wrangler.toml`、`BaleRouterRPC`、または `kv-seed.json` への破壊的変更はアトミックロック・ピア（`task-hub`、`ci-actions`、`audit-engine`、`metarang-media`）へ直接波及するため、`code-graph` による影響範囲検証が必須です。

### 2.1 リポジトリ横断トポロジーと影響範囲フローチャート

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

### 2.2 運用実行シーケンス図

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

## 3. コードベース構造、エクスポートシンボル、HTTP エンドポイントおよび `BaleRouterRPC`

### 3.1 リポジトリファイル構造

| ファイルパス | LOC | 役割 |
| :--- | :---: | :--- |
| `worker.js` | `1,702` | 単一 ESM Worker：`fetch()`、HMAC-SHA256 認証、2層重複排除、3ボットプール、2段階翻訳、22列メディアブリーフ、Kill-Switch 監視、KV レシート、`BaleRouterRPC`。 |
| `kv-seed.json` | `270` | `/admin/sync-repos` で同期される `41` 件の KV エントリ（`39` 個の現役リポジトリ + 旧エイリアス `repo:security-gate` -> `security-http3-api` + 用語集設定）。 |
| `wrangler.toml` | `15` | Worker 名 `metarang-github-bale-router`、`compatibility_date = "2026-12-01"`、KV `REPO_REGISTRY_KV`（`70b0f6ddd3694c09995fbe0a9b5aec7b`）、`AI` バインディング、フォールバック ID（`4812582801`）。 |
| `deploy.sh` | `65` | 5段階インストーラー：Wrangler 認証確認、KV 作成、6シークレットの対話設定、`wrangler deploy`、`curl` による KV 同期。 |
| `tests/router.test.mjs` | `367` | 39リポジトリ KV カバレッジ、エイリアス解決、RPC ファンアウト、メディアブリーフ、HTTP 200 後レシート、同一ミリ秒重複排除を検証する `8` 件の `node:test`。 |
| `tests/cf-loader.mjs` | `24` | Node.js 22 ネイティブテスト用に `cloudflare:workers`（`WorkerEntrypoint`）を模擬する `node:module` `registerHooks` シム。 |
| `.github/workflows/metarang-core.yml` | `60` | `ci-actions@v2`（`governance`、`auto-ci`、`domain-pr-gates`、`security-gate`、`ai-spec-gate`、`semantic-release`、`issue-guard`）を呼び出す。 |

### 3.2 エクスポートシンボル、HTTP ルート、および `BaleRouterRPC` メソッド一覧

| シンボル / ルート | 種別 | シグネチャ / パラメータ | 責務 |
| :--- | :--- | :--- | :--- |
| `default.fetch` | デフォルトエクスポート | `fetch(request, env, ctx)` | `/audit/bale-receipts`、`/?test=1`、`/admin/sync-repos`、`POST /` Webhook（`WORLD-OF-METARANG` 限定）を振り分け。 |
| `BaleRouterRPC.notifyInfraAudit` | RPC メソッド | `notifyInfraAudit(text, meta)` | 3ボットプール経由でインフラ監査グループ `6129972728` へ直接通知。 |
| `BaleRouterRPC.getAuditReceipts` | RPC メソッド | `getAuditReceipts()` | KV から `bale_recent_receipts` と `bale_failed_deliveries` を取得。 |
| `BaleRouterRPC.notifyRepo` | RPC メソッド | `notifyRepo(repoName, text, meta)` | `resolveRepoConfig()` でチームグループを解決して通知を送信。 |
| `BaleRouterRPC.notifySubIssueFanout` | RPC メソッド | `notifySubIssueFanout(payload)` | `TASKS_AND_FEATURES`（`4894352955`）へ要約を送り、各チームグループへ重複排除済みカードを配信。 |
| `resolveRepoConfig` | 名前付きエクスポート | `resolveRepoConfig(repoName, env)` | KV の `repo:<name>` を参照し、`alias_of` を辿り、`audit-engine` -> `6129972728` を固定返却。 |
| `translateTitle` | 名前付きエクスポート | `translateTitle(title, env)` | 用語マスク後、Gemini または Workers AI `@cf/meta/m2m100-1.2b` で翻訳しペルシャ語正規化を適用。 |
| `cleanSnippet` | 名前付きエクスポート | `cleanSnippet(str, maxLen = 500)` | HTML コメントや Markdown 記法を除去し、プレーンテキストカード向けに安全に短縮。 |
| `verifyGitHubSignature` | 名前付きエクスポート | `verifyGitHubSignature(payload, sig, secret)` | 定数時間 XOR 比較による Web Crypto `HMAC-SHA256` 署名検証。 |
| `CENTRAL_CHANNELS` | 名前付きエクスポート | `{ INFRA_AUDIT, TASKS_AND_FEATURES, RELEASES, SECURITY_AND_GATE, MAIN_PRS }` | グループ ID：`6129972728`、`4894352955`、`6418993466`、`5598386950`、`6245759076`。 |
| `POST /` | HTTP エンドポイント | `X-GitHub-Event`, `X-Hub-Signature-256` | `100ms` 未満で応答（`ping` -> `PONG`）し、`processGitHubEvent()` を非同期実行。 |
| `GET /audit/bale-receipts` | HTTP エンドポイント | `?disc=<num>` · `X-Audit-Key` / `Bearer` | HTTP 200 後 KV 配信レシートおよびボット稼働テレメトリを返却。 |
| `POST /admin/sync-repos` | HTTP エンドポイント | `Authorization: Bearer <ADMIN_API_SECRET>` | `kv-seed.json`（`repo:*`、`config:*`）を `REPO_REGISTRY_KV` へ一括同期。 |
| `GET /?test=1` | HTTP エンドポイント | `?chat_id=<id>&bot=<1\|2\|3>&repo=<slug>` | 診断ヘルス・ボット送信プローブ（重大指摘 `SEC-BR-01` として追跡中）。 |

`code-graph` に登録された内部シンボル（全 `35` 件）には、`computeSemanticBaleHash`、`getSynchronousLockMap`、`shouldSuppressDuplicateBaleMessage`、`recordVerifiedBaleReceipt`、`isAuthorizedAuditRequest`、`processGitHubEvent`、`sendWithThreeBotPool`、`getGlossary`、`handleKillSwitchBanner`、`detectAffectedModules`、`handleAdminSync`、`handleTestRequest`、`formatJalaliDateTime` が含まれます。

---

## 4. コントラクト検証マトリクスと実運用スニペット

### 4.1 ソースコード契約検証マトリクス

| コントラクト項目 | 検証済み値 | ドリフトおよび検証注記 |
| :--- | :--- | :--- |
| `kv_seed_total_entries` | `41` | `40` 個の `repo:*` キー + `1` 個の用語集設定エントリ |
| `kv_seed_repo_keys` | `40` | `39` 個の現役リポジトリ + `1` 個の旧エイリアス（`repo:security-gate`） |
| `kv_seed_has_audit_engine` | `false` | **ドリフト (`SEC-BR-04`):** `worker.js:1401-1403` の固定フォールバックに依存 |
| `kv_seed_has_legacy_security_gate` | `true` | `alias_of` 経由で `security-http3-api`（`5598386950`）を参照 |
| `rpc_methods_exported` | `4` | `notifyInfraAudit`, `getAuditReceipts`, `notifyRepo`, `notifySubIssueFanout` |
| `named_exports` | `6` | `BaleRouterRPC`, `resolveRepoConfig`, `translateTitle`, `cleanSnippet`, `verifyGitHubSignature`, `CENTRAL_CHANNELS` |
| `http_endpoints` | `4` | `POST /`, `GET /audit/bale-receipts`, `POST /admin/sync-repos`, `GET /?test=1` |

### 4.2 本番連携コードスニペット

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
# HTTP 200 後の検証済み Bale 配信レシートを照会
curl -fsS "https://metarang-github-bale-router.<account>.workers.dev/audit/bale-receipts?disc=42" \
  -H "X-Audit-Key: ${AUDIT_API_KEY}" | jq '{ok, infra_audit_group_id, bots_configured}'

# kv-seed.json（41エントリ）を REPO_REGISTRY_KV へ一括同期
curl -fsS -X POST "https://metarang-github-bale-router.<account>.workers.dev/admin/sync-repos" \
  -H "Authorization: Bearer ${ADMIN_API_SECRET}" \
  -H "Content-Type: application/json" \
  --data-binary @kv-seed.json
```

---

## 5. インストール、デプロイ、KV 同期およびテストコマンド

**Node.js 22+** と **Wrangler CLI** が必要です。テスト実行に外部 `node_modules` 依存関係は不要です。

```bash
# 1. 必須の 8 件テストスイートを実行（npm install 不要）
npm test
# Runs: node --import ./tests/cf-loader.mjs --test tests/router.test.mjs

# 2. Cloudflare Workers ローカル開発プレビュー
npx wrangler dev

# 3. 5段階ガイド付き本番デプロイ（Wrangler認証 -> KV -> 6シークレット -> デプロイ -> KV同期）
./deploy.sh

# 4. シークレットの手動登録と Worker デプロイ
for s in BALE_BOT_TOKEN_1 BALE_BOT_TOKEN_2 BALE_BOT_TOKEN_3 GITHUB_WEBHOOK_SECRET GEMINI_API_KEY ADMIN_API_SECRET AUDIT_API_KEY; do
  npx wrangler secret put "$s"
done
npx wrangler deploy
```

---

## 6. 環境変数、バインディングおよびシークレット設定マトリクス

認証情報をリポジトリへコミットしないでください。すべてのシークレットは必ず `npx wrangler secret put` で管理します。

| 変数 / バインディング | 種別 | 必須 | デフォルト / 取得元 | 運用目的 |
| :--- | :--- | :---: | :--- | :--- |
| `REPO_REGISTRY_KV` | KV バインディング | はい | `wrangler.toml`（`70b0f6ddd3694c09995fbe0a9b5aec7b`） | リポジトリ対応表（`repo:*`）、用語集、180秒ロック、クールダウン、7日間レシート保存。 |
| `AI` | Workers AI | はい | `wrangler.toml`（`[ai]`） | Gemini 利用不可時の `@cf/meta/m2m100-1.2b` フォールバック翻訳を実行。 |
| `FALLBACK_DEV_CHAT_ID` | 平文環境変数 | はい | `"4812582801"` | KV に該当リポジトリがない場合のフォールバック Bale グループ ID。 |
| `DEAD_LETTER_CHAT_ID` | 平文環境変数 | はい | `"4812582801"` | 3ボットすべてが再試行失敗した際のデッドレター通知先。 |
| `BALE_BOT_TOKEN_1` | 暗号化シークレット | はい | `wrangler secret put` | 3ボットプールの主ボットトークン（`<BALE_BOT_TOKEN_1>`）。 |
| `BALE_BOT_TOKEN_2` | 暗号化シークレット | はい | `wrangler secret put` | 第2フェイルオーバー用ボットトークン（`<BALE_BOT_TOKEN_2>`）。 |
| `BALE_BOT_TOKEN_3` | 暗号化シークレット | はい | `wrangler secret put` | 第3フェイルオーバー用ボットトークン（`<BALE_BOT_TOKEN_3>`）。 |
| `GITHUB_WEBHOOK_SECRET` | 暗号化シークレット | はい | `wrangler secret put` | `POST /` の `X-Hub-Signature-256` 検証用 HMAC-SHA256 シークレット。 |
| `GEMINI_API_KEY` | 暗号化シークレット | 任意 | `wrangler secret put` | 第1段階翻訳エンジン。未設定時は `AI` バインディングへフォールバック。 |
| `ADMIN_API_SECRET` | 暗号化シークレット | はい | `wrangler secret put` | `POST /admin/sync-repos` 認可用の Bearer トークン。 |
| `AUDIT_API_KEY` | 暗号化シークレット | 推奨 | `wrangler secret put` | `GET /audit/bale-receipts` 専用の `X-Audit-Key` / `Bearer` キー。 |
| `WORKER_API_KEY` | 暗号化シークレット | 任意 | `wrangler secret put` | `isAuthorizedAuditRequest()` が受理する代替サービス間キー。 |

---

## 7. `ci-actions@v2` 4段階ゼロオーバーライド品質ゲートとフォレンジック監査

すべての PR は `.github/workflows/metarang-core.yml` 経由で **ci-actions@v2 4段階ゼロオーバーライド品質ゲート** を強制通過します：

1. **`governance`:** Conventional Commits、`git commit -s` の DCO 署名、`Citizen-ID`、`task-hub` 課題リンク、ライセンス同意チェックボックスを検証。
2. **`auto-ci` および `domain-pr-gates`:** `npm test`（`8/8`）、厳格な `LF` 改行コード、JSON/YAML スキーマ検証を実行。
3. **`security-gate`:** インラインスキャナ回避注釈および `secrets: inherit` を全面禁止したうえで、Gitleaks、Semgrep SAST、Trivy、40文字 SHA ピン留めを実施。
4. **`ai-spec-gate`:** 順次実行（`needs: [governance, security-gate]`）で PR 差分を `task-hub` 仕様書と照合。

### アクティブなフォレンジック監査指摘 (`AUDIT-v2026.12.19-R3`)

| 指摘 ID | 深刻度 | 該当箇所 | フォレンジック所見 | 是正タスク (`Task-UID`) |
| :--- | :---: | :--- | :--- | :--- |
| **`SEC-BR-01`** | **重大** | `worker.js:193-195,1472-1519` | 未認証の `GET /?test=1&chat_id=<id>&bot=<1\|2\|3>` により匿名リクエストから 3ボット送信、AI クォータ消費、`sample_kv_lookup` 閲覧が可能。 | `MR-BR-01-LOCK-TEST-ENDPOINT`（**P0**） |
| **`SEC-BR-02`** | **高** | `worker.js:223-228` | フェイルオープン HMAC 検証：`GITHUB_WEBHOOK_SECRET` が空の場合に `500`/`401` で拒否せず署名検証をスキップ。 | `MR-BR-02-FAIL-CLOSED-HMAC`（**P0**） |
| **`SEC-BR-03`** | **高** | `worker.js:82-89,1433-1436` | 非定数時間比較（`Array.includes()` / `!==`）および `GITHUB_WEBHOOK_SECRET` の監査読み取り流用。 | `MR-BR-02-FAIL-CLOSED-HMAC`（**P0**） |
| **`SEC-BR-04`** | **高** | `kv-seed.json` | 旧 `repo:security-gate` を残しつつ `repo:audit-engine`（`REPO-040`）が欠落し、全アクティブ・リポジトリ（41） KV パリティから逸脱。 | `MR-BR-03-KV-40REPO-PARITY`（**P1**） |
| **`SEC-BR-05`** | **中** | `worker.js:161-251` | `request.text()` / `JSON.parse()` 実行前のレート制限およびペイロードサイズ上限が未実装。 | `MR-BR-04-MODULARIZE-WORKER`（**P1**） |

ロードマップではさらに、モノリシックな `worker.js` のモジュール分割（`PERF-BR-01` -> `MR-BR-04-MODULARIZE-WORKER`）、単一キー `bale_recent_receipts` 更新のシャーディング（`PERF-BR-02` -> `MR-BR-05-RECEIPT-SHARDING`）、および `wrangler` バージョン固定（`DEBT-BR-01`）を追跡しています。

---

## 8. `task-hub` Issue-First ワークフロー、XP 帰属およびガバナンス保管庫

**Metarang オープンソースメタバース**は、**タイムトンネル統合認証 (Time-Tunnel SSO)** の市民 ID（`Citizen-ID`）を **XP貢献台帳および国際エンジニア実績** に直結させています：

1. **Issue-First 受付:** `main` への直接コミットは禁止です。まず [`WORLD-OF-METARANG/task-hub`](https://github.com/WORLD-OF-METARANG/task-hub) で課題を起票または担当取得し、`Task-UID` とミラー済みサブ課題を発行してください。
2. **マージ前影響範囲チェック:** `BaleRouterRPC`、`wrangler.toml`、`kv-seed.json` を変更する前に `code-graph/snapshots/repos/github-bale-router.symbols.json` を確認し、`dev_get_repo_topology_impact`（`ai-mcp-server`）または `get_repo_evidence_pack("github-bale-router")`（`audit-engine`）を実行してください。
3. **署名付き納品:** `docs/tasks/<TASK-UID>/README.md` に変更を文書化し、`npm test` を通過させ、`git commit -s` で署名し、PR 本文へ `Task-UID`、`Citizen-ID`、`Parent Hub Issue`、`Closes WORLD-OF-METARANG/github-bale-router#<issue>` と DCO/ライセンス同意欄を記載します。
4. **XP 帰属:** **ci-actions@v2 4段階ゼロオーバーライド品質ゲート** をすべて通過してマージされると、検証済み貢献が **タイムトンネル統合認証 (Time-Tunnel SSO)** プロフィール配下の **XP貢献台帳および国際エンジニア実績** に記録されます。

### リポジトリ横断ガバナンス保管庫リファレンス

| 保管庫 / ピア | 権威ある成果物 | エコシステムでの役割 |
| :--- | :--- | :--- |
| [`audit-engine`](https://github.com/WORLD-OF-METARANG/audit-engine) | `catalog/devops-cybersecurity/github-bale-router/FORENSIC_DOSSIER.md` | 408 シグナル監査、Plane B プローブ、ライブ SVG バッジ生成。 |
| [`code-graph`](https://github.com/WORLD-OF-METARANG/code-graph) | `snapshots/repos/github-bale-router.symbols.json` | 35 シンボル AST スナップショットと影響範囲グラフ。 |
| [`repo-topology`](https://github.com/WORLD-OF-METARANG/repo-topology) | `topology/repos.json` および `agents-guides/github-bale-router.GEMINI.md` | `kv-seed.json` に反映される 全アクティブ・リポジトリ（41）公式トポロジー台帳。 |
| [`task-hub`](https://github.com/WORLD-OF-METARANG/task-hub) | マスター課題および `BaleRouterRPC` ファンアウト Worker | `Task-UID` ガバナンスと XP 帰属の単一窓口。 |
| [`ci-actions`](https://github.com/WORLD-OF-METARANG/ci-actions) | `@v2` 再利用ワークフローと `configs/gate-status.json` | 4段階ゼロオーバーライド品質ゲートおよび Kill-Switch 発生源。 |
| [`metarang-media`](https://github.com/WORLD-OF-METARANG/metarang-media) | ディスカッションおよび 22 列 `Discussions_Queue` | 翻訳済み 22 列メディアブリーフの上流ソース。 |
| [`i18n-engine`](https://github.com/WORLD-OF-METARANG/i18n-engine) & [`shared-contracts`](https://github.com/WORLD-OF-METARANG/shared-contracts) | 7 言語パリティおよび標準コントラクト | 7 言語標準（`en, fa, ar, ru, zh, tr, ja`）および共有スキーマ。 |

**GNU Affero General Public License v3.0 (`AGPL-3.0-only`)** の下でライセンスされています。

---

<!-- METARANG-GOV-GRAPH:START -->
## ライブ・ガバナンス、リポジトリ間トポロジー＆マスターシート・グラフ

![GOV-STAGE-11](https://img.shields.io/badge/Governance-PR_%E2%86%92_main_(ci--actions%40v2)-10b981)

- **標準ロールとアーキテクチャ層:** `github-bale-router` · `edge` / `notification-routing` (`ci_profile: cloudflare-worker`) — Zero-KV Cloudflare Worker GitHub-to-Bale bilingual router & 3-bot failover | مسیریاب دوزبانه گیت‌هاب به بله با صفر نوشتن KV و افزونگی سه‌رباتی متارنگ
- **GOV-STAGE-11 デリバリー経路:** 標準ガバナンス保護 `PR -> main` (`dokploy_stage_enabled: false`)
- **ガバナンス制御プレーン:** [`.github`](https://github.com/WORLD-OF-METARANG/.github) · [`task-hub`](https://github.com/WORLD-OF-METARANG/task-hub) · [`ci-actions`](https://github.com/WORLD-OF-METARANG/ci-actions) · [`executive-specs`](https://github.com/WORLD-OF-METARANG/executive-specs) · [`repo-topology`](https://github.com/WORLD-OF-METARANG/repo-topology) · [`code-graph`](https://github.com/WORLD-OF-METARANG/code-graph) · [`audit-engine`](https://github.com/WORLD-OF-METARANG/audit-engine) · [`ai-mcp-server`](https://github.com/WORLD-OF-METARANG/ai-mcp-server) · [`github-bale-router`](https://github.com/WORLD-OF-METARANG/github-bale-router) · [`core-algorithms`](https://github.com/WORLD-OF-METARANG/core-algorithms) · [リビング憲法 `v2.3.0`](https://github.com/WORLD-OF-METARANG/executive-specs/blob/main/constitution/governance-constitution.json)
- **上流プロバイダー:** [`ci-actions`](https://github.com/WORLD-OF-METARANG/ci-actions)
- **下流コンシューマー（`LOCKSTEP` ピア）:** [`code-graph`](https://github.com/WORLD-OF-METARANG/code-graph)
- **登録済みコアアルゴリズム（`GOV-ALGO-10`）:** [`ALG-SEC-05`](https://github.com/WORLD-OF-METARANG/github-bale-router/blob/main/worker.js#L208-L228) (shouldSuppressDuplicateBaleMessage) · [中央レジストリ](https://github.com/WORLD-OF-METARANG/core-algorithms/blob/main/catalog/algorithms-registry.json)
- **ライブ 10 タブ Master Google Sheet（公開コメント権限ディープリンク）:** [1. `Discussions_Queue`](https://docs.google.com/spreadsheets/d/1kl5UEoJtUgxh6dbB0bJGO4TcqtfdxfSO4j-r-L9JrFk/edit?usp=sharing&gid=1003#gid=1003) · [2. `Repo_Registry`](https://docs.google.com/spreadsheets/d/1kl5UEoJtUgxh6dbB0bJGO4TcqtfdxfSO4j-r-L9JrFk/edit?usp=sharing&gid=0#gid=0) · [3. `Issues_Queue`](https://docs.google.com/spreadsheets/d/1kl5UEoJtUgxh6dbB0bJGO4TcqtfdxfSO4j-r-L9JrFk/edit?usp=sharing&gid=1002#gid=1002) · [4. `Dashboard_Summary`](https://docs.google.com/spreadsheets/d/1kl5UEoJtUgxh6dbB0bJGO4TcqtfdxfSO4j-r-L9JrFk/edit?usp=sharing&gid=1001#gid=1001) · [5. `Repo_Readmes_Master`](https://docs.google.com/spreadsheets/d/1kl5UEoJtUgxh6dbB0bJGO4TcqtfdxfSO4j-r-L9JrFk/edit?usp=sharing&gid=656180027#gid=656180027) · [6. `Org_Audit_Snapshots`](https://docs.google.com/spreadsheets/d/1kl5UEoJtUgxh6dbB0bJGO4TcqtfdxfSO4j-r-L9JrFk/edit?usp=sharing&gid=1005#gid=1005) · [7. `Contributors_Master`](https://docs.google.com/spreadsheets/d/1kl5UEoJtUgxh6dbB0bJGO4TcqtfdxfSO4j-r-L9JrFk/edit?usp=sharing&gid=483767247#gid=483767247) · [8. `Forensic_Bugs_Tracker`](https://docs.google.com/spreadsheets/d/1kl5UEoJtUgxh6dbB0bJGO4TcqtfdxfSO4j-r-L9JrFk/edit?usp=sharing&gid=491700838#gid=491700838) · [9. `Historical_Tasks_Catalog`](https://docs.google.com/spreadsheets/d/1kl5UEoJtUgxh6dbB0bJGO4TcqtfdxfSO4j-r-L9JrFk/edit?usp=sharing&gid=25717900#gid=25717900) · [10. `Core_Algorithms_Registry`](https://docs.google.com/spreadsheets/d/1kl5UEoJtUgxh6dbB0bJGO4TcqtfdxfSO4j-r-L9JrFk/edit?usp=sharing&gid=1804485187#gid=1804485187)
<!-- METARANG-GOV-GRAPH:END -->
