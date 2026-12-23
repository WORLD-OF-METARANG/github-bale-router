/**
 * WORLD-OF-METARANG — Early GitHub Webhook Event Allowlist, Payload Guard & Translation Gate
 * Wave 1 Cloudflare Burn Arrest (`MR-AUTON-W1-CF-BURN-AND-LEDGER-RESCUE`).
 * Modular helper (`<= 140 LOC`, `AE-MOD-01` / `AE-HC-02` compliant, zero KV writes).
 */

export const PRUNED_GITHUB_EVENTS = Object.freeze([
  "check_run",
  "check_suite",
  "workflow_job",
  "status",
  "deployment",
  "deployment_status",
  "page_build",
]);

export const PRUNED_GITHUB_EVENTS_SET = new Set(PRUNED_GITHUB_EVENTS);

export const ALLOWED_GITHUB_EVENTS = Object.freeze([
  "ping",
  "push",
  "pull_request",
  "issues",
  "issue_comment",
  "pull_request_review_comment",
  "pull_request_review",
  "release",
  "star",
  "fork",
  "workflow_run",
  "discussion",
]);

export const ALLOWED_GITHUB_EVENTS_SET = new Set(ALLOWED_GITHUB_EVENTS);

export const MAX_WEBHOOK_PAYLOAD_BYTES = 512 * 1024; // 512 KiB ceiling

export const GEMINI_TRANSLATION_MODELS = Object.freeze([
  "gemini-2.5-flash",
  "gemini-2.5-flash-lite",
]);

export const TRANSLATION_CACHE_MAX_ENTRIES = 256;
export const TRANSLATION_CACHE_TTL_MS = 6 * 60 * 60 * 1000; // 6 hours

export function shouldPruneGitHubEvent(eventType) {
  const normalized = String(eventType || "").trim().toLowerCase();
  if (!normalized) return false;
  if (PRUNED_GITHUB_EVENTS_SET.has(normalized)) return true;
  return !ALLOWED_GITHUB_EVENTS_SET.has(normalized);
}

export function isPayloadOversized(contentLengthHeader, rawByteLength = 0) {
  const headerBytes = Number(contentLengthHeader || 0);
  if (Number.isFinite(headerBytes) && headerBytes > MAX_WEBHOOK_PAYLOAD_BYTES) {
    return true;
  }
  const bodyBytes = Number(rawByteLength || 0);
  return Number.isFinite(bodyBytes) && bodyBytes > MAX_WEBHOOK_PAYLOAD_BYTES;
}

export function shouldTranslateIssueEvent({
  action = "",
  routeToCentralSecurity = false,
  enableTranslation = true,
} = {}) {
  if (!enableTranslation) return false;
  const act = String(action || "").trim().toLowerCase();
  if (act === "opened") return true;
  if (act === "labeled") return Boolean(routeToCentralSecurity);
  return false;
}

export function shouldSkipTitleTranslation(title) {
  const clean = String(title || "").trim();
  if (clean.length < 4 || /[\u0600-\u06FF]/.test(clean)) {
    return true;
  }
  // Strip code spans, URLs, @mentions, version tags, and uppercase Task-UIDs
  const stripped = clean
    .replace(/`[^`]+`|https?:\/\/[^\s)]+|@[a-zA-Z0-9-]+/g, " ")
    .replace(/\b(?:v?\d+(?:\.\d+){1,3}|[A-Z]{2,}(?:-[A-Z0-9]+)+)\b/g, " ")
    .replace(/[^A-Za-z\s]/g, " ")
    .trim();
  // Skip pure ASCII identifier/symbol titles with no real natural-language words
  return !/\b[A-Za-z]{3,}\b/.test(stripped);
}

export function getTranslationCacheMap() {
  if (!(globalThis.__METARANG_TITLE_TRANSLATION_CACHE instanceof Map)) {
    globalThis.__METARANG_TITLE_TRANSLATION_CACHE = new Map();
  }
  return globalThis.__METARANG_TITLE_TRANSLATION_CACHE;
}

export function getCachedTranslation(titleKey, nowMs = Date.now()) {
  const map = getTranslationCacheMap();
  const entry = map.get(titleKey);
  if (!entry) return null;
  if (entry.exp <= nowMs) {
    map.delete(titleKey);
    return null;
  }
  map.delete(titleKey);
  map.set(titleKey, entry);
  return entry.value;
}

export function setCachedTranslation(titleKey, translated, nowMs = Date.now()) {
  if (!titleKey || !translated) return;
  const map = getTranslationCacheMap();
  if (map.has(titleKey)) map.delete(titleKey);
  map.set(titleKey, { value: String(translated), exp: nowMs + TRANSLATION_CACHE_TTL_MS });
  while (map.size > TRANSLATION_CACHE_MAX_ENTRIES) {
    const oldest = map.keys().next().value;
    if (oldest === undefined) break;
    map.delete(oldest);
  }
}

export function clearTranslationCache() {
  getTranslationCacheMap().clear();
}
