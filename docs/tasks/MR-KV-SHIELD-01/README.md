# MR-KV-SHIELD-01 — 30-Minute Stale-Run Filter (`github-bale-router`)

## English Summary
- Added a 30-minute stale-run guard (`STALE_WORKFLOW_RUN_MAX_AGE_MS = 30 * 60 * 1000`) to `EVENT 10: WORKFLOW RUN FAILURE` in `worker.js`.
- Delayed or replayed `workflow_run` failure webhooks older than 30 minutes are suppressed immediately with `0` Bale API sends and `0` Cloudflare KV writes.

## خلاصه فارسی
- فیلتر ۳۰ دقیقه‌ای برای رویدادهای شکست `workflow_run` در `worker.js` اضافه شد تا رویدادهای قدیمی‌تر از ۳۰ دقیقه بدون ارسال پیام به بله و بدون مصرف سهمیه KV کلادفلر مسدود شوند.

## Local Verification
```bash
npm test
```
