# MR-XP-BALE-NOTIFY-01 — Rich 11-Field XP Award Routing, Signed `POST /api/xp-award`, `BaleRouterRPC.notifyXpAward` & Security Hardening

- **Task-UID:** `MR-XP-BALE-NOTIFY-01`
- **Parent Hub Issue:** [`WORLD-OF-METARANG/task-hub#102`](https://github.com/WORLD-OF-METARANG/task-hub/issues/102)
- **Sub-Issue:** [`WORLD-OF-METARANG/github-bale-router#15`](https://github.com/WORLD-OF-METARANG/github-bale-router/issues/15)
- **Citizen-ID:** `HM-2000001` (`@hosseinqadiri`)

---

## English Technical Specification

### 1. Summary of Changes
1. **Dual Entrypoints for Per-Repo XP Award Notifications (`worker.js`):**
   - Added `BaleRouterRPC.notifyXpAward(payload)` (Service Binding RPC for `task-hub`) and upgraded `BaleRouterRPC.notifyRepo()` backward-compatibly.
   - Added fail-closed HMAC-SHA256 authenticated `POST /api/xp-award` verifying `X-MetaRang-Signature-256` (with optional `X-MetaRang-Timestamp` 300-second replay guard) via constant-time comparison against `XP_AWARD_HMAC_SECRET` (or `XP_NOTIFY_HMAC_SECRET`, with explicit fallback to `GITHUB_WEBHOOK_SECRET` only when configured — never fail-open).
2. **40/40 Repository Resolution & Honors Channel (`kv-seed.json` & `resolveRepoConfig`):**
   - Added `"repo:audit-engine"` (`team_chat_id: "6129972728"`) to `kv-seed.json`, achieving 40/40 active repository parity.
   - Embedded `kv-seed.json` as a deterministic fallback in `resolveRepoConfig()` whenever KV lookup misses, and added optional secondary broadcast via `env.BALE_XP_HONORS_CHAT_ID`.
3. **7-Day KV Idempotency & Rich 11-Field Persian Card (`formatXpAwardCard`):**
   - Deduplicates retries and dual Worker + GitHub Actions callbacks via `xp_award_sent:<delivery_id>` (`TTL = 604800s`) plus an isolate-level synchronous race lock.
   - Renders plain-text Persian Bale cards (no `parse_mode: "Markdown"`) containing all **6 mandatory fields + 5 high-value extra fields**: activity title + `Task-UID` + repo, `+XP` awarded, `Base × Q_exec × γ` formula breakdown, `@github_login` + `Citizen-ID`, cumulative `total_xp`, developer level badge + organization rank, visual `▓`/`░` progress bar + remaining XP to next tier, integer `delivered_tasks_count`, Persian + English science branch & branch XP, direct bilingual resume URL (`contributors/profiles/<Citizen-ID>.md` with graceful `task-hub#readme` fallback), and merged PR/Issue URL.
4. **Security Hardening (`SEC-BR-01` & `SEC-BR-02`):**
   - Gated `GET /?test=1` behind constant-time Bearer token verification (`ADMIN_SYNC_TOKEN` / `ADMIN_API_SECRET`, fail-closed HTTP `503` when unset).
   - Removed fail-open GitHub webhook signature bypass on `POST /` when `GITHUB_WEBHOOK_SECRET` is missing (now fail-closed HTTP `503`).

### 2. Local Verification Command
```bash
npm test
```

---

<div dir="rtl" lang="fa-IR">

## مشخصات فنی فارسی

### ۱. شرح تغییرات انجام‌شده
1. **دو نقطه ورود امن برای اعلان واریز امتیاز XP در گروه بله هر مخزن (`worker.js`):**
   - پیاده‌سازی متد `BaleRouterRPC.notifyXpAward(payload)` برای فراخوانی مستقیم RPC از ورکر `task-hub` (به همراه سازگاری کامل `notifyRepo`) و افزودن نقطه پایانی امضاشده `POST /api/xp-award` با اعتبارسنجی هم‌زمان‌ثابت (Constant-Time) امضای `HMAC-SHA256` (`X-MetaRang-Signature-256`) و محافظ پنجره زمانی `300` ثانیه‌ای (`X-MetaRang-Timestamp`) با رفتار قطعی Fail-Closed.
2. **پوشش کامل ۴۰ مخزن در `kv-seed.json` و پشتیبان مسیریابی:**
   - افزودن کلید `repo:audit-engine` با شناسه گروه `6129972728` به `kv-seed.json` و استفاده از نقشه `kv-seed.json` به عنوان پشتیبان قطعی در `resolveRepoConfig` در صورت عدم وجود کلید در KV، به همراه امکان انتشار هم‌زمان در کانال تالار افتخارات (`BALE_XP_HONORS_CHAT_ID`).
3. **قفل ضدتکرار ۷ روزه و کارت فارسی غنی ۱۱-فیلدی (`formatXpAwardCard`):**
   - جلوگیری از ارسال تکراری با کلید KV به شکل `xp_award_sent:<delivery_id>` (به مدت ۷ روز) و نمایش هر ۶ فیلد الزامی + ۵ فیلد تکمیلی (عنوان فعالیت، امتیاز دریافت‌شده، تفکیک فرمول ضرایب، شناسه شهروندی، امتیاز تجمیعی، سطح و رتبه سازمانی، نوار پیشرفت `▓`/`░` تا سطح بعدی، عدد صحیح تعداد تسک‌های تحویل‌شده، شاخه علمی و امتیاز تخصصی آن، و لینک مستقیم رزومه دوزبانه و PR/ایشو) بدون `parse_mode`.
4. **سخت‌سازی امنیتی (`SEC-BR-01` و `SEC-BR-02`):**
   - محافظت از `GET /?test=1` با توکن مدیریتی `ADMIN_SYNC_TOKEN` (مقایسه Constant-Time) و حذف مسیر Fail-Open وب‌هوک گیت‌هاب در صورت نبود `GITHUB_WEBHOOK_SECRET`.

### ۲. دستور اعتبارسنجی محلی
```bash
npm test
```

</div>
