/**
 * ==============================================================================
 * WORLD-OF-METARANG — SafeKV Quota-Exhaustion Shield (`MR-BALE-DYNAMIC-UI-AND-KV-FAILSAFE-01`)
 * ==============================================================================
 * Wraps Cloudflare KV (`get`, `put`, `delete`) with:
 * - Bounded in-memory LRU fallback (`globalThis.__METARANG_SAFE_KV_MEM`, cap 2,000 keys)
 * - Automatic 429 / Free-Tier daily quota circuit breaker (`quotaExhaustedUntilUtcMidnight`)
 * - Fail-open delivery guarantee: once KV throws a quota/429 error, subsequent requests
 *   use isolate memory with 0 failing KV calls until 00:00:00 UTC reset.
 * ==============================================================================
 */

export const SAFE_KV_MAX_KEYS = 2000;

if (!(globalThis.__METARANG_SAFE_KV_MEM instanceof Map)) {
  globalThis.__METARANG_SAFE_KV_MEM = new Map();
}
if (!globalThis.__METARANG_SAFE_KV_BREAKER || typeof globalThis.__METARANG_SAFE_KV_BREAKER !== "object") {
  globalThis.__METARANG_SAFE_KV_BREAKER = {
    quotaExhaustedUntilUtcMidnight: 0,
    trippedAt: 0,
    trippedCount: 0,
    lastError: "",
  };
}

const MOCK_KV_STATES = new WeakMap();

export function computeNextUtcMidnightMs(nowMs = Date.now()) {
  const d = new Date(nowMs);
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + 1, 0, 0, 0, 0);
}

export function isKvQuotaError(err) {
  if (!err) return false;
  const status = Number(err.status || err.statusCode || err.code || 0);
  if (status === 429) return true;
  const msg = String(err.message || err || "").toLowerCase();
  return (
    msg.includes("429") ||
    msg.includes("quota") ||
    msg.includes("limit exceeded") ||
    msg.includes("free tier") ||
    msg.includes("too many requests") ||
    msg.includes("kv put() limit") ||
    msg.includes("daily limit") ||
    msg.includes("rate limit")
  );
}

function isMockEnv(envObj) {
  const tok1 = String((envObj && envObj.BALE_BOT_TOKEN_1) || "");
  return !tok1 || tok1 === "t1" || tok1.startsWith("test-token");
}

function getBackingState(rawKv, envObj, options = {}) {
  const forceGlobal = Boolean(options.useGlobalMem || envObj?.USE_GLOBAL_SAFE_KV);
  if (!forceGlobal && isMockEnv(envObj) && rawKv && typeof rawKv === "object") {
    let st = MOCK_KV_STATES.get(rawKv);
    if (!st) {
      st = {
        mem: new Map(),
        breaker: {
          quotaExhaustedUntilUtcMidnight: 0,
          trippedAt: 0,
          trippedCount: 0,
          lastError: "",
        },
      };
      MOCK_KV_STATES.set(rawKv, st);
    }
    return st;
  }
  return {
    mem: globalThis.__METARANG_SAFE_KV_MEM,
    breaker: globalThis.__METARANG_SAFE_KV_BREAKER,
  };
}

function lruGet(memMap, key, nowMs) {
  if (!memMap.has(key)) return null;
  const entry = memMap.get(key);
  if (entry && entry.exp !== null && entry.exp <= nowMs) {
    memMap.delete(key);
    return null;
  }
  // Touch LRU order
  memMap.delete(key);
  memMap.set(key, entry);
  return entry ? entry.value : null;
}

function lruSet(memMap, key, value, expirationTtlSec, maxKeys, nowMs) {
  const exp =
    typeof expirationTtlSec === "number" && Number.isFinite(expirationTtlSec) && expirationTtlSec > 0
      ? nowMs + expirationTtlSec * 1000
      : null;
  if (memMap.has(key)) {
    memMap.delete(key);
  }
  memMap.set(key, { value: String(value), exp });
  while (memMap.size > maxKeys) {
    const oldestKey = memMap.keys().next().value;
    if (oldestKey === undefined) break;
    memMap.delete(oldestKey);
  }
}

export function resetSafeKvGlobalState() {
  globalThis.__METARANG_SAFE_KV_MEM.clear();
  globalThis.__METARANG_SAFE_KV_BREAKER.quotaExhaustedUntilUtcMidnight = 0;
  globalThis.__METARANG_SAFE_KV_BREAKER.trippedAt = 0;
  globalThis.__METARANG_SAFE_KV_BREAKER.trippedCount = 0;
  globalThis.__METARANG_SAFE_KV_BREAKER.lastError = "";
}

