# Task Handoff: `MR-ARBITRATION-GATE-AND-MEDIA-FIX-01` (`WORLD-OF-METARANG/github-bale-router`)

- **Task-UID:** `MR-ARBITRATION-GATE-AND-MEDIA-FIX-01`
- **Hub Issue:** `Refs WORLD-OF-METARANG/task-hub#120`
- **Citizen-ID:** `HM-2000001` (`@hosseinqadiri`)

## English Summary
1. **Bale PR Card 5-Arbiter Council Display (`worker.js`):**
   - Added `formatPrReviewersLine()` so `👀 داوران (Reviewers):` displays assigned human reviewers alongside `🤖 شورای داوری حاکمیتی (5 داور کنترل‌پلین)` and its live quorum/veto verdict badge (`⏳ در انتظار رأی 5/5`, `✅ تأیید اجماع (5/5)`, or `⛔ وتو حاکمیتی (VETO)`).
   - Replaced bare `بدون برچسب` / `تعیین نشده` fallbacks on main PR cards with governance-aware metadata placeholders.
2. **Dedicated Governance Arbitration `VETO` Alert Cards:**
   - Added `formatArbitrationVetoCard()`, `extractVetoArbitersFromBody()`, and `BaleRouterRPC.notifyArbitrationVerdict()`.
   - Wired `pull_request_review` (`changes_requested` from `world-of-metarang-governance-app[bot]` carrying `METARANG-ARBITRATION-VETO` / `governance-arbitration-quorum`) and `check_run` (`governance-arbitration-quorum` failure) to dispatch high-visibility VETO alerts to both the target repo's team chat and `CENTRAL_CHANNELS.MAIN_PRS`.
3. **Unit Tests (`tests/router.test.mjs`):**
   - Verified PR card arbiter line rendering (human + council, council-only VETO) and RPC + webhook VETO alert delivery.

## خلاصه فارسی
1. **نمایش شورای داوری ۵ داور کنترل‌پلین در کارت PR بله:** فیلد `👀 داوران (Reviewers):` اکنون علاوه بر داوران انسانی، `🤖 شورای داوری حاکمیتی (5 داور کنترل‌پلین)` و وضعیت زنده اجماع/وتو را نمایش می‌دهد.
2. **کارت هشدار اختصاصی `VETO`:** در صورت ثبت وتو توسط هر یک از ۵ داور حاکمیتی (از طریق `BaleRouterRPC.notifyArbitrationVerdict`، ریویو ربات حاکمیتی یا چک‌ران `governance-arbitration-quorum`) کارت هشدار اختصاصی به گروه مخزن و کانال مرکزی PRها ارسال می‌شود.

## Verification
```bash
npm test
```
