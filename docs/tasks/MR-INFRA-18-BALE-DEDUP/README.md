# MR-INFRA-18-BALE-DEDUP — Synchronous Isolate + KV Semantic Deduplication for Zero-Duplicate Bale Notifications

## Fulfilled Mandatory Deliverables
1. Added synchronous in-memory isolate + KV semantic content-hash deduplication (`shouldSuppressDuplicateBaleMessage` ignoring dynamic `🕒 زمان:` lines over a 180s window) in `sendWithThreeBotPool` (`worker.js`), and restricted `release` notifications strictly to `payload.action === "published"`.
2. Verified concurrent millisecond dual-webhook race conditions (`Promise.all` across distinct `X-GitHub-Delivery` IDs) in `tests/router.test.mjs`.
