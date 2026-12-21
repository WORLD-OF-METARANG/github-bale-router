/**
 * ==============================================================================
 * WORLD-OF-METARANG — Dynamic Multi-Group Bale Bot UI, Preset Templates,
 * Granular Custom Field Builder & Anti-Disruption Rate Limiter
 * Task-UID: MR-BALE-DYNAMIC-UI-AND-KV-FAILSAFE-01
 * ==============================================================================
 * Features:
 * - Authenticated webhook entrypoint for all 3 Bale bots (`gov`, `ci`, `sec`)
 * - Admin authorization via Bale `getChatMember` (creator/administrator) or super-admin UIDs
 * - Interactive inline-keyboard menu (`/config`, `/templates`, `callback_query`)
 * - 4 Scope Filters (All Repos, Incubating/New Repos, Science Branch, Specific Repo)
 * - 7 Toggleable Event Filters (PRs, Bug Issues, All Issues, CI Failures, Security/Arbitration, XP & Resumes, Media Packages)
 * - 4 Preset Templates (`T1_FULL_GOV`, `T2_DEV_PR_FOCUS`, `T3_BUG_SECURITY_TRIAGE`, `T4_MINIMAL_EXEC`)
 * - 10 Granular Custom Fields (`repo_link`, `title`, `title_fa_translation`, `timestamp`, `author`,
 *   `labels`, `assignees_reviewers`, `diff_stats`, `xp_tier`, `description_excerpt`) + live preview
 * - Save-on-Click KV persistence (`group_sub:<chat_id>` + `group_subs_index`) cached 30 min in isolate memory
 * - Per-group token-bucket anti-flood rate limiter + compact digest coalescing
 * ==============================================================================
 */

import { createSafeKV } from "./safe-kv.js";
import KV_SEED_FALLBACK from "../kv-seed.json" with { type: "json" };

export const BALE_API_BASE = "https://tapi.bale.ai/bot";
export const GROUP_SUB_CACHE_TTL_MS = 30 * 60 * 1000; // 30 minutes isolate cache
export const ADMIN_AUTH_CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes admin membership cache
export const MAX_SUBSCRIPTIONS_PER_GROUP = 10;
export const DEFAULT_GROUP_RATE_LIMIT = Object.freeze({
  max_burst: 5,
  max_per_minute: 10,
  digest_flush_threshold: 4,
});

export const DEFAULT_SUPER_ADMIN_UIDS = Object.freeze(["1296860573", "2138047401"]);

export const BOT_ROLES = Object.freeze({
  gov: { role: "gov", index: 0, tokenEnvKey: "BALE_BOT_TOKEN_1", labelFa: "ربات ۱ (حاکمیت و مرکز تسک)" },
  ci: { role: "ci", index: 1, tokenEnvKey: "BALE_BOT_TOKEN_2", labelFa: "ربات ۲ (CI/CD و پول‌ریکوئست)" },
  sec: { role: "sec", index: 2, tokenEnvKey: "BALE_BOT_TOKEN_3", labelFa: "ربات ۳ (امنیت، داوری و بازرسی)" },
});

export const SCIENCE_BRANCH_CATALOG = Object.freeze([
  { slug: "frontend-engineering", labelFa: "فرانت‌اند / Next.js & React", shortFa: "فرانت‌اند" },
  { slug: "backend-distributed", labelFa: "بکند و میکروسرویس", shortFa: "بکند" },
  { slug: "3d-spatial-unity", labelFa: "یونیتی ۶ / سه‌بعدی و GIS", shortFa: "یونیتی و GIS" },
  { slug: "blockchain-cryptography", labelFa: "بلاک‌چین / Web3 و DAO", shortFa: "وب۳ و بلاک‌چین" },
  { slug: "ai-agents-mcp", labelFa: "هوش مصنوعی و MCP", shortFa: "هوش مصنوعی" },
  { slug: "devops-cybersecurity", labelFa: "امنیت سایبری و DevOps", shortFa: "امنیت و DevOps" },
  { slug: "ui-ux-design-systems", labelFa: "طراحی UI/UX و چندزبانه", shortFa: "UI/UX" },
  { slug: "governance-task-ledger", labelFa: "حاکمیت، معماری و رسانه", shortFa: "حاکمیت و رسانه" },
]);

export const REPO_SCIENCE_BRANCH_MAP = Object.freeze({
  "web-nextjs": "frontend-engineering",
  "app-reactjs": "frontend-engineering",
  "sso-web": "frontend-engineering",
  "faqhub-web": "frontend-engineering",
  "map-web": "frontend-engineering",
  "shop-3d-web": "frontend-engineering",
  "admin-panel": "frontend-engineering",
  "shared-sdk": "frontend-engineering",
  "ui-ux": "ui-ux-design-systems",
  "i18n-engine": "ui-ux-design-systems",
  "core-microservices": "backend-distributed",
  "sso-core": "backend-distributed",
  "faqhub-api": "backend-distributed",
  "map-api": "backend-distributed",
  "shop-3d-api": "backend-distributed",
  "shared-contracts": "backend-distributed",
  "world-3d-client": "3d-spatial-unity",
  "world-3d-server": "3d-spatial-unity",
  "assets-3d-models": "3d-spatial-unity",
  "geo-maps": "3d-spatial-unity",
  "token-psc": "blockchain-cryptography",
  "token-psd": "blockchain-cryptography",
  "defi-uniswap-liquidity": "blockchain-cryptography",
  "contracts-citizen-levels": "blockchain-cryptography",
  "contracts-sovereign-assets": "blockchain-cryptography",
  "blockchain-abi": "blockchain-cryptography",
  "dao-governance": "blockchain-cryptography",
  "ai-mcp-server": "ai-agents-mcp",
  "ai-npc-engine": "ai-agents-mcp",
  "code-graph": "ai-agents-mcp",
  "ci-actions": "devops-cybersecurity",
  "security-http3-api": "devops-cybersecurity",
  "github-bale-router": "devops-cybersecurity",
  "audit-engine": "devops-cybersecurity",
  ".github": "devops-cybersecurity",
  "task-hub": "governance-task-ledger",
  "repo-topology": "governance-task-ledger",
  "core-algorithms": "governance-task-ledger",
  "executive-specs": "governance-task-ledger",
  "metarang-media": "governance-task-ledger",
});

export const ALL_BUNDLED_REPOS = Object.freeze(
  Object.keys(KV_SEED_FALLBACK)
    .filter((k) => k.startsWith("repo:") && !KV_SEED_FALLBACK[k]?.alias_of)
    .map((k) => k.slice(5))
    .sort()
);

export const EVENT_TYPE_CATALOG = Object.freeze([
  { key: "prs", labelFa: "🔀 پول‌ریکوئست‌ها (PRs)", shortFa: "PRها" },
  { key: "bug_issues", labelFa: "🐛 فقط ایشوهای باگ (Bug Issues)", shortFa: "باگ‌ها" },
  { key: "all_issues", labelFa: "📋 همه ایشوها و تسک‌ها (All Issues)", shortFa: "همه تسک‌ها" },
  { key: "ci_failures", labelFa: "⚠️ خطاهای ورک‌فلو (CI Failures)", shortFa: "خطاهای CI" },
  { key: "security_arbitration", labelFa: "🛡️ هشدار امنیتی و وتوی داوری", shortFa: "امنیت و وتو" },
  { key: "xp_resumes", labelFa: "🏆 کارت امتیاز و رزومه (XP)", shortFa: "XP و رزومه" },
  { key: "media_packages", labelFa: "📣 بسته خبری و رسانه", shortFa: "بسته خبری" },
]);

