<!-- METARANG-7LANG-HEADER-START -->
<!-- METARANG-DOC-REV: 2026-12-20T20:34:06Z | 8e96beff9210 -->
<div dir="rtl" lang="fa-IR" itemscope itemtype="https://schema.org/SoftwareSourceCode">
  <meta itemprop="name" content="WORLD-OF-METARANG / github-bale-router" />
  <meta itemprop="codeRepository" content="https://github.com/WORLD-OF-METARANG/github-bale-router" />
  <meta itemprop="programmingLanguage" content="JavaScript (Cloudflare Workers ESM), Shell, Node.js Test Runner" />
  <meta itemprop="version" content="AUDIT-v2026.12.19-R3" />
  <meta itemprop="inLanguage" content="fa-IR" />

![Audit Version](https://raw.githubusercontent.com/WORLD-OF-METARANG/audit-engine/main/badges/org-audit-version.svg) ![Org Repo Readiness](https://raw.githubusercontent.com/WORLD-OF-METARANG/audit-engine/main/badges/org-stability.svg) ![8 Operational Flows](https://raw.githubusercontent.com/WORLD-OF-METARANG/audit-engine/main/badges/org-operational-flows.svg)

**زبان‌های رسمی (7/7):** [English](../../README.md) · [فارسی](README.fa.md) · [العربية](README.ar.md) · [Русский](README.ru.md) · [简体中文](README.zh.md) · [Türkçe](README.tr.md) · [日本語](README.ja.md)

> **نقش معماری (`devops-cybersecurity` · `REPO-010`):** ورکر لبه یکپارچه کلودفلر (`metarang-github-bale-router`، شناسه عملیاتی `REPO-039`، نسخه `v2.2.0`) برای مسیردهی وب‌هوک‌های امضاشده با HMAC در گیت‌هاب و فراخوانی‌های توزیع `BaleRouterRPC` در سراسر **متاورس رنگ (متارنگ)** به پیام‌رسان بله (`tapi.bale.ai`) با استخر ۳ رباته تحمل خطا، حذف تکرار معنایی دولایه، ترجمه فارسی دومرحله‌ای با واژه‌نامه محافظت‌شده، گزارش‌های ۲۲ ستونی رسانه و رسیدهای تحویل قطعی KV پس از HTTP 200.
<!-- METARANG-7LANG-HEADER-END -->

# `WORLD-OF-METARANG / github-bale-router` (`REPO-010`)

مخزن `github-bale-router` صفحه اطلاع‌رسانی بدون وضعیت **سیستم عصبی لبه (Edge Nervous System)** در **متاورس رنگ (متارنگ)** است (`compatibility_date = "2026-12-01"` با تأییدیه وب‌هوک زیر `100ms` از طریق `ctx.waitUntil`). این ورکر تمام وب‌هوک‌های سازمان `WORLD-OF-METARANG` و فراخوانی‌های RPC سرویس‌باندینگ کلودفلر از مخازن `task-hub`، `ci-actions`، `audit-engine` و `metarang-media` را دریافت کرده و کارت‌های متن‌ساده استاندارد را به گروه‌های کاری تیم‌ها، کانال‌های مرکزی و گروه بازرسی زیرساخت (`6129972728`) ارسال می‌کند.

---

## ۱. نقش معماری و طبقه‌بندی حاکمیتی چهاربعدی (4D Governance Taxonomy)

- **استخر ۳ رباته متن‌ساده با تحمل خطا (`BALE_BOT_TOKEN_1..3`):** توزیع بار فراخوانی‌های `https://tapi.bale.ai/bot` با کنترل ترافیک انفجاری (`BURST_WINDOW_MS = 1500`)، دوره خنک‌سازی در KV، حذف کامل خطاهای HTTP 400 ناشی از `parse_mode: "Markdown"` و برش امن متن در `SAFE_TRUNCATE_LEN = 3950` (`MAX_BALE_LEN = 4096`).
- **حذف تکرار معنایی دولایه (`180s`):** ترکیب `Map` حافظه ایزوله (`PROD_ISOLATE_SEMANTIC_LOCKS`) با کلیدهای قفل KV (`sem_msg:<chatId>:<hash>` با `expirationTtl: 180`) از طریق `computeSemanticBaleHash()` برای جلوگیری از ارسال تکراری وب‌هوک‌های هم‌زمان `release` و `workflow_run`.
- **ترجمه دومرحله‌ای با واژه‌نامه محافظت‌شده:** پوشاندن اصطلاحات فنی حساس (`DEFAULT_GLOSSARY` و پیکربندی KV) و ترجمه با Gemini (`GEMINI_API_KEY`) همراه با پشتیبان خودکار Workers AI (`@cf/meta/m2m100-1.2b`).
- **رسیدهای تحویل قطعی KV پس از HTTP 200 و گزارش‌های ۲۲ ستونی رسانه:** ثبت رسید ۷ روزه (`604800s`) پس از دریافت HTTP 200 از بله (`GET /audit/bale-receipts`)، فیلتر کردن هرزنامه ربات آرشیو `metarang-media`، قالب‌بندی کارت‌های ۲۲ ستونی `Discussions_Queue` (یوتیوب ستون T، دانشگاه متاورس ستون U) و پایش `ci-actions/configs/gate-status.json` برای هشدارهای کلید توقف اضطراری (Kill-Switch).

| بُعد حاکمیتی | مقدار تأییدشده از کد منبع (Ground-Truth) | منبع شواهد |
| :--- | :--- | :--- |
| **شناسه مخزن و نام مستعار** | `REPO-010` (شناسه عملیاتی `REPO-039`) · `WORLD-OF-METARANG/github-bale-router` | `audit-engine/catalog/index-40-repos.json` |
| **نسخه و زمان اجرا** | `v2.2.0` (`metarang-github-bale-router`، ماژول ESM `type: "module"`) | `package.json`، `wrangler.toml` |
| **بُعد ۱ — شاخه علمی** | `devops-cybersecurity` (دامنه DNA: `notification-routing`) | `index-40-repos.json`، `metarang.dna.json` |
| **بُعد ۲ — صفحه اجرا** | `Edge-Worker` (`cloudflare-workers-kv-ai`) | `wrangler.toml`، `metarang.dna.json` |
| **بُعد ۳ — سطح بحرانیت** | `Tier-1-Mission-Critical` (`tier-1-core-runtime`) | `audit-engine`، `AGENTS.md` |
| **بُعد ۴ — نسخه ممیزی و آمادگی** | `AUDIT-v2026.12.19-R3` · امتیاز آمادگی **`90%`** | پایه ممیزی `audit-engine` |
| **هش کامیت پایه** | `2cd784babb29c0be93b1f4ed50aaa70128201673` (`origin/main`) | `git rev-parse origin/main` |
| **مجوز و مالکیت** | `AGPL-3.0-only` · `@hosseinqadiri` | `LICENSE`، `.github/CODEOWNERS` |
| **ابعاد کدبیس** | **21** فایل · `worker.js` **1,702** خط · **1,827** خط کد منبع · **2,218** کل خطوط کد | اسکن مستقیم AST و درخت Git |
| **نمادهای نمایه‌شده و آزمون‌ها** | **35** نماد AST/ورک‌فلو · **2** فایل آزمون (`391` خط، **8** آزمون `node:test`) | `code-graph`، `npm test` |
| **گروه بازرسی زیرساخت** | `6129972728` (`INFRA_AUDIT_GROUP_ID`) | `worker.js:64,124` |
| **همتایان قفل اتمی** | `task-hub`، `ci-actions`، `audit-engine`، `metarang-media` | گراف شعاع انفجار `code-graph` |

---

## ۲. معماری بین‌مخزنی و جریان‌های اجرایی

هرگونه تغییر ناسازگار در `wrangler.toml`، `BaleRouterRPC` یا `kv-seed.json` مستقیماً بر همتایان قفل اتمی (`task-hub`، `ci-actions`، `audit-engine`، `metarang-media`) اثر می‌گذارد و نیازمند اعتبارسنجی شعاع انفجار در `code-graph` است.

### ۲.۱ فلوچارت توپولوژی بین‌مخزنی و شعاع انفجار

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

### ۲.۲ نمودار توالی اجرای عملیاتی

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

## ۳. کالبدشکافی کدبیس، نمادهای صادرشده، نقاط پایانی HTTP و `BaleRouterRPC`

### ۳.۱ کالبدشکافی فایل‌های مخزن

| مسیر فایل | خطوط کد | نقش و مسئولیت |
| :--- | :---: | :--- |
| `worker.js` | `1,702` | ورکر یکپارچه ESM: نقطه ورود `fetch()`، احراز هویت HMAC-SHA256، حذف تکرار دولایه، استخر ۳ رباته، مترجم دومرحله‌ای، گزارش‌های ۲۲ ستونی رسانه، پایشگر Kill-Switch، ثبت رسید KV و کلاس `BaleRouterRPC`. |
| `kv-seed.json` | `270` | `41` ورودی KV (`39` مخزن فعال + نام مستعار `repo:security-gate` -> `security-http3-api` + پیکربندی واژه‌نامه) همگام‌سازی‌شده از طریق `/admin/sync-repos`. |
| `wrangler.toml` | `15` | تعریف ورکر `metarang-github-bale-router`، `compatibility_date = "2026-12-01"`، فضای KV `REPO_REGISTRY_KV` (`70b0f6ddd3694c09995fbe0a9b5aec7b`)، اتصال `AI` و شناسه‌های پشتیبان (`4812582801`). |
| `deploy.sh` | `65` | اسکریپت استقرار ۵ مرحله‌ای: احراز هویت Wrangler، ایجاد KV، ثبت تعاملی ۶ راز امنیتی، اجرای `wrangler deploy` و همگام‌سازی KV با `curl`. |
| `tests/router.test.mjs` | `367` | `8` آزمون `node:test` برای بررسی پوشش ۳۹ مخزن در KV، نام‌های مستعار، توزیع RPC، کارت‌های رسانه، رسیدهای پس از HTTP 200 و حذف تکرار هم‌میلی‌ثانیه‌ای. |
| `tests/cf-loader.mjs` | `24` | قلاب بارگذار `node:module` (`registerHooks`) جهت شبیه‌سازی `cloudflare:workers` (`WorkerEntrypoint`) در آزمون بومی Node.js 22. |
| `.github/workflows/metarang-core.yml` | `60` | فراخوانی خودکار دروازه‌های `ci-actions@v2` (`governance`، `auto-ci`، `domain-pr-gates`، `security-gate`، `ai-spec-gate`، `semantic-release`، `issue-guard`). |

### ۳.۲ جدول کامل نمادهای صادرشده، مسیرهای HTTP و متدهای `BaleRouterRPC`

| نماد / مسیر | نوع | امضا / پارامترها | مسئولیت |
| :--- | :--- | :--- | :--- |
| `default.fetch` | خروجی پیش‌فرض | `fetch(request, env, ctx)` | مسیردهی `/audit/bale-receipts`، `/?test=1`، `/admin/sync-repos` و وب‌هوک‌های `POST /` (صرفاً `WORLD-OF-METARANG`). |
| `BaleRouterRPC.notifyInfraAudit` | متد RPC | `notifyInfraAudit(text, meta)` | ارسال مستقیم گزارش‌های ممیزی به گروه `6129972728` از طریق استخر ۳ رباته. |
| `BaleRouterRPC.getAuditReceipts` | متد RPC | `getAuditReceipts()` | بازگرداندن `bale_recent_receipts` و `bale_failed_deliveries` از KV. |
| `BaleRouterRPC.notifyRepo` | متد RPC | `notifyRepo(repoName, text, meta)` | یافتن گروه تیمی مخزن با `resolveRepoConfig()` و ارسال اعلان هدفمند. |
| `BaleRouterRPC.notifySubIssueFanout` | متد RPC | `notifySubIssueFanout(payload)` | ارسال کارت خلاصه به `TASKS_AND_FEATURES` (`4894352955`) و کارت‌های بدون تکرار به گروه‌های کاری. |
| `resolveRepoConfig` | خروجی نام‌دار | `resolveRepoConfig(repoName, env)` | جستجوی `repo:<name>` در KV، دنبال‌کردن `alias_of` و نگاشت ثابت `audit-engine` -> `6129972728`. |
| `translateTitle` | خروجی نام‌دار | `translateTitle(title, env)` | پوشاندن واژگان تخصصی، ترجمه با Gemini یا Workers AI `@cf/meta/m2m100-1.2b` و نرمال‌سازی فارسی. |
| `cleanSnippet` | خروجی نام‌دار | `cleanSnippet(str, maxLen = 500)` | حذف کامنت‌های HTML و نشانه‌گذاری Markdown و کوتاه‌سازی امن برای کارت‌های متن‌ساده بله. |
| `verifyGitHubSignature` | خروجی نام‌دار | `verifyGitHubSignature(payload, sig, secret)` | اعتبارسنجی `HMAC-SHA256` با Web Crypto و مقایسه XOR در زمان ثابت. |
| `CENTRAL_CHANNELS` | خروجی نام‌دار | `{ INFRA_AUDIT, TASKS_AND_FEATURES, RELEASES, SECURITY_AND_GATE, MAIN_PRS }` | شناسه‌های کانال مرکزی: `6129972728`، `4894352955`، `6418993466`، `5598386950`، `6245759076`. |
| `POST /` | نقطه پایانی HTTP | `X-GitHub-Event`، `X-Hub-Signature-256` | پاسخ سریع زیر `100ms` (`ping` -> `PONG`) و پردازش ناهمگام با `processGitHubEvent()`. |
| `GET /audit/bale-receipts` | نقطه پایانی HTTP | `?disc=<num>` · `X-Audit-Key` / `Bearer` | ارائه رسیدهای تأییدشده پس از HTTP 200 در KV و وضعیت آمادگی ربات‌ها. |
| `POST /admin/sync-repos` | نقطه پایانی HTTP | `Authorization: Bearer <ADMIN_API_SECRET>` | بارگذاری یکجای `kv-seed.json` (`repo:*`، `config:*`) در `REPO_REGISTRY_KV`. |
| `GET /?test=1` | نقطه پایانی HTTP | `?chat_id=<id>&bot=<1\|2\|3>&repo=<slug>` | نقطه پایانی عیب‌یابی سلامت و ارسال آزمایشی (ثبت‌شده تحت یافته بحرانی `SEC-BR-01`). |

سایر نمادهای داخلی نمایه‌شده در `code-graph` (مجموعاً `35` نماد) شامل `computeSemanticBaleHash`، `getSynchronousLockMap`، `shouldSuppressDuplicateBaleMessage`، `recordVerifiedBaleReceipt`، `isAuthorizedAuditRequest`، `processGitHubEvent`، `sendWithThreeBotPool`، `getGlossary`، `handleKillSwitchBanner`، `detectAffectedModules`، `handleAdminSync`، `handleTestRequest` و `formatJalaliDateTime` است.

---

## ۴. ماتریس اعتبارسنجی قراردادها و نمونه‌کدهای عملیاتی

### ۴.۱ ماتریس راستی‌آزمایی قرارداد کد منبع

| ویژگی قرارداد | مقدار تأییدشده | وضعیت انطباق و انحراف (Drift) |
| :--- | :--- | :--- |
| `kv_seed_total_entries` | `41` | `40` کلید `repo:*` + `1` ورودی پیکربندی واژه‌نامه |
| `kv_seed_repo_keys` | `40` | `39` مخزن فعال + `1` نام مستعار قدیمی (`repo:security-gate`) |
| `kv_seed_has_audit_engine` | `false` | **انحراف (`SEC-BR-04`):** وابسته به نگاشت ثابت در `worker.js:1401-1403` |
| `kv_seed_has_legacy_security_gate` | `true` | با `alias_of` به `security-http3-api` (`5598386950`) اشاره دارد |
| `rpc_methods_exported` | `4` | `notifyInfraAudit`، `getAuditReceipts`، `notifyRepo`، `notifySubIssueFanout` |
| `named_exports` | `6` | `BaleRouterRPC`، `resolveRepoConfig`، `translateTitle`، `cleanSnippet`، `verifyGitHubSignature`، `CENTRAL_CHANNELS` |
| `http_endpoints` | `4` | `POST /`، `GET /audit/bale-receipts`، `POST /admin/sync-repos`، `GET /?test=1` |

### ۴.۲ نمونه‌کدهای واقعی یکپارچه‌سازی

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
# استعلام رسیدهای تحویل قطعی پس از HTTP 200 در بله
curl -fsS "https://metarang-github-bale-router.<account>.workers.dev/audit/bale-receipts?disc=42" \
  -H "X-Audit-Key: ${AUDIT_API_KEY}" | jq '{ok, infra_audit_group_id, bots_configured}'

# همگام‌سازی یکجای kv-seed.json (41 ورودی) در REPO_REGISTRY_KV
curl -fsS -X POST "https://metarang-github-bale-router.<account>.workers.dev/admin/sync-repos" \
  -H "Authorization: Bearer ${ADMIN_API_SECRET}" \
  -H "Content-Type: application/json" \
  --data-binary @kv-seed.json
```

---

## ۵. دستورات دقیق نصب، اجرا، استقرار، همگام‌سازی KV و آزمون

نیازمند **Node.js 22+** و **Wrangler CLI** است. برای اجرای آزمون‌ها هیچ وابستگی خارجی در `node_modules` لازم نیست.

```bash
# 1. اجرای اجباری مجموعه ۸ آزمون واحد و قرارداد (بدون نیاز به npm install)
npm test
# Runs: node --import ./tests/cf-loader.mjs --test tests/router.test.mjs

# 2. اجرای محلی سرور توسعه کلودفلر ورکر
npx wrangler dev

# 3. اجرای اسکریپت ۵ مرحله‌ای استقرار تولید (احراز هویت -> KV -> ۶ راز -> استقرار -> همگام‌سازی KV)
./deploy.sh

# 4. تنظیم دستی رازهای رمزنگاری‌شده و استقرار مستقیم ورکر
for s in BALE_BOT_TOKEN_1 BALE_BOT_TOKEN_2 BALE_BOT_TOKEN_3 GITHUB_WEBHOOK_SECRET GEMINI_API_KEY ADMIN_API_SECRET AUDIT_API_KEY; do
  npx wrangler secret put "$s"
done
npx wrangler deploy
```

---

## ۶. ماتریس متغیرهای محیطی، اتصالات (Bindings) و رازهای امنیتی

هرگز کلید یا توکن واقعی در مخزن ثبت نکنید. تمام رازها منحصراً از طریق `npx wrangler secret put` ذخیره می‌شوند.

| متغیر / اتصال | نوع | الزامی | مقدار پیش‌فرض / منبع | کارکرد عملیاتی |
| :--- | :--- | :---: | :--- | :--- |
| `REPO_REGISTRY_KV` | اتصال KV | بله | `wrangler.toml` (`70b0f6ddd3694c09995fbe0a9b5aec7b`) | ذخیره نگاشت مخازن (`repo:*`)، واژه‌نامه، قفل ۱۸۰ ثانیه‌ای، خنک‌سازی و رسیدهای ۷ روزه. |
| `AI` | Workers AI | بله | `wrangler.toml` (`[ai]`) | اجرای مدل پشتیبان `@cf/meta/m2m100-1.2b` در صورت نبود یا محدودیت Gemini. |
| `FALLBACK_DEV_CHAT_ID` | متغیر متنی | بله | `"4812582801"` | شناسه گروه پشتیبان در صورت نبود ورودی KV برای نام مخزن. |
| `DEAD_LETTER_CHAT_ID` | متغیر متنی | بله | `"4812582801"` | گروه مقصد برای هشدارهای ناموفق پس از شکست هر ۳ ربات. |
| `BALE_BOT_TOKEN_1` | راز رمزنگاری‌شده | بله | `wrangler secret put` | توکن ربات اول (`<BALE_BOT_TOKEN_1>`) در استخر ۳ رباته. |
| `BALE_BOT_TOKEN_2` | راز رمزنگاری‌شده | بله | `wrangler secret put` | توکن ربات دوم پشتیبان (`<BALE_BOT_TOKEN_2>`). |
| `BALE_BOT_TOKEN_3` | راز رمزنگاری‌شده | بله | `wrangler secret put` | توکن ربات سوم پشتیبان (`<BALE_BOT_TOKEN_3>`). |
| `GITHUB_WEBHOOK_SECRET` | راز رمزنگاری‌شده | بله | `wrangler secret put` | کلید مشترک HMAC-SHA256 برای راستی‌آزمایی `X-Hub-Signature-256` در `POST /`. |
| `GEMINI_API_KEY` | راز رمزنگاری‌شده | اختیاری | `wrangler secret put` | موتور اصلی ترجمه انگلیسی به فارسی؛ در صورت نبود به اتصال `AI` سوییچ می‌کند. |
| `ADMIN_API_SECRET` | راز رمزنگاری‌شده | بله | `wrangler secret put` | توکن Bearer برای مجوزدهی `POST /admin/sync-repos`. |
| `AUDIT_API_KEY` | راز رمزنگاری‌شده | پیشنهادی | `wrangler secret put` | کلید اختصاصی `X-Audit-Key` / `Bearer` برای `GET /audit/bale-receipts`. |
| `WORKER_API_KEY` | راز رمزنگاری‌شده | اختیاری | `wrangler secret put` | کلید جایگزین سرویس‌به‌سرویس مورد پذیرش در `isAuthorizedAuditRequest()`. |

---

## ۷. حاکمیت دروازه‌های چهارگانه بدون استثنای `ci-actions@v2` و یافته‌های ممیزی امنیتی

تمامی پول‌ریکوئست‌ها از طریق `.github/workflows/metarang-core.yml` توسط **دروازه‌های چهارگانه بدون استثنای ci-actions@v2** ارزیابی می‌شوند:

1. **`governance`:** الزام کامیت‌های استاندارد (Conventional Commits)، امضای DCO (`git commit -s`)، `Citizen-ID` معتبر، پیوند به ایشوی `task-hub` و تأیید تعهدنامه مجوز.
2. **`auto-ci` و `domain-pr-gates`:** اجرای `npm test` (`8/8`)، کنترل خط پایان `LF` و اعتبارسنجی اسکیماهای JSON/YAML.
3. **`security-gate`:** اجرای قطعی Gitleaks، Semgrep SAST، Trivy و پین ۴۰ کاراکتری SHA با ممنوعیت کامل هرگونه برچسب دورزدن اسکنر و ممنوعیت `secrets: inherit`.
4. **`ai-spec-gate`:** اجرای ترتیبی (`needs: [governance, security-gate]`) برای تطبیق تغییرات PR با مشخصات تسک در `task-hub`.

### یافته‌های فعال ممیزی جرم‌شناختی (`AUDIT-v2026.12.19-R3`)

| شناسه یافته | شدت | موقعیت کد | مشاهده ممیزی | تسک اصلاحی (`task-hub`) |
| :--- | :---: | :--- | :--- | :--- |
| **`SEC-BR-01`** | **بحرانی** | `worker.js:193-195,1472-1519` | نقطه پایانی بدون احراز هویت `GET /?test=1&chat_id=<id>&bot=<1\|2\|3>` امکان ارسال پیام بله، مصرف سهمیه AI و افشای `sample_kv_lookup` را به کاربر ناشناس می‌دهد. | `MR-BR-01-LOCK-TEST-ENDPOINT` (**P0**) |
| **`SEC-BR-02`** | **بالا** | `worker.js:223-228` | بررسی باز-به-خطای HMAC: در نبود `GITHUB_WEBHOOK_SECRET` به جای رد درخواست (`500`/`401`)، بررسی امضا کاملاً رد می‌شود. | `MR-BR-02-FAIL-CLOSED-HMAC` (**P0**) |
| **`SEC-BR-03`** | **بالا** | `worker.js:82-89,1433-1436` | مقایسه غیردرزمان‌ثابت (`Array.includes()` / `!==`) و استفاده مشترک از `GITHUB_WEBHOOK_SECRET` برای خواندن گزارش‌های ممیزی. | `MR-BR-02-FAIL-CLOSED-HMAC` (**P0**) |
| **`SEC-BR-04`** | **بالا** | `kv-seed.json` | نبود `repo:audit-engine` (`REPO-040`) هم‌زمان با حفظ `repo:security-gate` قدیمی و نقض برابری مخازن فعال (۴۱ مخزن با مدیریت پویا)ی در KV. | `MR-BR-03-KV-40REPO-PARITY` (**P1**) |
| **`SEC-BR-05`** | **متوسط** | `worker.js:161-251` | نبود محدودیت نرخ درخواست (Rate Limit) و سقف اندازه بدنه پیش از `request.text()` و `JSON.parse()`. | `MR-BR-04-MODULARIZE-WORKER` (**P1**) |

اقلام بدهی فنی در نقشه راه نیز شامل ماژولارسازی فایل یکپارچه `worker.js` (`PERF-BR-01` -> `MR-BR-04-MODULARIZE-WORKER`)، شاردینگ کلید تک‌نقطه‌ای `bale_recent_receipts` (`PERF-BR-02` -> `MR-BR-05-RECEIPT-SHARDING`) و پین نسخه `wrangler` (`DEBT-BR-01`) است.

---

## ۸. گردش‌کار Issue-First در `task-hub`، ثبت امتیاز XP و مراجع خزانه‌های حاکمیتی

اکوسیستم **متاورس رنگ (متارنگ)** هویت شهروندی **احراز هویت یکپارچه تونل زمان (SSO)** (`Citizen-ID`) را به **دفترکل منصفانه امتیاز XP و رزومه بین‌المللی** متصل می‌کند:

1. **ورود مسئله‌محور (Issue-First):** هرگز مستقیم روی `main` کامیت نکنید. ابتدا تسک را در [`WORLD-OF-METARANG/task-hub`](https://github.com/WORLD-OF-METARANG/task-hub) ثبت یا دریافت کنید تا `Task-UID` و ساب‌ایشوی متناظر صادر شود.
2. **بررسی شعاع انفجار پیش از ادغام:** پیش از تغییر `BaleRouterRPC`، `wrangler.toml` یا `kv-seed.json`، فایل `code-graph/snapshots/repos/github-bale-router.symbols.json` را بررسی کرده و `dev_get_repo_topology_impact` (`ai-mcp-server`) یا `get_repo_evidence_pack("github-bale-router")` (`audit-engine`) را اجرا کنید.
3. **تحویل امضاشده:** مستندات دوزبانه تسک را در `docs/tasks/<TASK-UID>/README.md` به‌روزرسانی کنید، `npm test` را با موفقیت اجرا کنید، با `git commit -s` امضا بزنید و `Task-UID`، `Citizen-ID`، `Parent Hub Issue`، `Closes WORLD-OF-METARANG/github-bale-router#<issue>` و چک‌باکس‌های DCO/مجوز را در شرح PR درج نمایید.
4. **ثبت امتیاز XP:** پس از عبور از **دروازه‌های چهارگانه بدون استثنای ci-actions@v2** و ادغام PR، مشارکت فنی شما در **دفترکل منصفانه امتیاز XP و رزومه بین‌المللی** تحت پروفایل **احراز هویت یکپارچه تونل زمان (SSO)** ثبت می‌شود.

### مراجع متقابل خزانه‌های حاکمیتی

| خزانه / همتا | آرتیفکت مرجع | نقش در اکوسیستم |
| :--- | :--- | :--- |
| [`audit-engine`](https://github.com/WORLD-OF-METARANG/audit-engine) | `catalog/devops-cybersecurity/github-bale-router/FORENSIC_DOSSIER.md` | ممیزی ۴۰۸ سیگنالی، کاوشگرهای صفحه B و تولید نشان‌های زنده SVG. |
| [`code-graph`](https://github.com/WORLD-OF-METARANG/code-graph) | `snapshots/repos/github-bale-router.symbols.json` | اسنپ‌شات ۳۵ نمادی AST و گراف شعاع انفجار بین‌مخزنی. |
| [`repo-topology`](https://github.com/WORLD-OF-METARANG/repo-topology) | `topology/repos.json` و `agents-guides/github-bale-router.GEMINI.md` | رجیستری مرجع مخازن فعال (۴۱ مخزن با مدیریت پویا)ی منعکس‌شده در `kv-seed.json`. |
| [`task-hub`](https://github.com/WORLD-OF-METARANG/task-hub) | ایشوهای مادر و ورکر توزیع `BaleRouterRPC` | نقطه ورود واحد حاکمیت `Task-UID` و ثبت امتیاز XP. |
| [`ci-actions`](https://github.com/WORLD-OF-METARANG/ci-actions) | ورک‌فلوهای `@v2` و `configs/gate-status.json` | موتور چهاردروازه‌ای بدون استثنا و تولیدکننده رویداد Kill-Switch. |
| [`metarang-media`](https://github.com/WORLD-OF-METARANG/metarang-media) | گفتگوها و شیت ۲۲ ستونی `Discussions_Queue` | منبع تولید کارت‌های عملیاتی ۲۲ ستونی رسانه. |
| [`i18n-engine`](https://github.com/WORLD-OF-METARANG/i18n-engine) و [`shared-contracts`](https://github.com/WORLD-OF-METARANG/shared-contracts) | برابری ۷ زبانه و قراردادهای مرجع | استاندارد ۷ زبان رسمی (`en, fa, ar, ru, zh, tr, ja`) و اسکیماهای مشترک. |

منتشرشده تحت مجوز **GNU Affero General Public License v3.0 (`AGPL-3.0-only`)**.

---

<!-- METARANG-GOV-GRAPH:START -->
## گراف زندهٔ حاکمیت، توپولوژی میان‌مخزنی و گوگل‌شیت مرکزی

![GOV-STAGE-11](https://img.shields.io/badge/Governance-PR_%E2%86%92_main_(ci--actions%40v2)-10b981)

- **نقش رسمی و لایهٔ معماری:** `github-bale-router` · `edge` / `notification-routing` (`ci_profile: cloudflare-worker`) — Zero-KV Cloudflare Worker GitHub-to-Bale bilingual router & 3-bot failover | مسیریاب دوزبانه گیت‌هاب به بله با صفر نوشتن KV و افزونگی سه‌رباتی متارنگ
- **مسیر تحویل GOV-STAGE-11:** مسیر استاندارد `PR -> main` با گیت‌های حاکمیتی (`dokploy_stage_enabled: false`)
- **مخزن‌های صفحهٔ کنترل حاکمیت:** [`.github`](https://github.com/WORLD-OF-METARANG/.github) · [`task-hub`](https://github.com/WORLD-OF-METARANG/task-hub) · [`ci-actions`](https://github.com/WORLD-OF-METARANG/ci-actions) · [`executive-specs`](https://github.com/WORLD-OF-METARANG/executive-specs) · [`repo-topology`](https://github.com/WORLD-OF-METARANG/repo-topology) · [`code-graph`](https://github.com/WORLD-OF-METARANG/code-graph) · [`audit-engine`](https://github.com/WORLD-OF-METARANG/audit-engine) · [`ai-mcp-server`](https://github.com/WORLD-OF-METARANG/ai-mcp-server) · [`github-bale-router`](https://github.com/WORLD-OF-METARANG/github-bale-router) · [`core-algorithms`](https://github.com/WORLD-OF-METARANG/core-algorithms) · [قانون اساسی زنده `v2.3.0`](https://github.com/WORLD-OF-METARANG/executive-specs/blob/main/constitution/governance-constitution.json)
- **تأمین‌کنندگان بالادستی:** [`ci-actions`](https://github.com/WORLD-OF-METARANG/ci-actions)
- **مصرف‌کنندگان پایین‌دستی (همتایان `LOCKSTEP`):** [`code-graph`](https://github.com/WORLD-OF-METARANG/code-graph)
- **الگوریتم‌های ثبت‌شدهٔ هسته (`GOV-ALGO-10`):** [`ALG-SEC-05`](https://github.com/WORLD-OF-METARANG/github-bale-router/blob/main/worker.js#L208-L228) (shouldSuppressDuplicateBaleMessage) · [رجیستری مرکزی](https://github.com/WORLD-OF-METARANG/core-algorithms/blob/main/catalog/algorithms-registry.json)
- **گوگل‌شیت مرکزی ۱۰ تبه (لینک‌های مستقیم عمومی با سطح Commenter):** [1. `Discussions_Queue`](https://docs.google.com/spreadsheets/d/1kl5UEoJtUgxh6dbB0bJGO4TcqtfdxfSO4j-r-L9JrFk/edit?usp=sharing&gid=1003#gid=1003) · [2. `Repo_Registry`](https://docs.google.com/spreadsheets/d/1kl5UEoJtUgxh6dbB0bJGO4TcqtfdxfSO4j-r-L9JrFk/edit?usp=sharing&gid=0#gid=0) · [3. `Issues_Queue`](https://docs.google.com/spreadsheets/d/1kl5UEoJtUgxh6dbB0bJGO4TcqtfdxfSO4j-r-L9JrFk/edit?usp=sharing&gid=1002#gid=1002) · [4. `Dashboard_Summary`](https://docs.google.com/spreadsheets/d/1kl5UEoJtUgxh6dbB0bJGO4TcqtfdxfSO4j-r-L9JrFk/edit?usp=sharing&gid=1001#gid=1001) · [5. `Repo_Readmes_Master`](https://docs.google.com/spreadsheets/d/1kl5UEoJtUgxh6dbB0bJGO4TcqtfdxfSO4j-r-L9JrFk/edit?usp=sharing&gid=656180027#gid=656180027) · [6. `Org_Audit_Snapshots`](https://docs.google.com/spreadsheets/d/1kl5UEoJtUgxh6dbB0bJGO4TcqtfdxfSO4j-r-L9JrFk/edit?usp=sharing&gid=1005#gid=1005) · [7. `Contributors_Master`](https://docs.google.com/spreadsheets/d/1kl5UEoJtUgxh6dbB0bJGO4TcqtfdxfSO4j-r-L9JrFk/edit?usp=sharing&gid=483767247#gid=483767247) · [8. `Forensic_Bugs_Tracker`](https://docs.google.com/spreadsheets/d/1kl5UEoJtUgxh6dbB0bJGO4TcqtfdxfSO4j-r-L9JrFk/edit?usp=sharing&gid=491700838#gid=491700838) · [9. `Historical_Tasks_Catalog`](https://docs.google.com/spreadsheets/d/1kl5UEoJtUgxh6dbB0bJGO4TcqtfdxfSO4j-r-L9JrFk/edit?usp=sharing&gid=25717900#gid=25717900) · [10. `Core_Algorithms_Registry`](https://docs.google.com/spreadsheets/d/1kl5UEoJtUgxh6dbB0bJGO4TcqtfdxfSO4j-r-L9JrFk/edit?usp=sharing&gid=1804485187#gid=1804485187)
<!-- METARANG-GOV-GRAPH:END -->

</div>
