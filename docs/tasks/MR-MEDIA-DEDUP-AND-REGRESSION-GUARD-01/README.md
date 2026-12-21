# Task Handoff — `MR-MEDIA-DEDUP-AND-REGRESSION-GUARD-01` (`WORLD-OF-METARANG/github-bale-router`)

- **Task-UID:** `MR-MEDIA-DEDUP-AND-REGRESSION-GUARD-01`
- **Master Hub Issue:** https://github.com/WORLD-OF-METARANG/task-hub/issues/124
- **Sub-Issue:** https://github.com/WORLD-OF-METARANG/github-bale-router/issues/28
- **Citizen-ID:** `HM-2000001` (`@hosseinqadiri`)

## English Summary
- Consolidated `BaleRouterRPC.notifyMediaPackage`, authenticated `POST /api/media-package`, and GitHub `discussion` webhooks onto a single authoritative rich 3-block Media Syndication Card (`buildRichMediaSyndicationCard` + `dispatchAuthoritativeMediaPackage`) containing exact `Discussions_Queue` sheet coordinates (`K<row>..U<row>`), recommended channels, and `#MetaRang` hashtags; retired the stripped-down 6-line RPC card format.
- Enforced shared canonical stage-aware deduplication locks (`media_pkg_sent:<discussion_number>:<lifecycle_stage>` and `media_canonical_sent:<canonical_id>:<lifecycle_stage>`) in isolate memory + `SafeKV` BEFORE Bale HTTP dispatch (with lock rollback on delivery failure), returning `{ ok: true, deduplicated: true, sent: 0 }` on duplicate invocations while allowing `OPEN_TASK` -> `COMPLETED` upgrades strictly once per stage.
- Added `formatCleanRepoEntityRefs` inside `cleanSnippet` so `task-hub#123` / `Issue task-hub#122` format cleanly as `task-hub (PR-123)` / `task-hub (Issue-122)` and never collapse into `task-hub123`.
- Added Discussion `#144` dual-broadcast & stage-upgrade regression tests in `tests/router.test.mjs`.

## خلاصه فارسی
- قالب ارسال بسته خبری رسانه در هر سه مسیر `BaleRouterRPC.notifyMediaPackage`، مسیر `POST /api/media-package` و وب‌هوک `discussion` روی یک کارت کامل ۳-بلوکی با مختصات دقیق سلول‌های شیت (`K<row>..U<row>`)، کانال‌های پیشنهادی و هشتگ‌ها یکپارچه شد و قالب کوتاه ۶-خطی حذف گردید.
- قفل ضدتکرار مشترک مرحله‌محور (`media_pkg_sent:<discussion_number>:<lifecycle_stage>` و `media_canonical_sent:<canonical_id>:<lifecycle_stage>`) در حافظه ایزوله و `SafeKV` پیش از ارسال پیاده‌سازی شد تا ضمن جلوگیری کامل از ارسال دوگانه، ارتقای مرحله `OPEN_TASK` به `COMPLETED` دقیقاً یک بار مجاز باشد.
- خطای چسبیدن `#` (`task-hub123`) با قالب استاندارد `task-hub (PR-123)` و `task-hub (Issue-122)` برطرف و تست رگرسیون دیسکاشن `#144` در `tests/router.test.mjs` اضافه شد.

## Local Verification
```bash
npm test
```
