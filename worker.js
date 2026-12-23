
const PROD_ISOLATE_SEMANTIC_LOCKS = new Map();
const ENV_KV_SEMANTIC_LOCKS = new WeakMap();
const SEMANTIC_DEDUP_WINDOW_MS = 180_000;
const REPO_CONFIG_CACHE_TTL_MS = 30 * 60 * 1000; // 30 minutes isolate-memory TTL
const BOT_COOLDOWN_MS = 60_000;

// Isolate-level runtime caches on globalThis (zero KV writes for routing/rotation/cooldown)
if (!globalThis.__METARANG_ROUTER_STATE) {
  globalThis.__METARANG_ROUTER_STATE = {
    repoConfigCache: new Map(),
    glossaryCache: { value: null, exp: 0 },
    botRotationByChat: new Map(),
    botCooldownUntil: new Map(),
    recentDelivered: [],
    recentFailed: [],
  };
}
const ENV_KV_ROUTER_STATES = new WeakMap();

function isMockTestEnv(envObj) {
  const tok1 = String((envObj && envObj.BALE_BOT_TOKEN_1) || "");
  return !tok1 || tok1 === "t1" || tok1.startsWith("test-token");
}

function getIsolateRouterState(envObj) {
  if (!isMockTestEnv(envObj)) {
    return globalThis.__METARANG_ROUTER_STATE;
  }
  if (envObj && envObj.REPO_REGISTRY_KV && typeof envObj.REPO_REGISTRY_KV === "object") {
    let st = ENV_KV_ROUTER_STATES.get(envObj.REPO_REGISTRY_KV);
    if (!st) {
      st = {
        repoConfigCache: new Map(),
        glossaryCache: { value: null, exp: 0 },
        botRotationByChat: new Map(),
        botCooldownUntil: new Map(),
        recentDelivered: [],
        recentFailed: [],
      };
      ENV_KV_ROUTER_STATES.set(envObj.REPO_REGISTRY_KV, st);
    }
    return st;
  }
  return {
    repoConfigCache: new Map(),
    glossaryCache: { value: null, exp: 0 },
    botRotationByChat: new Map(),
    botCooldownUntil: new Map(),
    recentDelivered: [],
    recentFailed: [],
  };
}

const EPHEMERAL_CACHE_ORIGIN = "https://cache.metarang.com/__ephemeral__/v1/";
const EPHEMERAL_LRU_MAX_KEYS = 2000;

if (!(globalThis.__METARANG_EPHEMERAL_LRU instanceof Map)) {
  globalThis.__METARANG_EPHEMERAL_LRU = new Map();
}
const ENV_KV_EPHEMERAL_LRU = new WeakMap();

function getEphemeralLruMap(envObj) {
  if (!isMockTestEnv(envObj)) {
    return globalThis.__METARANG_EPHEMERAL_LRU;
  }
  if (envObj && envObj.REPO_REGISTRY_KV && typeof envObj.REPO_REGISTRY_KV === "object") {
    let m = ENV_KV_EPHEMERAL_LRU.get(envObj.REPO_REGISTRY_KV);
    if (!m) {
      m = new Map();
      ENV_KV_EPHEMERAL_LRU.set(envObj.REPO_REGISTRY_KV, m);
    }
    return m;
  }
  return new Map();
}

function ephemeralLruGet(map, key, nowMs = Date.now()) {
  if (!map.has(key)) return null;
  const entry = map.get(key);
  if (entry && entry.exp !== null && entry.exp <= nowMs) {
    map.delete(key);
    return null;
  }
  map.delete(key);
  map.set(key, entry);
  return entry ? entry.value : null;
}

function ephemeralLruSet(map, key, value, ttlSec, nowMs = Date.now()) {
  const exp =
    typeof ttlSec === "number" && Number.isFinite(ttlSec) && ttlSec > 0
      ? nowMs + ttlSec * 1000
      : null;
  if (map.has(key)) {
    map.delete(key);
  }
  map.set(key, { value: String(value), exp });
  while (map.size > EPHEMERAL_LRU_MAX_KEYS) {
    const oldest = map.keys().next().value;
    if (oldest === undefined) break;
    map.delete(oldest);
  }
}

function getDefaultEdgeCache(envObj) {
  if (envObj && envObj.EDGE_CACHE && typeof envObj.EDGE_CACHE.match === "function") {
    return envObj.EDGE_CACHE;
  }
  if (typeof globalThis.caches !== "undefined" && globalThis.caches && globalThis.caches.default) {
    return globalThis.caches.default;
  }
  return null;
}

function buildEphemeralCacheRequest(key) {
  return new Request(`${EPHEMERAL_CACHE_ORIGIN}${encodeURIComponent(String(key))}`, { method: "GET" });
}

async function ephemeralCacheGet(key, envObj) {
  const k = String(key);
  const lru = getEphemeralLruMap(envObj);
  const memHit = ephemeralLruGet(lru, k);
  if (memHit !== null) return memHit;

  const edgeCache = getDefaultEdgeCache(envObj);
  if (!edgeCache) return null;
  try {
    const matched = await edgeCache.match(buildEphemeralCacheRequest(k));
    if (!matched) return null;
    const text = await matched.text();
    if (text !== null && text !== undefined && text !== "") {
      ephemeralLruSet(lru, k, text, 300);
      return text;
    }
  } catch {}
  return null;
}

async function ephemeralCachePut(key, value, ttlSec, envObj) {
  const k = String(key);
  const strVal = typeof value === "string" ? value : JSON.stringify(value);
  const safeTtl = Math.max(60, Number(ttlSec) || 300);
  const lru = getEphemeralLruMap(envObj);
  ephemeralLruSet(lru, k, strVal, safeTtl);

  const edgeCache = getDefaultEdgeCache(envObj);
  if (!edgeCache || typeof edgeCache.put !== "function") return;
  try {
    const res = new Response(strVal, {
      status: 200,
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Cache-Control": `public, max-age=${safeTtl}`,
      },
    });
    await edgeCache.put(buildEphemeralCacheRequest(k), res);
  } catch {}
}

async function ephemeralCacheDelete(key, envObj) {
  const k = String(key);
  const lru = getEphemeralLruMap(envObj);
  lru.delete(k);

  const edgeCache = getDefaultEdgeCache(envObj);
  if (!edgeCache || typeof edgeCache.delete !== "function") return;
  try {
    await edgeCache.delete(buildEphemeralCacheRequest(k));
  } catch {}
}

const EDGE_CACHE_SEMANTIC_DEDUP_EVENTS = new Set(["release", "discussion"]);

function computeSemanticBaleHash(chatId, rawMsg) {
  const withoutTime = String(rawMsg || "")
    .replace(/^🕒\s*زمان[^\n]*$/gm, "")
    .replace(/\s+/g, " ")
    .trim();
  const raw = `${String(chatId)}|${withoutTime}`;
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  for (let i = 0; i < raw.length; i++) {
    const c = raw.charCodeAt(i);
    h1 ^= c;
    h1 = Math.imul(h1, 0x01000193) >>> 0;
    h2 ^= c + (i & 0xff);
    h2 = Math.imul(h2, 0x85ebca6b) >>> 0;
  }
  return `sem_msg:${String(chatId)}:${h1.toString(16).padStart(8, "0")}${h2.toString(16).padStart(8, "0")}`;
}

function getSynchronousLockMap(envObj) {
  if (!isMockTestEnv(envObj)) {
    return PROD_ISOLATE_SEMANTIC_LOCKS;
  }
  if (envObj && envObj.REPO_REGISTRY_KV && typeof envObj.REPO_REGISTRY_KV === "object") {
    let m = ENV_KV_SEMANTIC_LOCKS.get(envObj.REPO_REGISTRY_KV);
    if (!m) {
      m = new Map();
      ENV_KV_SEMANTIC_LOCKS.set(envObj.REPO_REGISTRY_KV, m);
    }
    return m;
  }
  return new Map();
}

async function shouldSuppressDuplicateBaleMessage(chatIdArg, msgArg, envArg, eventType = "") {
  const semKey = computeSemanticBaleHash(chatIdArg, msgArg);
  const now = Date.now();
  const memMap = getSynchronousLockMap(envArg);
  for (const [k, exp] of memMap.entries()) {
    if (exp <= now) memMap.delete(k);
  }
  if (memMap.has(semKey)) {
    return true;
  }
  memMap.set(semKey, now + SEMANTIC_DEDUP_WINDOW_MS);

  // Persist cross-isolate semantic lock in Cloudflare Cache API (`caches.default`) + isolate LRU (0 KV.put writes).
  const normalizedEvent = String(eventType || "").trim().toLowerCase();
  if (EDGE_CACHE_SEMANTIC_DEDUP_EVENTS.has(normalizedEvent)) {
    const existing = await ephemeralCacheGet(semKey, envArg);
    if (existing) return true;
    await ephemeralCachePut(semKey, "1", 180, envArg);
  }
  return false;
}


const INFRA_AUDIT_GROUP_ID = "6129972728";
const XP_AWARD_IDEMPOTENCY_TTL_SEC = 604800; // 7 days
const XP_AWARD_TIMESTAMP_SKEW_SEC = 300; // 5-minute replay window
const PROD_ISOLATE_XP_LOCKS = new Map();
const ENV_KV_XP_LOCKS = new WeakMap();
const MEDIA_PKG_IDEMPOTENCY_TTL_SEC = 604800; // 7 days
const PROD_ISOLATE_MEDIA_LOCKS = new Map();
const ENV_KV_MEDIA_LOCKS = new WeakMap();
const PROD_ISOLATE_MEDIA_INFLIGHT = new Map();
const ENV_KV_MEDIA_INFLIGHT = new WeakMap();

import { WorkerEntrypoint } from "cloudflare:workers";
import KV_SEED_FALLBACK from "./kv-seed.json" with { type: "json" };
import {
  createSafeKV,
  isKvQuotaError,
  computeNextUtcMidnightMs,
  resetSafeKvGlobalState,
  SAFE_KV_MAX_KEYS,
} from "./src/safe-kv.js";
import {
  handleBaleBotWebhook,
  dispatchToSubscribedGroups,
  renderSubscriptionCard,
  matchSubscriptionForEvent,
  evaluateGroupRateLimit,
  flushPendingGroupDigest,
  buildConfigMenuMessage,
  buildSampleEventForConfig,
  loadGroupSubscription,
  saveGroupSubscription,
  loadGroupSubsIndex,
  getAllActiveGroupSubscriptions,
  verifyBaleGroupAdmin,
  createDefaultGroupSubscription,
  resetDynamicUiGlobalState,
  PRESET_TEMPLATES,
  CUSTOM_FIELD_CATALOG,
  EVENT_TYPE_CATALOG,
  SCIENCE_BRANCH_CATALOG,
  MAX_SUBSCRIPTIONS_PER_GROUP,
} from "./src/dynamic-bot-ui.js";
import {
  AUDIT_ENGINE_BLOB_BASE,
  CANONICAL_DOSSIER_CATEGORY_BY_REPO,
  resolveCanonicalDossierUrl,
  buildSourcePermalink,
  extractSourcePermalinksFromAnchor,
  extractForensicReferencesFromIssue,
  enrichForensicLinksInText,
} from "./src/forensic-links.js";
import {
  PRUNED_GITHUB_EVENTS,
  ALLOWED_GITHUB_EVENTS,
  MAX_WEBHOOK_PAYLOAD_BYTES,
  GEMINI_TRANSLATION_MODELS,
  shouldPruneGitHubEvent,
  isPayloadOversized,
  shouldTranslateIssueEvent,
  shouldSkipTitleTranslation,
  getCachedTranslation,
  setCachedTranslation,
} from "./src/webhook-guard.js";
import {
  GLOBAL_ALERT_DEDUP_RING_KEY,
  GLOBAL_ALERT_DEDUP_RING_MAX,
  buildMediaRingKey,
  buildWorkflowRunRingKey,
  buildVetoRingKey,
  isAutomatedBotBranch,
  isDependabotTh04LockfileQueueVeto,
  readGlobalAlertRing,
  isKeyInGlobalAlertRing,
  recordKeyInGlobalAlertRing,
  parseArbitrationVetoSummary,
} from "./src/global-alert-dedup.js";

function getXpIdempotencyLockMap(envObj) {
  if (!isMockTestEnv(envObj)) {
    return PROD_ISOLATE_XP_LOCKS;
  }
  if (envObj && envObj.REPO_REGISTRY_KV && typeof envObj.REPO_REGISTRY_KV === "object") {
    let m = ENV_KV_XP_LOCKS.get(envObj.REPO_REGISTRY_KV);
    if (!m) {
      m = new Map();
      ENV_KV_XP_LOCKS.set(envObj.REPO_REGISTRY_KV, m);
    }
    return m;
  }
  return new Map();
}

function getMediaDedupLockMap(envObj) {
  if (!isMockTestEnv(envObj)) {
    return PROD_ISOLATE_MEDIA_LOCKS;
  }
  if (envObj && envObj.REPO_REGISTRY_KV && typeof envObj.REPO_REGISTRY_KV === "object") {
    let m = ENV_KV_MEDIA_LOCKS.get(envObj.REPO_REGISTRY_KV);
    if (!m) {
      m = new Map();
      ENV_KV_MEDIA_LOCKS.set(envObj.REPO_REGISTRY_KV, m);
    }
    return m;
  }
  return new Map();
}

function getMediaInFlightLockMap(envObj) {
  if (!isMockTestEnv(envObj)) {
    return PROD_ISOLATE_MEDIA_INFLIGHT;
  }
  if (envObj && envObj.REPO_REGISTRY_KV && typeof envObj.REPO_REGISTRY_KV === "object") {
    let m = ENV_KV_MEDIA_INFLIGHT.get(envObj.REPO_REGISTRY_KV);
    if (!m) {
      m = new Map();
      ENV_KV_MEDIA_INFLIGHT.set(envObj.REPO_REGISTRY_KV, m);
    }
    return m;
  }
  return new Map();
}

function constantTimeEqualBytes(a, b) {
  const bufA = a instanceof Uint8Array ? a : new Uint8Array(a);
  const bufB = b instanceof Uint8Array ? b : new Uint8Array(b);
  if (bufA.length === 0 || bufA.length !== bufB.length) return false;
  if (typeof crypto?.subtle?.timingSafeEqual === "function") {
    return crypto.subtle.timingSafeEqual(bufA, bufB);
  }
  let diff = 0;
  for (let i = 0; i < bufA.length; i++) {
    diff |= bufA[i] ^ bufB[i];
  }
  return diff === 0;
}

async function constantTimeEqualStrings(a, b) {
  const strA = String(a || "");
  const strB = String(b || "");
  if (!strA || !strB) return false;
  const enc = new TextEncoder();
  const [hashA, hashB] = await Promise.all([
    crypto.subtle.digest("SHA-256", enc.encode(strA)),
    crypto.subtle.digest("SHA-256", enc.encode(strB)),
  ]);
  return constantTimeEqualBytes(new Uint8Array(hashA), new Uint8Array(hashB)) && strA.length === strB.length;
}

function extractBearerToken(request) {
  const auth = request.headers.get("Authorization") || "";
  const match = auth.match(/^Bearer\s+(.+)$/i);
  return match ? match[1].trim() : "";
}

async function isAuthorizedAdminRequest(request, env) {
  const allowed = [env.ADMIN_SYNC_TOKEN, env.ADMIN_API_SECRET].filter((v) => typeof v === "string" && v.trim().length > 0);
  if (allowed.length === 0) {
    return { ok: false, status: 503, error: "ADMIN_AUTH_NOT_CONFIGURED" };
  }
  const provided = extractBearerToken(request);
  if (!provided) {
    return { ok: false, status: 401, error: "UNAUTHORIZED" };
  }
  for (const candidate of allowed) {
    if (await constantTimeEqualStrings(provided, candidate)) {
      return { ok: true, status: 200 };
    }
  }
  return { ok: false, status: 401, error: "UNAUTHORIZED" };
}

async function recordVerifiedBaleReceipt(env, receipt) {
  if (!receipt) return;
  const state = getIsolateRouterState(env);
  const memList = receipt.delivered_ok ? state.recentDelivered : state.recentFailed;
  memList.unshift(receipt);
  if (memList.length > 50) memList.length = 50;

  try {
    if (receipt.disc_number) {
      await ephemeralCachePut(
        `bale_disc_delivered:${receipt.disc_number}`,
        JSON.stringify(receipt),
        604800,
        env
      );
    }
    const listKey = receipt.delivered_ok ? "bale_recent_receipts" : "bale_failed_deliveries";
    const rawList = await ephemeralCacheGet(listKey, env);
    const arr = rawList ? JSON.parse(rawList) : [];
    arr.unshift(receipt);
    await ephemeralCachePut(listKey, JSON.stringify(arr.slice(0, 50)), 604800, env);
  } catch {}
}

async function getMergedAuditReceipts(env) {
  const state = getIsolateRouterState(env);
  const recentRaw = await ephemeralCacheGet("bale_recent_receipts", env);
  const failedRaw = await ephemeralCacheGet("bale_failed_deliveries", env);
  const mergeList = (memArr, cacheRaw) => {
    let cacheArr = [];
    try {
      cacheArr = cacheRaw ? JSON.parse(cacheRaw) : [];
    } catch {
      cacheArr = [];
    }
    const seen = new Set();
    const out = [];
    for (const item of [...memArr, ...cacheArr]) {
      const k = `${item.delivery_id || ""}|${item.delivered_at || ""}|${item.chat_id || ""}`;
      if (seen.has(k)) continue;
      seen.add(k);
      out.push(item);
      if (out.length >= 50) break;
    }
    return out;
  };
  return {
    recent_delivered: mergeList(state.recentDelivered, recentRaw),
    recent_failed: mergeList(state.recentFailed, failedRaw),
  };
}

async function isAuthorizedAuditRequest(request, env) {
  const provided =
    request.headers.get("X-Audit-Key") ||
    request.headers.get("X-API-Key") ||
    extractBearerToken(request);
  const allowed = [env.AUDIT_API_KEY, env.WORKER_API_KEY, env.ADMIN_SYNC_TOKEN, env.ADMIN_API_SECRET].filter(
    (v) => typeof v === "string" && v.trim().length > 0
  );
  if (!provided || allowed.length === 0) return false;
  for (const candidate of allowed) {
    if (await constantTimeEqualStrings(provided, candidate)) return true;
  }
  return false;
}
/**
 * ==============================================================================
 * WORLD-OF-METARANG — Unified GitHub-to-Bale Enterprise Router (v2.2.0)
 * ==============================================================================
 * - Strict Organization Scope: WORLD-OF-METARANG only
 * - 3-Bot Load Distribution Pool (In-Memory Isolate + KV Cooldown + Backoff)
 * - Smart Inspector Routing for `ci-actions` (routes alerts to target repo group
 *   & detects affected modules in push commits)
 * - Dynamic Repository & Glossary Registry via Cloudflare KV (`REPO_REGISTRY_KV`)
 * - 2-Stage Pre-Masking + Post-Normalization Translation Engine
 *   (Gemini 3.8 Flash / 3.5 Flash-Lite -> Workers AI @cf/meta/m2m100-1.2b, prevents "متاکریتیک")
 * - Safe Plain-Text Bale Payload (no parse_mode: "Markdown" 400 errors, cleanSnippet,
 *   exact visual card templates & uid mentions)
 * - Emergency Kill-Switch Watcher on `ci-actions/configs/gate-status.json`
 * - Jalali (Asia/Tehran) Date Formatting, Anti-Duplicate & Dead-Letter Alerts
 * ==============================================================================
 */

const ALLOWED_ORG = "WORLD-OF-METARANG";
const BALE_API_BASE = "https://tapi.bale.ai/bot";
const MAX_BALE_LEN = 4096;
const SAFE_TRUNCATE_LEN = 3950;
const BURST_WINDOW_MS = 1500;

// Isolate-level burst tracking
let lastDispatchTs = 0;
let activeInFlightCount = 0;

const MENTION_GIT_MANAGER = "[مدیریت گیت](uid:1296860573)";
const MENTION_RELEASE_MANAGER = "[مدیریت نسخه](uid:2138047401)";

const CENTRAL_CHANNELS = {
  INFRA_AUDIT: "6129972728",
  TASKS_AND_FEATURES: "4894352955",
  RELEASES: "6418993466",
  SECURITY_AND_GATE: "5598386950",
  MAIN_PRS: "6245759076"
};

const DEFAULT_GLOSSARY = {
  exact_replacements: {
    "WORLD-OF-METARANG": "WORLD-OF-METARANG",
    "Metaverse Rang": "متاورس رنگ",
    "MetaRang": "متارنگ",
    "PSC": "PSC",
    "PSD": "PSD",
    "MCP": "MCP",
    "Security Gate": "دروازه امنیتی (Security Gate)",
    "Red Team": "تیم قرمز (Red Team)",
    "False Positive": "خطای کاذب (False Positive)",
    "Kill-Switch": "کلید توقف اضطراری (Kill-Switch)",
    "Semantic Release": "انتشار معنایی (Semantic Release)",
    "Pull Request": "پول‌ریکوئست (PR)",
    "SARIF": "SARIF",
    "IDOR": "IDOR",
    "Auth Bypass": "دور زدن احراز هویت (Auth Bypass)",
    "gRPC": "gRPC",
    "WebGL": "WebGL",
    "Smart Contract": "قرارداد هوشمند"
  },
  post_translation_fixes: {
    "متاکریتیک": "متارنگ",
    "متا رنک": "متارنگ",
    "متا رنگ": "متارنگ",
    "درخواست کشش": "پول‌ریکوئست"
  }
};

export default {
  async fetch(request, env, ctx) {
    const reqUrl = new URL(request.url);
    if (request.method === "GET" && reqUrl.pathname === "/audit/bale-receipts") {
      if (!(await isAuthorizedAuditRequest(request, env))) {
        return new Response(JSON.stringify({ ok: false, error: "UNAUTHORIZED_AUDIT_PROBE" }), {
          status: 401,
          headers: { "Content-Type": "application/json; charset=utf-8" },
        });
      }
      const safeKv = createSafeKV(env);
      const mergedReceipts = await getMergedAuditReceipts(env);
      const discParam = reqUrl.searchParams.get("disc");
      const discReceiptRaw = discParam
        ? (await ephemeralCacheGet(`bale_disc_delivered:${discParam}`, env)) ||
          (env.REPO_REGISTRY_KV ? await safeKv.get(`bale_disc_delivered:${discParam}`) : null)
        : null;
      return new Response(JSON.stringify({
        ok: true,
        infra_audit_group_id: INFRA_AUDIT_GROUP_ID,
        bots_configured: [Boolean(env.BALE_BOT_TOKEN_1), Boolean(env.BALE_BOT_TOKEN_2), Boolean(env.BALE_BOT_TOKEN_3)].filter(Boolean).length,
        safe_kv: safeKv.getStatus(),
        recent_delivered: mergedReceipts.recent_delivered,
        recent_failed: mergedReceipts.recent_failed,
        queried_discussion_receipt: discReceiptRaw ? JSON.parse(discReceiptRaw) : null,
      }), {
        status: 200,
        headers: { "Content-Type": "application/json; charset=utf-8" },
      });
    }

    const url = new URL(request.url);

    // 0. Authenticated Interactive Bale Bot Webhook Endpoint (`gov` / `ci` / `sec`)
    // POST /bale/webhook/:botRole (Header: X-Bale-Secret-Token / X-Telegram-Bot-Api-Secret-Token or ?secret=)
    const baleWebhookMatch = url.pathname.match(/^\/bale\/webhook\/([a-z0-9_-]+)\/?$/i);
    if (request.method === "POST" && baleWebhookMatch) {
      return handleBaleBotWebhook(request, url, baleWebhookMatch[1], env);
    }

    // 1. Authenticated Health & Specific Bot Delivery Test Endpoint (SEC-BR-01)
    // GET /?test=1&chat_id=<id>&bot=<1|2|3> (Header: Authorization: Bearer <ADMIN_SYNC_TOKEN>)
    if (request.method === "GET" && url.searchParams.get("test") === "1") {
      const adminAuth = await isAuthorizedAdminRequest(request, env);
      if (!adminAuth.ok) {
        return jsonResponse({ ok: false, error: adminAuth.error }, adminAuth.status);
      }
      return handleTestRequest(url, env);
    }

    // 2. Secure Admin Endpoint for Bulk Syncing KV Repository Mappings & Glossary
    // POST /admin/sync-repos (Header: Authorization: Bearer <ADMIN_SYNC_TOKEN|ADMIN_API_SECRET>)
    if (request.method === "POST" && url.pathname === "/admin/sync-repos") {
      return handleAdminSync(request, env);
    }

    // 3. Signed HMAC-SHA256 XP Award Notification Endpoint (MR-XP-BALE-NOTIFY-01)
    // POST /api/xp-award (Header: X-MetaRang-Signature-256: sha256=<hex>)
    if (request.method === "POST" && url.pathname === "/api/xp-award") {
      return handleXpAwardWebhook(request, env);
    }

    // 3b. Signed HMAC-SHA256 Per-Specialist Historical Dossier Summary Endpoint (MR-RESUME-PILOT-01)
    // POST /api/historical-specialist-summary (Header: X-MetaRang-Signature-256: sha256=<hex>)
    if (request.method === "POST" && url.pathname === "/api/historical-specialist-summary") {
      return handleHistoricalSpecialistSummaryWebhook(request, env);
    }

    // 3c. Signed HMAC-SHA256 / Admin Authoritative Media Syndication Package Endpoint (MR-MEDIA-DEDUP-AND-REGRESSION-GUARD-01)
    // POST /api/media-package (Header: X-MetaRang-Signature-256 or Authorization: Bearer <ADMIN_SYNC_TOKEN>)
    if (request.method === "POST" && url.pathname === "/api/media-package") {
      return handleMediaPackageWebhook(request, env);
    }

    // 3d. Authenticated Zero-KV Bilingual Google Sheets Sync Health Diagnostic Endpoint (MR-PATH1-STEP3)
    // POST /api/sheets-health (Header: X-MetaRang-Signature-256 or Authorization: Bearer <ADMIN_SYNC_TOKEN|WORKER_API_KEY>)
    if (request.method === "POST" && url.pathname === "/api/sheets-health") {
      return handleSheetsHealthWebhook(request, env);
    }

    // 4. GitHub Organization Webhook Endpoint
    if (request.method !== "POST") {
      return jsonResponse({ status: "ok", service: "WORLD-OF-METARANG GitHub-to-Bale Router v2.4.0", safe_kv: createSafeKV(env).getStatus() }, 200);
    }

    const eventType = request.headers.get("X-GitHub-Event") || "";
    const deliveryId = request.headers.get("X-GitHub-Delivery") || "unknown";
    const signature256 = request.headers.get("X-Hub-Signature-256") || "";

    if (!eventType) {
      return jsonResponse({ error: "Missing X-GitHub-Event header" }, 400);
    }

    if (eventType === "ping") {
      return new Response("PONG", { status: 200 });
    }

    // Wave 1 Early Event Allowlist Fast-Exit (0 KV/AI calls, before body read/JSON parse)
    if (shouldPruneGitHubEvent(eventType)) {
      return jsonResponse({ ignored: true, reason: "event_pruned", event: eventType, delivery_id: deliveryId }, 202);
    }

    // Early Content-Length Ceiling Guard (> 512 KiB)
    const contentLengthHeader = request.headers.get("Content-Length");
    if (isPayloadOversized(contentLengthHeader, 0)) {
      return jsonResponse(
        { ignored: true, reason: "payload_too_large", event: eventType, max_bytes: MAX_WEBHOOK_PAYLOAD_BYTES },
        202
      );
    }

    const rawBody = await request.text();
    const rawByteLength = new TextEncoder().encode(rawBody).byteLength;

    // Verify HMAC SHA-256 Signature (Fail-Closed: SEC-BR-02)
    if (!env.GITHUB_WEBHOOK_SECRET) {
      return jsonResponse({ error: "GITHUB_WEBHOOK_SECRET is not configured" }, 503);
    }
    const valid = await verifyGitHubSignature(rawBody, signature256, env.GITHUB_WEBHOOK_SECRET);
    if (!valid) {
      return jsonResponse({ error: "Invalid HMAC signature" }, 401);
    }

    // Post-HMAC Raw Payload Size Ceiling (> 512 KiB fast-handled without JSON/regex/AI calls)
    if (isPayloadOversized(null, rawByteLength)) {
      return jsonResponse(
        {
          ignored: true,
          reason: "payload_too_large",
          event: eventType,
          bytes: rawByteLength,
          max_bytes: MAX_WEBHOOK_PAYLOAD_BYTES,
        },
        202
      );
    }

    let payload;
    try {
      payload = JSON.parse(rawBody);
    } catch {
      return jsonResponse({ error: "Invalid JSON payload" }, 400);
    }

    // Strict Organization Scope Filter (Ignore legacy iranpsc or external orgs)
    const ownerLogin = payload?.repository?.owner?.login || payload?.organization?.login || "";
    if (ownerLogin !== ALLOWED_ORG) {
      return jsonResponse({ ignored: true, reason: `Non-target organization: ${ownerLogin}` }, 200);
    }

    // Acknowledge GitHub in <100ms and process delivery asynchronously
    ctx.waitUntil(
      processGitHubEvent(eventType, deliveryId, payload, env).catch((err) => {
        console.error("Unhandled router error:", err);
      })
    );

    return jsonResponse({ accepted: true, delivery_id: deliveryId, event: eventType }, 200);
  }
};

