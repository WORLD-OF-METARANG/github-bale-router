# MR-README-01-WAVE1 — Full-Depth 7-Language README Bundle & `GEMINI.md` Sync on `github-bale-router` (`REPO-010`)

- **Task-UID:** `MR-README-01-WAVE1`
- **Citizen-ID:** `HM-2000001`
- **Parent Hub Issue:** https://github.com/WORLD-OF-METARANG/task-hub/issues/98
- **Parent Epic:** https://github.com/WORLD-OF-METARANG/task-hub/issues/97
- **Linked Sub-Issue:** `WORLD-OF-METARANG/github-bale-router#13`
- **Audit Baseline:** `AUDIT-v2026.12.19-R3` · Baseline SHA `2cd784babb29c0be93b1f4ed50aaa70128201673`

---

## English Technical Handoff

### Deliverables Synchronized (9 Files)
1. **Root Enterprise README (`en-US`, LTR):** `README.md` — full 8-section architecture guide grounded in `worker.js` (`1,702` LOC), `kv-seed.json` (`41` entries), `wrangler.toml`, `deploy.sh`, `tests/router.test.mjs` (`8` test cases), `code-graph` (`35` indexed symbols), and `audit-engine` (`90%` readiness, findings `SEC-BR-01`..`SEC-BR-05`).
2. **Full-Depth 6-Language Parity (`docs/i18n/`):**
   - `docs/i18n/README.fa.md` (`fa-IR`, full-document RTL)
   - `docs/i18n/README.ar.md` (`ar-SA`, full-document RTL)
   - `docs/i18n/README.ru.md` (`ru-RU`, LTR)
   - `docs/i18n/README.zh.md` (`zh-CN`, LTR)
   - `docs/i18n/README.tr.md` (`tr-TR`, LTR)
   - `docs/i18n/README.ja.md` (`ja-JP`, LTR)
3. **AI Agent Context:** `GEMINI.md` synced from `repo-topology/topology/agents-guides/github-bale-router.GEMINI.md`.
4. **Bilingual Task Handoff:** `docs/tasks/MR-README-01-WAVE1/README.md`.

### Exported Interfaces Documented
- **Cloudflare Worker Entrypoints:** `default.fetch(request, env, ctx)` and `BaleRouterRPC` (`WorkerEntrypoint`) exposing `notifyInfraAudit`, `getAuditReceipts`, `notifyRepo`, and `notifySubIssueFanout`.
- **Named Exports:** `resolveRepoConfig`, `translateTitle`, `cleanSnippet`, `verifyGitHubSignature`, `CENTRAL_CHANNELS`.
- **HTTP Endpoints:** `POST /`, `GET /audit/bale-receipts`, `POST /admin/sync-repos`, `GET /?test=1`.

### Local Verification Commands
```bash
npm test
wc -w README.md docs/i18n/README.*.md
```

---

<div dir="rtl" lang="fa-IR">

## مستند تحویل فنی فارسی (`MR-README-01-WAVE1`)

### تحویل‌دادنی‌های همگام‌سازی‌شده (۹ فایل)
1. **مستند اصلی انگلیسی (`README.md`):** بازنویسی کامل ۸ بخشی مبتنی بر کد منبع واقعی `worker.js` (`۱٬۷۰۲` خط کد)، `kv-seed.json` (`۴۱` ورودی)، `wrangler.toml`، `deploy.sh`، آزمون‌های `tests/router.test.mjs` (`۸` آزمون)، اسنپ‌شات `code-graph` (`۳۵` نماد) و یافته‌های ممیزی `AUDIT-v2026.12.19-R3` (`SEC-BR-01` تا `SEC-BR-05`).
2. **ترجمه کامل و بدون خلاصه‌سازی در ۶ زبان رسمی (`docs/i18n/`):** شامل فایل‌های `README.fa.md` و `README.ar.md` با ساختار کامل راست‌به‌چپ (`RTL`) و فایل‌های `README.ru.md`، `README.zh.md`، `README.tr.md` و `README.ja.md` با ساختار چپ‌به‌راست (`LTR`) و حفظ کامل هر دو نمودار `mermaid`، تمامی جداول و تمامی قطعات کد.
3. **راهنمای عامل هوش مصنوعی (`GEMINI.md`):** همگام‌سازی‌شده از مخزن مرجع `repo-topology`.
4. **مستند تحویل دوزبانه تسک:** `docs/tasks/MR-README-01-WAVE1/README.md`.

### دستورات اعتبارسنجی محلی
- اجرای آزمون‌های یکپارچه و واحد: `npm test` (تأیید عبور `۸/۸` آزمون).
- بررسی خط پایان `LF`، عدم وجود کلیدواژه‌های ممنوعه اسکنر امنیتی و عدم درج توکن واقعی بله.

</div>