export const PRESET_TEMPLATES = Object.freeze({
  T1_FULL_GOV: {
    id: "T1_FULL_GOV",
    labelFa: "🏛️ جامع حاکمیتی (۱۱ فیلدی کامل فعلی)",
    shortFa: "جامع حاکمیتی (T1)",
    descriptionFa: "تمپلیت کامل ۱۱ فیلدی حاکمیتی شامل عنوان، ترجمه، آمار کد، داوران ۵گانه، برچسب‌ها، XP و شرح کامل",
    fields: [
      "repo_link",
      "title",
      "title_fa_translation",
      "timestamp",
      "author",
      "labels",
      "assignees_reviewers",
      "diff_stats",
      "xp_tier",
      "description_excerpt",
    ],
  },
  T2_DEV_PR_FOCUS: {
    id: "T2_DEV_PR_FOCUS",
    labelFa: "💻 فشرده فنی ویژه PR و داوری کد",
    shortFa: "فشرده فنی PR (T2)",
    descriptionFa: "مخصوص تیم‌های توسعه: تمرکز روی عنوان، شاخه، آمار تغییرات (+add/-del)، داوران/شورای داوری و لینک",
    fields: ["title", "author", "diff_stats", "assignees_reviewers", "labels", "timestamp", "repo_link"],
  },
  T3_BUG_SECURITY_TRIAGE: {
    id: "T3_BUG_SECURITY_TRIAGE",
    labelFa: "🚨 رصد سریع باگ و هشدار امنیتی",
    shortFa: "رصد سریع باگ/امنیت (T3)",
    descriptionFa: "اولویت‌بندی فوری باگ‌ها و هشدارهای امنیتی شامل عنوان، ترجمه، برچسب، شرح کوتاه، ساعت و لینک",
    fields: ["title", "title_fa_translation", "labels", "author", "description_excerpt", "timestamp", "repo_link"],
  },
  T4_MINIMAL_EXEC: {
    id: "T4_MINIMAL_EXEC",
    labelFa: "⚡ خلاصه مدیریتی ۳خطی",
    shortFa: "خلاصه مدیریتی ۳خطی (T4)",
    descriptionFa: "کارت فوق‌فشرده ۳خطی ویژه مدیران: خط ۱ عنوان و مخزن، خط ۲ مجری و ساعت، خط ۳ لینک مستقیم",
    fields: ["title", "author", "timestamp", "repo_link"],
  },
});

export const CUSTOM_FIELD_CATALOG = Object.freeze([
  { key: "repo_link", labelFa: "🔗 لینک مخزن/ایشو (repo_link)" },
  { key: "title", labelFa: "📌 عنوان (title)" },
  { key: "title_fa_translation", labelFa: "🌐 ترجمه فارسی (title_fa_translation)" },
  { key: "timestamp", labelFa: "🕒 ساعت و تاریخ (timestamp)" },
  { key: "author", labelFa: "👤 توسعه‌دهنده/ثبت‌کننده (author)" },
  { key: "labels", labelFa: "🏷 برچسب‌ها (labels)" },
  { key: "assignees_reviewers", labelFa: "👀 مسئولان و داوران (assignees_reviewers)" },
  { key: "diff_stats", labelFa: "📊 آمار تغییرات کد (diff_stats)" },
  { key: "xp_tier", labelFa: "🏆 امتیاز و سطح XP (xp_tier)" },
  { key: "description_excerpt", labelFa: "📝 خلاصه توضیحات (description_excerpt)" },
]);

export const VALID_CUSTOM_FIELD_KEYS = Object.freeze(CUSTOM_FIELD_CATALOG.map((f) => f.key));
export const VALID_EVENT_KEYS = Object.freeze(EVENT_TYPE_CATALOG.map((e) => e.key));

// Isolate-level dynamic bot UI caches (isolated per mock KV in unit tests)
if (!globalThis.__METARANG_DYNAMIC_UI_STATE) {
  globalThis.__METARANG_DYNAMIC_UI_STATE = createEmptyUiState();
}
const MOCK_UI_STATES = new WeakMap();

function createEmptyUiState() {
  return {
    subsIndexCache: { ids: null, exp: 0 },
    groupSubCache: new Map(), // chatId -> { value, exp }
    draftsByChat: new Map(), // chatId -> { config, updatedAt }
    adminAuthCache: new Map(), // `${chatId}:${userId}` -> { allowed, exp }
    rateBuckets: new Map(), // chatId -> { tokens, lastRefillMs, windowStartMs, windowCount, pendingEvents: [] }
  };
}

function isMockEnv(envObj) {
  const tok1 = String((envObj && envObj.BALE_BOT_TOKEN_1) || "");
  return !tok1 || tok1 === "t1" || tok1.startsWith("test-token");
}

export function getUiState(envObj) {
  if (!isMockEnv(envObj)) {
    return globalThis.__METARANG_DYNAMIC_UI_STATE;
  }
  if (envObj && envObj.REPO_REGISTRY_KV && typeof envObj.REPO_REGISTRY_KV === "object") {
    let st = MOCK_UI_STATES.get(envObj.REPO_REGISTRY_KV);
    if (!st) {
      st = createEmptyUiState();
      MOCK_UI_STATES.set(envObj.REPO_REGISTRY_KV, st);
    }
    return st;
  }
  return globalThis.__METARANG_DYNAMIC_UI_STATE;
}

export function resetDynamicUiGlobalState() {
  globalThis.__METARANG_DYNAMIC_UI_STATE = createEmptyUiState();
}

export function createDefaultGroupSubscription(chatId, botRole = "gov") {
  return {
    version: 1,
    chat_id: String(chatId),
    enabled: true,
    bot_role: resolveBotRole(botRole)?.role || "gov",
    scope: {
      mode: "all_repos",
      science_branches: [],
      repos: [],
    },
    events: {
      prs: true,
      bug_issues: true,
      all_issues: false,
      ci_failures: true,
      security_arbitration: true,
      xp_resumes: true,
      media_packages: false,
    },
    template: "T1_FULL_GOV",
    custom_fields_enabled: false,
    custom_fields: [...PRESET_TEMPLATES.T1_FULL_GOV.fields],
    rate_limit: {
      max_burst: DEFAULT_GROUP_RATE_LIMIT.max_burst,
      max_per_minute: DEFAULT_GROUP_RATE_LIMIT.max_per_minute,
    },
    updated_by: "",
    updated_at: new Date().toISOString(),
  };
}