/**
 * ==============================================================================
 * CORE EVENT ROUTER
 * ==============================================================================
 */
async function processGitHubEvent(eventType, deliveryId, payload, env) {
  const repoObj = payload.repository || {};
  const repoName = repoObj.name || "unknown-repo";
  const repoFullName = repoObj.full_name || `${ALLOWED_ORG}/${repoName}`;
  const repoUrl = repoObj.html_url || `https://github.com/${repoFullName}`;
  const sender = payload.sender || {};
  const isBotSender = sender.type === "Bot" || (sender.login || "").endsWith("[bot]");
  const timeFa = formatJalaliDateTime(new Date());

  // Resolve Repository Configuration from KV (with Alias & Fallback support)
  const repoConfig = await resolveRepoConfig(repoName, env);
  const teamChatId = repoConfig.team_chat_id;
  const projectName = repoConfig.project_title_fa || repoName;

  // Queue deliveries (deduplicated per chatId + exact text)
  const deliveries = [];
  const queueMessage = (chatId, text) => {
    if (!chatId || !text) return;
    const cleanId = String(chatId).trim();
    if (!cleanId) return;
    deliveries.push({ chatId: cleanId, text });
  };

  // ----------------------------------------------------------------------------
  // EVENT 1: PUSH
  // ----------------------------------------------------------------------------
  if (eventType === "push") {
    const commits = payload.commits || [];
    if (commits.length === 0) return;

    const branch = (payload.ref || "").replace("refs/heads/", "");
    const compareUrl = payload.compare || repoUrl;
    const pusherName = payload.pusher?.name || sender.login || "unknown";
    const lastCommit = commits[commits.length - 1] || {};
    const lastCommitMsg = cleanSnippet(firstLine(lastCommit.message || ""), 220);

    // Special Rule: Emergency Kill-Switch Watcher on ci-actions/configs/gate-status.json
    if (repoName === "ci-actions" && branch === "main") {
      const touchedKillSwitch = commits.some((c) =>
        [...(c.added || []), ...(c.modified || [])].includes("configs/gate-status.json")
      );
      if (touchedKillSwitch) {
        await handleKillSwitchBanner(env, timeFa, pusherName, compareUrl, queueMessage);
      }
    }

    if (isBotSender) {
      const allTouchedFiles = commits.flatMap((c) => [
        ...(c.added || []),
        ...(c.modified || []),
        ...(c.removed || [])
      ]);
      const isAutomatedMaintenance =
        repoName === "metarang-media" ||
        allTouchedFiles.length === 0 ||
        allTouchedFiles.every((fp) =>
          /^(archives\/|ledger\/|contributors\/|docs\/DISCUSSIONS_INDEX\.md|docs\/tasks\/.*\/DISCUSSION\.md|llms(-full)?\.txt|sitemap.*\.xml)/i.test(String(fp))
        );
      if (!isAutomatedMaintenance) {
        const msg = `🤖 [${sender.login}] ${commits.length} کامیت خودکار در شاخه ${branch} مخزن ${repoName} ثبت کرد 🔗 ${compareUrl}`;
        queueMessage(teamChatId, msg);
      }
    } else {
      const affectedModules = detectAffectedModules(commits);
      const lines = [
        `🚀 کامیت جدید (${projectName})`,
        `📦 مخزن: ${repoName}`,
        `🌿 شاخه: ${branch}`,
        `👤 توسعه‌دهنده: ${pusherName}`,
        `📝 تعداد کامیت: ${commits.length}`
      ];
      if (affectedModules.length > 0) {
        lines.push(`🧩 بخش‌های تغییریافته: ${affectedModules.join("، ")}`);
      }
      lines.push(`💬 آخرین پیام: ${lastCommitMsg}`);
      lines.push(`🕒 زمان: ${timeFa}`);
      lines.push(`🔗 مقایسه تغییرات: ${compareUrl}`);

      queueMessage(teamChatId, lines.join("\n"));
    }
  }

  // ----------------------------------------------------------------------------
  // EVENT 2: PULL REQUEST
  // ----------------------------------------------------------------------------
  else if (eventType === "pull_request") {
    const action = payload.action;
    const pr = payload.pull_request || {};
    const baseBranch = pr.base?.ref || "";
    const headBranch = pr.head?.ref || "";
    const prNumber = pr.number;
    const prUrl = pr.html_url || repoUrl;
    const prAuthor = pr.user?.login || sender.login;
    const isMerged = action === "closed" && Boolean(pr.merged);

    if (!["opened", "reopened", "closed"].includes(action)) return;

    const translatedTitle =
      repoConfig.enable_translation !== false && ["opened", "reopened"].includes(action)
        ? await translateTitle(pr.title || "", env)
        : "";

    let statusBadge = "🔀 باز شد (Opened)";
    let shortStatus = "باز شد";
    if (action === "reopened") {
      statusBadge = "♻️ بازگشایی شد (Reopened)";
      shortStatus = "بازگشایی شد";
    } else if (isMerged) {
      statusBadge = "✅ مرج شد (Merged)";
      shortStatus = "مرج شد";
    } else if (action === "closed") {
      statusBadge = "❌ بدون مرج بسته شد (Closed)";
      shortStatus = "بدون مرج بسته شد";
    }

    // A) Team Channel Delivery
    if (["opened", "reopened"].includes(action) || isMerged) {
      if (isBotSender) {
        const msg = `🤖 [${prAuthor}] پول‌ریکوئست #${prNumber} (${cleanSnippet(pr.title, 120)}) را در ${repoName} ${shortStatus} 🔗 ${prUrl}`;
        queueMessage(teamChatId, msg);
      } else {
        const teamLines = [
          `🔀 پول‌ریکوئست #${prNumber} ${shortStatus} (${projectName})`,
          `📦 مخزن: ${repoName}`,
          `📌 عنوان: ${cleanSnippet(pr.title, 250)}`
        ];
        if (translatedTitle && translatedTitle !== pr.title) {
          teamLines.push(`🌐 ترجمه: ${translatedTitle}`);
        }
        teamLines.push(`🌿 مسیر ادغام: ${headBranch} ⬅️ ${baseBranch}`);
        teamLines.push(`👤 توسعه‌دهنده: ${prAuthor}`);
        teamLines.push(`🕒 زمان: ${timeFa}`);
        teamLines.push(`🔗 لینک: ${prUrl}`);
        if (["opened", "reopened"].includes(action)) {
          teamLines.push(`\n👨‍✈️ ${MENTION_GIT_MANAGER}`);
        }
        queueMessage(teamChatId, teamLines.join("\n"));
      }
    }

    // B) Central Main PRs Channel (6245759076) when base.ref === 'main'
    if (baseBranch === "main") {
      const labels = (pr.labels || []).map((l) => l.name).join("، ") || "در حال برچسب‌گذاری خودکار (Governance Bot)";
      const reviewersLine = formatPrReviewersLine(pr);
      const assignees = (pr.assignees || []).map((a) => a.login).join("، ") || `${prAuthor} (پیشنهاد خودکار)`;
      const bodyPreview = cleanSnippet(pr.body || "", 1200) || "توضیحی ثبت نشده است.";

      const centralLines = [
        `🔀 ثبت پول‌ریکوئست به main | ${projectName}`,
        `━━━━━━━━━━━━━━━━━━━━`,
        `🔖 وضعیت: ${statusBadge}`,
        `🏗 پروژه: ${projectName}`,
        `📦 مخزن: ${repoFullName}`,
        `🔢 شماره PR: #${prNumber}`,
        `📌 عنوان: ${cleanSnippet(pr.title, 250)}`
      ];
      if (translatedTitle && translatedTitle !== pr.title) {
        centralLines.push(`🌐 ترجمه: ${translatedTitle}`);
      }
      centralLines.push(
        `🌿 مسیر ادغام: ${headBranch} ⬅️ ${baseBranch}`,
        `👤 توسعه‌دهنده (ایجادکننده): ${prAuthor}`,
        `🕒 زمان رویداد: ${timeFa}`,
        `━━━━━━━━━━━━━━━━━━━━`,
        `📊 آمار تغییرات کد:`,
        `▫️ تعداد کامیت‌ها: ${pr.commits ?? 0} | فایل‌های تغییریافته: ${pr.changed_files ?? 0}`,
        `▫️ تغییرات خطوط: (+${pr.additions ?? 0} اضافه / -${pr.deletions ?? 0} حذف)`,
        `🏷 برچسب‌ها: ${labels}`,
        `👨‍💻 مسئولان: ${assignees}`,
        `👀 داوران (Reviewers): ${reviewersLine}`,
        ``,
        `📝 شرح تغییرات و توضیحات:`,
        bodyPreview,
        `━━━━━━━━━━━━━━━━━━━━`,
        `🔗 لینک بررسی کد و تغییرات در گیت‌هاب:`,
        prUrl,
        ``,
        `👨‍✈️ ${MENTION_GIT_MANAGER}`
      );

      queueMessage(CENTRAL_CHANNELS.MAIN_PRS, centralLines.join("\n"));
    }
  }

  // ----------------------------------------------------------------------------
  // EVENT 3: ISSUES
  // ----------------------------------------------------------------------------
  else if (eventType === "issues") {
    const action = payload.action;
    const issue = payload.issue || {};
    const issueNum = issue.number;
    const issueUrl = issue.html_url || repoUrl;
    const issueTitle = issue.title || "";
    const issueBody = issue.body || "";
    const labelNames = (issue.labels || []).map((l) => l.name.toLowerCase());
    const rawLabels = (issue.labels || []).map((l) => l.name).join("، ") || "بدون برچسب";
    const assignees = (issue.assignees || []).map((a) => a.login).join("، ") || "تعیین نشده";
    const milestone = issue.milestone?.title || "تعیین نشده";
    const typeName = (issue.type?.name || "").toLowerCase();

    const hasHubMeta = issueBody.includes("METARANG-HUB-META");
    const isSubIssueMirror = hasHubMeta && issueBody.includes("parent_hub_issue");
    const isTaskOrFeature =
      hasHubMeta ||
      ["task", "feature", "enhancement"].includes(typeName) ||
      labelNames.some((l) =>
        ["task", "feature", "enhancement", "تسک", "قابلیت", "track:open-source", "stage:dispatched"].includes(l)
      );

    const securityKeywords = ["security", "vulnerability", "cve", "امنیت"];
    const isSecurityIssue =
      securityKeywords.includes(typeName) ||
      labelNames.some((l) => securityKeywords.some((k) => l.includes(k))) ||
      issueTitle.toLowerCase().includes("[security]");

    const addedLabelName = (payload.label?.name || "").toLowerCase();
    const addedLabelIsSecurity = securityKeywords.some((k) => addedLabelName.includes(k));
    const createdMs = Date.parse(issue.created_at || 0);
    const updatedMs = Date.parse(issue.updated_at || 0);

    // B) Central Security Channel (5598386950) predicate computed early to gate redundant translation calls
    const routeToCentralSecurity =
      (action === "opened" && isSecurityIssue) ||
      (action === "labeled" && addedLabelIsSecurity && Math.abs(updatedMs - createdMs) > 5000);

    const translatedTitle = shouldTranslateIssueEvent({
      action,
      routeToCentralSecurity,
      enableTranslation: repoConfig.enable_translation !== false,
    })
      ? await translateTitle(issueTitle, env)
      : "";

    // A) Central Tasks Channel (4894352955)
    if (action === "opened" && isTaskOrFeature) {
      const taskLines = [
        `📋 ثبت تسک / قابلیت جدید | ${projectName}`,
        `━━━━━━━━━━━━━━━━━━━━`,
        `📦 مخزن: ${repoFullName}`,
        `🔢 شماره ایشو: #${issueNum}`,
        `📌 عنوان: ${cleanSnippet(issueTitle, 250)}`
      ];
      if (translatedTitle && translatedTitle !== issueTitle) {
        taskLines.push(`🌐 ترجمه: ${translatedTitle}`);
      }
      taskLines.push(
        `👤 ثبت‌کننده: ${issue.user?.login || sender.login}`,
        `🏷 برچسب‌ها: ${rawLabels}`,
        `👨‍💻 مسئولان: ${assignees}`,
        `🕒 زمان ثبت: ${timeFa}`,
        `━━━━━━━━━━━━━━━━━━━━`,
        `🔗 مشاهده و پیگیری تسک:`,
        issueUrl
      );
      queueMessage(CENTRAL_CHANNELS.TASKS_AND_FEATURES, taskLines.join("\n"));
    }

    if (routeToCentralSecurity) {
      const forensicRefs = extractForensicReferencesFromIssue(issueBody, repoName);
      const secBodyPreview =
        cleanSnippet(issueBody, 1500, { repoSlug: repoName }) || "جزئیات در لینک گیت‌هاب درج شده است.";
      const secLines = [
        `🚨🛡 هشدار امنیتی و آسیب‌پذیری | ${projectName} 🛡🚨`,
        `━━━━━━━━━━━━━━━━━━━━`,
        `⚠️ اولویت: حساس (Security Issue)`,
        `🏗 پروژه: ${projectName}`,
        `📦 مخزن: ${repoFullName}`,
        `🔢 شماره ایشو: #${issueNum}`,
        `📌 عنوان گزارش: ${cleanSnippet(issueTitle, 250)}`
      ];
      if (translatedTitle && translatedTitle !== issueTitle) {
        secLines.push(`🌐 ترجمه: ${translatedTitle}`);
      }
      secLines.push(
        `👤 گزارش‌دهنده: ${issue.user?.login || sender.login}`,
        `🕒 زمان ثبت: ${timeFa}`,
        `🏷 برچسب‌ها: ${rawLabels}`,
        `👨‍💻 مسئول رسیدگی: ${assignees}`,
        `🏁 مایل‌استون: ${milestone}`
      );
      if (forensicRefs.dossierUrl) {
        secLines.push(`📂 پرونده جرم‌شناسی (Forensic Dossier): ${forensicRefs.dossierUrl}`);
      }
      if (forensicRefs.sourcePermalinks.length > 0) {
        secLines.push(`📍 لینک مستقیم کد (Source Anchor): ${forensicRefs.sourcePermalinks[0].url}`);
      }
      secLines.push(
        ``,
        `📝 شرح آسیب‌پذیری و جزئیات فنی:`,
        secBodyPreview,
        `━━━━━━━━━━━━━━━━━━━━`,
        `🔗 لینک بررسی و اقدام فوری:`,
        issueUrl
      );
      queueMessage(CENTRAL_CHANNELS.SECURITY_AND_GATE, secLines.join("\n"));
    }

    // C) Team Channel Delivery (strictly on opened, closed, reopened to prevent label spam)
    if (["opened", "closed", "reopened"].includes(action)) {
      if (!(teamChatId === CENTRAL_CHANNELS.SECURITY_AND_GATE && routeToCentralSecurity)) {
        const specialBadges = [];
        if (isSubIssueMirror) specialBadges.push("🔗 ساب‌ایشوی همگام با مرکز فرماندهی (Task Hub)");
        if (labelNames.includes("false-positive")) specialBadges.push("⚖️ False-Positive Audit");
        if (labelNames.includes("ai-quota-exhausted") || issueBody.includes("429")) {
          specialBadges.push("🪫 اتمام سهمیه AI (HTTP 429)");
        }

        const statusIcon = action === "opened" ? "🆕" : action === "closed" ? "✅" : "🔄";
        const statusWord = action === "opened" ? "ثبت شد" : action === "closed" ? "بسته شد" : "بازگشایی شد";

        const teamLines = [
          `${statusIcon} ایشو #${issueNum} ${statusWord} (${projectName})`,
          `📦 مخزن: ${repoName}`,
          `📌 عنوان: ${cleanSnippet(issueTitle, 250)}`
        ];
        if (translatedTitle && translatedTitle !== issueTitle) {
          teamLines.push(`🌐 ترجمه: ${translatedTitle}`);
        }
        if (specialBadges.length > 0) {
          teamLines.push(`🏷 وضعیت ویژه: ${specialBadges.join(" | ")}`);
        }
        teamLines.push(
          `👤 توسط: ${sender.login}`,
          `🕒 زمان: ${timeFa}`,
          `🔗 لینک ایشو: ${issueUrl}`
        );

        queueMessage(teamChatId, teamLines.join("\n"));

        // Smart Inspector Rule for `ci-actions`: route CI-ALERT issues to target repo group too
        if (repoName === "ci-actions" && action === "opened") {
          const targetMatch = issueTitle.match(/on\s+([a-zA-Z0-9._-]+)/i);
          if (targetMatch) {
            const inspectedRepo = targetMatch[1];
            const inspectedCfg = await resolveRepoConfig(inspectedRepo, env);
            if (inspectedCfg.team_chat_id && inspectedCfg.team_chat_id !== teamChatId) {
              const inspMsg = [
                `🔍 بازرس مرکزی CI | هشدار خطای پایپ‌لاین برای مخزن ${inspectedRepo}`,
                `━━━━━━━━━━━━━━━━━━━━`,
                `📌 عنوان: ${cleanSnippet(issueTitle, 250)}`,
                `🕒 زمان: ${timeFa}`,
                `🔗 جزئیات و لاگ خطا: ${issueUrl}`
              ].join("\n");
              queueMessage(inspectedCfg.team_chat_id, inspMsg);
            }
          }
        }
      }
    }
  }

  // ----------------------------------------------------------------------------
  // EVENT 4: ISSUE & PR CONVERSATION COMMENTS
  // ----------------------------------------------------------------------------
  else if (eventType === "issue_comment" && payload.action === "created") {
    const issue = payload.issue || {};
    const comment = payload.comment || {};
    const isPr = Boolean(issue.pull_request);
    const commentUrl = comment.html_url || issue.html_url;

    if (isBotSender) {
      const targetWord = isPr ? `پول‌ریکوئست #${issue.number}` : `ایشو #${issue.number}`;
      const msg = `🤖 [${sender.login}] گزارش خودکار روی ${targetWord} در مخزن ${repoName} ثبت کرد 🔗 ${commentUrl}`;
      queueMessage(teamChatId, msg);
    } else {
      const shortComment = cleanSnippet(comment.body || "", 500) || "بدون متن";
      const header = isPr
        ? `💬 کامنت جدید روی پول‌ریکوئست (${projectName})`
        : `💬 کامنت جدید روی ایشو (${projectName})`;
      const titleLabel = isPr ? "عنوان پول‌ریکوئست" : "عنوان ایشو";

      const msg = [
        header,
        `📦 مخزن: ${repoName}`,
        `📌 ${titleLabel}: #${issue.number} ${cleanSnippet(issue.title || "", 180)}`,
        `👤 نویسنده کامنت: ${sender.login}`,
        `📝 متن کامنت:`,
        shortComment,
        `🔗 لینک کامنت: ${commentUrl}`
      ].join("\n");
      queueMessage(teamChatId, msg);
    }
  }

  // ----------------------------------------------------------------------------
  // EVENT 5: INLINE PR REVIEW COMMENTS (Files Changed)
  // ----------------------------------------------------------------------------
  else if (eventType === "pull_request_review_comment" && payload.action === "created") {
    const pr = payload.pull_request || {};
    const comment = payload.comment || {};
    const filePath = comment.path || "unknown-file";
    const commentUrl = comment.html_url || pr.html_url;

    if (isBotSender) {
      const msg = `🤖 [${sender.login}] حاشیه‌نویسی خطی روی فایل ${filePath} در PR #${pr.number} (${repoName}) ثبت کرد 🔗 ${commentUrl}`;
      queueMessage(teamChatId, msg);
    } else {
      const shortComment = cleanSnippet(comment.body || "", 500) || "بدون متن";
      const msg = [
        `💬 کامنت جدید روی کد پول‌ریکوئست (${projectName})`,
        `📦 مخزن: ${repoName}`,
        `📌 پول‌ریکوئست: #${pr.number} ${cleanSnippet(pr.title || "", 180)}`,
        `📄 فایل: ${filePath}`,
        `👤 نویسنده کامنت: ${sender.login}`,
        `📝 متن کامنت:`,
        shortComment,
        `🔗 لینک کامنت: ${commentUrl}`
      ].join("\n");
      queueMessage(teamChatId, msg);
    }
  }

  // ----------------------------------------------------------------------------
  // EVENT 6: OVERALL PR REVIEW VERDICT
  // ----------------------------------------------------------------------------
  else if (eventType === "pull_request_review" && payload.action === "submitted") {
    const review = payload.review || {};
    const reviewBody = (review.body || "").trim();
    if (!reviewBody) return;

    const pr = payload.pull_request || {};
    const reviewState = (review.state || "").toLowerCase();
    const stateMap = {
      approved: "✅ تایید شد",
      changes_requested: "🛠️ درخواست اصلاح کد",
      commented: "💬 ثبت نظر بررسی"
    };
    const verdict = stateMap[reviewState] || review.state;
    const reviewUrl = review.html_url || pr.html_url;
    const senderLoginLower = String(sender.login || "").toLowerCase();
    const isGovernanceBot =
      isBotSender ||
      senderLoginLower === "world-of-metarang-governance-app[bot]" ||
      senderLoginLower === "github-actions[bot]";
    const hasArbitrationDigestMarker =
      reviewBody.includes("METARANG-ARBITRATION-VETO") ||
      reviewBody.includes("METARANG-ARBITRATION-DIGEST") ||
      reviewBody.includes("METARANG-ARBITRATION") ||
      reviewBody.includes("governance-arbitration-quorum");

    if (isGovernanceBot || hasArbitrationDigestMarker) {
      // Suppress duplicate VETO / automated governance broadcasts on pull_request_review.submitted.
      // Canonical VETO cards are emitted strictly by `check_run` (`governance-arbitration-quorum`)
      // and `BaleRouterRPC.notifyArbitrationVerdict` to eliminate dual 4/5 vs 0/5 alerts.
      return;
    } else {
      const shortReview = cleanSnippet(reviewBody, 500);
      const msg = [
        `🧐 نظر بررسی (Review) روی پول‌ریکوئست (${projectName})`,
        `📦 مخزن: ${repoName}`,
        `📌 پول‌ریکوئست: #${pr.number} ${cleanSnippet(pr.title || "", 180)}`,
        `🔖 وضعیت بررسی: ${verdict}`,
        `👤 بررسی‌کننده: ${sender.login}`,
        `📝 متن نظر:`,
        shortReview,
        `🔗 لینک بررسی: ${reviewUrl}`
      ].join("\n");
      queueMessage(teamChatId, msg);
    }
  }

  else if (
    eventType === "check_run" &&
    payload.action === "completed" &&
    String(payload.check_run?.name || "") === "governance-arbitration-quorum" &&
    String(payload.check_run?.conclusion || "").toLowerCase() === "failure"
  ) {
    const cr = payload.check_run || {};
    const linkedPr = Array.isArray(cr.pull_requests) && cr.pull_requests.length ? cr.pull_requests[0] : {};
    const prNumber = linkedPr.number || 0;
    const summaryText = String(cr.output?.summary || cr.output?.title || "");
    const parsedVeto = parseArbitrationVetoSummary(summaryText, cr.output?.title || "");
    if (
      isDependabotTh04LockfileQueueVeto({
        prAuthor: payload.sender?.login || "",
        prHeadRef: linkedPr?.head?.ref || cr.check_suite?.head_branch || "",
        prTitle: cr.output?.title || "",
        summaryText,
        vetoArbiters: parsedVeto.veto_arbiters,
      })
    ) {
      return;
    }

    const vetoRingKey = buildVetoRingKey(repoName, prNumber, cr.head_sha || cr.id || "latest");
    if (vetoRingKey) {
      const cachedHit = await ephemeralCacheGet(`ring:${vetoRingKey}`, env);
      if (cachedHit === "1") return;
      if (await isKeyInGlobalAlertRing(vetoRingKey, env)) {
        await ephemeralCachePut(`ring:${vetoRingKey}`, "1", 604800, env);
        return;
      }
      await ephemeralCachePut(`ring:${vetoRingKey}`, "1", 604800, env);
      await recordKeyInGlobalAlertRing(vetoRingKey, env);
    }

    const vetoCard = formatArbitrationVetoCard({
      repo_slug: repoName,
      project_title_fa: projectName,
      pr_number: prNumber,
      pr_title: cr.output?.title || `Check Run #${cr.id || ""}`,
      pr_author: payload.sender?.login || "contributor",
      pr_url: cr.html_url || repoUrl,
      verdict: "VETO",
      approved_count: parsedVeto.approved_count,
      veto_count: parsedVeto.veto_count,
      veto_arbiters: parsedVeto.veto_arbiters,
      reasons: [cleanSnippet(summaryText || "یک یا چند داور کنترل‌پلین رأی VETO ثبت کرده‌اند.", 550)],
      time_fa: timeFa,
    });
    queueMessage(teamChatId, vetoCard);
    queueMessage(CENTRAL_CHANNELS.MAIN_PRS, vetoCard);
  }

  // ----------------------------------------------------------------------------
  // EVENT 7: RELEASE (Semantic Release Compatible & Deduplicated)
  // ----------------------------------------------------------------------------
  else if (eventType === "release") {
    const action = payload.action;
    const rel = payload.release || {};
    if (rel.draft) return;

    // Prevent duplicate event when GitHub fires 'released' right after 'published'
    if (action === "released" && rel.published_at) return;

    const tagName = rel.tag_name || "v0.0.0";
    const relTitle = rel.name || tagName;
    const relUrl = rel.html_url || repoUrl;
    const branch = rel.target_commitish || "main";
    const translatedTitle =
      repoConfig.enable_translation !== false ? await translateTitle(relTitle, env) : "";

    // Team Channel on published or created
    if (["published", "created"].includes(action)) {
      const teamLines = [
        `🎉 انتشار نسخه جدید (${projectName})`,
        `📦 مخزن: ${repoName}`,
        `🏷 تگ نسخه: ${tagName}`,
        `📌 عنوان نسخه: ${cleanSnippet(relTitle, 200)}`
      ];
      if (translatedTitle && translatedTitle !== relTitle) {
        teamLines.push(`🌐 ترجمه: ${translatedTitle}`);
      }
      teamLines.push(
        `🕒 زمان: ${timeFa}`,
        `🔗 لینک انتشار: ${relUrl}`,
        ``,
        `📣 ${MENTION_RELEASE_MANAGER}`
      );
      queueMessage(teamChatId, teamLines.join("\n"));
    }

    // Central Releases Channel (6418993466) strictly on 'published'
    if (action === "published") {
      const statusBadge = rel.prerelease ? "🧪 نسخه پیش‌نمایش" : "🚀 نسخه رسمی و پایدار";
      const assets = (rel.assets || [])
        .map((a) => `▫️ ${a.name}: ${a.browser_download_url}`)
        .join("\n");
      const notesPreview = cleanSnippet(rel.body || "", 1500) || "تغییرات در یادداشت انتشار ثبت شده است.";
      const zipUrl = rel.zipball_url || `https://github.com/${repoFullName}/archive/refs/tags/${tagName}.zip`;

      const centralLines = [
        `🎉✨ انتشار نسخه جدید | ${projectName} ✨🎉`,
        `━━━━━━━━━━━━━━━━━━━━`,
        `📌 عنوان نسخه: ${cleanSnippet(relTitle, 220)}`
      ];
      if (translatedTitle && translatedTitle !== relTitle) {
        centralLines.push(`🌐 ترجمه: ${translatedTitle}`);
      }
      centralLines.push(
        `🏷 تگ نسخه: ${tagName}`,
        `🔖 وضعیت: ${statusBadge}`,
        `📦 مخزن: ${repoFullName}`,
        `🌿 شاخه هدف (Branch): ${branch}`,
        `👤 منتشرکننده: ${rel.author?.login || sender.login}`,
        `🕒 زمان انتشار: ${timeFa}`,
        `━━━━━━━━━━━━━━━━━━━━`,
        `📝 تغییرات و ویژگی‌های این نسخه (Changelog):`,
        ``,
        notesPreview
      );
      if (assets) {
        centralLines.push(``, `📎 فایل‌های ضمیمه (Release Assets):`, assets);
      }
      centralLines.push(
        `━━━━━━━━━━━━━━━━━━━━`,
        `📦 دانلود سورس‌کد (ZIP):`,
        zipUrl,
        ``,
        `🔗 مشاهده و بررسی کامل در گیت‌هاب:`,
        relUrl
      );

      queueMessage(CENTRAL_CHANNELS.RELEASES, centralLines.join("\n"));
    }
  }

  // ----------------------------------------------------------------------------
  // EVENT 8: STAR & FORK
  // ----------------------------------------------------------------------------
  else if (eventType === "star" && payload.action === "created") {
    const stars = repoObj.stargazers_count ?? 1;
    const userUrl = sender.html_url || `https://github.com/${sender.login}`;
    const msg = [
      `🌟✨ یک ستاره درخشان جدید! ✨🌟`,
      ``,
      `🎉 تبریک! کاربری به نام ${sender.login} به پروژه ما امتیاز داد و از آن حمایت کرد.`,
      ``,
      `📦 مخزن: ${repoName}`,
      `⭐ مجموع ستاره‌ها: ${stars}`,
      `🔗 پروفایل حامی: ${userUrl}`,
      ``,
      `💖 قدردان حمایت‌های جامعه متن‌باز هستیم! 🚀`
    ].join("\n");
    queueMessage(teamChatId, msg);
  } else if (eventType === "fork") {
    const forkee = payload.forkee || {};
    const forks = repoObj.forks_count ?? 1;
    const msg = [
      `🍴 انشعاب (Fork) جدید از پروژه (${projectName})`,
      ``,
      `👤 توسعه‌دهنده: ${sender.login}`,
      `📦 مخزن مبدأ: ${repoName}`,
      `🆕 مخزن فورک‌شده: ${forkee.full_name || "Fork"}`,
      `🔢 مجموع فورک‌ها: ${forks}`,
      `🔗 مشاهده مخزن فورک‌شده: ${forkee.html_url || repoUrl}`
    ].join("\n");
    queueMessage(teamChatId, msg);
  }

  // ----------------------------------------------------------------------------
  // EVENT 9: GITHUB SECURITY ALERTS (Code Scanning, Secret Scanning, Dependabot)
  // ----------------------------------------------------------------------------
  else if (["code_scanning_alert", "secret_scanning_alert", "dependabot_alert"].includes(eventType)) {
    const action = payload.action;
    if (!["created", "reopened", "resolved", "fixed"].includes(action)) return;

    const alert = payload.alert || {};
    const alertNum = alert.number || "-";
    const alertUrl = alert.html_url || `${repoUrl}/security`;
    const ruleDesc =
      alert.rule?.description ||
      alert.secret_type_display_name ||
      alert.security_advisory?.summary ||
      "Security Alert";
    const severity = (
      alert.rule?.security_severity_level ||
      alert.security_vulnerability?.severity ||
      "high"
    ).toUpperCase();

    const alertMsg = [
      `🚨🛡 هشدار امنیتی خودکار گیت‌هاب (${eventType}) | ${projectName} 🛡🚨`,
      `━━━━━━━━━━━━━━━━━━━━`,
      `📦 مخزن: ${repoFullName}`,
      `🔢 شماره هشدار: #${alertNum}`,
      `⚡ وضعیت: ${action.toUpperCase()} | 🔥 شدت: ${severity}`,
      `🛡️ شرح فنی: ${cleanSnippet(ruleDesc, 600)}`,
      `🕒 زمان: ${timeFa}`,
      `━━━━━━━━━━━━━━━━━━━━`,
      `🔗 لینک بررسی در تب Security:`,
      alertUrl
    ].join("\n");

    queueMessage(teamChatId, alertMsg);
    queueMessage(CENTRAL_CHANNELS.SECURITY_AND_GATE, alertMsg);
  }

  // ----------------------------------------------------------------------------
  // EVENT 10: WORKFLOW RUN FAILURE (With Smart Inspector Routing for ci-actions)
  // ----------------------------------------------------------------------------
  else if (
    eventType === "workflow_run" &&
    payload.action === "completed" &&
    payload.workflow_run?.conclusion === "failure"
  ) {
    const wf = payload.workflow_run || {};
    const STALE_WORKFLOW_RUN_MAX_AGE_MS = 30 * 60 * 1000;
    const runTimestampIso = wf.updated_at || wf.run_started_at || wf.created_at || "";
    const runTimestampMs = runTimestampIso ? Date.parse(runTimestampIso) : NaN;
    if (!Number.isNaN(runTimestampMs) && Date.now() - runTimestampMs > STALE_WORKFLOW_RUN_MAX_AGE_MS) {
      return;
    }

    const wfRingKey = buildWorkflowRunRingKey(
      repoName,
      wf.id || 0,
      wf.run_attempt || 1,
      wf.conclusion || "failure",
      {
        headBranch: wf.head_branch || "",
        headSha: wf.head_sha || "",
      }
    );
    if (wfRingKey) {
      const cachedHit = await ephemeralCacheGet(`ring:${wfRingKey}`, env);
      if (cachedHit === "1") return;
      if (await isKeyInGlobalAlertRing(wfRingKey, env)) {
        await ephemeralCachePut(`ring:${wfRingKey}`, "1", 604800, env);
        return;
      }
      await ephemeralCachePut(`ring:${wfRingKey}`, "1", 604800, env);
      await recordKeyInGlobalAlertRing(wfRingKey, env);
    }

    const wfName = wf.name || "CI/CD Workflow";
    const runUrl = wf.html_url || `${repoUrl}/actions`;
    const branch = wf.head_branch || "unknown";

    const failMsg = [
      `⚠️ شکست در اجرای ورکفلو (${projectName})`,
      `📦 مخزن: ${repoName}`,
      `⚙️ ورکفلو: ${wfName}`,
      `🌿 شاخه: ${branch}`,
      `👤 اجراکننده: ${sender.login}`,
      `🕒 زمان: ${timeFa}`,
      `🔗 مشاهده لاگ خطا: ${runUrl}`
    ].join("\n");

    queueMessage(teamChatId, failMsg);

    if (repoName === "ci-actions") {
      queueMessage(CENTRAL_CHANNELS.SECURITY_AND_GATE, failMsg);
    }
  }

  // ----------------------------------------------------------------------------
  // EVENT 11: OFFICIAL DISCUSSION -> AUTHORITATIVE RICH 3-BLOCK MEDIA BRIEF
  // Shares exact canonical dedup locks & rich formatter with BaleRouterRPC.notifyMediaPackage & POST /api/media-package
  // ----------------------------------------------------------------------------
  let handledDiscussionAuthoritatively = false;
  if (eventType === "discussion") {
    handledDiscussionAuthoritatively = true;
    const action = payload.action || "";
    const disc = payload.discussion || {};
    const bodyText = String(disc.body || "");
    const stampMatch = bodyText.match(/<!--\s*METARANG-MEDIA-BROADCAST-STAMP:\s*([A-Za-z0-9._-]+)\s*-->/);
    const broadcastStamp = stampMatch ? stampMatch[1] : "";
    const isOwnerStampedReplay =
      action === "edited" &&
      String(sender.login || "").toLowerCase() === "hosseinqadiri" &&
      Boolean(broadcastStamp);
    const inferredStage = resolveMediaLifecycleStage({
      title: disc.title || "",
      body: bodyText,
      category_slug: disc.category?.slug || "general",
    });
    const isCompletedStageUpgrade = action === "edited" && !broadcastStamp && inferredStage === "COMPLETED";

    if (action === "created" || isOwnerStampedReplay || isCompletedStageUpgrade) {
      const catSlug = disc.category?.slug || "general";
      if (!["active-media-status", "specialist-rankings"].includes(catSlug)) {
        const canMatch = bodyText.match(/<!--\s*METARANG-CANONICAL-DISC-ID:\s*([^\s>]+)\s*-->/);
        const rowTagMatch = bodyText.match(/<!--\s*METARANG-SHEET-ROW:\s*(\d+)\s*-->/);
        const targetRepoMatch = bodyText.match(/WORLD-OF-METARANG\/([a-z0-9.-]+)/i);

        await dispatchAuthoritativeMediaPackage(
          {
            discussion_number: disc.number || 0,
            discussion_url: disc.number
              ? `https://github.com/orgs/WORLD-OF-METARANG/discussions/${disc.number}`
              : (disc.html_url || `${repoUrl}/discussions`),
            category_slug: catSlug,
            category_name: disc.category?.name || catSlug,
            canonical_id: canMatch ? canMatch[1].trim() : "",
            sheet_row: rowTagMatch ? Number(rowTagMatch[1]) : 0,
            target_repo: targetRepoMatch ? targetRepoMatch[1] : repoName,
            title: disc.title || "دیسکاشن رسمی متارنگ",
            body: bodyText,
            specialist_github: disc.user?.login || sender.login || "metarang-media",
            broadcast_stamp: broadcastStamp,
            lifecycle_stage: inferredStage,
            chat_id_override: teamChatId,
          },
          env,
          { transport: "webhook", deliveryId, timeFa, allowStampedReplay: isOwnerStampedReplay }
        );
      }
    }
  }

  if (
    eventType === "issue_comment" &&
    payload.action === "created" &&
    repoName.toLowerCase() === "audit-engine" &&
    String(sender.login || "").toLowerCase() === "hosseinqadiri" &&
    String(payload.comment?.body || "").includes("<!-- METARANG-INFRA-AUDIT-SCORECARD -->")
  ) {
    const cleanCard = String(payload.comment.body).replace(/<!--[^>]+-->/g, "").trim();
    queueMessage("6129972728", cleanCard);
  }

  // ----------------------------------------------------------------------------
  // DEDUPLICATE TARGETS & DISPATCH THROUGH 3-BOT POOL
  // ----------------------------------------------------------------------------
  const seenKeys = new Set();
  const notifiedChatIds = new Set();
  for (const item of deliveries) {
    const dedupKey = `${item.chatId}::${item.text}`;
    if (seenKeys.has(dedupKey)) continue;
    seenKeys.add(dedupKey);
    notifiedChatIds.add(String(item.chatId));

    await sendWithThreeBotPool(item.chatId, item.text, env, {
      repoName,
      eventType,
      deliveryId
    });
  }

  // ----------------------------------------------------------------------------
  // FAN-OUT TO DYNAMICALLY SUBSCRIBED GROUPS (`/config` + Preset/Custom Fields)
  // Skipped for routine push/star/fork/comment events & authoritative discussion dispatches
  // ----------------------------------------------------------------------------
  if (!handledDiscussionAuthoritatively) {
    const dynamicEvent = buildDynamicEventFromGitHub({
      eventType,
      deliveryId,
      payload,
      repoName,
      repoFullName,
      repoUrl,
      projectName,
      timeFa,
    });
    if (dynamicEvent) {
      await dispatchToSubscribedGroups(dynamicEvent, env, sendWithThreeBotPool, {
        alreadyNotifiedChatIds: [...notifiedChatIds],
      });
    }
  }
}