export function createSafeKV(envObj, options = {}) {
  const rawKv = envObj && envObj.REPO_REGISTRY_KV ? envObj.REPO_REGISTRY_KV : null;
  const maxKeys = Number(options.maxKeys || SAFE_KV_MAX_KEYS);
  const nowFn = typeof options.nowFn === "function" ? options.nowFn : () => Date.now();
  const state = getBackingState(rawKv, envObj, options);

  const isCircuitOpen = () => {
    const nowMs = nowFn();
    if (state.breaker.quotaExhaustedUntilUtcMidnight > nowMs) {
      return true;
    }
    if (state.breaker.quotaExhaustedUntilUtcMidnight > 0 && state.breaker.quotaExhaustedUntilUtcMidnight <= nowMs) {
      state.breaker.quotaExhaustedUntilUtcMidnight = 0;
    }
    return false;
  };

  const tripBreakerIfQuota = (err) => {
    if (!isKvQuotaError(err)) return false;
    const nowMs = nowFn();
    const resetAt = computeNextUtcMidnightMs(nowMs);
    state.breaker.quotaExhaustedUntilUtcMidnight = resetAt;
    state.breaker.trippedAt = nowMs;
    state.breaker.trippedCount += 1;
    state.breaker.lastError = String(err?.message || err).slice(0, 220);
    // Mirror quota breaker timestamp to global diagnostic state as well
    if (state.breaker !== globalThis.__METARANG_SAFE_KV_BREAKER && options.useGlobalMem) {
      globalThis.__METARANG_SAFE_KV_BREAKER.quotaExhaustedUntilUtcMidnight = resetAt;
    }
    return true;
  };

  return {
    get raw() {
      return rawKv;
    },
    get mem() {
      return state.mem;
    },
    get breaker() {
      return state.breaker;
    },
    get quotaExhaustedUntilUtcMidnight() {
      return state.breaker.quotaExhaustedUntilUtcMidnight;
    },
    isCircuitOpen,
    getStatus() {
      const nowMs = nowFn();
      const open = isCircuitOpen();
      return {
        kv_bound: Boolean(rawKv),
        circuit_open: open,
        quota_exhausted_until_utc_midnight: open ? new Date(state.breaker.quotaExhaustedUntilUtcMidnight).toISOString() : null,
        tripped_count: state.breaker.trippedCount,
        last_error: state.breaker.lastError || null,
        fallback_mem_keys: state.mem.size,
        fallback_mem_cap: maxKeys,
        now_utc: new Date(nowMs).toISOString(),
      };
    },
    async get(key) {
      const k = String(key);
      const nowMs = nowFn();
      if (!rawKv || isCircuitOpen()) {
        return lruGet(state.mem, k, nowMs);
      }
      try {
        const val = await rawKv.get(k);
        if (val !== null && val !== undefined) {
          lruSet(state.mem, k, val, null, maxKeys, nowMs);
          return val;
        }
        return null;
      } catch (err) {
        tripBreakerIfQuota(err);
        return lruGet(state.mem, k, nowMs);
      }
    },
    async put(key, value, putOptions = undefined) {
      const k = String(key);
      const strVal = typeof value === "string" ? value : JSON.stringify(value);
      const nowMs = nowFn();
      const ttl = putOptions && typeof putOptions.expirationTtl === "number" ? putOptions.expirationTtl : null;
      lruSet(state.mem, k, strVal, ttl, maxKeys, nowMs);

      if (!rawKv || isCircuitOpen()) {
        return { ok: true, fallback: true, circuitOpen: isCircuitOpen() };
      }
      try {
        if (putOptions !== undefined) {
          await rawKv.put(k, strVal, putOptions);
        } else {
          await rawKv.put(k, strVal);
        }
        return { ok: true, fallback: false, circuitOpen: false };
      } catch (err) {
        const tripped = tripBreakerIfQuota(err);
        return {
          ok: true,
          fallback: true,
          circuitOpen: tripped || isCircuitOpen(),
          error: String(err?.message || err).slice(0, 220),
        };
      }
    },
    async delete(key) {
      const k = String(key);
      state.mem.delete(k);
      if (!rawKv || typeof rawKv.delete !== "function" || isCircuitOpen()) {
        return { ok: true, fallback: true, circuitOpen: isCircuitOpen() };
      }
      try {
        await rawKv.delete(k);
        return { ok: true, fallback: false, circuitOpen: false };
      } catch (err) {
        const tripped = tripBreakerIfQuota(err);
        return {
          ok: true,
          fallback: true,
          circuitOpen: tripped || isCircuitOpen(),
          error: String(err?.message || err).slice(0, 220),
        };
      }
    },
  };
}
