import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, "..");

const TEST_HMAC_SECRET = "unit-test-sheets-health-hmac-secret";
const TEST_ADMIN_TOKEN = "unit-test-sheets-health-admin-token";

function createCountingKV(seedObj = {}) {
  const store = new Map();
  let putCalls = 0;
  for (const [k, v] of Object.entries(seedObj)) {
    store.set(k, typeof v === "string" ? v : JSON.stringify(v));
  }
  return {
    get putCalls() {
      return putCalls;
    },
    async get(key) {
      return store.has(key) ? store.get(key) : null;
    },
    async put(key, val) {
      putCalls += 1;
      store.set(key, String(val));
    },
  };
}

function createMemoryEdgeCache() {
  const map = new Map();
  return {
    map,
    async match(req) {
      const key = typeof req === "string" ? req : req.url;
      const entry = map.get(key);
      return entry ? entry.clone() : undefined;
    },
    async put(req, res) {
      const key = typeof req === "string" ? req : req.url;
      map.set(key, res.clone());
    },
    async delete(req) {
      const key = typeof req === "string" ? req : req.url;
      return map.delete(key);
    },
  };
}

describe("POST /api/sheets-health — Zero-KV Bilingual Bale Diagnostics", async () => {
  const seed = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, "kv-seed.json"), "utf8"));
  const workerMod = await import("../worker.js");
  const worker = workerMod.default;

  it("rejects unauthenticated requests fail-closed (HTTP 401)", async () => {
    const kv = createCountingKV(seed);
    const env = {
      REPO_REGISTRY_KV: kv,
      XP_AWARD_HMAC_SECRET: TEST_HMAC_SECRET,
      ADMIN_SYNC_TOKEN: TEST_ADMIN_TOKEN,
      BALE_BOT_TOKEN_1: "bot-token-1",
    };
    const req = new Request("https://router.metarang.com/api/sheets-health", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: "ERROR", error: "403 protected range" }),
    });
    const res = await worker.fetch(req, env, { waitUntil() {} });
    assert.equal(res.status, 401);
    assert.equal(kv.putCalls, 0);
  });

  it("delivers bilingual diagnostic alert with HMAC auth, deduplicates via Cache API/LRU, and executes 0 KV writes", async () => {
    const kv = createCountingKV(seed);
    const edgeCache = createMemoryEdgeCache();
    const sentMessages = [];
    const origFetch = globalThis.fetch;
    globalThis.fetch = async (url, opts) => {
      if (String(url).includes("tapi.bale.ai")) {
        const body = JSON.parse(opts.body);
        sentMessages.push(body);
        return new Response(JSON.stringify({ ok: true, result: { message_id: 901 } }), { status: 200 });
      }
      return origFetch(url, opts);
    };

    try {
      const env = {
        REPO_REGISTRY_KV: kv,
        EDGE_CACHE: edgeCache,
        XP_AWARD_HMAC_SECRET: TEST_HMAC_SECRET,
        BALE_BOT_TOKEN_1: "bot-token-1",
      };
      const payload = {
        status: "DEGRADED",
        source: "gcp-service-account-sync",
        manifest_sha: "abc123def456",
        total_tabs: 10,
        ok_tabs: 8,
        failed_tabs: [
          { tab: "Repo_Registry", code: "403", error: "Protected range owned exclusively by owner" },
          { tab: "Issues_Queue", code: "403", error: "Protected range owned exclusively by owner" },
        ],
        sheet_url: "https://docs.google.com/spreadsheets/d/example-sheet/edit?usp=sharing",
        dedup_key: "gcp-sync-403-test-1",
      };
      const rawBody = JSON.stringify(payload);
      const ts = Math.floor(Date.now() / 1000);
      const sigHex = await workerMod.computeHmacSha256Hex(`${ts}.${rawBody}`, TEST_HMAC_SECRET);

      const makeReq = () =>
        new Request("https://router.metarang.com/api/sheets-health", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-MetaRang-Timestamp": String(ts),
            "X-MetaRang-Signature-256": `sha256=${sigHex}`,
          },
          body: rawBody,
        });

      const res1 = await worker.fetch(makeReq(), env, { waitUntil() {} });
      assert.equal(res1.status, 200);
      const data1 = await res1.json();
      assert.equal(data1.ok, true);
      assert.equal(data1.deduplicated, false);
      assert.equal(data1.sent, 1);
      assert.equal(data1.kv_writes, 0);
      assert.equal(kv.putCalls, 0, "MUST execute 0 KV.put writes");
      assert.equal(sentMessages.length, 1);
      assert.match(sentMessages[0].text, /Google Sheets Sync Degraded/);
      assert.match(sentMessages[0].text, /Repo_Registry/);
      assert.match(sentMessages[0].text, /authorizeServiceAccountAndLockAllTabs/);

      // Second identical delivery is deduplicated by ephemeral LRU / caches.default with 0 KV writes
      const res2 = await worker.fetch(makeReq(), env, { waitUntil() {} });
      assert.equal(res2.status, 200);
      const data2 = await res2.json();
      assert.equal(data2.ok, true);
      assert.equal(data2.deduplicated, true);
      assert.equal(data2.sent, 0);
      assert.equal(data2.kv_writes, 0);
      assert.equal(kv.putCalls, 0, "MUST execute 0 KV.put writes on dedup");
      assert.equal(sentMessages.length, 1);
    } finally {
      globalThis.fetch = origFetch;
    }
  });
});