function buildDynamicEventFromGitHub({
  eventType,
  deliveryId,
  payload,
  repoName,
  repoFullName,
  repoUrl,
  projectName,
  timeFa,
}) {
  const senderLogin = payload?.sender?.login || "unknown";
  if (eventType === "pull_request" && ["opened", "reopened", "closed"].includes(payload?.action)) {
    const pr = payload.pull_request || {};
    const isMerged = payload.action === "closed" && Boolean(pr.merged);
    const badge = isMerged
      ? "✅ پول‌ریکوئست مرج شد"
      : payload.action === "closed"
        ? "❌ پول‌ریکوئست بسته شد"
        : payload.action === "reopened"
          ? "♻️ پول‌ریکوئست بازگشایی شد"
          : "🔀 پول‌ریکوئست باز شد";
    const labels = (pr.labels || []).map((l) => l.name).filter(Boolean).join("، ");
    const reviewers = formatPrReviewersLine(pr);
    return {
      event_category: "prs",
      event_badge_fa: badge,
      repo: repoName,
      repo_full_name: repoFullName,
      project_title_fa: projectName,
      number: pr.number || null,
      title: cleanSnippet(pr.title || "", 250),
      title_fa_translation: "",
      author: pr.user?.login || senderLogin,
      timestamp: timeFa,
      repo_link: pr.html_url || repoUrl,
      labels,
      assignees_reviewers: reviewers,
      diff_stats: `+${pr.additions ?? 0} اضافه / -${pr.deletions ?? 0} حذف | ${pr.changed_files ?? 0} فایل (${pr.head?.ref || ""} ⬅️ ${pr.base?.ref || ""})`,
      xp_tier: "",
      description_excerpt: cleanSnippet(pr.body || "", 320),
      delivery_id: deliveryId,
    };
  }

  if (eventType === "issues" && ["opened", "reopened", "closed", "labeled"].includes(payload?.action)) {
    const issue = payload.issue || {};
    const labelNames = (issue.labels || []).map((l) => String(l.name || "").toLowerCase());
    const rawLabels = (issue.labels || []).map((l) => l.name).filter(Boolean).join("، ");
    const typeName = String(issue.type?.name || "").toLowerCase();
    const issueTitle = String(issue.title || "");
    const isSec =
      ["security", "vulnerability", "cve", "امنیت"].includes(typeName) ||
      labelNames.some((l) => l.includes("security") || l.includes("cve") || l.includes("vulnerability")) ||
      issueTitle.toLowerCase().includes("[security]");
    const isBug =
      typeName === "bug" ||
      labelNames.some((l) => l === "bug" || l.includes("kind:bug") || l.includes("type:bug") || l.includes("باگ")) ||
      /\[bug\]/i.test(issueTitle);

    if (payload.action === "labeled" && !isSec) return null;
    const category = isSec ? "security_arbitration" : isBug ? "bug_issues" : "all_issues";
    const badge = isSec
      ? "🚨 هشدار امنیتی"
      : isBug
        ? (payload.action === "closed" ? "✅ باگ برطرف شد" : "🐛 باگ جدید")
        : (payload.action === "closed" ? "✅ ایشو بسته شد" : "📋 ایشو جدید");
    const assignees = (issue.assignees || []).map((a) => a.login).filter(Boolean).join("، ");
    return {
      event_category: category,
      is_bug_issue: isBug,
      event_badge_fa: badge,
      repo: repoName,
      repo_full_name: repoFullName,
      project_title_fa: projectName,
      number: issue.number || null,
      title: cleanSnippet(issueTitle, 250),
      title_fa_translation: "",
      author: issue.user?.login || senderLogin,
      timestamp: timeFa,
      repo_link: issue.html_url || repoUrl,
      labels: rawLabels,
      assignees_reviewers: assignees,
      diff_stats: "",
      xp_tier: "",
      description_excerpt: cleanSnippet(issue.body || "", 320, { repoSlug: repoName }),
      delivery_id: deliveryId,
    };
  }

  if (
    eventType === "workflow_run" &&
    payload?.action === "completed" &&
    payload?.workflow_run?.conclusion === "failure"
  ) {
    const wf = payload.workflow_run || {};
    return {
      event_category: "ci_failures",
      event_badge_fa: "⚠️ شکست ورکفلو CI/CD",
      repo: repoName,
      repo_full_name: repoFullName,
      project_title_fa: projectName,
      number: wf.run_number || null,
      title: `${wf.name || "CI Workflow"} (${wf.head_branch || "main"})`,
      title_fa_translation: "",
      author: senderLogin,
      timestamp: timeFa,
      repo_link: wf.html_url || `${repoUrl}/actions`,
      labels: "ci:failure",
      assignees_reviewers: "",
      diff_stats: "",
      xp_tier: "",
      description_excerpt: "",
      delivery_id: deliveryId,
    };
  }

  if (["code_scanning_alert", "secret_scanning_alert", "dependabot_alert"].includes(eventType)) {
    const alert = payload.alert || {};
    const ruleDesc =
      alert.rule?.description ||
      alert.secret_type_display_name ||
      alert.security_advisory?.summary ||
      "Security Alert";
    return {
      event_category: "security_arbitration",
      event_badge_fa: `🚨 هشدار امنیتی (${eventType})`,
      repo: repoName,
      repo_full_name: repoFullName,
      project_title_fa: projectName,
      number: alert.number || null,
      title: cleanSnippet(ruleDesc, 220),
      title_fa_translation: "",
      author: senderLogin,
      timestamp: timeFa,
      repo_link: alert.html_url || `${repoUrl}/security`,
      labels: String(alert.rule?.security_severity_level || alert.security_vulnerability?.severity || "high").toUpperCase(),
      assignees_reviewers: "",
      diff_stats: "",
      xp_tier: "",
      description_excerpt: cleanSnippet(ruleDesc, 300),
      delivery_id: deliveryId,
    };
  }

  if (
    eventType === "check_run" &&
    payload?.action === "completed" &&
    String(payload?.check_run?.name || "") === "governance-arbitration-quorum" &&
    String(payload?.check_run?.conclusion || "").toLowerCase() === "failure"
  ) {
    const cr = payload.check_run || {};
    const linkedPr = Array.isArray(cr.pull_requests) && cr.pull_requests.length ? cr.pull_requests[0] : {};
    return {
      event_category: "security_arbitration",
      event_badge_fa: "⛔ وتوی شورای داوری حاکمیتی (VETO)",
      repo: repoName,
      repo_full_name: repoFullName,
      project_title_fa: projectName,
      number: linkedPr.number || null,
      title: cleanSnippet(cr.output?.title || "governance-arbitration-quorum VETO", 220),
      title_fa_translation: "",
      author: senderLogin,
      timestamp: timeFa,
      repo_link: cr.html_url || repoUrl,
      labels: "arbitration:veto",
      assignees_reviewers: extractVetoArbitersFromBody(cr.output?.summary || "").join("، "),
      diff_stats: "",
      xp_tier: "",
      description_excerpt: cleanSnippet(cr.output?.summary || "", 320),
      delivery_id: deliveryId,
    };
  }

  if (eventType === "discussion" && ["created", "edited"].includes(payload?.action)) {
    const disc = payload.discussion || {};
    const catSlug = disc.category?.slug || "general";
    if (["active-media-status", "specialist-rankings"].includes(catSlug)) return null;
    const discNum = disc.number || "";
    const orgDiscUrl = discNum
      ? `https://github.com/orgs/WORLD-OF-METARANG/discussions/${discNum}`
      : (disc.html_url || `${repoUrl}/discussions`);
    return {
      event_category: "media_packages",
      event_badge_fa: "📣 بسته خبری و رسانه",
      repo: repoName,
      repo_full_name: repoFullName,
      project_title_fa: projectName,
      number: discNum || null,
      title: cleanSnippet(disc.title || "بسته خبری متارنگ", 240),
      title_fa_translation: "",
      author: disc.user?.login || senderLogin,
      timestamp: timeFa,
      repo_link: orgDiscUrl,
      labels: catSlug,
      assignees_reviewers: "",
      diff_stats: "",
      xp_tier: "",
      description_excerpt: cleanSnippet(disc.body || "", 320),
      delivery_id: deliveryId,
    };
  }

  return null;
}

/**
 * ==============================================================================
 * 3-BOT LOAD DISTRIBUTION POOL + EXPONENTIAL BACKOFF + DEAD-LETTER ALERT
 * ==============================================================================
 */
