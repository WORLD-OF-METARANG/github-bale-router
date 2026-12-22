# Task Handoff — `MR-PATH1-STEP3-ZERO-HARDCODE-10TAB-SHEETS-AND-ABOUT-SCHEMA`

- **Task-UID:** `MR-PATH1-STEP3-ZERO-HARDCODE-10TAB-SHEETS-AND-ABOUT-SCHEMA`
- **Citizen-ID:** `HM-2000001` (`@hosseinqadiri`)
- **Master Hub Issue:** `WORLD-OF-METARANG/task-hub#152`
- **Sub-Issue:** `WORLD-OF-METARANG/github-bale-router#37`

## English Summary
- Added authenticated **`POST /api/sheets-health`** endpoint in `worker.js` accepting fail-closed HMAC-SHA256 (`X-MetaRang-Signature-256` + `X-MetaRang-Timestamp`) or Bearer admin/audit tokens.
- Enforced **`0` KV writes** by storing deduplication locks exclusively in ephemeral isolate LRU + Cloudflare Cache API (`caches.default`) with `600s` default TTL.
- Routed bilingual Persian + English Google Sheets sync failure/degraded diagnostics (including per-tab errors and remediation steps) to the Governance/DevOps Bale channel via the 3-bot failover pool.
- Added automated tests in `tests/sheets-health.test.mjs` wired into `npm test`.

## خلاصه فارسی
<div dir="rtl">

اندپوینت احرازهویت‌شده **`POST /api/sheets-health`** در `worker.js` با حذف تکرار از طریق کش لبه (`caches.default` + LRU و صفر نوشتن KV) برای ارسال هشدارهای دوزبانه خطای همگام‌سازی گوگل‌شیت به کانال بله حاکمیت/دواپس اضافه شد و در `tests/sheets-health.test.mjs` تست گردید.

</div>

## Local Verification
```bash
npm test
```