export function normalizeGroupSubscription(raw, chatId, botRole = "gov") {
  const base = createDefaultGroupSubscription(chatId, botRole);
  if (!raw || typeof raw !== "object") return base;
  const scopeMode = ["all_repos", "incubating_repos", "science_branch", "specific_repo"].includes(raw.scope?.mode)
    ? raw.scope.mode
    : base.scope.mode;
  const branches = Array.isArray(raw.scope?.science_branches)
    ? [...new Set(raw.scope.science_branches.map((b) => String(b).trim()).filter(Boolean))].slice(0, MAX_SUBSCRIPTIONS_PER_GROUP)
    : [];
  const repos = Array.isArray(raw.scope?.repos)
    ? [...new Set(raw.scope.repos.map((r) => String(r).replace(/^WORLD-OF-METARANG\//i, "").trim()).filter(Boolean))].slice(0, MAX_SUBSCRIPTIONS_PER_GROUP)
    : [];
  const events = { ...base.events };
  if (raw.events && typeof raw.events === "object") {
    for (const k of VALID_EVENT_KEYS) {
      if (typeof raw.events[k] === "boolean") events[k] = raw.events[k];
    }
  }
  const tpl = PRESET_TEMPLATES[raw.template] ? raw.template : base.template;
  const fields = Array.isArray(raw.custom_fields)
    ? raw.custom_fields.filter((f) => VALID_CUSTOM_FIELD_KEYS.includes(f))
    : [...PRESET_TEMPLATES[tpl].fields];

  return {
    ...base,
    enabled: raw.enabled !== false,
    bot_role: resolveBotRole(raw.bot_role || botRole)?.role || "gov",
    scope: { mode: scopeMode, science_branches: branches, repos },
    events,
    template: tpl,
    custom_fields_enabled: Boolean(raw.custom_fields_enabled),
    custom_fields: fields.length > 0 ? [...new Set(fields)] : ["title", "repo_link"],
    rate_limit: {
      max_burst: Math.min(20, Math.max(1, Number(raw.rate_limit?.max_burst || base.rate_limit.max_burst))),
      max_per_minute: Math.min(30, Math.max(1, Number(raw.rate_limit?.max_per_minute || base.rate_limit.max_per_minute))),
    },
    updated_by: String(raw.updated_by || ""),
    updated_at: String(raw.updated_at || base.updated_at),
  };
}

export function resolveBotRole(roleParam) {
  const norm = String(roleParam || "").trim().toLowerCase();
  if (norm === "gov" || norm === "1" || norm === "bot1") return BOT_ROLES.gov;
  if (norm === "ci" || norm === "2" || norm === "bot2") return BOT_ROLES.ci;
  if (norm === "sec" || norm === "3" || norm === "bot3") return BOT_ROLES.sec;
  return null;
}

export function resolveBotTokenForRole(roleParam, env) {
  const info = resolveBotRole(roleParam);
  if (!info || !env) return "";
  return String(env[info.tokenEnvKey] || "").trim();
}

async function constantTimeEqualStrings(a, b) {
  const strA = String(a || "");
  const strB = String(b || "");
  if (!strA || !strB) return false;
  const enc = new TextEncoder();
  const [hA, hB] = await Promise.all([
    crypto.subtle.digest("SHA-256", enc.encode(strA)),
    crypto.subtle.digest("SHA-256", enc.encode(strB)),
  ]);
  const arrA = new Uint8Array(hA);
  const arrB = new Uint8Array(hB);
  if (arrA.length !== arrB.length) return false;
  let diff = 0;
  for (let i = 0; i < arrA.length; i++) diff |= arrA[i] ^ arrB[i];
  return diff === 0 && strA.length === strB.length;
}

export async function verifyBaleWebhookAuth(request, url, botRole, env) {
  const roleUpper = String(botRole || "").toUpperCase();
  const allowedSecrets = [
    env?.[`BALE_WEBHOOK_SECRET_${roleUpper}`],
    env?.BALE_WEBHOOK_SECRET,
    env?.ADMIN_SYNC_TOKEN,
  ].filter((v) => typeof v === "string" && v.trim().length > 0);

  if (allowedSecrets.length === 0) {
    return { ok: false, status: 503, error: "BALE_WEBHOOK_SECRET_NOT_CONFIGURED" };
  }

  const provided =
    request.headers.get("X-Bale-Secret-Token") ||
    request.headers.get("X-Telegram-Bot-Api-Secret-Token") ||
    url.searchParams.get("secret") ||
    "";

  if (!provided) {
    return { ok: false, status: 401, error: "MISSING_BALE_WEBHOOK_SECRET" };
  }

  for (const secret of allowedSecrets) {
    if (await constantTimeEqualStrings(provided.trim(), secret.trim())) {
      return { ok: true, status: 200 };
    }
  }
  return { ok: false, status: 401, error: "INVALID_BALE_WEBHOOK_SECRET" };
}

function getConfiguredSuperAdminUids(env) {
  const raw = String(env?.BALE_SUPER_ADMIN_UIDS || "").trim();
  const list = raw
    ? raw.split(/[\s,;]+/).map((s) => s.trim()).filter(Boolean)
    : [...DEFAULT_SUPER_ADMIN_UIDS];
  return new Set(list);
}

export async function verifyBaleGroupAdmin(chatId, userId, chatType, botToken, env) {
  const uid = String(userId || "").trim();
  const cid = String(chatId || "").trim();
  if (!uid || !cid) {
    return { authorized: false, reason: "MISSING_CHAT_OR_USER_ID" };
  }

  const superAdmins = getConfiguredSuperAdminUids(env);
  if (superAdmins.has(uid)) {
    return { authorized: true, role: "super_admin" };
  }

  // In private chats, restrict configuration strictly to org super-admins
  if (String(chatType || "").toLowerCase() === "private") {
    return { authorized: false, reason: "PRIVATE_CHAT_REQUIRES_SUPER_ADMIN" };
  }

  const uiState = getUiState(env);
  const cacheKey = `${cid}:${uid}`;
  const now = Date.now();
  const cached = uiState.adminAuthCache.get(cacheKey);
  if (cached && cached.exp > now) {
    return { authorized: cached.authorized, role: cached.role || "cached" };
  }

  if (!botToken) {
    return { authorized: false, reason: "BOT_TOKEN_NOT_CONFIGURED" };
  }

  try {
    const resp = await fetch(`${BALE_API_BASE}${botToken}/getChatMember`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chat_id: cid, user_id: Number(uid) || uid }),
    });
    if (!resp.ok) {
      return { authorized: false, reason: `GET_CHAT_MEMBER_HTTP_${resp.status}` };
    }
    const data = await resp.json();
    const status = String(data?.result?.status || "").toLowerCase();
    const authorized = status === "creator" || status === "administrator";
    uiState.adminAuthCache.set(cacheKey, {
      authorized,
      role: status || "member",
      exp: now + ADMIN_AUTH_CACHE_TTL_MS,
    });
    if (uiState.adminAuthCache.size > 1000) {
      const oldest = uiState.adminAuthCache.keys().next().value;
      if (oldest !== undefined) uiState.adminAuthCache.delete(oldest);
    }
    return { authorized, role: status || "member" };
  } catch (err) {
    return { authorized: false, reason: `GET_CHAT_MEMBER_ERROR:${String(err?.message || err)}` };
  }
}

// ==============================================================================
// SAFE-KV PERSISTENCE (30-MINUTE ISOLATE CACHE + SAVE-ON-CLICK ONLY)
// ==============================================================================

export async function loadGroupSubscription(chatId, env, botRole = "gov") {
  const cid = String(chatId);
  const uiState = getUiState(env);
  const now = Date.now();
  const cached = uiState.groupSubCache.get(cid);
  if (cached && cached.exp > now) {
    return cached.value;
  }

  const safeKv = createSafeKV(env);
  const raw = await safeKv.get(`group_sub:${cid}`);
  let parsed = null;
  if (raw) {
    try {
      parsed = normalizeGroupSubscription(JSON.parse(raw), cid, botRole);
    } catch {
      parsed = null;
    }
  }
  uiState.groupSubCache.set(cid, { value: parsed, exp: now + GROUP_SUB_CACHE_TTL_MS });
  return parsed;
}

export async function saveGroupSubscription(config, env) {
  const cid = String(config.chat_id);
  const normalized = normalizeGroupSubscription(
    { ...config, updated_at: new Date().toISOString() },
    cid,
    config.bot_role || "gov"
  );
  const safeKv = createSafeKV(env);
  const uiState = getUiState(env);
  const now = Date.now();

  // Persist compact JSON document under group_sub:<chat_id>
  const putRes = await safeKv.put(`group_sub:${cid}`, JSON.stringify(normalized));
  uiState.groupSubCache.set(cid, { value: normalized, exp: now + GROUP_SUB_CACHE_TTL_MS });

  // Update group_subs_index ONLY when chat_id membership changes
  const currentIds = await loadGroupSubsIndex(env);
  const idSet = new Set(currentIds);
  const changed = !idSet.has(cid);
  if (changed) {
    idSet.add(cid);
    const nextIds = [...idSet];
    await safeKv.put("group_subs_index", JSON.stringify(nextIds));
    uiState.subsIndexCache = { ids: nextIds, exp: now + GROUP_SUB_CACHE_TTL_MS };
  }

  return { ok: true, saved: normalized, kv_fallback: Boolean(putRes?.fallback), index_updated: changed };
}

export async function loadGroupSubsIndex(env) {
  const uiState = getUiState(env);
  const now = Date.now();
  if (Array.isArray(uiState.subsIndexCache?.ids) && uiState.subsIndexCache.exp > now) {
    return uiState.subsIndexCache.ids;
  }

  const safeKv = createSafeKV(env);
  const raw = await safeKv.get("group_subs_index");
  let ids = [];
  if (raw) {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        ids = [...new Set(parsed.map((x) => String(x).trim()).filter(Boolean))];
      }
    } catch {
      ids = [];
    }
  }
  uiState.subsIndexCache = { ids, exp: now + GROUP_SUB_CACHE_TTL_MS };
  return ids;
}

export async function getAllActiveGroupSubscriptions(env) {
  const ids = await loadGroupSubsIndex(env);
  if (ids.length === 0) return [];
  const subs = [];
  for (const cid of ids) {
    const sub = await loadGroupSubscription(cid, env);
    if (sub && sub.enabled !== false) {
      subs.push(sub);
    }
  }
  return subs;
}

// ==============================================================================
// INLINE KEYBOARD BUILDERS (/config & /templates)
// ==============================================================================

function formatScopeSummaryFa(scope) {
  const mode = scope?.mode || "all_repos";
  if (mode === "all_repos") return "🌐 همه مخازن سازمان (All Repos)";
  if (mode === "incubating_repos") return "🌱 مخازن تازه‌تأسیس (Incubating / New Repos)";
  if (mode === "science_branch") {
    const list = (scope.science_branches || []).length ? scope.science_branches.join("، ") : "هیچ شاخه‌ای انتخاب نشده";
    return `🧬 شاخه علمی مشخص: ${list}`;
  }
  if (mode === "specific_repo") {
    const list = (scope.repos || []).length ? scope.repos.join("، ") : "هیچ مخزنی انتخاب نشده";
    return `📦 مخازن انتخابی: ${list}`;
  }
  return "🌐 همه مخازن";
}

function formatEnabledEventsSummaryFa(events) {
  const active = EVENT_TYPE_CATALOG.filter((e) => Boolean(events?.[e.key])).map((e) => e.shortFa);
  return active.length > 0 ? active.join(" | ") : "هیچ رویدادی فعال نیست";
}

