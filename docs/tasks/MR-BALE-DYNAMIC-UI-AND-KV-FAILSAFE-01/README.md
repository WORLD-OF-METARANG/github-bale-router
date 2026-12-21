# Task Handoff: `MR-BALE-DYNAMIC-UI-AND-KV-FAILSAFE-01` (`WORLD-OF-METARANG/github-bale-router`)

- **Task-UID:** `MR-BALE-DYNAMIC-UI-AND-KV-FAILSAFE-01`
- **Citizen-ID:** `HM-2000001` (`@hosseinqadiri`)
- **Master Hub Issue:** `WORLD-OF-METARANG/task-hub#122`
- **Linked Sub-Issue:** `WORLD-OF-METARANG/github-bale-router#26`

## English Summary
1. **`SafeKV` Quota-Exhaustion Shield (`src/safe-kv.js` + `worker.js`):**
   - Wrapped every `KV.get`, `KV.put`, and `KV.delete` operation in `createSafeKV(env)` backed by a bounded 2,000-key LRU fallback (`globalThis.__METARANG_SAFE_KV_MEM`) and an automatic UTC-midnight circuit breaker (`quotaExhaustedUntilUtcMidnight`).
   - On any Cloudflare KV 429 / quota error, the breaker opens until `00:00:00 UTC`, avoiding failing KV calls while preserving in-memory deduplication, cached group subscriptions, and uninterrupted Bale card delivery.
2. **Dynamic Multi-Group Bot UI, 4 Preset Templates & Custom Field Builder (`src/dynamic-bot-ui.js` + `worker.js`):**
   - Added authenticated webhook handler `POST /bale/webhook/:botRole` (`gov` / `ci` / `sec`) with constant-time secret verification (`X-Bale-Secret-Token` / `X-Telegram-Bot-Api-Secret-Token` / `?secret=`).
   - Enforced Bale `getChatMember` (`creator` / `administrator`) & super-admin authorization, per-group token-bucket rate limiting with compact digest coalescing, max 10 subscriptions per group, and save-on-click persistence (`group_sub:<chat_id>` + `group_subs_index`, cached 30 min in isolate memory).
   - Added `/config` & `/templates` inline menus, 4 scope filters, 7 event toggles, 4 preset templates (`T1_FULL_GOV`, `T2_DEV_PR_FOCUS`, `T3_BUG_SECURITY_TRIAGE`, `T4_MINIMAL_EXEC`), 10 custom fields, live preview (`👁 پیش‌نمایش نمونه اعلان`), and `BaleRouterRPC.notifyMediaPackage`.

## شرح فارسی
- پیاده‌سازی سپر ضدقطعی سهمیه `SafeKV` روی تمامی عملیات KV به همراه حافظه LRU محدود به ۲٬۰۰۰ کلید و کلید قطع اضطراری خودکار تا ساعت `00:00:00 UTC`.
- افزودن رابط کاربری تعاملی `/config` و `/templates` برای هر ۳ ربات بله (`gov` / `ci` / `sec`) با احراز هویت مدیر گروه (`getChatMember`)، ۴ فیلتر دامنه مخازن، ۷ فیلتر نوع رویداد، ۴ تمپلیت آماده (`T1` تا `T4`)، فیلدساز ۱۰تایی سفارشی، پیش‌نمایش زنده و محدودکننده نرخ ضدشلوغی گروه.

## Local Verification
```bash
npm test
```
