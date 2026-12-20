# MR-RESUME-PILOT-01 — Per-Specialist Historical Dossier Bale Card (`github-bale-router`)

> **Task-UID:** `MR-RESUME-PILOT-01` · **Parent Hub Issue:** `WORLD-OF-METARANG/task-hub#112` · **Sub-Issue:** `WORLD-OF-METARANG/github-bale-router#20`  
> **Specialist:** `@hosseinqadiri` (`HM-2000001`) · **License:** `GNU AGPL-3.0`

---

## English Specification
- **Formatter (`formatHistoricalSpecialistCard`):** Renders ONE specialist's aggregated historical & engineering accountability dossier in deterministic Persian plain text (zero `parse_mode`), displaying:
  1. Repository Persian title header (from `kv-seed.json` / KV, e.g. `وب‌سایت و پرتال عمومی متارنگ (Next.js)`),
  2. Specialist `@github_login` & `Citizen-ID` (or `در انتظار ثبت شناسه شهروندی — پروفایل Unclaimed`),
  3. Historical deliveries breakdown (`Merged PRs 100%` vs `Direct Pushes 50%` with raw & awarded XP),
  4. Engineering Accountability Incidents & `Preview Miss (33%)` deductions + `75% Self-Remediated` forgiveness notice,
  5. Cumulative Net XP balance across `WORLD-OF-METARANG` (preserving exact negative balances with no zero floor) & current rank/tier,
  6. Direct GitHub resume link (`contributors/profiles/HM-XXXXXXX.md` or `contributors/profiles/unclaimed/<github_login>.md`).
- **Dual Entrypoints (`worker.js`):**
  - Cloudflare Service Binding RPC: `BaleRouterRPC.notifyHistoricalSpecialistSummary(payload)`
  - Signed HTTP Webhook: `POST /api/historical-specialist-summary` (fail-closed constant-time HMAC-SHA256 verified with `XP_AWARD_HMAC_SECRET` + 5-minute replay guard).
- **Strict KV Write Budget:** Strictly **1 KV idempotency key** `hist_summary_sent:<repo_slug>:<github_login>` written after Bale HTTP 200 (0 KV writes on duplicate retries).

### Verification
```bash
npm test
```

---

<div dir="rtl" lang="fa-IR">

## مستندات فارسی تحویل تسک — کارت تجمیعی رزومه تاریخی متخصص در روتر بله

- افزودن قالب متنی ساده فارسی `formatHistoricalSpecialistCard(payload, repoConfig)` بدون `parse_mode` برای نمایش کارنامه تجمیعی هر متخصص در گروه کاری مخزن هدف (مانند `repo:web-nextjs` ← `5243326621`).
- ارائه متد `BaleRouterRPC.notifyHistoricalSpecialistSummary(payload)` و نقطه پایانی امضاشده `POST /api/historical-specialist-summary` با احراز هویت `HMAC-SHA256` (`XP_AWARD_HMAC_SECRET`) و دقیقاً یک کلید یکتاسازی KV به فرمت `hist_summary_sent:<repo_slug>:<github_login>`.
- پوشش کامل تست‌های واحد در `tests/router.test.mjs` (`npm test`).

</div>
