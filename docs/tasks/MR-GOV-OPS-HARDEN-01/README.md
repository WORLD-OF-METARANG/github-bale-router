# MR-GOV-OPS-HARDEN-01 — Cloudflare KV Daily Write Reduction (>80%) & Diff-Only Sync

## English Summary

This change resolves Cloudflare Free-Tier KV daily write exhaustion (`1,000 writes/day` cap) on `WORLD-OF-METARANG/github-bale-router` while preserving 100% of 40-repository routing parity, 3-bot failover resilience, HMAC-SHA256 XP award idempotency, and audit observability:

1. **Zero-KV-Write Repo Routing & 30-Minute Isolate Cache (`worker.js`):**
   - `resolveRepoConfig` now resolves all 40 active repositories and aliases directly from the bundled `kv-seed.json` map backed by a 30-minute isolate-memory cache (`globalThis.__METARANG_ROUTER_STATE.repoConfigCache`), falling back to `REPO_REGISTRY_KV.get` only for dynamically added repositories not present in the bundle.
   - `getGlossary` caches `config:translation_glossary` in isolate memory for 30 minutes.
   - 3-bot round-robin rotation counters (`botRotationByChat`) and HTTP 429 bot cooldowns (`botCooldownUntil`, 60s TTL) run purely in isolate memory — eliminating per-message `burst_lock:*` and `bot_cooldown:*` `KV.put` calls.
2. **Diff-Only `/admin/sync-repos` & Conditional Deploy Sync (`worker.js`, `.github/workflows/deploy-worker.yml`):**
   - `handleAdminSync` canonicalizes and compares each incoming key against existing KV entries and skips `KV.put` for unchanged keys, returning `{ ok, synced_keys, skipped_unchanged_keys, total_entries }`.
   - `deploy-worker.yml` checks `git diff --name-only HEAD~1 HEAD` and invokes `/admin/sync-repos` only when `kv-seed.json` changed or via explicit `workflow_dispatch` — eliminating 42 redundant KV writes on every code-only deploy.
3. **Lean Runtime Receipt & Dedup Writes (`worker.js`):**
   - Routine webhooks (`push`, `workflow_run`, `check_run`, `pull_request`, `issues` on non-audit repos) emit **0 `KV.put` calls** (using isolate-memory semantic dedup and an in-memory receipt ring buffer merged into `/audit/bale-receipts`).
   - `POST /api/xp-award` performs strictly **1 `KV.put`** (`xp_award_sent:<delivery_id>`).
   - Persistent KV receipts are restricted to failed deliveries, discussion receipts (`bale_disc_delivered:<num>`), and essential infra-audit/release events (`audit-engine`, `6129972728`).

### Local Verification Commands
```bash
npm test
```

---

## خلاصه فارسی

این بسته اصلاحی مشکل نزدیک شدن مصرف نوشتن روزانه Cloudflare KV به سقف رایگان (`۱٬۰۰۰ نوشتن در روز`) در مخزن `WORLD-OF-METARANG/github-bale-router` را با کاهش بیش از ۸۰ درصدی (بیش از ۹۵٪ در رویدادهای روتین) برطرف می‌کند:

1. **مسیریابی بدون نوشتن در KV و چرخش درون‌حافظه‌ای ۳ ربات:** تابع `resolveRepoConfig` ابتدا از نقشه تجمیع‌شده `kv-seed.json` و کش حافظه ایزوله (`globalThis` با TTL سی دقیقه‌ای) استفاده می‌کند و شمارنده‌های چرخش ۳ ربات و cooldown خطای ۴۲۹ به‌طور کامل به حافظه ایزوله منتقل شدند.
2. **همگام‌سازی Diff-Only و شرطی در Deploy:** اندپوینت `/admin/sync-repos` فقط کلیدهایی را که مقدارشان واقعاً تغییر کرده در KV می‌نویسد و ورک‌فلو `deploy-worker.yml` تنها زمانی `/admin/sync-repos` را فراخوانی می‌کند که فایل `kv-seed.json` تغییر کرده باشد یا اجرای دستی (`workflow_dispatch`) انجام شود.
3. **محدودسازی نوشتن‌های زمان اجرا:** نوشتن در KV صرفاً به کلیدهای یکتاسازی `xp_award_sent:<delivery_id>` و رسیدهای حیاتی/خطا (و دیسکاشن/بازرسی زیرساخت) محدود شد و نوشتن‌های پرحجم برای رویدادهای روتین CI حذف گردید.
