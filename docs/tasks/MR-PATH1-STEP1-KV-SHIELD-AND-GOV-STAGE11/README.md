# Task Handoff — `MR-PATH1-STEP1-KV-SHIELD-AND-GOV-STAGE11` (`github-bale-router`)

- **Task-UID:** `MR-PATH1-STEP1-KV-SHIELD-AND-GOV-STAGE11`
- **Master Hub Issue:** `WORLD-OF-METARANG/task-hub#145`
- **Citizen-ID:** `HM-2000001` (`@hosseinqadiri`)

## English — Technical Deliverables
1. **Cloudflare KV Write-Quota Shield (`worker.js` & `.github/workflows/deploy-worker.yml`):**
   - Moved ephemeral deduplication and receipt state (`sem_msg:*`, `bale_disc_delivered:*`, `bale_recent_receipts`, `bale_failed_deliveries`, `media_pkg_sent:*`, `media_canonical_sent:*`, `media_brief_sent:*`, `media_brief_created:*`) onto a bounded in-memory isolate LRU (`Map`, cap `2,000`) backed by Cloudflare Cache API (`caches.default`) via `ephemeralCacheGet/Put/Delete`.
   - Routine GitHub webhooks (`issues`, `pull_request`, `release`, `workflow_run`, `discussion`) and media broadcasts (`notifyMediaPackage`, `/api/media-package`) now execute **`0` `KV.put` writes**, reserving KV exclusively for `/config` group subscription mutations and diff-only `/admin/sync-repos` registry updates.
   - Hardened `.github/workflows/deploy-worker.yml` so `seed-diff` checks the exact push diff range (`github.event.before..github.sha`, fallback `HEAD~1..HEAD`) for `kv-seed.json` changes and defaults `workflow_dispatch` `sync_kv` to `false`.
2. **Media Broadcast Card Formatting Fixes (Discussion #204):**
   - Added `stripDuplicateTaskUidEchoes`, `formatMediaCardTitle`, and `truncateAtWordBoundary` to strip duplicate `(<TASK-UID>)` echoes, recover full `## 🇮🇷` Persian headings when GitHub truncates 256-char discussion titles, and independently budget EN and FA segments with clean word-boundary ellipsis (`…`).
   - Added `formatMediaFaExcerpt` and `balancePersianGuillemets` to prefer Persian task titles inside `«...»` and close guillemets cleanly (`…»`) after word-boundary truncation.
   - Added `MEDIA_CATEGORY_LABELS_FA` and `resolveLocalizedMediaCategoryLabel` (`تحویل تسک‌ها (task-deliveries)`).
   - Added `formatTehranMediaTimestamp` / `ensureTehranTimestampLabel` formatting `🕒 زمان مخابره` explicitly in `Asia/Tehran` with `(IRST / UTC+03:30)`.

## فارسی — خلاصه فنی تحویل
- انتقال تمامی کلیدهای موقت حذف تکرار و رسیدهای وب‌هوک/رسانه به حافظه LRU ایزوله + Cloudflare Cache API (`caches.default`) جهت دستیابی به **صفر نوشتن `KV.put`** در وب‌هوک‌های عادی و دیسکاشن‌ها.
- رفع کامل ۴ نقص فرمت‌بندی کارت خبری رسانه (مشاهده‌شده در دیسکاشن #204): حذف تکرار `(<TASK-UID>)` و بودجه‌بندی مستقل عنوان EN/FA بدون برش وسط کلمه، اولویت عنوان فارسی درون `«...»` با بستن صحیح گیومه، بومی‌سازی برچسب دسته‌بندی (`تحویل تسک‌ها (task-deliveries)`) و درج صریح منطقه زمانی `(IRST / UTC+03:30)`.

## Verification
```bash
npm test
```