export function buildConfigMenuMessage(draft, view = "home", page = 0) {
  const tplObj = PRESET_TEMPLATES[draft.template] || PRESET_TEMPLATES.T1_FULL_GOV;
  const activeFields = draft.custom_fields_enabled ? draft.custom_fields : tplObj.fields;
  const statusBadge = draft.enabled ? "🟢 فعال" : "🔕 موقتاً غیرفعال";

  if (view === "scope") {
    const mode = draft.scope.mode;
    const text = [
      `🎯 انتخاب دامنه مخازن (Scope Filter)`,
      `━━━━━━━━━━━━━━━━━━━━`,
      `دامنه فعلی: ${formatScopeSummaryFa(draft.scope)}`,
      `سقف انتخاب هم‌زمان: حداکثر ${MAX_SUBSCRIPTIONS_PER_GROUP} مخزن یا شاخه`,
      ``,
      `یکی از حالت‌های زیر را انتخاب کنید:`,
    ].join("\n");
    return {
      text,
      reply_markup: {
        inline_keyboard: [
          [{ text: `${mode === "all_repos" ? "✅" : "⬜"} 🌐 همه مخازن (All Repos)`, callback_data: "cfg:sc:all" }],
          [{ text: `${mode === "incubating_repos" ? "✅" : "⬜"} 🌱 مخازن تازه‌تأسیس (Incubating)`, callback_data: "cfg:sc:inc" }],
          [{ text: `${mode === "science_branch" ? "✅" : "⬜"} 🧬 شاخه علمی مشخص (Science Branch)`, callback_data: "cfg:sc:br" }],
          [{ text: `${mode === "specific_repo" ? "✅" : "⬜"} 📦 مخزن انتخابی (Specific Repo)`, callback_data: "cfg:sc:repo:0" }],
          [{ text: "🔙 بازگشت به منوی اصلی", callback_data: "cfg:home" }],
        ],
      },
    };
  }

  if (view === "branches") {
    const selected = new Set(draft.scope.science_branches || []);
    const rows = [];
    for (let i = 0; i < SCIENCE_BRANCH_CATALOG.length; i += 2) {
      const row = SCIENCE_BRANCH_CATALOG.slice(i, i + 2).map((b) => ({
        text: `${selected.has(b.slug) ? "✅" : "⬜"} ${b.shortFa}`,
        callback_data: `cfg:br:${b.slug}`,
      }));
      rows.push(row);
    }
    rows.push([
      { text: "🔙 تغییر حالت دامنه", callback_data: "cfg:scope" },
      { text: "🏠 منوی اصلی", callback_data: "cfg:home" },
    ]);
    const text = [
      `🧬 انتخاب شاخه علمی (Science Branch)`,
      `━━━━━━━━━━━━━━━━━━━━`,
      `شاخه‌های انتخاب‌شده (${selected.size}/${MAX_SUBSCRIPTIONS_PER_GROUP}): ${[...selected].join("، ") || "هنوز انتخاب نشده"}`,
      `روی هر شاخه کلیک کنید تا فعال/غیرفعال شود:`,
    ].join("\n");
    return { text, reply_markup: { inline_keyboard: rows } };
  }

  if (view === "repos") {
    const pageSize = 8;
    const totalPages = Math.max(1, Math.ceil(ALL_BUNDLED_REPOS.length / pageSize));
    const safePage = Math.min(Math.max(0, Number(page) || 0), totalPages - 1);
    const slice = ALL_BUNDLED_REPOS.slice(safePage * pageSize, (safePage + 1) * pageSize);
    const selected = new Set(draft.scope.repos || []);
    const rows = [];
    for (let i = 0; i < slice.length; i += 2) {
      rows.push(
        slice.slice(i, i + 2).map((repoSlug) => ({
          text: `${selected.has(repoSlug) ? "✅" : "⬜"} ${repoSlug}`,
          callback_data: `cfg:rp:${repoSlug}`,
        }))
      );
    }
    const navRow = [];
    if (safePage > 0) navRow.push({ text: "◀️ صفحه قبل", callback_data: `cfg:sc:repo:${safePage - 1}` });
    if (safePage < totalPages - 1) navRow.push({ text: "صفحه بعد ▶️", callback_data: `cfg:sc:repo:${safePage + 1}` });
    if (navRow.length) rows.push(navRow);
    rows.push([
      { text: "🔙 تغییر حالت دامنه", callback_data: "cfg:scope" },
      { text: "🏠 منوی اصلی", callback_data: "cfg:home" },
    ]);
    const text = [
      `📦 انتخاب مخزن اختصاصی (صفحه ${safePage + 1} از ${totalPages})`,
      `━━━━━━━━━━━━━━━━━━━━`,
      `مخازن انتخاب‌شده (${selected.size}/${MAX_SUBSCRIPTIONS_PER_GROUP}): ${[...selected].join("، ") || "هنوز انتخاب نشده"}`,
      `💡 میان‌بر سریع: /config repo web-nextjs`,
    ].join("\n");
    return { text, reply_markup: { inline_keyboard: rows } };
  }

  if (view === "events") {
    const rows = EVENT_TYPE_CATALOG.map((ev) => [
      {
        text: `${draft.events?.[ev.key] ? "✅" : "⬜"} ${ev.labelFa}`,
        callback_data: `cfg:ev:${ev.key}`,
      },
    ]);
    rows.push([{ text: "🔙 بازگشت به منوی اصلی", callback_data: "cfg:home" }]);
    const text = [
      `⚡ فیلتر نوع رویدادها (Event Filter)`,
      `━━━━━━━━━━━━━━━━━━━━`,
      `رویدادهای فعال فعلی: ${formatEnabledEventsSummaryFa(draft.events)}`,
      `با کلیک روی هر گزینه، دریافت آن رویداد را روشن یا خاموش کنید:`,
    ].join("\n");
    return { text, reply_markup: { inline_keyboard: rows } };
  }

  if (view === "templates") {
    const rows = Object.values(PRESET_TEMPLATES).map((t) => [
      {
        text: `${!draft.custom_fields_enabled && draft.template === t.id ? "✅" : "⬜"} ${t.labelFa}`,
        callback_data: `cfg:tp:${t.id}`,
      },
    ]);
    rows.push([{ text: "🎛️ سفارشی‌سازی دقیق فیلدها (Custom Fields)", callback_data: "cfg:fields" }]);
    rows.push([
      { text: "👁 پیش‌نمایش نمونه اعلان", callback_data: "cfg:preview" },
      { text: "🏠 منوی اصلی", callback_data: "cfg:home" },
    ]);
    const text = [
      `🎨 تمپلیت‌های آماده اعلان (Preset Templates)`,
      `━━━━━━━━━━━━━━━━━━━━`,
      `قالب فعال فعلی: ${draft.custom_fields_enabled ? "🎛️ فیلدساز سفارشی" : tplObj.labelFa}`,
      ``,
      `1️⃣ T1_FULL_GOV: ${PRESET_TEMPLATES.T1_FULL_GOV.descriptionFa}`,
      `2️⃣ T2_DEV_PR_FOCUS: ${PRESET_TEMPLATES.T2_DEV_PR_FOCUS.descriptionFa}`,
      `3️⃣ T3_BUG_SECURITY_TRIAGE: ${PRESET_TEMPLATES.T3_BUG_SECURITY_TRIAGE.descriptionFa}`,
      `4️⃣ T4_MINIMAL_EXEC: ${PRESET_TEMPLATES.T4_MINIMAL_EXEC.descriptionFa}`,
    ].join("\n");
    return { text, reply_markup: { inline_keyboard: rows } };
  }

  if (view === "fields") {
    const selected = new Set(draft.custom_fields || []);
    const rows = [];
    for (let i = 0; i < CUSTOM_FIELD_CATALOG.length; i += 2) {
      rows.push(
        CUSTOM_FIELD_CATALOG.slice(i, i + 2).map((f) => ({
          text: `${selected.has(f.key) ? "✅" : "⬜"} ${f.labelFa.split(" (")[0]}`,
          callback_data: `cfg:fld:${f.key}`,
        }))
      );
    }
    rows.push([
      {
        text: draft.custom_fields_enabled
          ? "🎛️ حالت فیلد سفارشی: روشن (کلیک برای بازگشت به تمپلیت)"
          : "🎛️ فعال‌سازی حالت فیلدهای سفارشی",
        callback_data: "cfg:fld_mode",
      },
    ]);
    rows.push([
      { text: "👁 پیش‌نمایش نمونه اعلان", callback_data: "cfg:preview" },
      { text: "💾 ذخیره و فعال‌سازی", callback_data: "cfg:save" },
    ]);
    rows.push([{ text: "🔙 بازگشت به منوی اصلی", callback_data: "cfg:home" }]);
    const text = [
      `🎛️ سفارشی‌سازی فیلدهای کارت اعلان (Custom Field Builder)`,
      `━━━━━━━━━━━━━━━━━━━━`,
      `وضعیت فیلدساز سفارشی: ${draft.custom_fields_enabled ? "✅ فعال (فقط فیلدهای تیک‌خورده نمایش داده می‌شوند)" : "⬜ غیرفعال (تابع تمپلیت آماده)"}`,
      `فیلدهای انتخاب‌شده (${selected.size}/10): ${[...selected].join(", ")}`,
      ``,
      `💡 مثال: برای نمایش فقط «عنوان + لینک + ساعت» روی باگ‌ها، فقط تیک title، repo_link و timestamp را روشن نگه دارید.`,
    ].join("\n");
    return { text, reply_markup: { inline_keyboard: rows } };
  }

  // Default: HOME dashboard
  const text = [
    `⚙️ پنل پیکربندی هوشمند اعلان‌های WORLD-OF-METARANG`,
    `━━━━━━━━━━━━━━━━━━━━`,
    `📍 شناسه گروه: ${draft.chat_id} | وضعیت: ${statusBadge}`,
    `🎯 دامنه مخازن: ${formatScopeSummaryFa(draft.scope)}`,
    `⚡ رویدادهای فعال: ${formatEnabledEventsSummaryFa(draft.events)}`,
    `🎨 قالب کارت: ${draft.custom_fields_enabled ? `🎛️ سفارشی (${activeFields.length} فیلد)` : tplObj.labelFa}`,
    `🛡️ ضدشلوغی (Rate Limit): حداکثر ${draft.rate_limit.max_burst} پیام آنی / ${draft.rate_limit.max_per_minute} پیام در دقیقه + تجمیع خودکار`,
    `━━━━━━━━━━━━━━━━━━━━`,
    `تغییرات تا پیش از کلیک روی «💾 ذخیره و فعال‌سازی» فقط در حافظه موقت هستند (۰ نوشتن KV).`,
  ].join("\n");

  return {
    text,
    reply_markup: {
      inline_keyboard: [
        [
          { text: "🎯 دامنه مخازن (Scope)", callback_data: "cfg:scope" },
          { text: "⚡ نوع رویدادها (Events)", callback_data: "cfg:events" },
        ],
        [
          { text: "🎨 تمپلیت‌های آماده (۴ قالب)", callback_data: "cfg:templates" },
          { text: "🎛️ سفارشی‌سازی فیلدها", callback_data: "cfg:fields" },
        ],
        [{ text: "👁 پیش‌نمایش نمونه اعلان", callback_data: "cfg:preview" }],
        [
          { text: "💾 ذخیره و فعال‌سازی", callback_data: "cfg:save" },
          { text: draft.enabled ? "🔕 توقف موقت" : "🔔 فعال‌سازی مجدد", callback_data: "cfg:toggle_enabled" },
        ],
      ],
    },
  };
}