async function sendWithThreeBotPool(chatId, rawText, env, meta = {}, forcedBotIndex = null) {
  if (await shouldSuppressDuplicateBaleMessage(chatId, rawText, env, meta && meta.eventType)) {
    return { ok: true, deduplicated: true };
  }
  const tokens = [
    env.BALE_BOT_TOKEN_1,
    env.BALE_BOT_TOKEN_2,
    env.BALE_BOT_TOKEN_3
  ];

  // Safe truncation guard (< 4096 chars) without parse_mode: "Markdown"
  const text =
    rawText.length > SAFE_TRUNCATE_LEN
      ? rawText.slice(0, SAFE_TRUNCATE_LEN) + "\n...(ادامه در گیت‌هاب)"
      : rawText;

  const now = Date.now();
  const routerState = getIsolateRouterState(env);
  let startIndex = 0;

  if (forcedBotIndex !== null) {
    startIndex = forcedBotIndex;
  } else {
    // Pure in-memory isolate round-robin rotation per chat (0 KV reads, 0 KV writes)
    const chatKey = String(chatId);
    const prevIdx = routerState.botRotationByChat.has(chatKey)
      ? routerState.botRotationByChat.get(chatKey)
      : -1;
    const isIsolateBurst = now - lastDispatchTs < BURST_WINDOW_MS || activeInFlightCount > 0;
    lastDispatchTs = now;
    const step = isIsolateBurst ? 1 + (activeInFlightCount % 2) : 1;
    startIndex = (prevIdx + step) % 3;
    routerState.botRotationByChat.set(chatKey, startIndex);
    if (routerState.botRotationByChat.size > 500) {
      const oldestKey = routerState.botRotationByChat.keys().next().value;
      if (oldestKey !== undefined) routerState.botRotationByChat.delete(oldestKey);
    }
  }

  const attemptOrder =
    forcedBotIndex !== null
      ? [forcedBotIndex]
      : [startIndex, (startIndex + 1) % 3, (startIndex + 2) % 3];

  const errors = [];
  activeInFlightCount++;

  try {
    for (let attempt = 0; attempt < attemptOrder.length; attempt++) {
      const botIdx = attemptOrder[attempt];
      const token = tokens[botIdx];
      if (!token) {
        errors.push(`Bot ${botIdx + 1}: Token not configured`);
        continue;
      }

      if (forcedBotIndex === null) {
        const cdUntil = routerState.botCooldownUntil.get(botIdx) || 0;
        if (cdUntil > Date.now() && attempt < attemptOrder.length - 1) {
          errors.push(`Bot ${botIdx + 1}: In isolate cooldown`);
          continue;
        }
      }

      try {
        // Plain-text payload (no parse_mode) prevents 400 Bad Request on underscores/brackets
        const res = await fetch(`${BALE_API_BASE}${token}/sendMessage`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            chat_id: chatId,
            text
          })
        });

        if (res.ok) {
          await recordVerifiedBaleReceipt(env, {
            delivered_ok: true,
            status_code: res.status,
            chat_id: String(chatId),
            repo_name: (meta && meta.repoName) || "",
            event_type: (meta && meta.eventType) || "",
            delivery_id: (meta && meta.deliveryId) || `ok-${Date.now()}`,
            disc_number: (meta && meta.discNumber) || null,
            delivered_at: new Date().toISOString(),
          });
          return { ok: true, bot: botIdx + 1 };
        }

        const errBody = await res.text();
        errors.push(`Bot ${botIdx + 1} -> HTTP ${res.status}: ${errBody.slice(0, 180)}`);

        if (res.status === 429) {
          routerState.botCooldownUntil.set(botIdx, Date.now() + BOT_COOLDOWN_MS);
        }

        await sleep(250 * Math.pow(2, attempt));
      } catch (netErr) {
        errors.push(`Bot ${botIdx + 1} -> Network Error: ${netErr.message}`);
        await sleep(250 * Math.pow(2, attempt));
      }
    }
  } finally {
    activeInFlightCount = Math.max(0, activeInFlightCount - 1);
  }

  await recordVerifiedBaleReceipt(env, {
    delivered_ok: false,
    status_code: 502,
    chat_id: String(chatId),
    repo_name: (meta && meta.repoName) || "",
    event_type: (meta && meta.eventType) || "",
    delivery_id: (meta && meta.deliveryId) || `fail-${Date.now()}`,
    disc_number: (meta && meta.discNumber) || null,
    errors: errors.slice(0, 3),
    delivered_at: new Date().toISOString(),
  });

  // All 3 bots failed -> Send Dead-Letter Diagnostic Card
  const deadLetterChatId = env.DEAD_LETTER_CHAT_ID || "4812582801";
  if (String(chatId) !== String(deadLetterChatId)) {
    const diagText = [
      `🆘 هشدار سلامت روتر (DEAD-LETTER ALERT)`,
      `━━━━━━━━━━━━━━━━━━━━`,
      `📦 مخزن: ${meta.repoName || "unknown"}`,
      `⚡ رویداد: ${meta.eventType || "unknown"}`,
      `🎯 شناسه گروه مقصد: ${chatId}`,
      `🆔 Delivery ID: ${meta.deliveryId || "-"}`,
      `❌ جزئیات خطای ربات‌ها:`,
      errors.map((e) => `▫️ ${e}`).join("\n")
    ].join("\n");

    const fallbackToken = tokens.find(Boolean);
    if (fallbackToken) {
      await fetch(`${BALE_API_BASE}${fallbackToken}/sendMessage`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chat_id: deadLetterChatId,
          text: diagText.slice(0, SAFE_TRUNCATE_LEN)
        })
      }).catch(() => {});
    }
  }

  return { ok: false, errors };
}

/**
 * ==============================================================================
 * 2-STAGE PRE-MASKING + POST-NORMALIZATION TRANSLATION ENGINE
 * ==============================================================================
 */
async function getGlossary(env) {
  const routerState = getIsolateRouterState(env);
  const now = Date.now();
  if (routerState.glossaryCache && routerState.glossaryCache.value && routerState.glossaryCache.exp > now) {
    return routerState.glossaryCache.value;
  }
  let resolved = DEFAULT_GLOSSARY;
  if (env.TRANSLATION_GLOSSARY) {
    try {
      const parsed = JSON.parse(env.TRANSLATION_GLOSSARY);
      resolved = {
        exact_replacements: { ...DEFAULT_GLOSSARY.exact_replacements, ...(parsed.exact_replacements || {}) },
        post_translation_fixes: { ...DEFAULT_GLOSSARY.post_translation_fixes, ...(parsed.post_translation_fixes || {}) }
      };
    } catch {}
  } else if (KV_SEED_FALLBACK["config:translation_glossary"]) {
    const parsed = KV_SEED_FALLBACK["config:translation_glossary"];
    resolved = {
      exact_replacements: { ...DEFAULT_GLOSSARY.exact_replacements, ...(parsed.exact_replacements || {}) },
      post_translation_fixes: { ...DEFAULT_GLOSSARY.post_translation_fixes, ...(parsed.post_translation_fixes || {}) }
    };
  } else if (env.REPO_REGISTRY_KV) {
    try {
      const safeKv = createSafeKV(env);
      const raw = await safeKv.get("config:translation_glossary");
      if (raw) {
        const parsed = JSON.parse(raw);
        resolved = {
          exact_replacements: { ...DEFAULT_GLOSSARY.exact_replacements, ...(parsed.exact_replacements || {}) },
          post_translation_fixes: { ...DEFAULT_GLOSSARY.post_translation_fixes, ...(parsed.post_translation_fixes || {}) }
        };
      }
    } catch {}
  }
  routerState.glossaryCache = { value: resolved, exp: now + REPO_CONFIG_CACHE_TTL_MS };
  return resolved;
}

async function translateTitle(title, env) {
  const clean = (title || "").trim();
  // Quota Guard: skip if too short, already Persian, or ASCII identifier-only
  if (shouldSkipTitleTranslation(clean)) {
    return "";
  }
  const cached = getCachedTranslation(clean);
  if (cached) {
    return cached;
  }

  const glossary = await getGlossary(env);
  const placeholders = [];
  let maskedText = clean;

  const maskToken = (replacementValue) => {
    const token = `__GLOSS_${placeholders.length}__`;
    placeholders.push({ token, value: replacementValue });
    return token;
  };

  // 1. Pre-mask inline code (`...`), URLs, and @mentions untouched
  maskedText = maskedText.replace(/`[^`]+`|https?:\/\/[^\s)]+|@[a-zA-Z0-9-]+/g, (m) => maskToken(m));

  // 2. Pre-mask exact glossary terms (longest keys first to avoid partial collisions)
  const sortedKeys = Object.keys(glossary.exact_replacements).sort((a, b) => b.length - a.length);
  for (const key of sortedKeys) {
    const escapedKey = key.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const regex = new RegExp(`\\b${escapedKey}\\b`, "gi");
    maskedText = maskedText.replace(regex, () => maskToken(glossary.exact_replacements[key]));
  }

  const systemPrompt =
    "You are a technical software engineering translator for the MetaRang ecosystem. Translate the following GitHub title from English to fluent, natural Persian. Preserve all placeholders (__GLOSS_X__), code identifiers, version tags, and technical acronyms untouched. Return ONLY the translated Persian text with proper Persian half-space (نیم‌فاصله) and no quotes or explanations.";

  let rawTranslated = "";

  // Primary & Secondary Gemini Chain: gemini-2.5-flash -> gemini-2.5-flash-lite
  if (env.GEMINI_API_KEY) {
    for (const modelName of GEMINI_TRANSLATION_MODELS) {
      if (rawTranslated) break;
      try {
        const resp = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent?key=${env.GEMINI_API_KEY}`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              contents: [{ parts: [{ text: `${systemPrompt}\n\nTitle: ${maskedText}` }] }],
              generationConfig: { temperature: 0.1, maxOutputTokens: 150 }
            })
          }
        );
        if (resp.ok) {
          const data = await resp.json();
          rawTranslated = data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || "";
        } else {
          console.warn(JSON.stringify({ component: "translate_title", model: modelName, status: resp.status }));
        }
      } catch (err) {
        console.warn(JSON.stringify({ component: "translate_title", model: modelName, error: err?.message || String(err) }));
      }
    }
  }

  // Fallback: Cloudflare Workers AI (@cf/meta/m2m100-1.2b)
  if (!rawTranslated && env.AI) {
    try {
      const aiRes = await env.AI.run("@cf/meta/m2m100-1.2b", {
        text: maskedText,
        source_lang: "english",
        target_lang: "persian"
      });
      rawTranslated = (aiRes?.translated_text || "").trim();
    } catch (err) {
      console.warn(JSON.stringify({ component: "translate_title_cf_ai", error: err?.message || String(err) }));
    }
  }

  if (!rawTranslated) return "";

  // 3. Unmask placeholders back to exact Persian glossary terms
  let finalOut = rawTranslated;
  for (const item of placeholders) {
    finalOut = finalOut.split(item.token).join(item.value);
  }

  // 4. Apply post-translation fixes (e.g., prevent "متاکریتیک" -> "متارنگ")
  for (const [badWord, goodWord] of Object.entries(glossary.post_translation_fixes)) {
    const fixRegex = new RegExp(badWord.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "gi");
    finalOut = finalOut.replace(fixRegex, goodWord);
  }

  const trimmed = finalOut.trim();
  if (trimmed) {
    setCachedTranslation(clean, trimmed);
  }
  return trimmed;
}

/**
 * ==============================================================================
 * KILL-SWITCH & AFFECTED MODULE HELPERS (`ci-actions`)
 * ==============================================================================
 */
async function handleKillSwitchBanner(env, timeFa, pusherName, compareUrl, queueMessage) {
  try {
    const rawUrl = `https://raw.githubusercontent.com/${ALLOWED_ORG}/ci-actions/main/configs/gate-status.json?ts=${Date.now()}`;
    const res = await fetch(rawUrl);
    if (!res.ok) return;
    const statusJson = await res.json();
    const enabled =
      statusJson.gate_enabled !== false &&
      statusJson.zero_override !== false &&
      statusJson.allow_bypass !== true;
    const reason = statusJson.reason || "بدون توضیح";

    const banner = enabled
      ? [
          `🟢 وضعیت دروازه امنیتی: فعال شد (Security Gate ACTIVE)`,
          `━━━━━━━━━━━━━━━━━━━━`,
          `🛡️ تمام گیت‌های امنیتی سازمان در ci-actions مجدداً فعال شدند.`,
          `👤 تغییردهنده: ${pusherName}`,
          `🕒 زمان: ${timeFa}`,
          `🔗 مشاهده تغییر: ${compareUrl}`
        ].join("\n")
      : [
          `🚨🚨 هشدار اضطراری: کلید توقف دروازه امنیتی فعال شد (EMERGENCY KILL-SWITCH) 🚨🚨`,
          `━━━━━━━━━━━━━━━━━━━━`,
          `⚠️ دروازه امنیتی در ci-actions/configs/gate-status.json موقتاً غیرفعال (Bypass) شد!`,
          `📝 علت: ${reason}`,
          `👤 توسط: ${pusherName}`,
          `🕒 زمان: ${timeFa}`,
          `🔗 مشاهده کامیت: ${compareUrl}`
        ].join("\n");

    queueMessage(CENTRAL_CHANNELS.SECURITY_AND_GATE, banner);
  } catch (e) {
    console.error("Kill-switch fetch error:", e);
  }
}

function detectAffectedModules(commits) {
  const modules = new Set();
  for (const c of commits) {
    const files = [...(c.added || []), ...(c.modified || []), ...(c.removed || [])];
    for (const f of files) {
      if (f.startsWith(".github/workflows/")) modules.add("Workflows");
      else if (f.startsWith("actions/agent-redteam")) modules.add("AI Red Team");
      else if (f.startsWith("actions/dast-nuclei")) modules.add("Nuclei DAST");
      else if (f.startsWith("actions/")) modules.add("Composite Actions");
      else if (f.startsWith("configs/")) modules.add("Security Configs");
      else if (f.startsWith("templates/")) modules.add("Templates");
      else if (f.startsWith("tests/")) modules.add("CI Unit Tests");
    }
  }
  return Array.from(modules);
}

/**
 * ==============================================================================
 * KV REPOSITORY REGISTRY & ADMIN SYNC ENDPOINT
 * ==============================================================================
 */
async function resolveRepoConfig(repoName, env) {
  const cleanName = String(repoName || "").replace(/^WORLD-OF-METARANG\//i, "").trim();
  const fallbackChatId = (env && env.FALLBACK_DEV_CHAT_ID) || "4812582801";
  const defaultCfg = {
    team_chat_id: fallbackChatId,
    project_title_fa: cleanName || "task-hub",
    project_title_en: cleanName || "task-hub",
    enable_translation: true
  };

  const lookupSeed = (name) => {
    const entry = KV_SEED_FALLBACK[`repo:${name}`];
    if (!entry) return null;
    if (entry.alias_of && KV_SEED_FALLBACK[`repo:${entry.alias_of}`]) {
      return { ...defaultCfg, ...KV_SEED_FALLBACK[`repo:${entry.alias_of}`] };
    }
    return { ...defaultCfg, ...entry };
  };

  const routerState = getIsolateRouterState(env);
  const now = Date.now();
  if (cleanName) {
    const cached = routerState.repoConfigCache.get(cleanName);
    if (cached && cached.exp > now) {
      return cached.value;
    }
  }

  // 1. Primary zero-KV path: bundled kv-seed.json (covers 100% of 40 active repos & aliases)
  const seeded = cleanName ? lookupSeed(cleanName) : null;
  if (seeded) {
    routerState.repoConfigCache.set(cleanName, { value: seeded, exp: now + REPO_CONFIG_CACHE_TTL_MS });
    return seeded;
  }

  // 2. Fallback KV lookup (cached in isolate memory for 30 minutes) for dynamically added repos
  if (env && env.REPO_REGISTRY_KV && cleanName) {
    try {
      const safeKv = createSafeKV(env);
      const raw = await safeKv.get(`repo:${cleanName}`);
      if (raw) {
        const parsed = JSON.parse(raw);
        let resolvedCfg = { ...defaultCfg, ...parsed };
        if (parsed.alias_of) {
          const seedAlias = lookupSeed(parsed.alias_of);
          if (seedAlias) {
            resolvedCfg = seedAlias;
          } else {
            const targetRaw = await safeKv.get(`repo:${parsed.alias_of}`);
            if (targetRaw) resolvedCfg = { ...defaultCfg, ...JSON.parse(targetRaw) };
          }
        }
        routerState.repoConfigCache.set(cleanName, { value: resolvedCfg, exp: now + REPO_CONFIG_CACHE_TTL_MS });
        return resolvedCfg;
      }
    } catch {
      // Fall through to deterministic defaults below
    }
  }

  if (cleanName.toLowerCase() === "audit-engine") {
    const auditCfg = {
      ...defaultCfg,
      repo: "audit-engine",
      domain: "infra_audit",
      team_chat_id: INFRA_AUDIT_GROUP_ID,
      project_title_fa: "موتور بازرسی زیرساخت و پایش ۴۰ مخزن متارنگ",
      project_title_en: "MetaRang 40-Repo Infrastructure Audit Engine"
    };
    routerState.repoConfigCache.set(cleanName, { value: auditCfg, exp: now + REPO_CONFIG_CACHE_TTL_MS });
    return auditCfg;
  }

  return defaultCfg;
}

function canonicalizeKvValue(rawVal) {
  const str = typeof rawVal === "string" ? rawVal : JSON.stringify(rawVal);
  try {
    const parsed = JSON.parse(str);
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      const sorted = {};
      for (const k of Object.keys(parsed).sort()) {
        sorted[k] = parsed[k];
      }
      return JSON.stringify(sorted);
    }
    return JSON.stringify(parsed);
  } catch {
    return str.trim();
  }
}

async function handleAdminSync(request, env) {
  const adminAuth = await isAuthorizedAdminRequest(request, env);
  if (!adminAuth.ok) {
    return jsonResponse({ error: adminAuth.error }, adminAuth.status);
  }
  if (!env.REPO_REGISTRY_KV) {
    return jsonResponse({ error: "REPO_REGISTRY_KV binding is missing" }, 500);
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ error: "Invalid JSON body" }, 400);
  }

  const entries = Array.isArray(body)
    ? body
    : Object.entries(body).map(([key, value]) => ({ key, value }));

  const routerState = getIsolateRouterState(env);
  const safeKv = createSafeKV(env);
  let syncedCount = 0;
  let skippedCount = 0;

  for (const item of entries) {
    if (!item.key || !item.value) continue;
    const kvKey =
      item.key.startsWith("repo:") || item.key.startsWith("config:")
        ? item.key
        : `repo:${item.key}`;
    const kvVal = typeof item.value === "string" ? item.value : JSON.stringify(item.value);
    const nextCanon = canonicalizeKvValue(kvVal);

    const existingRaw = await safeKv.get(kvKey);

    if (existingRaw !== null && canonicalizeKvValue(existingRaw) === nextCanon) {
      skippedCount++;
      continue;
    }

    await safeKv.put(kvKey, kvVal);
    syncedCount++;

    if (kvKey.startsWith("repo:")) {
      routerState.repoConfigCache.delete(kvKey.slice(5));
    } else if (kvKey === "config:translation_glossary") {
      routerState.glossaryCache = { value: null, exp: 0 };
    }
  }

  return jsonResponse({
    ok: true,
    synced_keys: syncedCount,
    skipped_unchanged_keys: skippedCount,
    total_entries: syncedCount + skippedCount,
    safe_kv: safeKv.getStatus(),
  }, 200);
}

/**
 * ==============================================================================
 * DIAGNOSTIC TEST ENDPOINT: GET /?test=1&chat_id=<id>&bot=<1|2|3>
 * ==============================================================================
 */
async function handleTestRequest(url, env) {
  const chatId = url.searchParams.get("chat_id");
  const botParam = url.searchParams.get("bot");
  const repoParam = url.searchParams.get("repo") || "ci-actions";

  const repoCfg = await resolveRepoConfig(repoParam, env);
  const sampleTranslation = await translateTitle(
    "fix(security): prevent Auth Bypass and IDOR in MetaRang MCP Server",
    env
  );

  const status = {
    ok: true,
    version: "2.4.0",
    org: ALLOWED_ORG,
    kv_connected: Boolean(env.REPO_REGISTRY_KV),
    safe_kv: createSafeKV(env).getStatus(),
    ai_binding_connected: Boolean(env.AI),
    gemini_configured: Boolean(env.GEMINI_API_KEY),
    bots_configured: [
      Boolean(env.BALE_BOT_TOKEN_1),
      Boolean(env.BALE_BOT_TOKEN_2),
      Boolean(env.BALE_BOT_TOKEN_3)
    ],
    sample_kv_lookup: { repo: repoParam, config: repoCfg },
    sample_glossary_translation: sampleTranslation
  };

  if (chatId) {
    const botIdx = botParam ? Math.min(Math.max(parseInt(botParam, 10) - 1, 0), 2) : null;
    const testMsg = [
      `🧪 تست سلامت روتر متمرکز WORLD-OF-METARANG (v2.3.0)`,
      `━━━━━━━━━━━━━━━━━━━━`,
      `🤖 ربات آزمایشی: ${botIdx !== null ? `ربات شماره ${botIdx + 1}` : "انتخاب هوشمند از استخر ۳ رباته"}`,
      `🎯 شناسه گروه: ${chatId}`,
      `🌐 تست واژه‌نامه ترجمه: ${sampleTranslation || "(غیرفعال)"}`,
      `🕒 زمان تهران: ${formatJalaliDateTime(new Date())}`
    ].join("\n");

    status.delivery_test = await sendWithThreeBotPool(
      chatId,
      testMsg,
      env,
      { repoName: repoParam, eventType: "diagnostic_test", deliveryId: "manual-test" },
      botIdx
    );
  }

  return jsonResponse(status, 200);
}

/**
 * ==============================================================================
 * RICH 11-FIELD XP AWARD NOTIFICATION ENGINE (`MR-XP-BALE-NOTIFY-01`)
 * ==============================================================================
 */
const SCIENCE_BRANCH_LABELS = {
  "ui-ux-design-systems": {
    fa: "معماری رابط کاربری، تجربه کاربری و دیزاین سیستم",
    en: "UI/UX Architecture & Spatial Design Systems"
  },
  "frontend-engineering": {
    fa: "مهندسی فرانت‌اند مدرن، وب‌اپلیکیشن و رندرینگ وب",
    en: "Modern Frontend Engineering & Web Rendering"
  },
  "frontend-web3-engineering": {
    fa: "مهندسی فرانت‌اند و Web3 مرورگر",
    en: "Frontend & Browser Web3"
  },
  "backend-distributed": {
    fa: "سیستم‌های توزیع‌شده، میکروسرویس و مهندسی بک‌اند",
    en: "Distributed Systems, Microservices & Backend Engineering"
  },
  "3d-spatial-unity": {
    fa: "موتور بازی‌سازی یونیتی ۶، دنیای سه‌بعدی و GIS",
    en: "3D Spatial Worlds, Unity 6 & Geospatial Systems"
  },
  "blockchain-cryptography": {
    fa: "بلاک‌چین، قراردادهای هوشمند، توکنومیکس و حاکمیت دائو",
    en: "Blockchain, Smart Contracts, Tokenomics & DAO Governance"
  },
  "ai-agents-mcp": {
    fa: "هوش مصنوعی، پروتکل MCP و عامل‌های نیمه‌هوشمند",
    en: "Artificial Intelligence, MCP & Autonomous Agents"
  },
  "ai-codebase-intelligence": {
    fa: "هوش مصنوعی و گراف دانش کدبیس",
    en: "AI & Codebase Intelligence"
  },
  "devops-cybersecurity": {
    fa: "امنیت سایبری، گیت خودکار CI/CD و زیرساخت ابری",
    en: "Cybersecurity, Automated CI/CD Gates & Cloud Infrastructure"
  },
  "devsecops-automation": {
    fa: "اتوماسیون DevSecOps، پایش زیرساخت و CI/CD",
    en: "DevSecOps Automation & Infrastructure Audit"
  },
  "governance-task-ledger": {
    fa: "حاکمیت تسک‌ها، دفترکل XP و رزومه بین‌المللی",
    en: "Task Governance, XP Ledger & International Resumes"
  },
  "notification-routing": {
    fa: "مسیریابی پیام‌رسان سازمانی و یکپارچه‌سازی اعلان‌ها",
    en: "Enterprise Notification Routing & Bale Integration"
  },
  "systems-governance": {
    fa: "معماری سیستم و حاکمیت دائو",
    en: "Systems Architecture & DAO"
  },
  "architecture-topology": {
    fa: "معماری کلان، توپولوژی و قراردادهای میان‌مخزنی",
    en: "Enterprise Architecture, Topology & Shared Contracts"
  },
  "shared-client-runtime-sdk": {
    fa: "کیت توسعه کلاینت، Web3 و لایه قرارداد مشترک (Shared SDK)",
    en: "Shared Client Runtime SDK & Web3 Contracts"
  },
  "contract-bridge-specs": {
    fa: "قراردادهای میان‌مخزنی، Protobuf و OpenAPI",
    en: "Cross-Repo Contracts, Protobuf & OpenAPI Specs"
  },
  "algorithmic-specifications": {
    fa: "الگوریتم‌های هسته، محاسبات توزیع‌شده و اقتصاد متارنگ",
    en: "Core Algorithms & Mathematical Specifications"
  },
  "executive-architecture-rfcs": {
    fa: "اسناد معماری کلان، منشور اجرایی و RFCهای سازمانی",
    en: "Executive Architecture Charters & RFC Specifications"
  },
  "automated-media-intelligence": {
    fa: "رسانه خودکار، دیسکاشن‌های دوزبانه و هوشمندی GEO/SEO",
    en: "Automated Media Intelligence & GEO/SEO Publishing"
  },
  "governance-org-profile": {
    fa: "پروفایل حاکمیتی سازمان و استانداردهای جهانی گیت‌هاب",
    en: "Organization Governance Profile & Global Standards"
  }
};

