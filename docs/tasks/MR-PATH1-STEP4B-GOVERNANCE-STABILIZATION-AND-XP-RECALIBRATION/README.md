# MR-PATH1-STEP4B-GOVERNANCE-STABILIZATION-AND-XP-RECALIBRATION — `github-bale-router`

- **Task-UID:** `MR-PATH1-STEP4B-GOVERNANCE-STABILIZATION-AND-XP-RECALIBRATION`
- **Citizen-ID:** `HM-2000001` (`@hosseinqadiri`)
- **Master Issue:** `WORLD-OF-METARANG/task-hub#158`

## English Summary
1. **Eliminated Dual Contradictory VETO Cards (`4/5` vs `0/5`):**
   - Suppressed duplicate VETO broadcasts from `pull_request_review.submitted` when posted by governance/actions bots (`world-of-metarang-governance-app[bot]`, `github-actions[bot]`) or carrying arbitration digest markers (`METARANG-ARBITRATION*`, `governance-arbitration-quorum`).
   - Added `parseArbitrationVetoSummary` in `src/global-alert-dedup.js` to extract strictly `VETO`/`⛔` rows and accurate `approved_count`/`veto_count` ratios from canonical `check_run` (`governance-arbitration-quorum`) payloads.
2. **Global Compact KV Ring-Buffer Deduplication (`state:global_alert_dedup_ring_v1`):**
   - Added bounded 250-entry JSON ring buffer in `src/global-alert-dedup.js` combined with isolate LRU + `caches.default` for outbound Media cards (`media:<disc>:<stage>`), failed `workflow_run` alerts (`wf:<repo>:<run_id>:<attempt>:<conclusion>`), and VETO dispatches (`veto:<repo>:<pr>:<sha>`).
   - Routine passed runs, push/PR/issue webhooks, and deduplicated replays perform strictly `0` KV writes.
3. **Wired 4 Newly Created Bale Workgroups into `kv-seed.json`:**
   - `repo:audit-engine` -> `5620033592` (`http://ble.ir/audit_engine`)
   - `repo:multiverse-foundation` -> `4972413973` (`http://ble.ir/multiverse_foundation`)
   - `repo:executive-specs`, `repo:repo-topology`, `repo:.github` -> `4360311841` (`http://ble.ir/executive_specs_repo_topology`)
   - `repo:shared-contracts`, `repo:shared-sdk` -> `5243673563` (`http://ble.ir/shared_contracts_shared_sdk`)

## خلاصه فارسی
حذف کارت‌های وتوی دوگانه و متناقض (`4/5` در برابر `0/5`) با تکیه انحصاری بر رویداد مرجع `check_run` (`governance-arbitration-quorum`)، افزودن رینگ‌بافر فشرده KV (`state:global_alert_dedup_ring_v1` با سقف ۲۵۰ کلید) برای جلوگیری از تکرار کارت‌های رسانه و خطاهای ورک‌فلو در کلودفلر بدون هرگونه نوشتن KV در رویدادهای عادی، و اتصال ۴ گروه کاری جدید بله در `kv-seed.json`.

## Local Verification
```bash
npm test
```