// ==============================================================================
// CARD RENDERER (4 PRESET TEMPLATES + GRANULAR CUSTOM FIELDS)
// ==============================================================================

function formatJalaliCompact(date = new Date()) {
  try {
    return new Intl.DateTimeFormat("fa-IR-u-ca-persian", {
      timeZone: "Asia/Tehran",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: false,
    }).format(date);
  } catch {
    return date.toISOString();
  }
}

export function buildSampleEventForConfig(config) {
  const sampleRepo = config?.scope?.mode === "specific_repo" && config.scope.repos?.length
    ? config.scope.repos[0]
    : "web-nextjs";
  const events = config?.events || {};
  const isBugOnly = Boolean(events.bug_issues) && !events.prs && !events.all_issues;
  const nowFa = formatJalaliCompact(new Date());

  if (isBugOnly) {
    return {
      event_category: "bug_issues",
      event_badge_fa: "🐛 باگ جدید",
      repo: sampleRepo,
      repo_full_name: `WORLD-OF-METARANG/${sampleRepo}`,
      project_title_fa: KV_SEED_FALLBACK[`repo:${sampleRepo}`]?.project_title_fa || sampleRepo,
      number: 142,
      title: "Fix Hydration mismatch on Dark RTL header",
      title_fa_translation: "رفع ناهماهنگی Hydration در هدر راست‌به‌چپ حالت تاریک",
      author: "hosseinqadiri",
      timestamp: nowFa,
      repo_link: `https://github.com/WORLD-OF-METARANG/${sampleRepo}/issues/142`,
      labels: "kind:bug، priority:high، domain:nextjs",
      assignees_reviewers: "hosseinqadiri",
      diff_stats: "",
      xp_tier: "L3-advanced (+500 XP پایه)",
      description_excerpt: "گزارش خطای Hydration در حالت تاریک و زبان فارسی هنگام بارگذاری اولیه منوی ناوبری.",
    };
  }

  return {
    event_category: "prs",
    event_badge_fa: "🔀 پول‌ریکوئست باز شد",
    repo: sampleRepo,
    repo_full_name: `WORLD-OF-METARANG/${sampleRepo}`,
    project_title_fa: KV_SEED_FALLBACK[`repo:${sampleRepo}`]?.project_title_fa || sampleRepo,
    number: 248,
    title: "feat(auth): integrate Time-Tunnel SSO PKCE session refresh",
    title_fa_translation: "یکپارچه‌سازی تازه‌سازی نشست PKCE سامانه تونل زمان",
    author: "hosseinqadiri",
    timestamp: nowFa,
    repo_link: `https://github.com/WORLD-OF-METARANG/${sampleRepo}/pull/248`,
    labels: "domain:nextjs، tier:L4-architect، track:open-source",
    assignees_reviewers: "hosseinqadiri | 🤖 شورای داوری ۵گانه [✅ تأیید اجماع (5/5)]",
    diff_stats: "+184 اضافه / -29 حذف | 6 فایل تغییریافته (feat/sso-pkce ⬅️ main)",
    xp_tier: "L4-architect (+1000 XP پایه)",
    description_excerpt: "پیاده‌سازی جریان امن OAuth 2.1 PKCE همراه با تست واحد و عبور از چهار گیت Zero-Override.",
  };
}

