<!-- METARANG-7LANG-HEADER-START -->
<!-- METARANG-DOC-REV: 2026-12-20T20:34:06Z | 8e96beff9210 -->
<div dir="rtl" lang="ar-SA" itemscope itemtype="https://schema.org/SoftwareSourceCode">
  <meta itemprop="name" content="WORLD-OF-METARANG / github-bale-router" />
  <meta itemprop="codeRepository" content="https://github.com/WORLD-OF-METARANG/github-bale-router" />
  <meta itemprop="programmingLanguage" content="JavaScript (Cloudflare Workers ESM), Shell, Node.js Test Runner" />
  <meta itemprop="version" content="AUDIT-v2026.12.19-R3" />
  <meta itemprop="inLanguage" content="ar-SA" />

![Audit Version](https://raw.githubusercontent.com/WORLD-OF-METARANG/audit-engine/main/badges/org-audit-version.svg) ![Org Repo Readiness](https://raw.githubusercontent.com/WORLD-OF-METARANG/audit-engine/main/badges/org-stability.svg) ![8 Operational Flows](https://raw.githubusercontent.com/WORLD-OF-METARANG/audit-engine/main/badges/org-operational-flows.svg)

**اللغات الرسمية (7/7):** [English](../../README.md) · [فارسی](README.fa.md) · [العربية](README.ar.md) · [Русский](README.ru.md) · [简体中文](README.zh.md) · [Türkçe](README.tr.md) · [日本語](README.ja.md)

> **الدور المعماري (`devops-cybersecurity` · `REPO-010`):** عامل حافة موحّد على Cloudflare (`metarang-github-bale-router`، الاسم التشغيلي `REPO-039`، الإصدار `v2.2.0`) لتوجيه خطافات GitHub المتحقّق منها عبر HMAC واستدعاءات توزيع `BaleRouterRPC` عبر **عالم متارنغ (ميتافيرس الألوان)** إلى مجموعات Bale (`tapi.bale.ai`) مع مجموعة احتياطية من 3 روبوتات، وإزالة التكرار الدلالي ثنائي الطبقة، وترجمة ثنائية المرحلة مقنّعة بالمصطلحات، وبطاقات إعلامية من 22 عموداً، وإيصالات تسليم KV بعد HTTP 200.
<!-- METARANG-7LANG-HEADER-END -->

# `WORLD-OF-METARANG / github-bale-router` (`REPO-010`)

يمثل `github-bale-router` طبقة الإشعارات عديمة الحالة لـ **الجهاز العصبي للحافة (Edge Nervous System)** في **عالم متارنغ (ميتافيرس الألوان)** (`compatibility_date = "2026-12-01"` مع استجابة فورية أقل من `100ms` عبر `ctx.waitUntil`). يستقبل هذا العامل خطافات منظمة `WORLD-OF-METARANG` واستدعاءات Cloudflare Service Binding RPC من `task-hub` و`ci-actions` و`audit-engine` و`metarang-media`، ثم يرسل بطاقات نصية صافية إلى مجموعات فرق العمل والقنوات المركزية ومجموعة تدقيق البنية التحتية (`6129972728`).

---

## ١. الدور المعماري والتصنيف الحوكمي رباعي الأبعاد (4D Governance Taxonomy)

- **مجموعة احتياطية من 3 روبوتات بالنص الصافي (`BALE_BOT_TOKEN_1..3`):** توزيع طلبات `https://tapi.bale.ai/bot` مع ضبط الذروة (`BURST_WINDOW_MS = 1500`) وفترات تهدئة KV، وإلغاء أخطاء `parse_mode: "Markdown"` نهائياً مع اقتصاص آمن عند `SAFE_TRUNCATE_LEN = 3950` (`MAX_BALE_LEN = 4096`).
- **إزالة التكرار الدلالي ثنائي الطبقة (`180s`):** دمج خريطة ذاكرة معزولة (`PROD_ISOLATE_SEMANTIC_LOCKS`) مع مفاتيح قفل KV (`sem_msg:<chatId>:<hash>` مع `expirationTtl: 180`) عبر `computeSemanticBaleHash()` لمنع تكرار إشعارات `release` و`workflow_run` المتزامنة.
- **ترجمة تقنية ثنائية المرحلة مقنّعة بالمصطلحات:** حماية المصطلحات الأساسية (`DEFAULT_GLOSSARY` وتجاوزات KV) والترجمة عبر Gemini (`GEMINI_API_KEY`) مع احتياطي تلقائي عبر Workers AI (`@cf/meta/m2m100-1.2b`).
- **إيصالات KV بعد HTTP 200 والبطاقات الإعلامية ذات 22 عموداً:** حفظ إيصالات التسليم لمدة 7 أيام (`604800s`) بعد تأكيد HTTP 200 من Bale (`GET /audit/bale-receipts`)، وقمع ضوضاء روبوت أرشفة `metarang-media`، وتنسيق بطاقات `Discussions_Queue` ذات 22 عموداً (YouTube عمود T وجامعة الميتافيرس عمود U)، ومراقبة `ci-actions/configs/gate-status.json` لتنبيهات مفتاح الإيقاف الطارئ (Kill-Switch).

| البُعد الحوكمي | القيمة الموثّقة من الشيفرة المصدرية | مصدر الدليل |
| :--- | :--- | :--- |
| **معرّف المستودع والاسم البديل** | `REPO-010` (البديل التشغيلي `REPO-039`) · `WORLD-OF-METARANG/github-bale-router` | `audit-engine/catalog/index-40-repos.json` |
| **الإصدار وبيئة التشغيل** | `v2.2.0` (`metarang-github-bale-router`، وحدة ESM `type: "module"`) | `package.json`، `wrangler.toml` |
| **البُعد ١ — الفرع العلمي** | `devops-cybersecurity` (مجال DNA: `notification-routing`) | `index-40-repos.json`، `metarang.dna.json` |
| **البُعد ٢ — مستوى التنفيذ** | `Edge-Worker` (`cloudflare-workers-kv-ai`) | `wrangler.toml`، `metarang.dna.json` |
| **البُعد ٣ — مستوى الأهمية** | `Tier-1-Mission-Critical` (`tier-1-core-runtime`) | `audit-engine`، `AGENTS.md` |
| **البُعد ٤ — التدقيق والجاهزية** | `AUDIT-v2026.12.19-R3` · درجة الجاهزية **`90%`** | خط أساس `audit-engine` |
| **تجزئة الالتزام الأساسي (SHA)** | `2cd784babb29c0be93b1f4ed50aaa70128201673` (`origin/main`) | `git rev-parse origin/main` |
| **الترخيص والملكية** | `AGPL-3.0-only` · `@hosseinqadiri` | `LICENSE`، `.github/CODEOWNERS` |
| **بصمة الشيفرة** | **21** ملفاً · `worker.js` **1,702** سطراً · **1,827** سطر مصدر · **2,218** إجمالي الأسطر | فحص AST وشجرة Git |
| **الرموز المفهرسة والاختبارات** | **35** رمزاً في AST/سير العمل · **2** ملف اختبار (`391` سطراً، **8** حالات `node:test`) | `code-graph`، `npm test` |
| **مجموعة تدقيق البنية التحتية** | `6129972728` (`INFRA_AUDIT_GROUP_ID`) | `worker.js:64,124` |
| **نظراء القفل الذري** | `task-hub`، `ci-actions`، `audit-engine`، `metarang-media` | نطاق التأثير في `code-graph` |

---

## ٢. المعمارية العابرة للمستودعات وتدفقات التنفيذ

أي تغيير كاسر في `wrangler.toml` أو `BaleRouterRPC` أو `kv-seed.json` يؤثر مباشرة في نظراء القفل الذري (`task-hub`، `ci-actions`، `audit-engine`، `metarang-media`) ويتطلب التحقق من نطاق التأثير عبر `code-graph`.

### ٢.١ مخطط تدفق الطوبولوجيا العابرة للمستودعات ونطاق التأثير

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

### ٢.٢ مخطط تسلسل التنفيذ التشغيلي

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

## ٣. تشريح قاعدة الشيفرة والرموز المصدّرة ونقاط HTTP وواجهة `BaleRouterRPC`

### ٣.١ تشريح ملفات المستودع

| مسار الملف | عدد الأسطر | الدور والمسؤولية |
| :--- | :---: | :--- |
| `worker.js` | `1,702` | عامل ESM موحّد: بوابة `fetch()`، التحقق من HMAC-SHA256، إزالة التكرار، مجموعة 3 روبوتات، المترجم الثنائي، بطاقات الإعلام ذات 22 عموداً، مراقب Kill-Switch، إيصالات KV، وفئة `BaleRouterRPC`. |
| `kv-seed.json` | `270` | `41` إدخال KV (`39` مستودعاً نشطاً + الاسم البديل `repo:security-gate` -> `security-http3-api` + إعدادات المعجم) تُزامن عبر `/admin/sync-repos`. |
| `wrangler.toml` | `15` | تعريف العامل `metarang-github-bale-router`، `compatibility_date = "2026-12-01"`، ربط KV `REPO_REGISTRY_KV` (`70b0f6ddd3694c09995fbe0a9b5aec7b`)، ربط `AI`، ومعرّفات الاحتياط (`4812582801`). |
| `deploy.sh` | `65` | مثبّت من 5 خطوات: تسجيل دخول Wrangler، إنشاء KV، ضبط 6 أسرار تفاعلياً، تشغيل `wrangler deploy`، ومزامنة KV عبر `curl`. |
| `tests/router.test.mjs` | `367` | `8` اختبارات `node:test` تتحقق من تغطية 39 مستودعاً في KV، والأسماء البديلة، وتوزيع RPC، والبطاقات الإعلامية، وإيصالات HTTP 200، وإزالة التكرار في نفس المللي ثانية. |
| `tests/cf-loader.mjs` | `24` | محمّل `node:module` (`registerHooks`) يحاكي `cloudflare:workers` (`WorkerEntrypoint`) للاختبار الأصلي على Node.js 22. |
| `.github/workflows/metarang-core.yml` | `60` | يستدعي بوابات `ci-actions@v2` (`governance`، `auto-ci`، `domain-pr-gates`، `security-gate`، `ai-spec-gate`، `semantic-release`، `issue-guard`). |

### ٣.٢ الرموز المصدّرة ومسارات HTTP وطرق `BaleRouterRPC`

| الرمز / المسار | النوع | التوقيع / المعاملات | المسؤولية |
| :--- | :--- | :--- | :--- |
| `default.fetch` | تصدير افتراضي | `fetch(request, env, ctx)` | يوجّه `/audit/bale-receipts` و`/?test=1` و`/admin/sync-repos` وخطافات `POST /` (لـ `WORLD-OF-METARANG` فقط). |
| `BaleRouterRPC.notifyInfraAudit` | دالة RPC | `notifyInfraAudit(text, meta)` | يرسل تنبيهات التدقيق مباشرة إلى المجموعة `6129972728` عبر مجموعة الروبوتات الثلاثة. |
| `BaleRouterRPC.getAuditReceipts` | دالة RPC | `getAuditReceipts()` | يعيد `bale_recent_receipts` و`bale_failed_deliveries` من KV. |
| `BaleRouterRPC.notifyRepo` | دالة RPC | `notifyRepo(repoName, text, meta)` | يحلّ `repoName` عبر `resolveRepoConfig()` ويرسل الإشعار لمجموعة الفريق. |
| `BaleRouterRPC.notifySubIssueFanout` | دالة RPC | `notifySubIssueFanout(payload)` | ينشر ملخصاً في `TASKS_AND_FEATURES` (`4894352955`) وبطاقات مجمّعة غير مكررة لمجموعات العمل. |
| `resolveRepoConfig` | تصدير مسمّى | `resolveRepoConfig(repoName, env)` | يقرأ `repo:<name>` من KV، ويتبع `alias_of`، ويعيّن `audit-engine` -> `6129972728`. |
| `translateTitle` | تصدير مسمّى | `translateTitle(title, env)` | يقنّع المصطلحات، ويترجم عبر Gemini أو Workers AI `@cf/meta/m2m100-1.2b`، ويطبّع الفارسية. |
| `cleanSnippet` | تصدير مسمّى | `cleanSnippet(str, maxLen = 500)` | يزيل تعليقات HTML ورموز Markdown ويقصّ النص بأمان لبطاقات Bale النصية. |
| `verifyGitHubSignature` | تصدير مسمّى | `verifyGitHubSignature(payload, sig, secret)` | يتحقق من `HMAC-SHA256` عبر Web Crypto بمقارنة XOR ثابتة الزمن. |
| `CENTRAL_CHANNELS` | تصدير مسمّى | `{ INFRA_AUDIT, TASKS_AND_FEATURES, RELEASES, SECURITY_AND_GATE, MAIN_PRS }` | معرّفات المجموعات: `6129972728`، `4894352955`، `6418993466`، `5598386950`، `6245759076`. |
| `POST /` | نقطة HTTP | `X-GitHub-Event`، `X-Hub-Signature-256` | يؤكد الخطافات (`ping` -> `PONG`) بأقل من `100ms` ويشغّل `processGitHubEvent()` بشكل غير متزامن. |
| `GET /audit/bale-receipts` | نقطة HTTP | `?disc=<num>` · `X-Audit-Key` / `Bearer` | يعرض إيصالات KV الموثّقة بعد HTTP 200 وحالة جاهزية الروبوتات. |
| `POST /admin/sync-repos` | نقطة HTTP | `Authorization: Bearer <ADMIN_API_SECRET>` | يحمّل `kv-seed.json` (`repo:*`، `config:*`) بالجملة إلى `REPO_REGISTRY_KV`. |
| `GET /?test=1` | نقطة HTTP | `?chat_id=<id>&bot=<1\|2\|3>&repo=<slug>` | نقطة فحص تشخيصي وإرسال تجريبي (مرصودة ضمن الثغرة الحرجة `SEC-BR-01`). |

تشمل الرموز الداخلية المفهرسة في `code-graph` (إجمالي `35` رمزاً): `computeSemanticBaleHash`، `getSynchronousLockMap`، `shouldSuppressDuplicateBaleMessage`، `recordVerifiedBaleReceipt`، `isAuthorizedAuditRequest`، `processGitHubEvent`، `sendWithThreeBotPool`، `getGlossary`، `handleKillSwitchBanner`، `detectAffectedModules`، `handleAdminSync`، `handleTestRequest`، و`formatJalaliDateTime`.

---

## ٤. مصفوفة التحقق من العقود ومقتطفات التكامل الإنتاجي

### ٤.١ مصفوفة التحقق من عقود الشيفرة

| خاصية العقد | القيمة الموثّقة | ملاحظات التحقق والانحراف (Drift) |
| :--- | :--- | :--- |
| `kv_seed_total_entries` | `41` | `40` مفتاح `repo:*` + `1` إدخال لإعدادات المعجم |
| `kv_seed_repo_keys` | `40` | `39` مستودعاً نشطاً + `1` اسم بديل قديم (`repo:security-gate`) |
| `kv_seed_has_audit_engine` | `false` | **انحراف (`SEC-BR-04`):** يعتمد على التوجيه الثابت في `worker.js:1401-1403` |
| `kv_seed_has_legacy_security_gate` | `true` | يشير عبر `alias_of` إلى `security-http3-api` (`5598386950`) |
| `rpc_methods_exported` | `4` | `notifyInfraAudit`، `getAuditReceipts`، `notifyRepo`، `notifySubIssueFanout` |
| `named_exports` | `6` | `BaleRouterRPC`، `resolveRepoConfig`، `translateTitle`، `cleanSnippet`، `verifyGitHubSignature`، `CENTRAL_CHANNELS` |
| `http_endpoints` | `4` | `POST /`، `GET /audit/bale-receipts`، `POST /admin/sync-repos`، `GET /?test=1` |

### ٤.٢ مقتطفات الاستخدام الحقيقي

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
# الاستعلام عن إيصالات Bale الموثّقة بعد HTTP 200
curl -fsS "https://metarang-github-bale-router.<account>.workers.dev/audit/bale-receipts?disc=42" \
  -H "X-Audit-Key: ${AUDIT_API_KEY}" | jq '{ok, infra_audit_group_id, bots_configured}'

# مزامنة kv-seed.json (41 إدخالاً) إلى REPO_REGISTRY_KV
curl -fsS -X POST "https://metarang-github-bale-router.<account>.workers.dev/admin/sync-repos" \
  -H "Authorization: Bearer ${ADMIN_API_SECRET}" \
  -H "Content-Type: application/json" \
  --data-binary @kv-seed.json
```

---

## ٥. أوامر التثبيت والنشر ومزامنة KV والاختبار

يتطلب **Node.js 22+** وأداة **Wrangler CLI**. لا حاجة لأي تبعيات `node_modules` خارجية لتشغيل الاختبارات.

```bash
# 1. تشغيل حزمة الاختبارات الإلزامية (8 حالات دون الحاجة إلى npm install)
npm test
# Runs: node --import ./tests/cf-loader.mjs --test tests/router.test.mjs

# 2. معاينة محلية لـ Cloudflare Workers
npx wrangler dev

# 3. النشر الموجّه في 5 خطوات (مصادقة Wrangler -> KV -> 6 أسرار -> نشر -> مزامنة KV)
./deploy.sh

# 4. ضبط الأسرار يدوياً ونشر العامل
for s in BALE_BOT_TOKEN_1 BALE_BOT_TOKEN_2 BALE_BOT_TOKEN_3 GITHUB_WEBHOOK_SECRET GEMINI_API_KEY ADMIN_API_SECRET AUDIT_API_KEY; do
  npx wrangler secret put "$s"
done
npx wrangler deploy
```

---

## ٦. مصفوفة المتغيرات والروابط والأسرار البيئية

لا تودع أي بيانات اعتماد مطلقاً؛ احفظ جميع الأسرار حصراً عبر `npx wrangler secret put`.

| المتغير / الرابط | النوع | إلزامي | القيمة الافتراضية / المصدر | الغرض التشغيلي |
| :--- | :--- | :---: | :--- | :--- |
| `REPO_REGISTRY_KV` | ربط KV | نعم | `wrangler.toml` (`70b0f6ddd3694c09995fbe0a9b5aec7b`) | خرائط المستودعات (`repo:*`)، المعجم، أقفال 180 ثانية، فترات التهدئة، وإيصالات 7 أيام. |
| `AI` | Workers AI | نعم | `wrangler.toml` (`[ai]`) | تشغيل `@cf/meta/m2m100-1.2b` كبديل ترجمة عند غياب Gemini. |
| `FALLBACK_DEV_CHAT_ID` | متغير نصي | نعم | `"4812582801"` | معرّف مجموعة احتياطي عند عدم وجود إدخال KV للمستودع. |
| `DEAD_LETTER_CHAT_ID` | متغير نصي | نعم | `"4812582801"` | وجهة الرسائل المتعثرة إذا استنفدت الروبوتات الثلاثة المحاولات. |
| `BALE_BOT_TOKEN_1` | سر مشفّر | نعم | `wrangler secret put` | رمز الروبوت الأساسي (`<BALE_BOT_TOKEN_1>`) في المجموعة الثلاثية. |
| `BALE_BOT_TOKEN_2` | سر مشفّر | نعم | `wrangler secret put` | رمز الروبوت الاحتياطي الثاني (`<BALE_BOT_TOKEN_2>`). |
| `BALE_BOT_TOKEN_3` | سر مشفّر | نعم | `wrangler secret put` | رمز الروبوت الاحتياطي الثالث (`<BALE_BOT_TOKEN_3>`). |
| `GITHUB_WEBHOOK_SECRET` | سر مشفّر | نعم | `wrangler secret put` | سر HMAC-SHA256 للتحقق من `X-Hub-Signature-256` على `POST /`. |
| `GEMINI_API_KEY` | سر مشفّر | اختياري | `wrangler secret put` | المترجم الأساسي؛ ينتقل تلقائياً إلى ربط `AI` عند غيابه. |
| `ADMIN_API_SECRET` | سر مشفّر | نعم | `wrangler secret put` | رمز Bearer لتفويض `POST /admin/sync-repos`. |
| `AUDIT_API_KEY` | سر مشفّر | موصى به | `wrangler secret put` | مفتاح مخصص `X-Audit-Key` / `Bearer` لنقطة `GET /audit/bale-receipts`. |
| `WORKER_API_KEY` | سر مشفّر | اختياري | `wrangler secret put` | مفتاح بديل بين الخدمات مقبول في `isAuthorizedAuditRequest()`. |

---

## ٧. حوكمة بوابات الجودة والأمان الأربع `ci-actions@v2` وملاحظات التدقيق الجنائي

يفرض `.github/workflows/metarang-core.yml` على كل طلب دمج اجتياز **بوابات الجودة والأمان الأربع ci-actions@v2**:

1. **`governance`:** التحقق من Conventional Commits، وتوقيع DCO (`git commit -s`)، ومعرّف `Citizen-ID`، وربط قضية `task-hub`، ومربعات الترخيص.
2. **`auto-ci` و`domain-pr-gates`:** تشغيل `npm test` (`8/8`)، وضمان نهايات الأسطر `LF`، وفحص مخططات JSON/YAML.
3. **`security-gate`:** فحص Gitleaks وSemgrep SAST وTrivy وتثبيت SHA من 40 محرفاً دون أي استثناءات مضمّنة لتعطيل الفحص ودون `secrets: inherit`.
4. **`ai-spec-gate`:** يعمل تسلسلياً (`needs: [governance, security-gate]`) لمطابقة تغييرات PR مع مواصفات `task-hub`.

### نتائج التدقيق الجنائي النشطة (`AUDIT-v2026.12.19-R3`)

| معرّف النتيجة | الخطورة | الموقع | الملاحظة الجنائية | مهمة المعالجة (`Task-UID`) |
| :--- | :---: | :--- | :--- | :--- |
| **`SEC-BR-01`** | **حرجة** | `worker.js:193-195,1472-1519` | نقطة `GET /?test=1&chat_id=<id>&bot=<1\|2\|3>` غير المصادق عليها تتيح إرسال رسائل Bale، واستنزاف حصة AI، وكشف `sample_kv_lookup`. | `MR-BR-01-LOCK-TEST-ENDPOINT` (**P0**) |
| **`SEC-BR-02`** | **عالية** | `worker.js:223-228` | فشل مفتوح في HMAC يتجاوز التحقق من التوقيع عند خلو `GITHUB_WEBHOOK_SECRET` بدلاً من الفشل المغلق (`500`/`401`). | `MR-BR-02-FAIL-CLOSED-HMAC` (**P0**) |
| **`SEC-BR-03`** | **عالية** | `worker.js:82-89,1433-1436` | مقارنات غير ثابتة الزمن (`Array.includes()` / `!==`) وقبول `GITHUB_WEBHOOK_SECRET` كمفتاح قراءة للتدقيق. | `MR-BR-02-FAIL-CLOSED-HMAC` (**P0**) |
| **`SEC-BR-04`** | **عالية** | `kv-seed.json` | غياب `repo:audit-engine` (`REPO-040`) مع بقاء `repo:security-gate` القديم، ما يخلّ بتكافؤ 41 مستودعاً نشطاً في KV. | `MR-BR-03-KV-40REPO-PARITY` (**P1**) |
| **`SEC-BR-05`** | **متوسطة** | `worker.js:161-251` | غياب تحديد المعدل وسقف حجم الحمولة قبل `request.text()` و`JSON.parse()`. | `MR-BR-04-MODULARIZE-WORKER` (**P1**) |

تتضمن خارطة طريق الديون التقنية أيضاً تقسيم `worker.js` الأحادي إلى وحدات (`PERF-BR-01` -> `MR-BR-04-MODULARIZE-WORKER`)، وتجزئة تحديثات `bale_recent_receipts` (`PERF-BR-02` -> `MR-BR-05-RECEIPT-SHARDING`)، وتثبيت إصدار `wrangler` (`DEBT-BR-01`).

---

## ٨. سير عمل `task-hub` وإسناد XP ومراجع خزائن الحوكمة

يربط **عالم متارنغ (ميتافيرس الألوان)** هوية **بوابة الدخول الموحد نفق الزمن (SSO)** (`Citizen-ID`) مباشرةً بـ **سجل نقاط الخبرة XP والسيرة الدولية**:

1. **البدء بالقضية أولاً (Issue-First):** يمنع الالتزام المباشر على `main`. أنشئ أو استلم قضية في [`WORLD-OF-METARANG/task-hub`](https://github.com/WORLD-OF-METARANG/task-hub) للحصول على `Task-UID` وقضية فرعية مرآوية.
2. **فحص نطاق التأثير قبل الدمج:** راجع `code-graph/snapshots/repos/github-bale-router.symbols.json` واستدعِ `dev_get_repo_topology_impact` (`ai-mcp-server`) أو `get_repo_evidence_pack("github-bale-router")` (`audit-engine`) قبل تعديل `BaleRouterRPC` أو `wrangler.toml` أو `kv-seed.json`.
3. **التسليم الموقّع:** وثّق التغييرات في `docs/tasks/<TASK-UID>/README.md`، وتأكد من نجاح `npm test`، ووقّع بـ `git commit -s` مع تضمين `Task-UID` و`Citizen-ID` و`Parent Hub Issue` و`Closes WORLD-OF-METARANG/github-bale-router#<issue>` ومربعات DCO/الترخيص.
4. **إسناد XP:** بعد اجتياز **بوابات الجودة والأمان الأربع ci-actions@v2** والدمج، تُوثّق مساهماتك الهندسية في **سجل نقاط الخبرة XP والسيرة الدولية** المرتبط بملفك في **بوابة الدخول الموحد نفق الزمن (SSO)**.

### مراجع خزائن الحوكمة العابرة للمستودعات

| الخزينة / النظير | الوثيقة المرجعية | الدور في المنظومة |
| :--- | :--- | :--- |
| [`audit-engine`](https://github.com/WORLD-OF-METARANG/audit-engine) | `catalog/devops-cybersecurity/github-bale-router/FORENSIC_DOSSIER.md` | تدقيق جنائي بـ 408 إشارات، مجسّات المستوى B، وشارات SVG الحية. |
| [`code-graph`](https://github.com/WORLD-OF-METARANG/code-graph) | `snapshots/repos/github-bale-router.symbols.json` | لقطة AST لـ 35 رمزاً ومخطط نطاق التأثير. |
| [`repo-topology`](https://github.com/WORLD-OF-METARANG/repo-topology) | `topology/repos.json` و`agents-guides/github-bale-router.GEMINI.md` | سجل الطوبولوجيا الرسمي لـ 41 مستودعاً نشطاً المنعكس في `kv-seed.json`. |
| [`task-hub`](https://github.com/WORLD-OF-METARANG/task-hub) | القضايا الرئيسية وعامل توزيع `BaleRouterRPC` | نقطة الدخول الموحّدة لحوكمة `Task-UID` وإسناد XP. |
| [`ci-actions`](https://github.com/WORLD-OF-METARANG/ci-actions) | تدفقات `@v2` و`configs/gate-status.json` | محرك البوابات الأربع الإلزامية ومصدر إشارات Kill-Switch. |
| [`metarang-media`](https://github.com/WORLD-OF-METARANG/metarang-media) | النقاشات وجدول `Discussions_Queue` ذو 22 عموداً | مصدر البطاقات الإعلامية المترجمة. |
| [`i18n-engine`](https://github.com/WORLD-OF-METARANG/i18n-engine) و[`shared-contracts`](https://github.com/WORLD-OF-METARANG/shared-contracts) | تكافؤ 7 لغات والعقود المرجعية | معيار اللغات السبع (`en, fa, ar, ru, zh, tr, ja`) والمخططات المشتركة. |

مرخّص بموجب **GNU Affero General Public License v3.0 (`AGPL-3.0-only`)**.

---

<!-- METARANG-GOV-GRAPH:START -->
## مخطط الحوكمة الحي وطوبولوجيا المستودعات وجدول البيانات المركزي

![GOV-STAGE-11](https://img.shields.io/badge/Governance-PR_%E2%86%92_main_(ci--actions%40v2)-10b981)

- **الدور المعماري والطبقة:** `github-bale-router` · `edge` / `notification-routing` (`ci_profile: cloudflare-worker`) — Zero-KV Cloudflare Worker GitHub-to-Bale bilingual router & 3-bot failover | مسیریاب دوزبانه گیت‌هاب به بله با صفر نوشتن KV و افزونگی سه‌رباتی متارنگ
- **مسار التسليم GOV-STAGE-11:** مسار قياسي محكوم بالبوابات `PR -> main` (`dokploy_stage_enabled: false`)
- **مستودعات مستوى التحكم الحوكمي:** [`.github`](https://github.com/WORLD-OF-METARANG/.github) · [`task-hub`](https://github.com/WORLD-OF-METARANG/task-hub) · [`ci-actions`](https://github.com/WORLD-OF-METARANG/ci-actions) · [`executive-specs`](https://github.com/WORLD-OF-METARANG/executive-specs) · [`repo-topology`](https://github.com/WORLD-OF-METARANG/repo-topology) · [`code-graph`](https://github.com/WORLD-OF-METARANG/code-graph) · [`audit-engine`](https://github.com/WORLD-OF-METARANG/audit-engine) · [`ai-mcp-server`](https://github.com/WORLD-OF-METARANG/ai-mcp-server) · [`github-bale-router`](https://github.com/WORLD-OF-METARANG/github-bale-router) · [`core-algorithms`](https://github.com/WORLD-OF-METARANG/core-algorithms) · [الدستور الحي `v2.3.0`](https://github.com/WORLD-OF-METARANG/executive-specs/blob/main/constitution/governance-constitution.json)
- **المزودون الأعلى (Upstream):** [`ci-actions`](https://github.com/WORLD-OF-METARANG/ci-actions)
- **المستهلكون الأدنى (أقران `LOCKSTEP`):** [`code-graph`](https://github.com/WORLD-OF-METARANG/code-graph)
- **الخوارزميات الأساسية المسجلة (`GOV-ALGO-10`):** [`ALG-SEC-05`](https://github.com/WORLD-OF-METARANG/github-bale-router/blob/main/worker.js#L208-L228) (shouldSuppressDuplicateBaleMessage) · [السجل المركزي](https://github.com/WORLD-OF-METARANG/core-algorithms/blob/main/catalog/algorithms-registry.json)
- **جدول Google المركزي ذو 10 علامات تبويب (روابط مباشرة للتعليق):** [1. `Discussions_Queue`](https://docs.google.com/spreadsheets/d/1kl5UEoJtUgxh6dbB0bJGO4TcqtfdxfSO4j-r-L9JrFk/edit?usp=sharing&gid=1003#gid=1003) · [2. `Repo_Registry`](https://docs.google.com/spreadsheets/d/1kl5UEoJtUgxh6dbB0bJGO4TcqtfdxfSO4j-r-L9JrFk/edit?usp=sharing&gid=0#gid=0) · [3. `Issues_Queue`](https://docs.google.com/spreadsheets/d/1kl5UEoJtUgxh6dbB0bJGO4TcqtfdxfSO4j-r-L9JrFk/edit?usp=sharing&gid=1002#gid=1002) · [4. `Dashboard_Summary`](https://docs.google.com/spreadsheets/d/1kl5UEoJtUgxh6dbB0bJGO4TcqtfdxfSO4j-r-L9JrFk/edit?usp=sharing&gid=1001#gid=1001) · [5. `Repo_Readmes_Master`](https://docs.google.com/spreadsheets/d/1kl5UEoJtUgxh6dbB0bJGO4TcqtfdxfSO4j-r-L9JrFk/edit?usp=sharing&gid=656180027#gid=656180027) · [6. `Org_Audit_Snapshots`](https://docs.google.com/spreadsheets/d/1kl5UEoJtUgxh6dbB0bJGO4TcqtfdxfSO4j-r-L9JrFk/edit?usp=sharing&gid=1005#gid=1005) · [7. `Contributors_Master`](https://docs.google.com/spreadsheets/d/1kl5UEoJtUgxh6dbB0bJGO4TcqtfdxfSO4j-r-L9JrFk/edit?usp=sharing&gid=483767247#gid=483767247) · [8. `Forensic_Bugs_Tracker`](https://docs.google.com/spreadsheets/d/1kl5UEoJtUgxh6dbB0bJGO4TcqtfdxfSO4j-r-L9JrFk/edit?usp=sharing&gid=491700838#gid=491700838) · [9. `Historical_Tasks_Catalog`](https://docs.google.com/spreadsheets/d/1kl5UEoJtUgxh6dbB0bJGO4TcqtfdxfSO4j-r-L9JrFk/edit?usp=sharing&gid=25717900#gid=25717900) · [10. `Core_Algorithms_Registry`](https://docs.google.com/spreadsheets/d/1kl5UEoJtUgxh6dbB0bJGO4TcqtfdxfSO4j-r-L9JrFk/edit?usp=sharing&gid=1804485187#gid=1804485187)
<!-- METARANG-GOV-GRAPH:END -->

</div>