function resolveDeveloperTier(totalXp) {
  const xp = Math.max(0, Number(totalXp) || 0);
  if (xp >= 10000) {
    return {
      developer_level: "🏛️ Grand Architect / معمار ارشد",
      tier_slug: "L4_Grand_Architect",
      prev_threshold: 10000,
      next_threshold: 10000,
      next_level_label: "بالاترین سطح سازمانی (Grand Architect)",
      xp_to_next_level: 0,
      progress_ratio: 1
    };
  }
  if (xp >= 4000) {
    const ratio = (xp - 4000) / (10000 - 4000);
    return {
      developer_level: "⚡ Principal Engineer / مهندس راهبر",
      tier_slug: "L3_Principal",
      prev_threshold: 4000,
      next_threshold: 10000,
      next_level_label: "🏛️ Grand Architect / معمار ارشد",
      xp_to_next_level: Math.round((10000 - xp) * 10) / 10,
      progress_ratio: Math.min(1, Math.max(0, ratio))
    };
  }
  if (xp >= 1200) {
    const ratio = (xp - 1200) / (4000 - 1200);
    return {
      developer_level: "🛡️ Senior Builder / توسعه‌دهنده ارشد",
      tier_slug: "L2_Senior",
      prev_threshold: 1200,
      next_threshold: 4000,
      next_level_label: "⚡ Principal Engineer / مهندس راهبر",
      xp_to_next_level: Math.round((4000 - xp) * 10) / 10,
      progress_ratio: Math.min(1, Math.max(0, ratio))
    };
  }
  const ratio = xp / 1200;
  return {
    developer_level: "🚀 Open-Source Pioneer / پیشگام متن‌باز",
    tier_slug: "L1_Pioneer",
    prev_threshold: 0,
    next_threshold: 1200,
    next_level_label: "🛡️ Senior Builder / توسعه‌دهنده ارشد",
    xp_to_next_level: Math.round((1200 - xp) * 10) / 10,
    progress_ratio: Math.min(1, Math.max(0, ratio))
  };
}

function buildProgressBar(ratio, width = 10) {
  const clamped = Math.min(1, Math.max(0, Number(ratio) || 0));
  const filled = Math.round(clamped * width);
  return `${"▓".repeat(filled)}${"░".repeat(Math.max(0, width - filled))}`;
}

function isValidCitizenId(citizenId) {
  const cid = String(citizenId || "").trim().toUpperCase();
  return /^HM-\d{4,10}$/.test(cid) && cid !== "HM-0000000";
}

function resolveResumeUrl(citizenId, providedUrl) {
  const cid = String(citizenId || "").trim().toUpperCase();
  if (isValidCitizenId(cid)) {
    if (providedUrl && /^https:\/\/github\.com\/WORLD-OF-METARANG\/task-hub\//i.test(String(providedUrl))) {
      return String(providedUrl).trim();
    }
    return `https://github.com/${ALLOWED_ORG}/task-hub/blob/main/contributors/profiles/${cid}.md`;
  }
  return `https://github.com/${ALLOWED_ORG}/task-hub#readme`;
}