export function renderSubscriptionCard(eventData, config) {
  const repo = String(eventData.repo || "task-hub").replace(/^WORLD-OF-METARANG\//i, "");
  const badge = eventData.event_badge_fa || "📣 رویداد گیت‌هاب";
  const numPart = eventData.number ? ` #${eventData.number}` : "";
  const title = String(eventData.title || "").trim();
  const titleFa = String(eventData.title_fa_translation || "").trim();
  const timestamp = String(eventData.timestamp || formatJalaliCompact(new Date()));
  const repoLink = String(eventData.repo_link || `https://github.com/WORLD-OF-METARANG/${repo}`);
  const author = String(eventData.author || "").trim();
  const labels = String(eventData.labels || "").trim();
  const assigneesReviewers = String(eventData.assignees_reviewers || "").trim();
  const diffStats = String(eventData.diff_stats || "").trim();
  const xpTier = String(eventData.xp_tier || "").trim();
  const excerpt = String(eventData.description_excerpt || "").trim();

  // Granular Custom Field Builder mode: render ONLY explicitly enabled fields!
  if (config?.custom_fields_enabled) {
    const selected = new Set(Array.isArray(config.custom_fields) ? config.custom_fields : ["title", "repo_link"]);
    const lines = [`${badge} | ${repo}${numPart}`];
    if (selected.has("title") && title) lines.push(`📌 عنوان: ${title}`);
    if (selected.has("title_fa_translation") && titleFa && titleFa !== title) lines.push(`🌐 ترجمه: ${titleFa}`);
    if (selected.has("author") && author) lines.push(`👤 توسعه‌دهنده: ${author}`);
    if (selected.has("labels") && labels) lines.push(`🏷 برچسب‌ها: ${labels}`);
    if (selected.has("assignees_reviewers") && assigneesReviewers) lines.push(`👀 مسئولان و داوران: ${assigneesReviewers}`);
    if (selected.has("diff_stats") && diffStats) lines.push(`📊 آمار تغییرات: ${diffStats}`);
    if (selected.has("xp_tier") && xpTier) lines.push(`🏆 امتیاز و سطح: ${xpTier}`);
    if (selected.has("description_excerpt") && excerpt) lines.push(`📝 خلاصه: ${excerpt.slice(0, 260)}`);
    if (selected.has("timestamp") && timestamp) lines.push(`🕒 ساعت: ${timestamp}`);
    if (selected.has("repo_link") && repoLink) lines.push(`🔗 لینک: ${repoLink}`);
    return lines.join("\n");
  }

  const templateId = PRESET_TEMPLATES[config?.template] ? config.template : "T1_FULL_GOV";

  // T4_MINIMAL_EXEC: strict 3-line executive summary
  if (templateId === "T4_MINIMAL_EXEC") {
    const line1 = `${badge} | ${repo}${numPart}: ${title || "رویداد جدید"}`;
    const metaPart = xpTier
      ? `👤 ${author || "تیم متارنگ"} | 🏆 ${xpTier} | 🕒 ${timestamp}`
      : `👤 ${author || "تیم متارنگ"} | 🕒 ${timestamp}`;
    const line3 = `🔗 ${repoLink}`;
    return [line1, metaPart, line3].join("\n");
  }

  // T2_DEV_PR_FOCUS: technical PR & code arbitration focus
  if (templateId === "T2_DEV_PR_FOCUS") {
    const lines = [
      `💻 ${badge} | ${repo}${numPart}`,
      `━━━━━━━━━━━━━━━━━━━━`,
      `📌 عنوان: ${title || "-"}`,
    ];
    if (author) lines.push(`👤 توسعه‌دهنده: ${author}`);
    if (diffStats) lines.push(`📊 آمار تغییرات کد: ${diffStats}`);
    if (assigneesReviewers) lines.push(`👀 داوران و مسئولان: ${assigneesReviewers}`);
    if (labels) lines.push(`🏷 برچسب‌ها: ${labels}`);
    lines.push(`🕒 زمان: ${timestamp}`);
    lines.push(`🔗 بررسی کد: ${repoLink}`);
    return lines.join("\n");
  }

  // T3_BUG_SECURITY_TRIAGE: rapid bug & security triage
  if (templateId === "T3_BUG_SECURITY_TRIAGE") {
    const lines = [
      `🚨 ${badge} | ${repo}${numPart}`,
      `━━━━━━━━━━━━━━━━━━━━`,
      `📌 عنوان: ${title || "-"}`,
    ];
    if (titleFa && titleFa !== title) lines.push(`🌐 ترجمه: ${titleFa}`);
    if (labels) lines.push(`🏷 برچسب‌ها و اولویت: ${labels}`);
    if (author) lines.push(`👤 گزارش‌دهنده: ${author}`);
    if (excerpt) lines.push(`📝 چکیده فنی: ${excerpt.slice(0, 260)}`);
    lines.push(`🕒 زمان ثبت: ${timestamp}`);
    lines.push(`🔗 اقدام فوری: ${repoLink}`);
    return lines.join("\n");
  }

  // T1_FULL_GOV: full 11-field governance card
  const projectFa = eventData.project_title_fa || KV_SEED_FALLBACK[`repo:${repo}`]?.project_title_fa || repo;
  const lines = [
    `${badge} | ${projectFa}`,
    `━━━━━━━━━━━━━━━━━━━━`,
    `📦 مخزن: WORLD-OF-METARANG/${repo}${numPart}`,
    `📌 عنوان: ${title || "-"}`,
  ];
  if (titleFa && titleFa !== title) lines.push(`🌐 ترجمه فارسی: ${titleFa}`);
  if (author) lines.push(`👤 توسعه‌دهنده / مجری: ${author}`);
  if (labels) lines.push(`🏷 برچسب‌ها: ${labels}`);
  if (assigneesReviewers) lines.push(`👀 مسئولان و داوران: ${assigneesReviewers}`);
  if (diffStats) lines.push(`📊 آمار تغییرات کد: ${diffStats}`);
  if (xpTier) lines.push(`🏆 امتیاز و سطح XP: ${xpTier}`);
  if (excerpt) lines.push(`📝 شرح و چکیده: ${excerpt.slice(0, 420)}`);
  lines.push(`🕒 زمان رویداد: ${timestamp}`);
  lines.push(`━━━━━━━━━━━━━━━━━━━━`);
  lines.push(`🔗 لینک مستقیم گیت‌هاب: ${repoLink}`);
  return lines.join("\n");
}

// ==============================================================================
// SCOPE + EVENT SUBSCRIPTION MATCHING
// ==============================================================================

export function isIncubatingOrNewRepo(repoSlug, eventMeta = {}) {
  const clean = String(repoSlug || "").replace(/^WORLD-OF-METARANG\//i, "").trim().toLowerCase();
  if (!clean) return false;
  if (eventMeta.is_incubating === true || String(eventMeta.lifecycle || "").toLowerCase() === "incubating") {
    return true;
  }
  return !Object.prototype.hasOwnProperty.call(KV_SEED_FALLBACK, `repo:${clean}`);
}

export function resolveRepoScienceBranch(repoSlug, eventMeta = {}) {
  if (eventMeta.science_branch) return String(eventMeta.science_branch).trim().toLowerCase();
  const clean = String(repoSlug || "").replace(/^WORLD-OF-METARANG\//i, "").trim().toLowerCase();
  return REPO_SCIENCE_BRANCH_MAP[clean] || "governance-task-ledger";
}

export function matchSubscriptionForEvent(subscription, eventData) {
  if (!subscription || subscription.enabled === false) return false;
  if (!eventData || !eventData.event_category) return false;

  // 1. Event filter match
  const cat = String(eventData.event_category);
  const ev = subscription.events || {};
  let eventMatches = Boolean(ev[cat]);
  // Special semantics: subscribing to `all_issues` ALSO receives `bug_issues`
  if (cat === "bug_issues" && ev.all_issues) {
    eventMatches = true;
  }
  // If an issue is a bug AND subscription enabled bug_issues, match even if event_category was normalized as all_issues
  if (eventData.is_bug_issue && ev.bug_issues) {
    eventMatches = true;
  }
  if (!eventMatches) return false;

  // 2. Scope filter match
  const repoSlug = String(eventData.repo || "").replace(/^WORLD-OF-METARANG\//i, "").trim().toLowerCase();
  const scope = subscription.scope || { mode: "all_repos" };
  if (scope.mode === "all_repos") return true;
  if (scope.mode === "incubating_repos") {
    return isIncubatingOrNewRepo(repoSlug, eventData);
  }
  if (scope.mode === "science_branch") {
    const branch = resolveRepoScienceBranch(repoSlug, eventData);
    const allowedBranches = (scope.science_branches || []).map((b) => String(b).trim().toLowerCase());
    return allowedBranches.includes(branch);
  }
  if (scope.mode === "specific_repo") {
    const allowedRepos = (scope.repos || []).map((r) => String(r).replace(/^WORLD-OF-METARANG\//i, "").trim().toLowerCase());
    return allowedRepos.includes(repoSlug);
  }
  return false;
}

// ==============================================================================
// PER-GROUP ANTI-DISRUPTION TOKEN-BUCKET RATE LIMITER + DIGEST COALESCING
// ==============================================================================

export function formatGroupDigestCard(chatId, events = [], timestampFa = formatJalaliCompact(new Date())) {
  const lines = [
    `📦 خلاصه تجمیعی اعلان‌ها (سپر ضدشلوغی گروه) — ${events.length} رویداد`,
    `━━━━━━━━━━━━━━━━━━━━`,
  ];
  for (const item of events.slice(0, 12)) {
    const repo = item.repo || "task-hub";
    const num = item.number ? ` #${item.number}` : "";
    const badge = item.event_badge_fa || "📣";
    const title = String(item.title || "رویداد").slice(0, 90);
    const url = item.repo_link || "";
    lines.push(`▫️ ${badge} [${repo}${num}] ${title}${url ? ` — ${url}` : ""}`);
  }
  if (events.length > 12) {
    lines.push(`... و ${events.length - 12} رویداد دیگر`);
  }
  lines.push(`━━━━━━━━━━━━━━━━━━━━`);
  lines.push(`🕒 زمان تجمیع: ${timestampFa} | شناسه گروه: ${chatId}`);
  return lines.join("\n");
}

export function evaluateGroupRateLimit(chatId, eventData, env, rateConfig = {}, nowMs = Date.now()) {
  const cid = String(chatId);
  const maxBurst = Math.max(1, Number(rateConfig.max_burst || DEFAULT_GROUP_RATE_LIMIT.max_burst));
  const maxPerMinute = Math.max(1, Number(rateConfig.max_per_minute || DEFAULT_GROUP_RATE_LIMIT.max_per_minute));
  const digestThreshold = Math.max(2, Number(rateConfig.digest_flush_threshold || DEFAULT_GROUP_RATE_LIMIT.digest_flush_threshold));
  const uiState = getUiState(env);

  let bucket = uiState.rateBuckets.get(cid);
  if (!bucket) {
    bucket = {
      tokens: maxBurst,
      lastRefillMs: nowMs,
      windowStartMs: nowMs,
      windowCount: 0,
      pendingEvents: [],
    };
    uiState.rateBuckets.set(cid, bucket);
  }

  // Refill token bucket based on elapsed time
  const elapsedMs = Math.max(0, nowMs - bucket.lastRefillMs);
  const refillRatePerMs = maxPerMinute / 60_000;
  if (elapsedMs > 0) {
    bucket.tokens = Math.min(maxBurst, bucket.tokens + elapsedMs * refillRatePerMs);
    bucket.lastRefillMs = nowMs;
  }

  // Reset rolling 60s window if expired
  if (nowMs - bucket.windowStartMs >= 60_000) {
    bucket.windowStartMs = nowMs;
    bucket.windowCount = 0;
  }

  if (bucket.tokens >= 1 && bucket.windowCount < maxPerMinute) {
    bucket.tokens -= 1;
    bucket.windowCount += 1;
    return {
      action: "send_now",
      remaining_tokens: Math.floor(bucket.tokens),
      window_count: bucket.windowCount,
      pending_digest_count: bucket.pendingEvents.length,
    };
  }

  // Rate limit reached -> coalesce into compact digest buffer (capped at 25)
  bucket.pendingEvents.push({
    repo: eventData?.repo || "task-hub",
    number: eventData?.number || null,
    event_badge_fa: eventData?.event_badge_fa || "📣",
    title: eventData?.title || "",
    repo_link: eventData?.repo_link || "",
  });
  if (bucket.pendingEvents.length > 25) {
    bucket.pendingEvents.shift();
  }

  if (bucket.pendingEvents.length >= digestThreshold) {
    const flushed = bucket.pendingEvents.splice(0, bucket.pendingEvents.length);
    const digestText = formatGroupDigestCard(cid, flushed);
    return {
      action: "send_digest",
      coalesced_count: flushed.length,
      digest_text: digestText,
      window_count: bucket.windowCount,
    };
  }

  return {
    action: "coalesced",
    pending_digest_count: bucket.pendingEvents.length,
    window_count: bucket.windowCount,
  };
}

export function flushPendingGroupDigest(chatId, env) {
  const cid = String(chatId);
  const uiState = getUiState(env);
  const bucket = uiState.rateBuckets.get(cid);
  if (!bucket || bucket.pendingEvents.length === 0) return null;
  const flushed = bucket.pendingEvents.splice(0, bucket.pendingEvents.length);
  return {
    coalesced_count: flushed.length,
    digest_text: formatGroupDigestCard(cid, flushed),
  };
}

// ==============================================================================
// FAN-OUT DISPATCH TO DYNAMICALLY SUBSCRIBED GROUPS
// ==============================================================================

export async function dispatchToSubscribedGroups(eventData, env, sendFn, options = {}) {
  if (!eventData || !eventData.event_category) return [];
  const skipChats = new Set((options.alreadyNotifiedChatIds || []).map((x) => String(x)));
  const subs = await getAllActiveGroupSubscriptions(env);
  if (subs.length === 0) return [];

  const results = [];
  for (const sub of subs) {
    const cid = String(sub.chat_id);
    if (skipChats.has(cid)) continue;
    if (!matchSubscriptionForEvent(sub, eventData)) continue;

    const rl = evaluateGroupRateLimit(cid, eventData, env, sub.rate_limit);
    if (rl.action === "coalesced") {
      results.push({ chat_id: cid, action: "coalesced", pending_digest_count: rl.pending_digest_count });
      continue;
    }

    const messageText = rl.action === "send_digest"
      ? rl.digest_text
      : renderSubscriptionCard(eventData, sub);

    const forcedBotIdx = resolveBotRole(sub.bot_role)?.index ?? null;
    const sendRes = await sendFn(
      cid,
      messageText,
      env,
      {
        repoName: eventData.repo || "task-hub",
        eventType: rl.action === "send_digest" ? "group_digest" : `dynamic_${eventData.event_category}`,
        deliveryId: eventData.delivery_id || `dyn-${Date.now()}`,
      },
      forcedBotIdx
    );
    results.push({
      chat_id: cid,
      action: rl.action,
      ok: Boolean(sendRes?.ok),
      template: sub.custom_fields_enabled ? "CUSTOM_FIELDS" : sub.template,
    });
  }
  return results;
}

// ==============================================================================
// BALE BOT WEBHOOK HANDLER: POST /bale/webhook/:botRole
// ==============================================================================

async function callBaleBotApi(botToken, method, payload) {
  if (!botToken) return { ok: false, error: "BOT_TOKEN_NOT_CONFIGURED" };
  try {
    const res = await fetch(`${BALE_API_BASE}${botToken}/${method}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const text = await res.text();
    let parsed = null;
    try {
      parsed = JSON.parse(text);
    } catch {}
    return { ok: res.ok && parsed?.ok !== false, status: res.status, data: parsed, raw: text.slice(0, 200) };
  } catch (err) {
    return { ok: false, error: String(err?.message || err) };
  }
}

async function getOrInitDraft(chatId, botRole, env) {
  const cid = String(chatId);
  const uiState = getUiState(env);
  const existingDraft = uiState.draftsByChat.get(cid);
  if (existingDraft && Date.now() - existingDraft.updatedAt < GROUP_SUB_CACHE_TTL_MS) {
    return existingDraft.config;
  }
  const saved = await loadGroupSubscription(cid, env, botRole);
  const draft = saved ? JSON.parse(JSON.stringify(saved)) : createDefaultGroupSubscription(cid, botRole);
  uiState.draftsByChat.set(cid, { config: draft, updatedAt: Date.now() });
  return draft;
}

export async function handleBaleBotWebhook(request, url, botRoleParam, env) {
  const roleInfo = resolveBotRole(botRoleParam);
  if (!roleInfo) {
    return new Response(JSON.stringify({ ok: false, error: "UNKNOWN_BOT_ROLE", allowed: ["gov", "ci", "sec"] }), {
      status: 404,
      headers: { "Content-Type": "application/json; charset=utf-8" },
    });
  }

  const auth = await verifyBaleWebhookAuth(request, url, roleInfo.role, env);
  if (!auth.ok) {
    return new Response(JSON.stringify({ ok: false, error: auth.error }), {
      status: auth.status,
      headers: { "Content-Type": "application/json; charset=utf-8" },
    });
  }

  let update;
  try {
    update = await request.json();
  } catch {
    return new Response(JSON.stringify({ ok: false, error: "INVALID_JSON_UPDATE" }), {
      status: 400,
      headers: { "Content-Type": "application/json; charset=utf-8" },
    });
  }

  const botToken = resolveBotTokenForRole(roleInfo.role, env);
  const uiState = getUiState(env);

  // 1. Handle Interactive Inline Button Callback Query
  if (update && update.callback_query) {
    const cq = update.callback_query;
    const chatId = String(cq.message?.chat?.id || cq.chat?.id || "");
    const chatType = cq.message?.chat?.type || "group";
    const userId = String(cq.from?.id || "");
    const messageId = cq.message?.message_id;
    const data = String(cq.data || "").trim();

    if (!chatId || !data.startsWith("cfg:")) {
      return new Response(JSON.stringify({ ok: true, ignored: true, reason: "NON_CONFIG_CALLBACK" }), {
        status: 200,
        headers: { "Content-Type": "application/json; charset=utf-8" },
      });
    }

    const adminCheck = await verifyBaleGroupAdmin(chatId, userId, chatType, botToken, env);
    if (!adminCheck.authorized) {
      await callBaleBotApi(botToken, "answerCallbackQuery", {
        callback_query_id: cq.id,
        text: "⛔ فقط مدیران گروه یا ادمین ارشد متارنگ مجاز به تغییر تنظیمات هستند.",
        show_alert: true,
      });
      return new Response(
        JSON.stringify({ ok: true, authorized: false, ignored: true, reason: adminCheck.reason || "NOT_ADMIN" }),
        { status: 200, headers: { "Content-Type": "application/json; charset=utf-8" } }
      );
    }

    const draft = await getOrInitDraft(chatId, roleInfo.role, env);
    draft.bot_role = roleInfo.role;
    draft.updated_by = userId;

    let nextView = "home";
    let nextPage = 0;
    let toastText = "بروزرسانی شد";
    let shouldSendPreview = false;
    let savedResult = null;

    if (data === "cfg:home") {
      nextView = "home";
    } else if (data === "cfg:scope") {
      nextView = "scope";
    } else if (data === "cfg:sc:all") {
      draft.scope.mode = "all_repos";
      nextView = "scope";
      toastText = "دامنه روی همه مخازن تنظیم شد";
    } else if (data === "cfg:sc:inc") {
      draft.scope.mode = "incubating_repos";
      nextView = "scope";
      toastText = "دامنه روی مخازن تازه‌تأسیس تنظیم شد";
    } else if (data === "cfg:sc:br") {
      draft.scope.mode = "science_branch";
      nextView = "branches";
      toastText = "شاخه‌های علمی موردنظر را انتخاب کنید";
    } else if (data.startsWith("cfg:sc:repo:")) {
      draft.scope.mode = "specific_repo";
      nextPage = Number(data.slice("cfg:sc:repo:".length)) || 0;
      nextView = "repos";
    } else if (data.startsWith("cfg:br:")) {
      const branchSlug = data.slice("cfg:br:".length);
      draft.scope.mode = "science_branch";
      const list = new Set(draft.scope.science_branches || []);
      if (list.has(branchSlug)) {
        list.delete(branchSlug);
        toastText = `شاخه ${branchSlug} حذف شد`;
      } else if (list.size >= MAX_SUBSCRIPTIONS_PER_GROUP) {
        toastText = `⚠️ حداکثر ${MAX_SUBSCRIPTIONS_PER_GROUP} اشتراک مجاز است`;
      } else {
        list.add(branchSlug);
        toastText = `شاخه ${branchSlug} اضافه شد`;
      }
      draft.scope.science_branches = [...list];
      nextView = "branches";
    } else if (data.startsWith("cfg:rp:")) {
      const repoSlug = data.slice("cfg:rp:".length);
      draft.scope.mode = "specific_repo";
      const list = new Set(draft.scope.repos || []);
      if (list.has(repoSlug)) {
        list.delete(repoSlug);
        toastText = `مخزن ${repoSlug} حذف شد`;
      } else if (list.size >= MAX_SUBSCRIPTIONS_PER_GROUP) {
        toastText = `⚠️ حداکثر ${MAX_SUBSCRIPTIONS_PER_GROUP} مخزن در هر گروه مجاز است`;
      } else {
        list.add(repoSlug);
        toastText = `مخزن ${repoSlug} اضافه شد`;
      }
      draft.scope.repos = [...list];
      nextView = "repos";
    } else if (data === "cfg:events") {
      nextView = "events";
    } else if (data.startsWith("cfg:ev:")) {
      const evKey = data.slice("cfg:ev:".length);
      if (VALID_EVENT_KEYS.includes(evKey)) {
        draft.events[evKey] = !draft.events[evKey];
        toastText = `${evKey}: ${draft.events[evKey] ? "روشن" : "خاموش"}`;
      }
      nextView = "events";
    } else if (data === "cfg:templates") {
      nextView = "templates";
    } else if (data.startsWith("cfg:tp:")) {
      const tplId = data.slice("cfg:tp:".length);
      if (PRESET_TEMPLATES[tplId]) {
        draft.template = tplId;
        draft.custom_fields_enabled = false;
        draft.custom_fields = [...PRESET_TEMPLATES[tplId].fields];
        toastText = `تمپلیت ${PRESET_TEMPLATES[tplId].shortFa} انتخاب شد`;
      }
      nextView = "templates";
    } else if (data === "cfg:fields") {
      nextView = "fields";
    } else if (data === "cfg:fld_mode") {
      draft.custom_fields_enabled = !draft.custom_fields_enabled;
      toastText = draft.custom_fields_enabled ? "حالت فیلدساز سفارشی فعال شد" : "بازگشت به تمپلیت آماده";
      nextView = "fields";
    } else if (data.startsWith("cfg:fld:")) {
      const fldKey = data.slice("cfg:fld:".length);
      if (VALID_CUSTOM_FIELD_KEYS.includes(fldKey)) {
        draft.custom_fields_enabled = true;
        const set = new Set(draft.custom_fields || []);
        if (set.has(fldKey) && set.size > 1) {
          set.delete(fldKey);
          toastText = `فیلد ${fldKey} مخفی شد`;
        } else {
          set.add(fldKey);
          toastText = `فیلد ${fldKey} فعال شد`;
        }
        draft.custom_fields = [...set];
      }
      nextView = "fields";
    } else if (data === "cfg:toggle_enabled") {
      draft.enabled = !draft.enabled;
      toastText = draft.enabled ? "اشتراک گروه فعال شد (برای ثبت نهایی ذخیره کنید)" : "اشتراک گروه موقتاً متوقف شد (برای ثبت نهایی ذخیره کنید)";
      nextView = "home";
    } else if (data === "cfg:preview") {
      shouldSendPreview = true;
      toastText = "👁 پیش‌نمایش نمونه اعلان ارسال شد";
      nextView = "home";
    } else if (data === "cfg:save") {
      savedResult = await saveGroupSubscription(draft, env);
      toastText = savedResult.kv_fallback
        ? "💾 ذخیره موقت در حافظه اضطراری SafeKV انجام شد (سهمیه KV در حالت محافظت)"
        : "💾 تنظیمات با موفقیت ذخیره و فعال شد!";
      nextView = "home";
    }

    uiState.draftsByChat.set(chatId, { config: draft, updatedAt: Date.now() });

    await callBaleBotApi(botToken, "answerCallbackQuery", {
      callback_query_id: cq.id,
      text: toastText,
      show_alert: data === "cfg:save",
    });

    if (shouldSendPreview) {
      const sampleEvent = buildSampleEventForConfig(draft);
      const previewCard = [
        `👁 پیش‌نمایش زنده نمونه اعلان (قبل از ذخیره نهایی):`,
        `━━━━━━━━━━━━━━━━━━━━`,
        renderSubscriptionCard(sampleEvent, draft),
      ].join("\n");
      await callBaleBotApi(botToken, "sendMessage", {
        chat_id: chatId,
        text: previewCard,
      });
      return new Response(JSON.stringify({ ok: true, authorized: true, action: "preview_sent", preview_card: previewCard }), {
        status: 200,
        headers: { "Content-Type": "application/json; charset=utf-8" },
      });
    }

    const menu = buildConfigMenuMessage(draft, nextView, nextPage);
    if (messageId) {
      await callBaleBotApi(botToken, "editMessageText", {
        chat_id: chatId,
        message_id: messageId,
        text: menu.text,
        reply_markup: menu.reply_markup,
      });
    } else {
      await callBaleBotApi(botToken, "sendMessage", {
        chat_id: chatId,
        text: menu.text,
        reply_markup: menu.reply_markup,
      });
    }

    return new Response(
      JSON.stringify({
        ok: true,
        authorized: true,
        action: data,
        view: nextView,
        saved: Boolean(savedResult?.ok),
        kv_fallback: Boolean(savedResult?.kv_fallback),
      }),
      { status: 200, headers: { "Content-Type": "application/json; charset=utf-8" } }
    );
  }

  // 2. Handle Text Commands (/config, /templates, /config repo <slug>)
  const msg = update?.message || update?.edited_message;
  const rawText = String(msg?.text || "").trim();
  if (!msg || !rawText.startsWith("/")) {
    return new Response(JSON.stringify({ ok: true, ignored: true, reason: "NON_COMMAND_MESSAGE" }), {
      status: 200,
      headers: { "Content-Type": "application/json; charset=utf-8" },
    });
  }

  const chatId = String(msg.chat?.id || "");
  const chatType = msg.chat?.type || "group";
  const userId = String(msg.from?.id || "");
  const cmdParts = rawText.split(/\s+/);
  const cmdBase = cmdParts[0].split("@")[0].toLowerCase();

  if (!["/config", "/templates"].includes(cmdBase)) {
    return new Response(JSON.stringify({ ok: true, ignored: true, reason: "UNSUPPORTED_COMMAND" }), {
      status: 200,
      headers: { "Content-Type": "application/json; charset=utf-8" },
    });
  }

  const adminCheck = await verifyBaleGroupAdmin(chatId, userId, chatType, botToken, env);
  if (!adminCheck.authorized) {
    // Silently ignore non-admin commands to prevent group disruption
    return new Response(
      JSON.stringify({ ok: true, authorized: false, ignored: true, reason: adminCheck.reason || "NOT_ADMIN" }),
      { status: 200, headers: { "Content-Type": "application/json; charset=utf-8" } }
    );
  }

  const draft = await getOrInitDraft(chatId, roleInfo.role, env);
  draft.bot_role = roleInfo.role;
  draft.updated_by = userId;

  // Shortcut: `/config repo <repo_slug>`
  if (cmdBase === "/config" && cmdParts[1]?.toLowerCase() === "repo" && cmdParts[2]) {
    const repoArg = cmdParts[2].replace(/^WORLD-OF-METARANG\//i, "").trim();
    draft.scope.mode = "specific_repo";
    const set = new Set(draft.scope.repos || []);
    if (set.size < MAX_SUBSCRIPTIONS_PER_GROUP) {
      set.add(repoArg);
    }
    draft.scope.repos = [...set];
  }

  uiState.draftsByChat.set(chatId, { config: draft, updatedAt: Date.now() });
  const initialView = cmdBase === "/templates" ? "templates" : "home";
  const menu = buildConfigMenuMessage(draft, initialView, 0);

  await callBaleBotApi(botToken, "sendMessage", {
    chat_id: chatId,
    text: menu.text,
    reply_markup: menu.reply_markup,
  });

  return new Response(
    JSON.stringify({
      ok: true,
      authorized: true,
      command: cmdBase,
      bot_role: roleInfo.role,
      chat_id: chatId,
      view: initialView,
    }),
    { status: 200, headers: { "Content-Type": "application/json; charset=utf-8" } }
  );
}
