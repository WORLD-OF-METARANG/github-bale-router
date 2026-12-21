# MR-STAGE1-CROSSREPO-ARBITER-TH04-AND-DOSSIER-LINKS — Clickable Forensic Dossier & Source Permalink Alerts

- **Master Hub Issue:** https://github.com/WORLD-OF-METARANG/task-hub/issues/139
- **Sub-Issue:** https://github.com/WORLD-OF-METARANG/github-bale-router/issues/34
- **Citizen-ID:** `HM-2000001` (`@hosseinqadiri`)

## فارسی — خلاصه تحویل
- ماژول `src/forensic-links.js` با نگاشت کامل هر **۴۱ مخزن فعال** اضافه شد تا هرگونه ارجاع خام `WORLD-OF-METARANG/audit-engine/catalog/.../FORENSIC_DOSSIER.md` به لینک کلیک‌پذیر کامل `https://github.com/WORLD-OF-METARANG/audit-engine/blob/main/catalog/.../FORENSIC_DOSSIER.md` تبدیل شود.
- تابع `cleanSnippet()` ارتقا یافت تا لنگر خطوط کد (`#L9-L17`) در لینک‌های گیت‌هاب هنگام پاک‌سازی مارک‌داون حذف نشود و هشدارهای کانال امنیت بله دو فیلد اختصاصی لینک مستقیم پرونده جرم‌شناسی و لینک مستقیم کد منبع (`file:line`) را نمایش دهند.
- پشتیبانی از داوران مصرف‌کننده (`arbiter:consumer:<repo>`) و مجموع پویا (`5/6` و ...) در کارت‌های وتوی شورای داوری اضافه شد.

## English — Deliverable Summary
- Added `src/forensic-links.js` mapping all 41 repositories to verified `audit-engine` blob URLs and generating clickable GitHub `#L<start>-L<end>` source permalinks from `file:line` anchors.
- Hardened `cleanSnippet()` in `worker.js` to preserve URL `#L...` fragments and surface clickable `Forensic Dossier` and `Source Anchor` links in Bale security issue alerts.
- Updated `extractVetoArbitersFromBody()` and `formatArbitrationVetoCard()` to support `arbiter:consumer:<repo>` IDs and dynamic quorum totals.

## Verification Commands
```bash
npm test
```