function formatXpNumber(val) {
  const num = Math.round((Number(val) || 0) * 10) / 10;
  return Number.isInteger(num)
    ? num.toLocaleString("en-US")
    : num.toLocaleString("en-US", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
}

function validateAndNormalizeXpPayload(rawPayload, deliveryIdHeader = "") {
  if (!rawPayload || typeof rawPayload !== "object" || Array.isArray(rawPayload)) {
    return { ok: false, errors: ["Payload must be a JSON object"] };
  }

  const errors = [];
  const repoSlug = String(rawPayload.repo_slug || rawPayload.target_repo || "")
    .replace(/^WORLD-OF-METARANG\//i, "")
    .trim();
  if (!repoSlug) errors.push("repo_slug is required");

  const taskUid = String(rawPayload.task_uid || "").trim().toUpperCase();
  if (!taskUid) errors.push("task_uid is required");

  const activityTitle = cleanSnippet(String(rawPayload.activity_title || rawPayload.title || ""), 240);
  if (!activityTitle) errors.push("activity_title is required");

  const xpAwarded = Number(rawPayload.xp_awarded ?? rawPayload.final_score);
  if (!Number.isFinite(xpAwarded) || xpAwarded < 0) errors.push("xp_awarded must be a non-negative number");

  const totalXpRaw = rawPayload.total_xp;
  const totalXp = (totalXpRaw === undefined || totalXpRaw === null || String(totalXpRaw).trim() === "")
    ? Number.NaN
    : Number(totalXpRaw);
  if (!Number.isFinite(totalXp)) errors.push("total_xp must be a finite number");

  const deliveredRaw = Number(rawPayload.delivered_tasks_count);
  if (!Number.isInteger(deliveredRaw) || deliveredRaw < 0) {
    errors.push("delivered_tasks_count must be a non-negative integer");
  }

  const uniqueTasksRaw = rawPayload.unique_tasks_count;
  const uniqueTasksCount = (uniqueTasksRaw !== undefined && uniqueTasksRaw !== null && String(uniqueTasksRaw).trim() !== "" && Number.isInteger(Number(uniqueTasksRaw)) && Number(uniqueTasksRaw) >= 0)
    ? Number(uniqueTasksRaw)
    : null;
  const totalPrsRaw = rawPayload.total_prs_count;
  const totalPrsCount = (totalPrsRaw !== undefined && totalPrsRaw !== null && String(totalPrsRaw).trim() !== "" && Number.isInteger(Number(totalPrsRaw)) && Number(totalPrsRaw) >= 0)
    ? Number(totalPrsRaw)
    : null;
  const kpiType = cleanSnippet(String(rawPayload.kpi_type || ""), 64);
  const kpiScoreRaw = rawPayload.kpi_score_100;
  const kpiScore100 = (kpiScoreRaw !== undefined && kpiScoreRaw !== null && String(kpiScoreRaw).trim() !== "" && Number.isFinite(Number(kpiScoreRaw)))
    ? Math.round(Number(kpiScoreRaw) * 10) / 10
    : null;

  const githubLogin = String(rawPayload.github_login || rawPayload.github_handle || rawPayload.github || "")
    .replace(/^@/, "")
    .trim();
  const citizenIdRaw = String(rawPayload.citizen_id || "").trim().toUpperCase();
  const citizenId = citizenIdRaw || "HM-PENDING";
  if (!githubLogin && !isValidCitizenId(citizenId)) {
    errors.push("github_login or valid citizen_id is required");
  }

  if (errors.length > 0) {
    return { ok: false, errors };
  }

  const tier = resolveDeveloperTier(totalXp);
  const scienceBranch = String(rawPayload.science_branch || "devops-cybersecurity").trim();
  const branchMeta = SCIENCE_BRANCH_LABELS[scienceBranch] || { fa: scienceBranch, en: scienceBranch };
  const baseScore = Number.isFinite(Number(rawPayload.base_score)) ? Number(rawPayload.base_score) : xpAwarded;
  const qExec = Number.isFinite(Number(rawPayload.q_exec)) ? Number(rawPayload.q_exec) : 1.0;
  const gammaMultiplier = Number.isFinite(Number(rawPayload.gamma_multiplier)) ? Number(rawPayload.gamma_multiplier) : 1.0;
  const branchXp = Number.isFinite(Number(rawPayload.branch_xp)) ? Number(rawPayload.branch_xp) : xpAwarded;

  const prOrIssueUrl = String(rawPayload.pr_or_issue_url || rawPayload.activity_url || rawPayload.pr_url || "").trim()
    || `https://github.com/${ALLOWED_ORG}/${repoSlug}`;
  const resumeUrl = resolveResumeUrl(citizenId, rawPayload.resume_url);

  const prNumMatch = prOrIssueUrl.match(/\/(pull|issues)\/(\d+)/i);
  const fallbackEventPart = prNumMatch
    ? `${prNumMatch[1].toLowerCase() === "pull" ? "pr" : "issue"}-${prNumMatch[2]}`
    : (isValidCitizenId(citizenId) ? citizenId.toLowerCase() : "event");
  const deliveryId = String(
    rawPayload.delivery_id ||
    deliveryIdHeader ||
    `${repoSlug}:${fallbackEventPart}:${taskUid}`
  ).trim();

  const leaderboardRank = Number.isInteger(Number(rawPayload.leaderboard_rank)) && Number(rawPayload.leaderboard_rank) > 0
    ? Number(rawPayload.leaderboard_rank)
    : 1;
  const totalContributors = Number.isInteger(Number(rawPayload.total_contributors)) && Number(rawPayload.total_contributors) >= leaderboardRank
    ? Number(rawPayload.total_contributors)
    : leaderboardRank;

  const progressRatio = Number.isFinite(Number(rawPayload.progress_ratio))
    ? Math.min(1, Math.max(0, Number(rawPayload.progress_ratio)))
    : tier.progress_ratio;
  const xpToNextLevel = Number.isFinite(Number(rawPayload.xp_to_next_level))
    ? Math.max(0, Number(rawPayload.xp_to_next_level))
    : tier.xp_to_next_level;

  return {
    ok: true,
    data: {
      schema_version: String(rawPayload.schema_version || "1.1.0"),
      delivery_id: deliveryId,
      event_source: String(rawPayload.event_source || "pull_request.closed"),
      repo_slug: repoSlug,
      task_uid: taskUid,
      activity_title: activityTitle,
      xp_awarded: Math.round(xpAwarded * 10) / 10,
      base_score: Math.round(baseScore * 10) / 10,
      q_exec: Math.round(qExec * 100) / 100,
      gamma_multiplier: Math.round(gammaMultiplier * 100) / 100,
      review_quality_note: cleanSnippet(String(rawPayload.review_quality_note || ""), 160),
      github_login: githubLogin || "contributor",
      citizen_id: citizenId,
      total_xp: Math.round(totalXp * 10) / 10,
      developer_level: String(rawPayload.developer_level || tier.developer_level),
      tier_slug: String(rawPayload.tier_slug || tier.tier_slug),
      leaderboard_rank: leaderboardRank,
      total_contributors: totalContributors,
      next_level_label: String(rawPayload.next_level_label || tier.next_level_label),
      xp_to_next_level: Math.round(xpToNextLevel * 10) / 10,
      progress_ratio: progressRatio,
      delivered_tasks_count: deliveredRaw,
      unique_tasks_count: uniqueTasksCount,
      total_prs_count: totalPrsCount,
      kpi_type: kpiType,
      kpi_score_100: kpiScore100,
      science_branch: scienceBranch,
      science_branch_fa: String(rawPayload.science_branch_fa || branchMeta.fa),
      science_branch_en: String(rawPayload.science_branch_en || branchMeta.en),
      branch_xp: Math.round(branchXp * 10) / 10,
      resume_url: resumeUrl,
      pr_or_issue_url: prOrIssueUrl
    }
  };
}

function formatXpAwardCard(payload, repoConfig = {}, nowDate = new Date()) {
  const projectTitleFa = repoConfig.project_title_fa || payload.repo_slug;
  const timeFa = formatJalaliDateTime(nowDate);
  const progressBar = buildProgressBar(payload.progress_ratio, 10);
  const progressPct = Math.round(payload.progress_ratio * 100);
  const nextTierProgressText = payload.xp_to_next_level > 0
    ? `${formatXpNumber(payload.xp_to_next_level)} XP باقی‌مانده تا ${payload.next_level_label}`
    : `تکمیل‌شده — ${payload.next_level_label}`;
  const formulaBreakdown = `پایه ${formatXpNumber(payload.base_score)} × Q_exec: ${payload.q_exec} × γ: ${payload.gamma_multiplier}`;
  const formulaLine = payload.review_quality_note
    ? `🧮 فرمول و تفکیک ضرایب: ${formulaBreakdown} | ${payload.review_quality_note}`
    : `🧮 فرمول و تفکیک ضرایب: ${formulaBreakdown}`;

  const lines = [
    `🏆 واریز امتیاز تخصصی و ارتقای رزومه بین‌المللی متارنگ (${projectTitleFa})`,
    `━━━━━━━━━━━━━━━━━━━━`,
    `📌 عنوان فعالیت تکمیل‌شده: ${payload.activity_title}`,
    `🆔 شناسه تسک و مخزن: ${payload.task_uid} | ${ALLOWED_ORG}/${payload.repo_slug}`,
    `⚡ امتیاز دریافت‌شده: +${formatXpNumber(payload.xp_awarded)} XP`,
    formulaLine,
    `👤 متخصص و شناسه شهروندی: @${payload.github_login} (Citizen-ID: ${payload.citizen_id})`,
    `💎 کل امتیاز تجمیعی توسعه‌دهنده: ${formatXpNumber(payload.total_xp)} XP`,
    `🎖 سطح، نشان تخصصی و رتبه سازمانی: ${payload.developer_level} | رتبه #${payload.leaderboard_rank} از ${payload.total_contributors}`,
    `📈 پیشرفت تا سطح بعدی: ${progressBar} (${progressPct}٪ — ${nextTierProgressText})`,
    `📦 کل تسک‌های تحویل‌شده فرد: ${payload.delivered_tasks_count} تسک`,
  ];

  if (payload.unique_tasks_count !== null && payload.unique_tasks_count !== undefined && payload.total_prs_count !== null && payload.total_prs_count !== undefined) {
    lines.push(`✅ ${payload.unique_tasks_count} تسک یکتا (${payload.total_prs_count} پول‌ریکوئست)`);
  }
  if (payload.kpi_type && payload.kpi_score_100 !== null && payload.kpi_score_100 !== undefined) {
    lines.push(`📊 شاخص کیفیت: ${payload.kpi_type}: ${payload.kpi_score_100}/100`);
  }

  lines.push(
    `🔬 شاخه علمی و امتیاز تخصصی شاخه: ${payload.science_branch_fa} (${payload.science_branch_en}) — ${formatXpNumber(payload.branch_xp)} XP`,
    `━━━━━━━━━━━━━━━━━━━━`,
    `📘 لینک مستقیم رزومه ثبت‌شده توسعه‌دهنده: ${payload.resume_url}`,
    `🔗 لینک مستقیم PR/ایشو: ${payload.pr_or_issue_url}`,
    `🕒 زمان ثبت: ${timeFa}`
  );

  return lines.join("\n");
}

async function deliverXpAwardNotification(rawPayload, env, options = {}) {
  const validated = validateAndNormalizeXpPayload(rawPayload, options.deliveryIdHeader || "");
  if (!validated.ok) {
    return {
      ok: false,
      status: 400,
      error: "INVALID_XP_AWARD_PAYLOAD",
      details: validated.errors
    };
  }

  const data = validated.data;
  const repoConfig = await resolveRepoConfig(data.repo_slug, env);
  const targetChatId = String(repoConfig.team_chat_id || (env && env.FALLBACK_DEV_CHAT_ID) || "4812582801").trim();
  const idempotencyKey = `xp_award_sent:${data.delivery_id}`;

  // 1. Synchronous isolate-level + KV-backed 7-day idempotency guard
  const lockMap = getXpIdempotencyLockMap(env);
  const nowMs = Date.now();
  for (const [k, exp] of lockMap.entries()) {
    if (exp <= nowMs) lockMap.delete(k);
  }
  if (lockMap.has(idempotencyKey)) {
    return {
      ok: true,
      status: 200,
      deduplicated: true,
      delivery_id: data.delivery_id,
      repo_slug: data.repo_slug,
      chat_id: targetChatId
    };
  }

  const safeKv = createSafeKV(env);
  if (env && env.REPO_REGISTRY_KV) {
    const existing = await safeKv.get(idempotencyKey);
    if (existing) {
      lockMap.set(idempotencyKey, nowMs + XP_AWARD_IDEMPOTENCY_TTL_SEC * 1000);
      return {
        ok: true,
        status: 200,
        deduplicated: true,
        delivery_id: data.delivery_id,
        repo_slug: data.repo_slug,
        chat_id: targetChatId
      };
    }
  }

  // Reserve in-memory lock before awaiting external Bale API calls to block same-ms races
  lockMap.set(idempotencyKey, nowMs + XP_AWARD_IDEMPOTENCY_TTL_SEC * 1000);

  const cardText = formatXpAwardCard(data, repoConfig);
  const primaryRes = await sendWithThreeBotPool(targetChatId, cardText, env, {
    repoName: data.repo_slug,
    eventType: "xp_award",
    deliveryId: data.delivery_id
  });

  if (!primaryRes || !primaryRes.ok) {
    lockMap.delete(idempotencyKey);
    return {
      ok: false,
      status: 502,
      error: "BALE_DELIVERY_FAILED",
      delivery_id: data.delivery_id,
      repo_slug: data.repo_slug,
      chat_id: targetChatId,
      details: primaryRes?.errors || []
    };
  }

  // Optional secondary executive/honors channel broadcast
  let honorsChatId = null;
  let honorsDelivered = false;
  const configuredHonors = String((env && env.BALE_XP_HONORS_CHAT_ID) || "").trim();
  if (configuredHonors && configuredHonors !== targetChatId) {
    honorsChatId = configuredHonors;
    const honorsRes = await sendWithThreeBotPool(configuredHonors, cardText, env, {
      repoName: data.repo_slug,
      eventType: "xp_award_honors",
      deliveryId: `${data.delivery_id}:honors`
    });
    honorsDelivered = Boolean(honorsRes && honorsRes.ok);
  }

  if (env && env.REPO_REGISTRY_KV) {
    await safeKv.put(
      idempotencyKey,
      JSON.stringify({
        delivery_id: data.delivery_id,
        repo_slug: data.repo_slug,
        task_uid: data.task_uid,
        citizen_id: data.citizen_id,
        chat_id: targetChatId,
        honors_chat_id: honorsChatId,
        sent_at: new Date().toISOString()
      }),
      { expirationTtl: XP_AWARD_IDEMPOTENCY_TTL_SEC }
    );
  }

  // Dynamic group subscription fan-out (`xp_resumes`)
  const xpDynamicEvent = {
    event_category: "xp_resumes",
    event_badge_fa: "🏆 تخصیص امتیاز XP و بروزرسانی رزومه",
    repo: data.repo_slug,
    repo_full_name: `${ALLOWED_ORG}/${data.repo_slug}`,
    project_title_fa: repoConfig.project_title_fa || data.repo_slug,
    number: null,
    title: `${data.task_uid} — ${data.activity_title || "تحویل تأییدشده"}`,
    title_fa_translation: "",
    author: `${data.github_login} (${data.citizen_id || "Unclaimed"})`,
    timestamp: formatJalaliDateTime(new Date()),
    repo_link: data.resume_url || data.pr_url || `https://github.com/${ALLOWED_ORG}/${data.repo_slug}`,
    labels: data.science_branch || "",
    assignees_reviewers: data.github_login,
    diff_stats: "",
    xp_tier: `+${data.xp_awarded} XP | کل: ${data.total_xp} XP`,
    description_excerpt: "",
    delivery_id: data.delivery_id,
  };
  await dispatchToSubscribedGroups(xpDynamicEvent, env, sendWithThreeBotPool, {
    alreadyNotifiedChatIds: [targetChatId, ...(honorsChatId ? [honorsChatId] : [])],
  });

  return {
    ok: true,
    status: 200,
    deduplicated: false,
    delivery_id: data.delivery_id,
    repo_slug: data.repo_slug,
    chat_id: targetChatId,
    honors_chat_id: honorsChatId,
    honors_delivered: honorsDelivered,
    bot: primaryRes.bot || null
  };
}

async function handleXpAwardWebhook(request, env) {
  const hmacSecret = String(
    (env && (env.XP_AWARD_HMAC_SECRET || env.XP_NOTIFY_HMAC_SECRET || env.GITHUB_WEBHOOK_SECRET)) || ""
  ).trim();
  if (!hmacSecret) {
    return jsonResponse({ ok: false, error: "XP_AWARD_HMAC_SECRET_NOT_CONFIGURED" }, 503);
  }

  const signatureHeader = request.headers.get("X-MetaRang-Signature-256") || "";
  if (!signatureHeader) {
    return jsonResponse({ ok: false, error: "MISSING_SIGNATURE" }, 401);
  }

  const rawBody = await request.text();
  const timestampHeader = (request.headers.get("X-MetaRang-Timestamp") || "").trim();
  let signingInput = rawBody;

  if (timestampHeader) {
    const tsSec = Number(timestampHeader);
    const nowSec = Math.floor(Date.now() / 1000);
    if (!Number.isFinite(tsSec) || Math.abs(nowSec - tsSec) > XP_AWARD_TIMESTAMP_SKEW_SEC) {
      return jsonResponse({ ok: false, error: "INVALID_OR_EXPIRED_TIMESTAMP" }, 401);
    }
    signingInput = `${timestampHeader}.${rawBody}`;
  }

  const valid = await verifyGitHubSignature(signingInput, signatureHeader, hmacSecret);
  if (!valid) {
    return jsonResponse({ ok: false, error: "INVALID_HMAC_SIGNATURE" }, 401);
  }

  let payload;
  try {
    payload = JSON.parse(rawBody);
  } catch {
    return jsonResponse({ ok: false, error: "INVALID_JSON_PAYLOAD" }, 400);
  }

  const deliveryIdHeader = (request.headers.get("X-MetaRang-Delivery-Id") || "").trim();
  const result = await deliverXpAwardNotification(payload, env, { deliveryIdHeader, transport: "http" });
  return jsonResponse(result, result.status || (result.ok ? 200 : 500));
}

/**
 * ==============================================================================
 * PER-SPECIALIST HISTORICAL DOSSIER BALE CARD (`MR-RESUME-PILOT-01`)
 * ==============================================================================
 */
const HIST_SUMMARY_IDEMPOTENCY_TTL_SEC = 30 * 24 * 60 * 60; // 30 days

function formatSignedXpNumber(val) {
  const num = Math.round((Number(val) || 0) * 10) / 10;
  if (num > 0) return `+${formatXpNumber(num)}`;
  if (num < 0) return `-${formatXpNumber(Math.abs(num))}`;
  return "0";
}

function resolveHistoricalProfileUrl(citizenId, githubLogin, providedUrl) {
  const cid = String(citizenId || "").trim().toUpperCase();
  const cleanLogin = String(githubLogin || "unknown").replace(/^@/, "").trim();
  if (providedUrl && /^https:\/\/github\.com\/WORLD-OF-METARANG\/task-hub\//i.test(String(providedUrl))) {
    return String(providedUrl).trim();
  }
  if (isValidCitizenId(cid)) {
    return `https://github.com/${ALLOWED_ORG}/task-hub/blob/main/contributors/profiles/${cid}.md`;
  }
  return `https://github.com/${ALLOWED_ORG}/task-hub/blob/main/contributors/profiles/unclaimed/${cleanLogin}.md`;
}

function validateAndNormalizeHistoricalSpecialistPayload(rawPayload) {
  if (!rawPayload || typeof rawPayload !== "object" || Array.isArray(rawPayload)) {
    return { ok: false, errors: ["Payload must be a JSON object"] };
  }
  const errors = [];
  const repoSlug = String(rawPayload.repo_slug || rawPayload.target_repo || "")
    .replace(/^WORLD-OF-METARANG\//i, "")
    .trim();
  if (!repoSlug) errors.push("repo_slug is required");

  const githubLogin = String(rawPayload.github_login || rawPayload.github || "")
    .replace(/^@/, "")
    .trim();
  if (!githubLogin) errors.push("github_login is required");

  const mergedPrCount = Number(rawPayload.merged_pr_count ?? 0);
  const directPushCount = Number(rawPayload.direct_push_count ?? 0);
  if (!Number.isInteger(mergedPrCount) || mergedPrCount < 0) {
    errors.push("merged_pr_count must be a non-negative integer");
  }
  if (!Number.isInteger(directPushCount) || directPushCount < 0) {
    errors.push("direct_push_count must be a non-negative integer");
  }

  const mergedPrXp = Number(rawPayload.merged_pr_xp ?? 0);
  const directPushRawXp = Number(rawPayload.direct_push_raw_xp ?? 0);
  const directPushXp = Number(rawPayload.direct_push_xp ?? 0);
  if (!Number.isFinite(mergedPrXp) || mergedPrXp < 0) errors.push("merged_pr_xp must be non-negative");
  if (!Number.isFinite(directPushRawXp) || directPushRawXp < 0) errors.push("direct_push_raw_xp must be non-negative");
  if (!Number.isFinite(directPushXp) || directPushXp < 0) errors.push("direct_push_xp must be non-negative");

  const incidentsCount = Number(rawPayload.incidents_count ?? 0);
  const previewMissCount = Number(rawPayload.preview_miss_count ?? 0);
  if (!Number.isInteger(incidentsCount) || incidentsCount < 0) {
    errors.push("incidents_count must be a non-negative integer");
  }
  if (!Number.isInteger(previewMissCount) || previewMissCount < 0) {
    errors.push("preview_miss_count must be a non-negative integer");
  }

  const cumulativeNetXp = Number(rawPayload.cumulative_net_xp);
  if (!Number.isFinite(cumulativeNetXp)) {
    errors.push("cumulative_net_xp must be a finite number (may be negative)");
  }

  if (errors.length > 0) {
    return { ok: false, errors };
  }

  const citizenIdRaw = String(rawPayload.citizen_id || "").trim().toUpperCase();
  const isClaimed = isValidCitizenId(citizenIdRaw);
  const citizenId = isClaimed ? citizenIdRaw : "PENDING_CITIZEN_ID";
  const isUnclaimed = !isClaimed;

  const historicalDeliveriesCount = Number.isInteger(Number(rawPayload.historical_deliveries_count))
    ? Number(rawPayload.historical_deliveries_count)
    : mergedPrCount + directPushCount;
  const historicalXp = Number.isFinite(Number(rawPayload.historical_xp))
    ? Math.round(Number(rawPayload.historical_xp) * 10) / 10
    : Math.round((mergedPrXp + directPushXp) * 10) / 10;

  const rawIncXp = Number(rawPayload.incidents_xp ?? 0);
  const incidentsXp = Math.round((rawIncXp > 0 ? -rawIncXp : rawIncXp) * 10) / 10;
  const rawPmXp = Number(rawPayload.preview_miss_xp ?? 0);
  const previewMissXp = Math.round((rawPmXp > 0 ? -rawPmXp : rawPmXp) * 10) / 10;
  const totalPenaltyXp = Number.isFinite(Number(rawPayload.total_penalty_xp))
    ? Math.round((Number(rawPayload.total_penalty_xp) > 0 ? -Number(rawPayload.total_penalty_xp) : Number(rawPayload.total_penalty_xp)) * 10) / 10
    : Math.round((incidentsXp + previewMissXp) * 10) / 10;

  const liveTaskHubXp = Math.round((Number(rawPayload.live_task_hub_xp) || 0) * 10) / 10;
  const assignedBugIssuesCount = Number.isInteger(Number(rawPayload.assigned_bug_issues_count)) && Number(rawPayload.assigned_bug_issues_count) >= 0
    ? Number(rawPayload.assigned_bug_issues_count)
    : incidentsCount;
  const forgivenessPct = Number.isFinite(Number(rawPayload.self_remediation_forgiveness_pct))
    ? Number(rawPayload.self_remediation_forgiveness_pct)
    : 75;

  const netRounded = Math.round(cumulativeNetXp * 10) / 10;
  const tier = netRounded < 0
    ? { developer_level: "⚠️ Remediation Required / نیازمند جبران", tier_slug: "Remediation_Required" }
    : resolveDeveloperTier(netRounded);
  const leaderboardRank = Number.isInteger(Number(rawPayload.leaderboard_rank)) && Number(rawPayload.leaderboard_rank) > 0
    ? Number(rawPayload.leaderboard_rank)
    : 1;
  const totalContributors = Number.isInteger(Number(rawPayload.total_contributors)) && Number(rawPayload.total_contributors) >= leaderboardRank
    ? Number(rawPayload.total_contributors)
    : leaderboardRank;

  const idempotencyKey = `hist_summary_sent:${repoSlug.toLowerCase()}:${githubLogin.toLowerCase()}`;

  return {
    ok: true,
    data: {
      schema_version: String(rawPayload.schema_version || "1.0.0"),
      idempotency_key: idempotencyKey,
      repo_slug: repoSlug,
      github_login: githubLogin,
      citizen_id: citizenId,
      is_unclaimed: isUnclaimed,
      historical_deliveries_count: historicalDeliveriesCount,
      merged_pr_count: mergedPrCount,
      merged_pr_xp: Math.round(mergedPrXp * 10) / 10,
      direct_push_count: directPushCount,
      direct_push_raw_xp: Math.round(directPushRawXp * 10) / 10,
      direct_push_xp: Math.round(directPushXp * 10) / 10,
      historical_xp: historicalXp,
      live_task_hub_xp: liveTaskHubXp,
      incidents_count: incidentsCount,
      incidents_xp: incidentsXp,
      preview_miss_count: previewMissCount,
      preview_miss_xp: previewMissXp,
      total_penalty_xp: totalPenaltyXp,
      assigned_bug_issues_count: assignedBugIssuesCount,
      self_remediation_forgiveness_pct: forgivenessPct,
      cumulative_net_xp: netRounded,
      developer_level: String(rawPayload.developer_level || tier.developer_level),
      tier_slug: String(rawPayload.tier_slug || tier.tier_slug),
      leaderboard_rank: leaderboardRank,
      total_contributors: totalContributors,
      resume_url: resolveHistoricalProfileUrl(citizenId, githubLogin, rawPayload.resume_url),
    },
  };
}

function formatHistoricalSpecialistCard(rawPayload, repoConfig = {}, nowDate = new Date()) {
  const normalized = rawPayload && rawPayload.idempotency_key
    ? rawPayload
    : validateAndNormalizeHistoricalSpecialistPayload(rawPayload).data || rawPayload;
  const projectTitleFa = repoConfig.project_title_fa || normalized.repo_title_fa || normalized.repo_slug;
  const timeFa = formatJalaliDateTime(nowDate);
  const cidDisplay = normalized.is_unclaimed
    ? "در انتظار ثبت شناسه شهروندی — پروفایل Unclaimed"
    : normalized.citizen_id;

  const lines = [
    `📋 کارنامه جامع تاریخی و پاسخگویی مهندسی متخصص | ${projectTitleFa}`,
    "━━━━━━━━━━━━━━━━━━━━",
    `🏛 مخزن پایلوت: ${ALLOWED_ORG}/${normalized.repo_slug}`,
    `👤 متخصص: @${normalized.github_login} | شناسه شهروندی: ${cidDisplay}`,
    `📦 تحویل‌های تاریخی تاییدشده (${normalized.historical_deliveries_count} مورد): +${formatXpNumber(normalized.historical_xp)} XP`,
    `  ▫️ پول‌ریکوئست‌های مرج‌شده (100%): ${normalized.merged_pr_count} مورد ← +${formatXpNumber(normalized.merged_pr_xp)} XP`,
    `  ▫️ پوش مستقیم روی main (50%): ${normalized.direct_push_count} مورد ← +${formatXpNumber(normalized.direct_push_xp)} XP (۵۰٪ از ${formatXpNumber(normalized.direct_push_raw_xp)} XP پایه)`,
    `⚖️ کارنامه پاسخگویی و خطاهای فنی (GOV-PROTO-2026-001): ${formatSignedXpNumber(normalized.total_penalty_xp)} XP`,
    `  ▫️ خطاهای مهندسی منتسب (Author Incidents): ${normalized.incidents_count} مورد (${formatSignedXpNumber(normalized.incidents_xp)} XP)`,
    `  ▫️ مسئولیت بازبینی/مرج (Preview Miss 33%): ${normalized.preview_miss_count} مورد (${formatSignedXpNumber(normalized.preview_miss_xp)} XP)`,
  ];

  if (normalized.incidents_count > 0 || normalized.assigned_bug_issues_count > 0) {
    lines.push(
      `  🛡️ بخشودگی خوداصلاحی (${normalized.self_remediation_forgiveness_pct}% Self-Remediated): با رفع ${normalized.assigned_bug_issues_count} باگ منتسب‌شده همراه با تست رگرسیون و عبور از ۴ گیت CI، ${normalized.self_remediation_forgiveness_pct}٪ از جریمه بخشوده شده و نشان Self-Remediated ثبت می‌شود.`
    );
  } else {
    lines.push("  ✅ بدون خطای منتسب باز در این مخزن (سازوکار 75% Self-Remediated فعال است).");
  }

  lines.push(
    `💎 تراز خالص کل XP در ${ALLOWED_ORG}: ${formatSignedXpNumber(normalized.cumulative_net_xp)} XP (زنده: +${formatXpNumber(normalized.live_task_hub_xp)} | تاریخی: +${formatXpNumber(normalized.historical_xp)} | جرائم فعال: ${formatSignedXpNumber(normalized.total_penalty_xp)})`,
    `🎖 سطح تخصصی و رتبه فعلی: ${normalized.developer_level} | رتبه #${normalized.leaderboard_rank} از ${normalized.total_contributors}`,
    "━━━━━━━━━━━━━━━━━━━━",
    `📘 لینک مستقیم رزومه گیت‌هاب: ${normalized.resume_url}`
  );

  if (normalized.is_unclaimed) {
    lines.push(
      "🪪 راهنمای اتصال خودکار رزومه: با مرج اولین PR شامل Citizen-ID: HM-XXXXXXX، پروفایل Unclaimed شما به‌صورت خودکار به رزومه رسمی متصل می‌شود."
    );
  }
  lines.push(`🕒 زمان ثبت: ${timeFa}`);
  return lines.join("\n");
}

async function deliverHistoricalSpecialistSummary(rawPayload, env, options = {}) {
  const validated = validateAndNormalizeHistoricalSpecialistPayload(rawPayload);
  if (!validated.ok) {
    return {
      ok: false,
      status: 400,
      error: "INVALID_HISTORICAL_SUMMARY_PAYLOAD",
      details: validated.errors,
    };
  }

  const data = validated.data;
  const repoConfig = await resolveRepoConfig(data.repo_slug, env);
  const targetChatId = String(repoConfig.team_chat_id || (env && env.FALLBACK_DEV_CHAT_ID) || "4812582801").trim();
  const idempotencyKey = data.idempotency_key;

  const lockMap = getXpIdempotencyLockMap(env);
  const nowMs = Date.now();
  for (const [k, exp] of lockMap.entries()) {
    if (exp <= nowMs) lockMap.delete(k);
  }
  if (lockMap.has(idempotencyKey)) {
    return {
      ok: true,
      status: 200,
      deduplicated: true,
      idempotency_key: idempotencyKey,
      repo_slug: data.repo_slug,
      github_login: data.github_login,
      chat_id: targetChatId,
    };
  }

  const safeKv = createSafeKV(env);
  if (env && env.REPO_REGISTRY_KV) {
    const existing = await safeKv.get(idempotencyKey);
    if (existing) {
      lockMap.set(idempotencyKey, nowMs + HIST_SUMMARY_IDEMPOTENCY_TTL_SEC * 1000);
      return {
        ok: true,
        status: 200,
        deduplicated: true,
        idempotency_key: idempotencyKey,
        repo_slug: data.repo_slug,
        github_login: data.github_login,
        chat_id: targetChatId,
      };
    }
  }

  lockMap.set(idempotencyKey, nowMs + HIST_SUMMARY_IDEMPOTENCY_TTL_SEC * 1000);

  const cardText = formatHistoricalSpecialistCard(data, repoConfig);
  const primaryRes = await sendWithThreeBotPool(targetChatId, cardText, env, {
    repoName: data.repo_slug,
    eventType: "historical_specialist_summary",
    deliveryId: idempotencyKey,
  });

  if (!primaryRes || !primaryRes.ok) {
    lockMap.delete(idempotencyKey);
    return {
      ok: false,
      status: 502,
      error: "BALE_DELIVERY_FAILED",
      idempotency_key: idempotencyKey,
      repo_slug: data.repo_slug,
      github_login: data.github_login,
      chat_id: targetChatId,
      details: primaryRes?.errors || [],
    };
  }

  // Strictly 1 KV idempotency write: hist_summary_sent:<repo_slug>:<github_login>
  if (env && env.REPO_REGISTRY_KV) {
    await safeKv.put(
      idempotencyKey,
      JSON.stringify({
        idempotency_key: idempotencyKey,
        repo_slug: data.repo_slug,
        github_login: data.github_login,
        citizen_id: data.citizen_id,
        chat_id: targetChatId,
        sent_at: new Date().toISOString(),
      }),
      { expirationTtl: HIST_SUMMARY_IDEMPOTENCY_TTL_SEC }
    );
  }

  return {
    ok: true,
    status: 200,
    deduplicated: false,
    idempotency_key: idempotencyKey,
    repo_slug: data.repo_slug,
    github_login: data.github_login,
    chat_id: targetChatId,
    bot: primaryRes.bot || null,
  };
}

async function handleHistoricalSpecialistSummaryWebhook(request, env) {
  const hmacSecret = String(
    (env && (env.XP_AWARD_HMAC_SECRET || env.XP_NOTIFY_HMAC_SECRET || env.GITHUB_WEBHOOK_SECRET)) || ""
  ).trim();
  if (!hmacSecret) {
    return jsonResponse({ ok: false, error: "XP_AWARD_HMAC_SECRET_NOT_CONFIGURED" }, 503);
  }

  const signatureHeader = request.headers.get("X-MetaRang-Signature-256") || "";
  if (!signatureHeader) {
    return jsonResponse({ ok: false, error: "MISSING_SIGNATURE" }, 401);
  }

  const rawBody = await request.text();
  const timestampHeader = (request.headers.get("X-MetaRang-Timestamp") || "").trim();
  let signingInput = rawBody;

  if (timestampHeader) {
    const tsSec = Number(timestampHeader);
    const nowSec = Math.floor(Date.now() / 1000);
    if (!Number.isFinite(tsSec) || Math.abs(nowSec - tsSec) > XP_AWARD_TIMESTAMP_SKEW_SEC) {
      return jsonResponse({ ok: false, error: "INVALID_OR_EXPIRED_TIMESTAMP" }, 401);
    }
    signingInput = `${timestampHeader}.${rawBody}`;
  }

  const valid = await verifyGitHubSignature(signingInput, signatureHeader, hmacSecret);
  if (!valid) {
    return jsonResponse({ ok: false, error: "INVALID_HMAC_SIGNATURE" }, 401);
  }

  let payload;
  try {
    payload = JSON.parse(rawBody);
  } catch {
    return jsonResponse({ ok: false, error: "INVALID_JSON_PAYLOAD" }, 400);
  }

  const result = await deliverHistoricalSpecialistSummary(payload, env, { transport: "http" });
  return jsonResponse(result, result.status || (result.ok ? 200 : 500));
}

/**
 * ==============================================================================
 * CRYPTO & TEXT SANITIZATION HELPERS
 * ==============================================================================
 */
async function computeHmacSha256Hex(payload, secret) {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(String(secret)),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const mac = await crypto.subtle.sign("HMAC", key, encoder.encode(String(payload)));
  return Array.from(new Uint8Array(mac))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

async function verifyGitHubSignature(payload, signatureHeader, secret) {
  if (!secret || !signatureHeader || !signatureHeader.startsWith("sha256=")) return false;
  const sigHex = signatureHeader.slice(7).toLowerCase();
  if (!/^[0-9a-f]{64}$/.test(sigHex)) return false;
  const expectedHex = await computeHmacSha256Hex(payload, secret);
  const enc = new TextEncoder();
  return constantTimeEqualBytes(enc.encode(sigHex), enc.encode(expectedHex));
}

function formatJalaliDateTime(date) {
  try {
    return new Intl.DateTimeFormat("fa-IR-u-ca-persian", {
      timeZone: "Asia/Tehran",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: false
    }).format(date);
  } catch {
    return date.toISOString();
  }
}

function formatCleanRepoEntityRefs(str, defaultKind = "PR") {
  if (!str) return "";
  const text = String(str);
  return text
    .replace(
      /(issue|issues|closes|fixes|resolves|refs|ایشو)\s+((?:[a-zA-Z0-9._-]+\/)?[a-zA-Z0-9._-]+)#(\d+)\b/gi,
      (_m, verb, repoRef, num) => `${verb} ${repoRef} (Issue-${num})`
    )
    .replace(
      /\b([a-zA-Z0-9][a-zA-Z0-9._-]*)#(\d+)\b/g,
      (_m, repoRef, num) => `${repoRef} (${defaultKind}-${num})`
    )
    .replace(
      /(تحویل مخزن\s+[a-zA-Z0-9._-]+)\s*\(#(\d+)\)/g,
      (_m, prefix, num) => `${prefix} (PR-${num})`
    );
}

function cleanSnippet(str, maxLen = 500, options = {}) {
  if (!str) return "";
  const repoSlug = options && typeof options === "object" ? String(options.repoSlug || "") : "";
  const enriched = enrichForensicLinksInText(String(str), repoSlug);
  const protectedUrls = [];
  const withPlaceholders = formatCleanRepoEntityRefs(enriched)
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/```[\s\S]*?```/g, "[کد]")
    .replace(/https?:\/\/[^\s)<>]+/g, (url) => {
      const token = `__METARANG_URL_${protectedUrls.length}__`;
      protectedUrls.push(url);
      return token;
    });
  let cleaned = withPlaceholders
    .replace(/[#*`>]/g, "")
    .replace(/__METARANG_URL_(\d+)__/g, (_m, idx) => protectedUrls[Number(idx)] || "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  if (cleaned.length > maxLen) {
    cleaned = cleaned.slice(0, maxLen) + "\n...(ادامه در لینک گیت‌هاب)";
  }
  return cleaned;
}

const MEDIA_HIGH_PRIORITY_CATS = new Set([
  "task-deliveries",
  "news",
  "features",
  "stability-bottlenecks",
  "service-announcements",
]);

const MEDIA_CATEGORY_LABELS_FA = Object.freeze({
  "task-deliveries": "تحویل تسک‌ها",
  "news": "اخبار و اطلاعیه‌ها",
  "features": "قابلیت‌های جدید",
  "algorithms": "الگوریتم‌ها و معماری",
  "articles": "مقالات تحلیلی",
  "executive-docs": "اسناد معماری کلان",
  "technologies": "فناوری‌ها و زیرساخت",
  "tutorials-guides": "آموزش‌ها و راهنماها",
  "stability-bottlenecks": "پایداری و گلوگاه‌ها",
  "service-announcements": "اطلاعیه‌های سرویس",
  "tasks": "فراخوان تسک‌های باز",
  "bugs": "گزارش و رفع خطاها",
});

const MEDIA_CHANNEL_GUIDES = Object.freeze({
  "task-deliveries": "LinkedIn (معرفی دستاورد متخصص) ، Medium / Substack ، پرتال خبری metarang.com ، دانشگاه متاورس و YouTube",
  "news": "Instagram (پست/استوری) ، YouTube ، LinkedIn ، پرتال خبری metarang.com و دانشگاه متاورس",
  "features": "YouTube (ویدیوی معرفی قابلیت) ، دانشگاه متاورس ، Instagram ، LinkedIn و پرتال خبری metarang.com",
  "algorithms": "دانشگاه متاورس (مقاله علمی) ، YouTube (تحلیل الگوریتم) ، Medium & Substack ، LinkedIn و پرتال متارنگ",
  "articles": "دانشگاه متاورس (مقاله مرجع) ، YouTube ، Medium & Substack ، LinkedIn و پرتال متارنگ",
  "executive-docs": "دانشگاه متاورس (سند معماری کلان) ، YouTube (ارائه مدیریتی) ، LinkedIn ، Medium & Substack و پرتال متارنگ",
  "technologies": "دانشگاه متاورس (معماری فناوری) ، YouTube (معرفی پشته فنی) ، LinkedIn و Medium",
  "tutorials-guides": "دانشگاه متاورس (درس‌نامه آموزشی) ، YouTube (ویدیوی آموزشی) ، Medium & Substack و LinkedIn",
  "stability-bottlenecks": "دانشگاه متاورس ، YouTube ، LinkedIn & Medium (گزارش مهندسی مقیاس‌پذیری) و پرتال متارنگ",
  "service-announcements": "LinkedIn ، پرتال رسمی metarang.com ، دانشگاه متاورس و YouTube",
  "tasks": "LinkedIn (فراخوان جذب مشارکت‌کننده متن‌باز) ، دانشگاه متاورس و پرتال متارنگ",
  "bugs": "گزارش شفافیت فنی در پرتال توسعه‌دهندگان و دانشگاه متاورس",
});

function formatTehranMediaTimestamp(date = new Date()) {
  const d = date instanceof Date ? date : new Date(date);
  const base = formatJalaliDateTime(Number.isNaN(d.getTime()) ? new Date() : d);
  return `${base} (IRST / UTC+03:30)`;
}

function ensureTehranTimestampLabel(ts) {
  const clean = String(ts || "").trim();
  if (!clean) return formatTehranMediaTimestamp(new Date());
  if (/IRST|UTC\+03:30|Asia\/Tehran/i.test(clean)) return clean;
  return `${clean} (IRST / UTC+03:30)`;
}

function truncateAtWordBoundary(str, maxLen = 140) {
  const clean = String(str || "").replace(/\s+/g, " ").trim();
  if (!clean || clean.length <= maxLen) return clean;
  const budget = Math.max(12, maxLen - 1);
  let cut = clean.slice(0, budget);
  const lastSpace = cut.lastIndexOf(" ");
  if (lastSpace >= Math.floor(budget * 0.4)) {
    cut = cut.slice(0, lastSpace);
  }
  cut = cut.replace(/[\s:,\-—،|(\[]+$/u, "").trim();
  return `${cut}…`;
}

function escapeRegExpLiteral(str) {
  return String(str || "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function stripDuplicateTaskUidEchoes(text, knownUids = []) {
  let out = String(text || "");
  if (!out) return "";
  const detected = new Set(
    (Array.isArray(knownUids) ? knownUids : [])
      .map((u) => String(u || "").trim())
      .filter((u) => /^(?:MR|EP|IDEA-RFC)-[A-Z0-9-]+$/i.test(u))
  );
  for (const m of out.matchAll(/\b((?:MR|EP|IDEA-RFC)-[A-Z0-9-]+)\b/gi)) {
    if (m[1]) detected.add(m[1]);
  }
  for (const uid of detected) {
    const escaped = escapeRegExpLiteral(uid);
    // Strip parenthetical echo `(<TASK-UID>)` whenever UID is already known or appears elsewhere
    const parenRe = new RegExp(`\\s*\\(\\s*${escaped}\\s*\\)`, "gi");
    const nonParenRe = new RegExp(`(?<!\\()\\b${escaped}\\b`, "i");
    if (nonParenRe.test(out.replace(parenRe, ""))) {
      out = out.replace(parenRe, "");
    }
  }
  return out.replace(/\s{2,}/g, " ").trim();
}

function resolveLocalizedMediaCategoryLabel(catSlug, catName) {
  const slug = String(catSlug || "news").trim().toLowerCase();
  if (MEDIA_CATEGORY_LABELS_FA[slug]) {
    return `${MEDIA_CATEGORY_LABELS_FA[slug]} (${slug})`;
  }
  const cleanName = String(catName || "").trim();
  if (cleanName && cleanName.toLowerCase() !== slug) {
    return `${cleanName} (${slug})`;
  }
  return slug;
}

function stripTitleStatusBadges(str) {
  return String(str || "")
    .replace(/\[(?:OPEN\s+TASK|COMPLETED|TASK\s+DELIVERY|تسک\s*باز|تکمیل‌?شده)\]/gi, "")
    .replace(/^\s*[:—\-|]+\s*/, "")
    .replace(/\s+/g, " ")
    .trim();
}

function formatMediaCardTitle(meta = {}, bodyText = "") {
  const canonicalId = String(meta.canonical_id || meta.canonicalId || "").trim();
  const lifecycleStage = resolveMediaLifecycleStage({ ...meta, body: bodyText });
  const localizedBadge = lifecycleStage === "COMPLETED" ? "[تکمیل‌شده]" : "[تسک باز]";
  const knownUids = [];
  for (const src of [canonicalId, meta.task_uid, meta.taskUid, meta.title, meta.title_en, meta.title_fa]) {
    const s = String(src || "");
    for (const m of s.matchAll(/\b((?:MR|EP|IDEA-RFC)-[A-Z0-9-]+)\b/gi)) {
      if (m[1]) knownUids.push(m[1]);
    }
  }

  let enRaw = String(meta.title_en || meta.titleEn || "").trim();
  let faRaw = String(meta.title_fa || meta.titleFa || "").trim();
  const combinedRaw = String(meta.title || "").trim();

  if (!enRaw && !faRaw && combinedRaw) {
    const pipeIdx = combinedRaw.indexOf(" | ");
    if (pipeIdx > 0) {
      enRaw = combinedRaw.slice(0, pipeIdx).trim();
      faRaw = combinedRaw.slice(pipeIdx + 3).trim();
    } else {
      enRaw = combinedRaw;
    }
  }

  // Recover full Persian heading from body (`## 🇮🇷 ...`) if GitHub's 256-char title truncated the FA half mid-token
  if (bodyText) {
    const faHeadingMatch = bodyText.match(/^##\s*🇮🇷\s*(.+)$/m);
    if (faHeadingMatch && faHeadingMatch[1]) {
      const bodyFa = faHeadingMatch[1].trim();
      const faLooksTruncated =
        !faRaw ||
        /\[[^\]]*$/.test(faRaw) ||
        (faRaw.length < 36 && bodyFa.length > faRaw.length);
      if (faLooksTruncated) {
        faRaw = bodyFa;
      }
    }
    const enHeadingMatch = bodyText.match(/^#\s*🌐\s*(.+)$/m);
    if (enHeadingMatch && enHeadingMatch[1] && !enRaw) {
      enRaw = enHeadingMatch[1].trim();
    }
  }

  const normalizeHalf = (raw, maxBudget) => {
    const cleaned = cleanSnippet(raw, 600);
    const deduped = stripDuplicateTaskUidEchoes(cleaned, knownUids);
    return truncateAtWordBoundary(deduped, maxBudget);
  };

  const canonicalCompareKey = (raw) =>
    stripTitleStatusBadges(stripDuplicateTaskUidEchoes(cleanSnippet(raw, 600), knownUids))
      .toLowerCase()
      .replace(/[^a-z0-9\u0600-\u06FF]+/g, " ")
      .trim();

  const enCoreKey = canonicalCompareKey(enRaw);
  const faCoreKey = canonicalCompareKey(faRaw);
  const faIsAbsentOrEcho = !faRaw || !faCoreKey || (Boolean(enCoreKey) && faCoreKey === enCoreKey);

  if (enRaw && !faIsAbsentOrEcho) {
    const enPart = normalizeHalf(enRaw, 125);
    const faPart = normalizeHalf(faRaw, 125);
    if (enPart && faPart) {
      return `${enPart} | ${faPart}`;
    }
    const singleFallback = normalizeHalf(stripTitleStatusBadges(enPart || faPart || canonicalId || "دیسکاشن رسمی متارنگ"), 205);
    return `${localizedBadge} ${singleFallback || canonicalId || "دیسکاشن رسمی متارنگ"}`.trim();
  }

  const singleSource = stripTitleStatusBadges(enRaw || faRaw || canonicalId || "دیسکاشن رسمی متارنگ");
  const single = normalizeHalf(singleSource || canonicalId || "دیسکاشن رسمی متارنگ", 205);
  return `${localizedBadge} ${single || canonicalId || "دیسکاشن رسمی متارنگ"}`.trim();
}

function extractPreferredPersianTaskTitle(meta = {}, bodyText = "", knownUids = []) {
  const candidates = [];
  if (meta.title_fa || meta.titleFa) candidates.push(String(meta.title_fa || meta.titleFa));
  if (meta.summary_fa_title || meta.summaryFaTitle) candidates.push(String(meta.summary_fa_title || meta.summaryFaTitle));
  const rawTitle = String(meta.title || "");
  if (rawTitle.includes(" | ")) {
    candidates.push(rawTitle.split(" | ").slice(1).join(" | "));
  }
  if (bodyText) {
    const faHeadingMatch = bodyText.match(/^##\s*🇮🇷\s*(.+)$/m);
    if (faHeadingMatch && faHeadingMatch[1]) {
      candidates.push(faHeadingMatch[1]);
    }
  }

  for (const cand of candidates) {
    let stripped = stripDuplicateTaskUidEchoes(cand, knownUids)
      .replace(/\[(?:تکمیل‌شده|COMPLETED|OPEN TASK|TASK DELIVERY)\]/gi, "")
      .replace(/\[(?:MR|EP|IDEA-RFC)-[A-Z0-9-]+\]/gi, "")
      .replace(/\b(?:MR|EP|IDEA-RFC)-[A-Z0-9-]+\s*[:—-]\s*/gi, "")
      .replace(/^\s*[:—\-|]+\s*/, "")
      .replace(/\s+/g, " ")
      .trim();
    if (/[\u0600-\u06FF]{3,}/.test(stripped)) {
      return stripped;
    }
  }
  return "";
}

function balancePersianGuillemets(str) {
  let out = String(str || "").trim();
  const opens = (out.match(/«/g) || []).length;
  const closes = (out.match(/»/g) || []).length;
  if (opens > closes) {
    const missing = opens - closes;
    out = out.replace(/…+$/u, "").replace(/[\s:,\-—،(]+$/u, "").trim();
    out = `${out}…${"»".repeat(missing)}`;
  }
  return out;
}

function formatMediaFaExcerpt(meta = {}, bodyText = "", maxLen = 360) {
  const knownUids = [];
  for (const src of [meta.canonical_id, meta.canonicalId, meta.task_uid, meta.taskUid, meta.title]) {
    for (const m of String(src || "").matchAll(/\b((?:MR|EP|IDEA-RFC)-[A-Z0-9-]+)\b/gi)) {
      if (m[1]) knownUids.push(m[1]);
    }
  }

  let rawExcerpt = "";
  if (meta.summary_fa_excerpt) {
    rawExcerpt = String(meta.summary_fa_excerpt);
  } else if (bodyText) {
    const faSecMatch = bodyText.match(/###\s*۱\.[^\n]*\n+([^\n#]+)/);
    if (faSecMatch && faSecMatch[1]) {
      rawExcerpt = faSecMatch[1];
    } else {
      const faBriefMatch = bodyText.match(/###\s*۶\.[^\n]*\n+([^\n#]+)/);
      if (faBriefMatch && faBriefMatch[1]) {
        rawExcerpt = faBriefMatch[1];
      }
    }
  }
  if (!rawExcerpt) return "";

  let cleaned = cleanSnippet(rawExcerpt.replace(/[*_`]/g, ""), 1200);
  cleaned = stripDuplicateTaskUidEchoes(cleaned, knownUids);

  // Prefer Persian task title/summary inside `«...»` when the quoted span is purely Latin/English
  const preferredFaTitle = extractPreferredPersianTaskTitle(meta, bodyText, knownUids);
  if (preferredFaTitle) {
    cleaned = cleaned.replace(/«([^»]+)»/g, (full, inner) => {
      if (!/[\u0600-\u06FF]/.test(inner)) {
        return `«${preferredFaTitle}»`;
      }
      return full;
    });
  }

  const truncated = truncateAtWordBoundary(cleaned, maxLen);
  return balancePersianGuillemets(truncated);
}

function resolveMediaLifecycleStage(payload = {}) {
  const explicit = String(payload.lifecycle_stage || payload.lifecycleStage || "").trim().toUpperCase();
  if (explicit === "COMPLETED" || explicit === "OPEN_TASK") {
    return explicit;
  }
  const canonicalId = String(payload.canonical_id || payload.canonicalId || "").trim().toUpperCase();
  const catSlug = String(payload.category_slug || payload.categorySlug || "").trim().toLowerCase();
  const eventKind = String(payload.event_kind || payload.eventKind || "").trim().toUpperCase();
  const badgePrefix = String(payload.badge_prefix || payload.badgePrefix || "").trim().toUpperCase();
  const title = String(payload.title || payload.title_en || payload.title_fa || "");
  const body = String(payload.body || "");
  const finalXp = Number(payload.final_xp || payload.finalXp || 0);

  if (
    eventKind === "TASK_DELIVERY" ||
    catSlug === "task-deliveries" ||
    canonicalId.startsWith("DELIVERY:") ||
    badgePrefix.includes("COMPLETED") ||
    badgePrefix.includes("DELIVERY") ||
    /\[(?:COMPLETED|TASK DELIVERY|تکمیل‌شده)\]/i.test(title) ||
    /\*\*\[COMPLETED\b|\*\*\[COMPLETED\s*\/\s*تکمیل‌شده\]\*\*/i.test(body) ||
    (Number.isFinite(finalXp) && finalXp > 0)
  ) {
    return "COMPLETED";
  }
  return "OPEN_TASK";
}

function buildRichMediaSyndicationCard(meta = {}, env = {}) {
  const discNum = Number(meta.discussion_number || meta.discussionNumber || 0) || "";
  const catSlug = String(meta.category_slug || meta.categorySlug || "news").trim();
  const catName = String(meta.category_name || meta.categoryName || "").trim();
  const catDisplay = resolveLocalizedMediaCategoryLabel(catSlug, catName);
  const targetRepoSlug = String(meta.target_repo || meta.targetRepo || "metarang-media")
    .replace(/^WORLD-OF-METARANG\//i, "")
    .trim();
  const canonicalId = String(meta.canonical_id || meta.canonicalId || `DISC-${discNum || "NEW"}`).trim();
  const sheetRow = Number(meta.sheet_row || meta.sheetRow || 0);
  const bodyText = String(meta.body || "");
  const discTitle = formatMediaCardTitle(meta, bodyText);
  const orgDiscUrl =
    meta.discussion_url ||
    (discNum
      ? `https://github.com/orgs/WORLD-OF-METARANG/discussions/${discNum}`
      : `https://github.com/${ALLOWED_ORG}/metarang-media/discussions`);
  const timeFa = ensureTehranTimestampLabel(meta.time_fa || formatTehranMediaTimestamp(new Date()));

  const centralSheetName = "WORLD-OF-METARANG — Task Hub V2 (Master Registry & Issues Queue)";
  const centralTabName = "Discussions_Queue";
  const rowCoordText =
    sheetRow > 1
      ? `سطر ${sheetRow} (کد رهگیری سلول A${sheetRow}: ${canonicalId})`
      : `کد رهگیری ستون A: ${canonicalId} (همگام‌سازی خودکار ۱۰ دقیقه‌ای)`;
  const readCellsText =
    sheetRow > 1
      ? `عنوان EN/FA در K${sheetRow} و L${sheetRow} | متن کامل انگلیسی در M${sheetRow} | متن کامل فارسی در N${sheetRow} | لینک مرجع کد در O${sheetRow}`
      : `ستون‌های K و L (عناوین) | ستون M (متن کامل انگلیسی) | ستون N (متن کامل فارسی) | ستون O (لینک مرجع کد)`;
  const writeCellsText =
    sheetRow > 1
      ? `لینکدین در P${sheetRow} | مدیوم/ساب‌استک در Q${sheetRow} | اینستاگرام در R${sheetRow} | پرتال سایت در S${sheetRow} | یوتیوب در T${sheetRow} | دانشگاه متاورس در U${sheetRow}`
      : `ستون P (لینکدین) | ستون Q (مدیوم/ساب‌استک) | ستون R (اینستاگرام) | ستون S (پرتال سایت) | ستون T (یوتیوب) | ستون U (دانشگاه متاورس)`;

  const priorityBadge = MEDIA_HIGH_PRIORITY_CATS.has(catSlug)
    ? "🔥 ویژه (اقدام اولویت‌دار رسانه)"
    : "📌 استاندارد (تقویم محتوایی)";
  const recommendedChannels =
    MEDIA_CHANNEL_GUIDES[catSlug] ||
    "LinkedIn ، Medium / Substack ، Instagram ، پرتال metarang.com ، YouTube ، دانشگاه متاورس";
  const safeCatTag = catSlug.replace(/[^a-zA-Z0-9]/g, "_");
  const safeRepoTag = targetRepoSlug.replace(/[^a-zA-Z0-9]/g, "_");
  const hashtags = `#MetaRang #WORLD_OF_METARANG #OpenSource #${safeCatTag} #${safeRepoTag}`;

  const citizenMatch = bodyText.match(/HM-\d{7}/);
  const citizenId = String(meta.citizen_id || meta.citizenId || (citizenMatch ? citizenMatch[0] : "")).trim();
  const xpMatch = bodyText.match(/\+?([0-9][0-9,.]*)\s*XP/i);
  const finalXpNum = Number(meta.final_xp || meta.finalXp || 0);
  const xpDisplay =
    Number.isFinite(finalXpNum) && finalXpNum > 0
      ? `${finalXpNum} XP`
      : xpMatch
        ? `${xpMatch[1]} XP`
        : "";
  const wordsMatch = bodyText.match(/Total Analytical Depth:\*\*\s*`?(\d+)`?\s*(?:pure prose )?words/i);
  const totalWords = Number(meta.total_prose_words || meta.totalProseWords || (wordsMatch ? wordsMatch[1] : 0));

  const slaStatusRaw = String(meta.sla_status || meta.slaStatus || "").toUpperCase();
  const slaOnTime = slaStatusRaw === "ON_TIME" || /ON[-_ ]TIME|بدون تأخیر/i.test(bodyText);
  const slaDelayed = slaStatusRaw === "DELAYED" || /DELAYED|با تأخیر/i.test(bodyText);
  const slaLabel =
    meta.sla_label_fa ||
    (slaOnTime
      ? "✅ بدون تأخیر (On-Time SLA)"
      : slaDelayed
        ? "⚠️ با تأخیر (Delayed)"
        : "📋 ثبت استاندارد در دفترکل");

  const faExcerpt = formatMediaFaExcerpt(meta, bodyText, 360);

  const briefLines = [
    `📣🎬 بسته خبری آماده بازنشر در رسانه‌ها | دیسکاشن #${discNum || "NEW"}`,
    `━━━━━━━━━━━━━━━━━━━━`,
    `📂 دسته‌بندی: ${catDisplay} | ⚡ اولویت: ${priorityBadge}`,
    `📌 عنوان: ${discTitle}`,
  ];
  if (Number.isFinite(totalWords) && totalWords > 0) {
    const readM = Math.max(4, Math.round(totalWords / 190));
    briefLines.push(`📖 عمق محتوای دوزبانه: ${totalWords} کلمه تحلیلی (~${readM} دقیقه مطالعه کامل)`);
  }
  if (citizenId || xpDisplay) {
    briefLines.push(
      `👨‍💻 متخصص: ${citizenId || "تیم توسعه متارنگ"} | 🏆 امتیاز: ${xpDisplay || "ثبت در دفترکل"}`,
      `⏱ وضعیت تحویل: ${slaLabel}`
    );
  }
  briefLines.push(
    `━━━━━━━━━━━━━━━━━━━━`,
    `📊 موقعیت دقیق برداشت و ثبت در گوگل شیت مرکزی:`,
    `🗂 نام شیت: ${centralSheetName}`,
    `📑 نام تب (کاربرگ): ${centralTabName}`,
    `📍 شماره سطر: ${rowCoordText}`,
    `📥 سلول‌های برداشت محتوا: ${readCellsText}`,
    `📤 سلول‌های ثبت لینک بازنشر: ${writeCellsText}`
  );
  if (env && env.CENTRAL_SHEET_URL) {
    briefLines.push(`🔗 دسترسی به شیت مرکزی: ${env.CENTRAL_SHEET_URL}`);
  }
  briefLines.push(`━━━━━━━━━━━━━━━━━━━━`);
  if (faExcerpt) {
    briefLines.push(`📝 چکیده واقعه برای تیم محتوا:`, faExcerpt, ``);
  }
  briefLines.push(
    `📡 کانال‌های پیشنهادی بازنشر: ${recommendedChannels}`,
    `🏷 هشتگ‌های پیشنهادی: ${hashtags}`,
    `🕒 زمان مخابره: ${timeFa}`,
    `🔗 لینک مستقیم دیسکاشن در صفحه اصلی سازمان (FA/EN + JSON-LD):`,
    orgDiscUrl
  );

  return {
    text: briefLines.join("\n"),
    discNum: discNum || null,
    discTitle,
    catSlug,
    catDisplay,
    targetRepoSlug,
    canonicalId,
    sheetRow,
    orgDiscUrl,
    timeFa,
    faExcerpt,
  };
}

async function dispatchAuthoritativeMediaPackage(payload = {}, env = {}, options = {}) {
  const discNum = Number(payload.discussion_number || payload.discussionNumber || 0) || 0;
  const catSlug = String(payload.category_slug || payload.categorySlug || "news").trim();
  if (["active-media-status", "specialist-rankings"].includes(catSlug)) {
    return { ok: true, deduplicated: false, skipped: true, sent: 0, discussion_number: discNum || null };
  }

  let canonicalId = String(payload.canonical_id || payload.canonicalId || "").trim();
  let sheetRow = Number(payload.sheet_row || payload.sheetRow || 0);
  const broadcastStamp = String(payload.broadcast_stamp || payload.broadcastStamp || "").trim();
  const lifecycleStage = resolveMediaLifecycleStage(payload);
  const fallbackCanonicalId = canonicalId || (discNum ? `DISC-${discNum}` : "");

  // Shared canonical lock keys across RPC, HTTP /api/media-package, and GitHub discussion webhooks
  // Canonicalized strictly by (discussion_number, lifecycle_state) unless explicit owner-stamped replay
  const stampLockKey = broadcastStamp && discNum ? `media_brief_sent:${discNum}:${broadcastStamp}` : "";
  const pkgLockKey = discNum ? `media_pkg_sent:${discNum}:${lifecycleStage}` : "";
  const canonicalLockKey = canonicalId ? `media_canonical_sent:${canonicalId}:${lifecycleStage}` : "";
  const isExplicitStampedReplay = Boolean(stampLockKey && options.allowStampedReplay);
  const lockKeysToCheck = isExplicitStampedReplay
    ? [stampLockKey]
    : [pkgLockKey, canonicalLockKey, stampLockKey].filter(Boolean);
  const lockKeysToPersist = [...new Set([pkgLockKey, canonicalLockKey, stampLockKey].filter(Boolean))];
  const inFlightKeys = isExplicitStampedReplay
    ? [stampLockKey]
    : [...new Set([pkgLockKey, canonicalLockKey].filter(Boolean))];

  const inFlightMap = getMediaInFlightLockMap(env);
  for (const fk of inFlightKeys) {
    if (inFlightMap.has(fk)) {
      try {
        await inFlightMap.get(fk);
      } catch (inFlightErr) {
        console.warn("[media-dedup] in-flight await warning:", String(inFlightErr?.message || inFlightErr));
      }
      return {
        ok: true,
        deduplicated: true,
        in_flight: true,
        sent: 0,
        discussion_number: discNum || null,
        canonical_id: fallbackCanonicalId || null,
        lifecycle_stage: lifecycleStage,
        lock_key: fk,
      };
    }
  }

  let resolveInFlight;
  const inFlightPromise = new Promise((resolve) => {
    resolveInFlight = resolve;
  });
  for (const fk of inFlightKeys) {
    inFlightMap.set(fk, inFlightPromise);
  }

  try {
    const lockMap = getMediaDedupLockMap(env);
    const nowMs = Date.now();
    for (const [k, exp] of lockMap.entries()) {
      if (exp <= nowMs) lockMap.delete(k);
    }

    // 1. Synchronous isolate-memory lock check (blocks sub-second RPC vs webhook race)
    for (const lk of lockKeysToCheck) {
      if (lockMap.has(lk)) {
        return {
          ok: true,
          deduplicated: true,
          sent: 0,
          discussion_number: discNum || null,
          canonical_id: fallbackCanonicalId || null,
          lifecycle_stage: lifecycleStage,
          lock_key: lk,
        };
      }
    }

    // 2. Reserve isolate-memory locks IMMEDIATELY before any await to prevent concurrent interleaving
    const lockExp = nowMs + MEDIA_PKG_IDEMPOTENCY_TTL_SEC * 1000;
    for (const lk of lockKeysToPersist) {
      lockMap.set(lk, lockExp);
    }

    const releaseLocks = async () => {
      for (const lk of lockKeysToPersist) {
        lockMap.delete(lk);
        await ephemeralCacheDelete(lk, env);
      }
    };

    // 3. Cross-isolate Cloudflare Cache API (`caches.default`) + isolate LRU check
    for (const lk of lockKeysToCheck) {
      const existing = await ephemeralCacheGet(lk, env);
      if (existing === "1") {
        return {
          ok: true,
          deduplicated: true,
          sent: 0,
          discussion_number: discNum || null,
          canonical_id: fallbackCanonicalId || null,
          lifecycle_stage: lifecycleStage,
          lock_key: lk,
        };
      }
    }

    // 3b. Cross-colo persistent compact KV ring-buffer check (`state:global_alert_dedup_ring_v1`, 0 KV writes on hit)
    const mediaRingKey = isExplicitStampedReplay
      ? ""
      : buildMediaRingKey(discNum, lifecycleStage, canonicalId);
    if (mediaRingKey && (await isKeyInGlobalAlertRing(mediaRingKey, env))) {
      for (const lk of lockKeysToPersist) {
        await ephemeralCachePut(lk, "1", MEDIA_PKG_IDEMPOTENCY_TTL_SEC, env);
      }
      return {
        ok: true,
        deduplicated: true,
        kv_ring_hit: true,
        sent: 0,
        discussion_number: discNum || null,
        canonical_id: fallbackCanonicalId || null,
        lifecycle_stage: lifecycleStage,
        lock_key: mediaRingKey,
      };
    }

    // Persist canonical stage locks in isolate LRU + caches.default BEFORE Bale HTTP send
    for (const lk of lockKeysToPersist) {
      await ephemeralCachePut(lk, "1", MEDIA_PKG_IDEMPOTENCY_TTL_SEC, env);
    }
    if (discNum) {
      await ephemeralCachePut(`media_brief_created:${discNum}`, "1", MEDIA_PKG_IDEMPOTENCY_TTL_SEC, env);
    }

    // 4. Optional queue lookup if sheetRow wasn't supplied in payload/body
    if (!sheetRow && (discNum || canonicalId)) {
      try {
        const qResp = await fetch("https://raw.githubusercontent.com/WORLD-OF-METARANG/task-hub/main/ledger/discussions-publication-queue.json");
        if (qResp.ok) {
          const qJson = await qResp.json();
          const qItems = Array.isArray(qJson.items) ? qJson.items : [];
          const idx = qItems.findIndex(
            (it) =>
              (discNum && Number(it.discussionNumber) === Number(discNum)) ||
              (canonicalId && it.canonicalId === canonicalId)
          );
          if (idx >= 0) {
            sheetRow = Number(qItems[idx].sheetRow || idx + 2);
            if (!canonicalId && qItems[idx].canonicalId) {
              canonicalId = qItems[idx].canonicalId;
              const resolvedCanKey = `media_canonical_sent:${canonicalId}:${lifecycleStage}`;
              lockMap.set(resolvedCanKey, lockExp);
              await ephemeralCachePut(resolvedCanKey, "1", MEDIA_PKG_IDEMPOTENCY_TTL_SEC, env);
            }
          }
        }
      } catch (queueLookupErr) {
        console.warn("[media-queue] optional queue lookup skipped:", String(queueLookupErr?.message || queueLookupErr));
      }
    }

    const resolvedCanonicalId = canonicalId || fallbackCanonicalId || `DISC-${discNum || "NEW"}`;
    const mediaCfg = await resolveRepoConfig("metarang-media", env);
    const mediaChatId = String(payload.chat_id_override || mediaCfg.team_chat_id || "4320166284").trim();
    const timeFa = ensureTehranTimestampLabel(options.timeFa || formatTehranMediaTimestamp(new Date()));

    const card = buildRichMediaSyndicationCard(
      {
        ...payload,
        discussion_number: discNum,
        canonical_id: resolvedCanonicalId,
        sheet_row: sheetRow,
        time_fa: timeFa,
      },
      env
    );

    const deliveryId =
      options.deliveryId ||
      `${options.transport || "rpc"}-media-${resolvedCanonicalId}-${lifecycleStage}`;

    const sendRes = await sendWithThreeBotPool(mediaChatId, card.text, env, {
      repoName: "metarang-media",
      eventType: "discussion",
      deliveryId,
      discNumber: discNum || null,
    });

    if (!sendRes || !sendRes.ok) {
      // Release locks on genuine delivery failure so the next cron retry succeeds (0 KV writes)
      await releaseLocks();
      return {
        ok: false,
        deduplicated: false,
        sent: 0,
        error: "BALE_MEDIA_DELIVERY_FAILED",
        chat_id: mediaChatId,
        discussion_number: discNum || null,
        canonical_id: resolvedCanonicalId,
        lifecycle_stage: lifecycleStage,
      };
    }

    if (!sendRes.deduplicated) {
      if (mediaRingKey) {
        await recordKeyInGlobalAlertRing(mediaRingKey, env);
      }
      await dispatchToSubscribedGroups(
        {
          event_category: "media_packages",
          event_badge_fa: "📣 بسته خبری و رسانه",
          repo: card.targetRepoSlug,
          repo_full_name: `${ALLOWED_ORG}/${card.targetRepoSlug}`,
          project_title_fa: mediaCfg.project_title_fa || card.targetRepoSlug,
          number: discNum || null,
          title: card.discTitle,
          title_fa_translation: "",
          author: payload.specialist_github || "metarang-media",
          timestamp: timeFa,
          repo_link: card.orgDiscUrl,
          labels: card.catSlug,
          assignees_reviewers: "",
          diff_stats: "",
          xp_tier: payload.final_xp ? `+${payload.final_xp} XP` : "",
          description_excerpt: card.faExcerpt || cleanSnippet(payload.body || "", 320),
          delivery_id: deliveryId,
        },
        env,
        sendWithThreeBotPool,
        { alreadyNotifiedChatIds: [mediaChatId] }
      );
    }

    return {
      ok: true,
      deduplicated: Boolean(sendRes.deduplicated),
      sent: sendRes.deduplicated ? 0 : 1,
      chat_id: mediaChatId,
      discussion_number: discNum || null,
      canonical_id: resolvedCanonicalId,
      lifecycle_stage: lifecycleStage,
      sheet_row: sheetRow || null,
    };
  } finally {
    for (const fk of inFlightKeys) {
      if (inFlightMap.get(fk) === inFlightPromise) {
        inFlightMap.delete(fk);
      }
    }
    if (typeof resolveInFlight === "function") {
      resolveInFlight();
    }
  }
}

async function handleMediaPackageWebhook(request, env) {
  const signatureHeader = request.headers.get("X-MetaRang-Signature-256") || "";
  const rawBody = await request.text();

  if (signatureHeader) {
    const hmacSecret = String(
      (env && (env.XP_AWARD_HMAC_SECRET || env.XP_NOTIFY_HMAC_SECRET || env.GITHUB_WEBHOOK_SECRET)) || ""
    ).trim();
    if (!hmacSecret) {
      return jsonResponse({ ok: false, error: "MEDIA_HMAC_SECRET_NOT_CONFIGURED" }, 503);
    }
    const timestampHeader = (request.headers.get("X-MetaRang-Timestamp") || "").trim();
    let signingInput = rawBody;
    if (timestampHeader) {
      const tsSec = Number(timestampHeader);
      const nowSec = Math.floor(Date.now() / 1000);
      if (!Number.isFinite(tsSec) || Math.abs(nowSec - tsSec) > XP_AWARD_TIMESTAMP_SKEW_SEC) {
        return jsonResponse({ ok: false, error: "INVALID_OR_EXPIRED_TIMESTAMP" }, 401);
      }
      signingInput = `${timestampHeader}.${rawBody}`;
    }
    const valid = await verifyGitHubSignature(signingInput, signatureHeader, hmacSecret);
    if (!valid) {
      return jsonResponse({ ok: false, error: "INVALID_HMAC_SIGNATURE" }, 401);
    }
  } else {
    const adminAuth = await isAuthorizedAdminRequest(request, env);
    if (!adminAuth.ok) {
      return jsonResponse({ ok: false, error: adminAuth.error }, adminAuth.status);
    }
  }

  let payload;
  try {
    payload = JSON.parse(rawBody);
  } catch {
    return jsonResponse({ ok: false, error: "INVALID_JSON_PAYLOAD" }, 400);
  }

  const deliveryIdHeader = (request.headers.get("X-MetaRang-Delivery-Id") || "").trim();
  const result = await dispatchAuthoritativeMediaPackage(payload, env, {
    transport: "http",
    deliveryId: deliveryIdHeader || undefined,
  });
  return jsonResponse(result, result.ok ? 200 : 502);
}

const SHEETS_HEALTH_DEDUP_TTL_SEC = 600;

function buildSheetsHealthDiagnosticCard(payload = {}) {
  const status = String(payload.status || "ERROR").trim().toUpperCase();
  const source = String(payload.source || "apps-script-sheets-sync").trim();
  const manifestSha = String(payload.manifest_sha || payload.commit_sha || "").trim().slice(0, 12);
  const sheetUrl = String(payload.sheet_url || "").trim();
  const failedTabs = Array.isArray(payload.failed_tabs) ? payload.failed_tabs : [];
  const totalTabs = Number(payload.total_tabs || failedTabs.length || 0);
  const okTabs = Number(payload.ok_tabs || Math.max(0, totalTabs - failedTabs.length));
  const summaryEn = String(payload.message_en || payload.error || "Google Sheets master sync reported failure diagnostics.").trim();
  const summaryFa = String(payload.message_fa || "همگام‌سازی خودکار گوگل‌شیت مرکزی با خطا مواجه شد و نیاز به بررسی دارد.").trim();

  const badge =
    status === "OK" || status === "RECOVERED"
      ? "✅ بازیابی سلامت گوگل‌شیت | Google Sheets Sync Recovered"
      : status === "DEGRADED"
        ? "⚠️ هشدار افت سلامت گوگل‌شیت | Google Sheets Sync Degraded"
        : "🚨 خطای همگام‌سازی گوگل‌شیت | Google Sheets Sync Failure";

  const lines = [
    badge,
    `📦 منبع / Source: ${source}${manifestSha ? ` (${manifestSha})` : ""}`,
    `📊 وضعیت تب‌ها / Tabs: ${okTabs}/${totalTabs || failedTabs.length} OK · ${failedTabs.length} Failed`,
    `🇮🇷 شرح (FA): ${summaryFa}`,
    `🌐 Details (EN): ${summaryEn}`,
  ];

  for (const ft of failedTabs.slice(0, 8)) {
    const tName = String(ft?.tab || ft?.tab_id || ft?.name || "unknown_tab").trim();
    const tErr = String(ft?.error || ft?.reason || "unknown error").trim().slice(0, 180);
    lines.push(`• [${tName}] ${tErr}`);
  }
  if (sheetUrl && /^https:\/\/docs\.google\.com\/spreadsheets\//i.test(sheetUrl)) {
    lines.push(`🔗 شیت مرکزی / Master Sheet: ${sheetUrl}`);
  }
  lines.push("🛠️ اقدام: اجرای مجدد authorizeServiceAccountAndLockAllTabs() یا بررسی لاگ sync-master-google-sheet.yml");
  return lines.join("\n");
}

async function handleSheetsHealthWebhook(request, env) {
  const signatureHeader = request.headers.get("X-MetaRang-Signature-256") || "";
  const rawBody = await request.text();

  if (signatureHeader) {
    const hmacSecret = String(
      (env && (env.SHEETS_HEALTH_HMAC_SECRET || env.XP_AWARD_HMAC_SECRET || env.XP_NOTIFY_HMAC_SECRET || env.GITHUB_WEBHOOK_SECRET)) || ""
    ).trim();
    if (!hmacSecret) {
      return jsonResponse({ ok: false, error: "SHEETS_HEALTH_HMAC_SECRET_NOT_CONFIGURED" }, 503);
    }
    const timestampHeader = (request.headers.get("X-MetaRang-Timestamp") || "").trim();
    let signingInput = rawBody;
    if (timestampHeader) {
      const tsSec = Number(timestampHeader);
      const nowSec = Math.floor(Date.now() / 1000);
      if (!Number.isFinite(tsSec) || Math.abs(nowSec - tsSec) > XP_AWARD_TIMESTAMP_SKEW_SEC) {
        return jsonResponse({ ok: false, error: "INVALID_OR_EXPIRED_TIMESTAMP" }, 401);
      }
      signingInput = `${timestampHeader}.${rawBody}`;
    }
    const valid = await verifyGitHubSignature(signingInput, signatureHeader, hmacSecret);
    if (!valid) {
      return jsonResponse({ ok: false, error: "INVALID_HMAC_SIGNATURE" }, 401);
    }
  } else {
    const adminAuth = await isAuthorizedAdminRequest(request, env);
    const auditAuth = adminAuth.ok ? true : await isAuthorizedAuditRequest(request, env);
    if (!adminAuth.ok && !auditAuth) {
      return jsonResponse({ ok: false, error: adminAuth.error || "UNAUTHORIZED_SHEETS_HEALTH" }, adminAuth.status || 401);
    }
  }

  let payload;
  try {
    payload = JSON.parse(rawBody);
  } catch {
    return jsonResponse({ ok: false, error: "INVALID_JSON_PAYLOAD" }, 400);
  }
  if (!payload || typeof payload !== "object") {
    return jsonResponse({ ok: false, error: "INVALID_SHEETS_HEALTH_PAYLOAD" }, 400);
  }

  const status = String(payload.status || "ERROR").trim().toUpperCase();
  const source = String(payload.source || "apps-script-sheets-sync").trim();
  const failedTabs = Array.isArray(payload.failed_tabs) ? payload.failed_tabs : [];
  const failedSig = failedTabs
    .map((f) => `${String(f?.tab || f?.tab_id || "tab")}:${String(f?.code || f?.error || "").slice(0, 48)}`)
    .sort()
    .join("|");
  const dedupRaw = String(payload.dedup_key || `${source}:${status}:${failedSig || String(payload.error || "").slice(0, 64)}`);
  const dedupKey = `sheets_health:${computeSemanticBaleHash("sheets-health", dedupRaw)}`;
  const ttlSec = Math.max(60, Math.min(3600, Number(payload.dedup_ttl_sec || SHEETS_HEALTH_DEDUP_TTL_SEC)));

  // Zero-KV deduplication: ephemeral isolate LRU + Cloudflare Cache API (`caches.default`) ONLY (0 KV writes)
  const existingLock = await ephemeralCacheGet(dedupKey, env);
  if (existingLock === "1") {
    return jsonResponse({
      ok: true,
      deduplicated: true,
      sent: 0,
      kv_writes: 0,
      dedup_key: dedupKey,
      status,
    }, 200);
  }
  await ephemeralCachePut(dedupKey, "1", ttlSec, env);

  const hubCfg = await resolveRepoConfig("task-hub", env);
  const targetChatId = String(payload.chat_id_override || hubCfg.team_chat_id || INFRA_AUDIT_GROUP_ID).trim();
  const cardText = buildSheetsHealthDiagnosticCard(payload);
  const deliveryId = String(request.headers.get("X-MetaRang-Delivery-Id") || `sheets-health-${Date.now()}`);

  const sendRes = await sendWithThreeBotPool(targetChatId, cardText, env, {
    repoName: "task-hub",
    eventType: "sheets_health",
    deliveryId,
  });

  if (!sendRes || !sendRes.ok) {
    await ephemeralCacheDelete(dedupKey, env);
    return jsonResponse({
      ok: false,
      deduplicated: false,
      sent: 0,
      kv_writes: 0,
      error: "BALE_SHEETS_HEALTH_DELIVERY_FAILED",
      chat_id: targetChatId,
    }, 502);
  }

  return jsonResponse({
    ok: true,
    deduplicated: Boolean(sendRes.deduplicated),
    sent: sendRes.deduplicated ? 0 : 1,
    kv_writes: 0,
    dedup_key: dedupKey,
    chat_id: targetChatId,
    status,
  }, 200);
}

function firstLine(str) {
  return (str || "").split(/\r?\n/)[0].trim();
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function jsonResponse(obj, status = 200) {
  return new Response(JSON.stringify(obj, null, 2), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8" }
  });
}


// ==============================================================================
// PRIVATE CLOUDFLARE RPC ENTRYPOINT (Service Binding from Governance Worker)
// ==============================================================================
export class BaleRouterRPC extends WorkerEntrypoint {
  async notifyInfraAudit(text, meta = {}) {
    await sendWithThreeBotPool("6129972728", text, this.env, {
      repoName: "audit-engine",
      eventType: meta.event || "infra_audit_report",
      deliveryId: meta.audit_version || `audit-${Date.now()}`,
      ...meta,
    });
    return { ok: true, chat_id: "6129972728" };
  }

  async getAuditReceipts() {
    const merged = await getMergedAuditReceipts(this.env);
    return {
      ok: true,
      infra_audit_group_id: "6129972728",
      recent_delivered: merged.recent_delivered,
      recent_failed: merged.recent_failed,
    };
  }

  async notifyXpAward(payload = {}) {
    return deliverXpAwardNotification(payload, this.env, { transport: "rpc" });
  }

  async notifyHistoricalSpecialistSummary(payload = {}) {
    return deliverHistoricalSpecialistSummary(payload, this.env, { transport: "rpc" });
  }

  async notifyRepo(repoName, text, meta = {}) {
    if (meta && meta.xp_payload) {
      return this.notifyXpAward({ repo_slug: repoName, ...meta.xp_payload });
    }
    if (text && typeof text === "object" && text.task_uid) {
      return this.notifyXpAward({ repo_slug: repoName, ...text });
    }
    const cleanRepo = String(repoName || "task-hub").replace(/^WORLD-OF-METARANG\//i, "").trim();
    const cfg = await resolveRepoConfig(cleanRepo || "task-hub", this.env);
    const chatId = cfg.team_chat_id || this.env.FALLBACK_DEV_CHAT_ID;
    await sendWithThreeBotPool(chatId, text, this.env, {
      repoName: cleanRepo || "task-hub",
      eventType: meta.event || "governance_rpc",
      deliveryId: meta.task_uid || "rpc",
      ...meta,
    });
    return { ok: true, repo: cleanRepo || "task-hub", chat_id: chatId };
  }

  async notifySubIssueFanout(payload = {}) {
    const taskUid = payload.task_uid || "UNKNOWN-TASK";
    const title = cleanSnippet(payload.title || taskUid, 220);
    const hubIssueUrl = payload.hub_issue_url || "";
    const fanoutMode = payload.fanout_mode || "SPLIT_PER_REPO";
    const items = Array.isArray(payload.mirrored) ? payload.mirrored : [];
    const timeFa = formatJalaliDateTime(new Date());

    // 1. Summary Card to Central Tasks & Features Channel
    const summaryLines = [
      `🚀 توزیع خودکار ساب‌ایشوها از مرکز فرماندهی | ${taskUid}`,
      `━━━━━━━━━━━━━━━━━━━━`,
      `📌 عنوان تسک: ${title}`,
      `🧭 حالت توزیع: ${fanoutMode} (${items.length} مخزن مقصد)`,
      `🔗 ایشوی مادر در task-hub: ${hubIssueUrl}`,
      `🕒 زمان توزیع: ${timeFa}`
    ];
    if (items.length > 0 && items.length <= 10) {
      summaryLines.push(`📦 ساب‌ایشوهای ایجادشده:`);
      for (const it of items) {
        summaryLines.push(`▫️ ${it.repo}: ${it.url}`);
      }
    }
    await sendWithThreeBotPool(CENTRAL_CHANNELS.TASKS_AND_FEATURES, summaryLines.join("\n"), this.env, {
      repoName: "task-hub",
      eventType: "sub_issue_fanout_central",
      deliveryId: taskUid
    });

    // 2. Targeted Delivery to Distinct Working Group Chats (Deduplicated by chat_id)
    const byChat = new Map();
    for (const it of items) {
      const cleanRepo = String(it.repo || "").replace(/^WORLD-OF-METARANG\//i, "").trim();
      if (!cleanRepo) continue;
      const cfg = await resolveRepoConfig(cleanRepo, this.env);
      const cid = String(cfg.team_chat_id || this.env.FALLBACK_DEV_CHAT_ID).trim();
      if (!byChat.has(cid)) {
        byChat.set(cid, { projectTitleFa: cfg.project_title_fa || cleanRepo, entries: [] });
      }
      byChat.get(cid).entries.push({ repo: cleanRepo, url: it.url });
    }

    const deliveredChats = [];
    for (const [cid, group] of byChat.entries()) {
      const card = [
        `📋 ساب‌ایشوی اجرایی جدید از مرکز فرماندهی (${group.projectTitleFa})`,
        `━━━━━━━━━━━━━━━━━━━━`,
        `🆔 شناسه تسک: ${taskUid}`,
        `📌 عنوان: ${title}`,
        ...group.entries.map((e) => `🔗 مخزن ${e.repo}: ${e.url}`),
        `🏛 ایشوی مادر (مرجع امتیاز و رزومه): ${hubIssueUrl}`,
        `🕒 زمان: ${timeFa}`
      ].join("\n");

      await sendWithThreeBotPool(cid, card, this.env, {
        repoName: group.entries[0]?.repo || "task-hub",
        eventType: "sub_issue_fanout_team",
        deliveryId: taskUid
      });
      deliveredChats.push(cid);
    }

    return { ok: true, task_uid: taskUid, mirrored_count: items.length, notified_chats: deliveredChats };
  }

  async notifyArbitrationVerdict(payload = {}) {
    const cleanRepo = String(payload.repo_slug || payload.repo || "task-hub").replace(/^WORLD-OF-METARANG\//i, "").trim();
    const cfg = await resolveRepoConfig(cleanRepo || "task-hub", this.env);
    const chatId = cfg.team_chat_id || this.env.FALLBACK_DEV_CHAT_ID;
    const verdict = String(payload.verdict || "VETO").toUpperCase();
    const prNumber = payload.pr_number || 0;
    if (
      verdict === "VETO" &&
      isDependabotTh04LockfileQueueVeto({
        prAuthor: payload.pr_author || "",
        prHeadRef: payload.pr_head_ref || payload.head_ref || "",
        prTitle: payload.pr_title || "",
        summaryText: payload.summary || "",
        reasons: payload.reasons || [],
        vetoArbiters: payload.veto_arbiters || [],
        leaseHolderAuthor: payload.lease_holder_author || payload.queued_behind_author || "",
      })
    ) {
      return {
        ok: true,
        suppressed: true,
        reason: "dependabot_th04_lockfile_queue",
        verdict,
        repo: cleanRepo,
        chat_id: chatId,
      };
    }
    const vetoMarker = payload.head_sha || payload.check_run_id || payload.delivery_id || "";
    const vetoRingKey = verdict === "VETO" && vetoMarker ? buildVetoRingKey(cleanRepo, prNumber, vetoMarker) : "";
    if (vetoRingKey) {
      const cachedHit = await ephemeralCacheGet(`ring:${vetoRingKey}`, this.env);
      if (cachedHit === "1") {
        return { ok: true, deduplicated: true, verdict, repo: cleanRepo, chat_id: chatId };
      }
      if (await isKeyInGlobalAlertRing(vetoRingKey, this.env)) {
        await ephemeralCachePut(`ring:${vetoRingKey}`, "1", 604800, this.env);
        return { ok: true, deduplicated: true, kv_ring_hit: true, verdict, repo: cleanRepo, chat_id: chatId };
      }
      await ephemeralCachePut(`ring:${vetoRingKey}`, "1", 604800, this.env);
      await recordKeyInGlobalAlertRing(vetoRingKey, this.env);
    }

    const timeFa = formatJalaliDateTime(new Date());
    const card = formatArbitrationVetoCard({
      repo_slug: cleanRepo || "task-hub",
      project_title_fa: cfg.project_title_fa || cleanRepo,
      pr_number: prNumber,
      pr_title: payload.pr_title || "",
      pr_author: payload.pr_author || "contributor",
      pr_url: payload.pr_url || `https://github.com/WORLD-OF-METARANG/${cleanRepo}`,
      verdict,
      approved_count: payload.approved_count,
      veto_count: payload.veto_count,
      veto_arbiters: payload.veto_arbiters || [],
      reasons: payload.reasons || [],
      time_fa: timeFa,
    });
    const deliveryKey = `arb:${cleanRepo}:${prNumber}:${verdict}`;
    await sendWithThreeBotPool(chatId, card, this.env, {
      repoName: cleanRepo || "task-hub",
      eventType: "governance_arbitration_veto",
      deliveryId: deliveryKey,
    });
    if (verdict === "VETO") {
      await sendWithThreeBotPool(CENTRAL_CHANNELS.MAIN_PRS, card, this.env, {
        repoName: cleanRepo || "task-hub",
        eventType: "governance_arbitration_veto_central",
        deliveryId: deliveryKey,
      });
    }
    await dispatchToSubscribedGroups(
      {
        event_category: "security_arbitration",
        event_badge_fa: "⛔ وتوی شورای داوری حاکمیتی (VETO)",
        repo: cleanRepo || "task-hub",
        repo_full_name: `${ALLOWED_ORG}/${cleanRepo || "task-hub"}`,
        project_title_fa: cfg.project_title_fa || cleanRepo,
        number: prNumber || null,
        title: cleanSnippet(payload.pr_title || `PR #${prNumber || ""}`, 220),
        title_fa_translation: "",
        author: payload.pr_author || "contributor",
        timestamp: timeFa,
        repo_link: payload.pr_url || `https://github.com/WORLD-OF-METARANG/${cleanRepo}`,
        labels: "arbitration:veto",
        assignees_reviewers: (payload.veto_arbiters || []).join("، "),
        diff_stats: "",
        xp_tier: "",
        description_excerpt: (payload.reasons || []).slice(0, 2).join(" | "),
        delivery_id: deliveryKey,
      },
      this.env,
      sendWithThreeBotPool,
      { alreadyNotifiedChatIds: [chatId, ...(verdict === "VETO" ? [CENTRAL_CHANNELS.MAIN_PRS] : [])] }
    );
    return { ok: true, verdict, repo: cleanRepo, chat_id: chatId };
  }

  async notifyMediaPackage(payload = {}) {
    return dispatchAuthoritativeMediaPackage(payload, this.env, { transport: "rpc" });
  }
}

const GOVERNANCE_COUNCIL_LABEL_FA = "🤖 شورای داوری حاکمیتی (5 داور کنترل‌پلین)";

function extractVetoArbitersFromBody(text = "") {
  const parsed = parseArbitrationVetoSummary(text, "");
  return parsed.veto_arbiters.filter((a) => a !== "arbiter:governance-council");
}

function formatPrReviewersLine(pr = {}, arbitrationSummary = null) {
  const humanReviewers = [
    ...((pr.requested_reviewers || []).map((r) => r?.login).filter(Boolean)),
    ...((pr.requested_teams || []).map((t) => (t?.slug ? `@${t.slug}` : t?.name)).filter(Boolean)),
  ];
  const labels = (pr.labels || []).map((l) => String(typeof l === "string" ? l : l?.name || "").toLowerCase());
  const verdictRaw = String(arbitrationSummary?.verdict || "").toUpperCase();
  const approvedCount = Number(arbitrationSummary?.approved_count ?? (verdictRaw === "APPROVE" ? 5 : 0));
  const vetoCount = Number(arbitrationSummary?.veto_count ?? (verdictRaw === "VETO" ? 1 : 0));
  const totalArbiters = Math.max(5, approvedCount + vetoCount);

  let councilBadge = "⏳ در انتظار رأی 5/5";
  if (verdictRaw === "VETO" || labels.includes("arbitration:veto")) {
    councilBadge = `⛔ وتو حاکمیتی (VETO ${vetoCount || 1}/${totalArbiters})`;
  } else if (verdictRaw === "APPROVE" || labels.includes("arbitration:approved")) {
    councilBadge = `✅ تأیید اجماع (${approvedCount || 5}/${totalArbiters})`;
  } else if (pr.merged) {
    councilBadge = "✅ تأیید اجماع (5/5)";
  }

  const councilSegment = `${GOVERNANCE_COUNCIL_LABEL_FA} [${councilBadge}]`;
  if (humanReviewers.length > 0) {
    return `${humanReviewers.join("، ")} | ${councilSegment}`;
  }
  return councilSegment;
}

function formatArbitrationVetoCard(payload = {}) {
  const repoSlug = String(payload.repo_slug || "task-hub").replace(/^WORLD-OF-METARANG\//i, "").trim();
  const projectTitle = payload.project_title_fa || repoSlug;
  const prNum = Number(payload.pr_number || 0);
  const prTitle = cleanSnippet(payload.pr_title || `PR #${prNum}`, 200);
  const prAuthor = payload.pr_author || "contributor";
  const prUrl = payload.pr_url || `https://github.com/WORLD-OF-METARANG/${repoSlug}`;
  const vetoArbiters = Array.isArray(payload.veto_arbiters) && payload.veto_arbiters.length
    ? payload.veto_arbiters
    : ["arbiter:governance-council"];
  const vetoCount = Number(payload.veto_count ?? vetoArbiters.length);
  const approvedCount = Number(payload.approved_count ?? Math.max(0, 5 - vetoCount));
  const totalArbiters = Math.max(5, approvedCount + vetoCount);
  const reasons = (Array.isArray(payload.reasons) ? payload.reasons : [])
    .map((r) => cleanSnippet(String(r || ""), 280, { repoSlug }))
    .filter(Boolean);
  const timeFa = payload.time_fa || formatJalaliDateTime(new Date());

  const lines = [
    `⛔ هشدار وتو شورای داوری حاکمیتی (VETO) | ${projectTitle}`,
    `━━━━━━━━━━━━━━━━━━━━`,
    `⚖️ چک حاکمیتی: governance-arbitration-quorum`,
    `📊 نتیجه رأی‌گیری: ${approvedCount}/${totalArbiters} تأیید | ${vetoCount}/${totalArbiters} وتو (مرج مسدود شد)`,
    `📦 مخزن: WORLD-OF-METARANG/${repoSlug}`,
    `🔢 پول‌ریکوئست: #${prNum} — ${prTitle}`,
    `👤 توسعه‌دهنده: ${prAuthor}`,
    `🤖 داور(های) وتوکننده: ${vetoArbiters.join("، ")}`,
    `🕒 زمان: ${timeFa}`,
  ];
  if (reasons.length) {
    lines.push(`━━━━━━━━━━━━━━━━━━━━`, `🧾 دلایل وتو (VETO Rationale):`);
    for (const reason of reasons.slice(0, 5)) {
      lines.push(`▫️ ${reason}`);
    }
  }
  lines.push(
    `━━━━━━━━━━━━━━━━━━━━`,
    `🔗 لینک بررسی در گیت‌هاب: ${prUrl}`,
    `👨‍✈️ ${MENTION_GIT_MANAGER}`
  );
  return lines.join("\n");
}

export {
  resolveRepoConfig,
  translateTitle,
  cleanSnippet,
  formatCleanRepoEntityRefs,
  AUDIT_ENGINE_BLOB_BASE,
  CANONICAL_DOSSIER_CATEGORY_BY_REPO,
  resolveCanonicalDossierUrl,
  buildSourcePermalink,
  extractSourcePermalinksFromAnchor,
  extractForensicReferencesFromIssue,
  enrichForensicLinksInText,
  resolveMediaLifecycleStage,
  buildRichMediaSyndicationCard,
  dispatchAuthoritativeMediaPackage,
  formatMediaCardTitle,
  formatMediaFaExcerpt,
  formatTehranMediaTimestamp,
  resolveLocalizedMediaCategoryLabel,
  stripDuplicateTaskUidEchoes,
  truncateAtWordBoundary,
  balancePersianGuillemets,
  ephemeralCacheGet,
  ephemeralCachePut,
  ephemeralCacheDelete,
  GLOBAL_ALERT_DEDUP_RING_KEY,
  GLOBAL_ALERT_DEDUP_RING_MAX,
  buildMediaRingKey,
  buildWorkflowRunRingKey,
  buildVetoRingKey,
  isAutomatedBotBranch,
  isDependabotTh04LockfileQueueVeto,
  readGlobalAlertRing,
  isKeyInGlobalAlertRing,
  recordKeyInGlobalAlertRing,
  parseArbitrationVetoSummary,
  MEDIA_CATEGORY_LABELS_FA,
  verifyGitHubSignature,
  computeHmacSha256Hex,
  formatXpAwardCard,
  validateAndNormalizeXpPayload,
  deliverXpAwardNotification,
  formatHistoricalSpecialistCard,
  validateAndNormalizeHistoricalSpecialistPayload,
  deliverHistoricalSpecialistSummary,
  formatPrReviewersLine,
  formatArbitrationVetoCard,
  extractVetoArbitersFromBody,
  resolveDeveloperTier,
  buildProgressBar,
  createSafeKV,
  isKvQuotaError,
  computeNextUtcMidnightMs,
  resetSafeKvGlobalState,
  SAFE_KV_MAX_KEYS,
  handleBaleBotWebhook,
  dispatchToSubscribedGroups,
  renderSubscriptionCard,
  matchSubscriptionForEvent,
  evaluateGroupRateLimit,
  flushPendingGroupDigest,
  buildConfigMenuMessage,
  buildSampleEventForConfig,
  loadGroupSubscription,
  saveGroupSubscription,
  loadGroupSubsIndex,
  getAllActiveGroupSubscriptions,
  verifyBaleGroupAdmin,
  createDefaultGroupSubscription,
  resetDynamicUiGlobalState,
  PRESET_TEMPLATES,
  CUSTOM_FIELD_CATALOG,
  EVENT_TYPE_CATALOG,
  SCIENCE_BRANCH_CATALOG,
  MAX_SUBSCRIPTIONS_PER_GROUP,
  KV_SEED_FALLBACK,
  CENTRAL_CHANNELS
};
