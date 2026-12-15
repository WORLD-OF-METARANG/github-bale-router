# [MR-INFRA-04-WORKER] 39-Repo KV Registry, Gemini 3.8 Translation & Sub-Issue Fan-Out RPC
# [MR-INFRA-04-WORKER] تکمیل رجیستری ۳۹ مخزنی KV، موتور ترجمه Gemini 3.8 و RPC توزیع ساب‌ایشوها در `github-bale-router`

## 1. Summary | خلاصه تغییرات
- **EN:** Expanded `kv-seed.json` to cover 100% of all 39 active `WORLD-OF-METARANG` repositories (onboarding `code-graph`, `core-algorithms`, `executive-specs`, `repo-topology`, `shared-contracts`, `shared-sdk` and aliasing archived `security-gate`), upgraded `worker.js` to `v2.2.0` with `gemini-3.8-flash` -> `gemini-3.5-flash-lite` fallback, Zero-Override gate monitoring, `METARANG-HUB-META` sub-issue detection, and `BaleRouterRPC.notifySubIssueFanout`, and added `metarang.dna.json`, `AGENTS.md`, and automated unit tests (`tests/router.test.mjs`).
- **FA:** تکمیل `kv-seed.json` برای پوشش کامل هر ۳۹ مخزن فعال سازمان، ارتقای `worker.js` به نسخه `v2.2.0` با زنجیره ترجمه `gemini-3.8-flash` / `gemini-3.5-flash-lite`، هم‌ترازی با سیاست Zero-Override، تشخیص خودکار ساب‌ایشوهای `METARANG-HUB-META` و افزودن متد RPC توزیع ساب‌ایشوها (`notifySubIssueFanout`) همراه با تست‌های واحد خودکار.

## 2. Verification | اعتبارسنجی
- `npm test` -> 100% PASS.
