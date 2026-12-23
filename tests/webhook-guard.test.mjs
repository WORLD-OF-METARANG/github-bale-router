import { describe, it } from "node:test";
import assert from "node:assert/strict";
import workerMod, { translateTitle } from "../worker.js";
import {
  PRUNED_GITHUB_EVENTS,
  MAX_WEBHOOK_PAYLOAD_BYTES,
  GEMINI_TRANSLATION_MODELS,
  shouldPruneGitHubEvent,
  isPayloadOversized,
  shouldTranslateIssueEvent,
  shouldSkipTitleTranslation,
  clearTranslationCache,
} from "../src/webhook-guard.js";

async function signWebhook(eventType, bodyObj, secret = "whsec-test-w1") {
  const raw = typeof bodyObj === "string" ? bodyObj : JSON.stringify(bodyObj);
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sigBuf = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(raw));
  const hex = [...new Uint8Array(sigBuf)].map((b) => b.toString(16).padStart(2, "0")).join("");
  return new Request("https://router.metarang.com/", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-GitHub-Event": eventType,
      "X-GitHub-Delivery": `w1-${eventType}-${Date.now()}`,
      "X-Hub-Signature-256": `sha256=${hex}`,
    },
    body: raw,
  });
}

describe("MR-AUTON-W1-CF-BURN-AND-LEDGER-RESCUE — Webhook Allowlist, Payload Guard & Translation Gate", () => {
  it("fast-prunes non-allowlisted events (check_run, workflow_job, check_suite, status, deployment, deployment_status, page_build) with 202 and 0 KV/AI calls", async () => {
    let kvGets = 0;
    let kvPuts = 0;
    let aiCalls = 0;
    let fetchCalls = 0;
    const origFetch = globalThis.fetch;
    globalThis.fetch = async () => {
      fetchCalls++;
      return new Response("{}", { status: 200 });
    };

    const env = {
      GITHUB_WEBHOOK_SECRET: "whsec-test-w1",
      GEMINI_API_KEY: "gem-test-key",
      BALE_BOT_TOKEN_1: "test-token-1",
      REPO_REGISTRY_KV: {
        async get() { kvGets++; return null; },
        async put() { kvPuts++; },
        async list() { return { keys: [] }; },
      },
      AI: {
        async run() { aiCalls++; return { translated_text: "nope" }; },
      },
    };

    try {
      for (const evt of PRUNED_GITHUB_EVENTS) {
        assert.equal(shouldPruneGitHubEvent(evt), true);
        const req = await signWebhook(evt, { action: "completed", repository: { owner: { login: "WORLD-OF-METARANG" }, name: "task-hub" } });
        const tasks = [];
        const res = await workerMod.fetch(req, env, { waitUntil(p) { tasks.push(p); } });
        await Promise.all(tasks);
        assert.equal(res.status, 202, `Expected 202 for pruned event ${evt}`);
        const body = await res.json();
        assert.equal(body.ignored, true);
        assert.equal(body.reason, "event_pruned");
      }
      assert.equal(kvGets, 0, "Pruned events must make 0 KV gets");
      assert.equal(kvPuts, 0, "Pruned events must make 0 KV puts");
      assert.equal(aiCalls, 0, "Pruned events must make 0 AI calls");
      assert.equal(fetchCalls, 0, "Pruned events must make 0 outbound fetch calls");
    } finally {
      globalThis.fetch = origFetch;
    }
  });

  it("fast-handles >512 KiB raw webhook payloads with 202 payload_too_large and 0 JSON/AI calls", async () => {
    assert.equal(isPayloadOversized(String(MAX_WEBHOOK_PAYLOAD_BYTES + 1), 0), true);
    assert.equal(isPayloadOversized(null, MAX_WEBHOOK_PAYLOAD_BYTES + 1), true);
    assert.equal(isPayloadOversized("1024", 1024), false);

    let aiCalls = 0;
    const hugeBody = JSON.stringify({
      action: "opened",
      repository: { owner: { login: "WORLD-OF-METARANG" }, name: "task-hub" },
      blob: "x".repeat(MAX_WEBHOOK_PAYLOAD_BYTES + 2048),
    });
    const req = await signWebhook("issues", hugeBody);
    const env = {
      GITHUB_WEBHOOK_SECRET: "whsec-test-w1",
      BALE_BOT_TOKEN_1: "test-token-1",
      AI: { async run() { aiCalls++; return { translated_text: "nope" }; } },
    };
    const tasks = [];
    const res = await workerMod.fetch(req, env, { waitUntil(p) { tasks.push(p); } });
    await Promise.all(tasks);
    assert.equal(res.status, 202);
    const body = await res.json();
    assert.equal(body.ignored, true);
    assert.equal(body.reason, "payload_too_large");
    assert.equal(aiCalls, 0);
  });

  it("skips Gemini translateTitle on routine issues.labeled and uses active gemini-2.5-flash/lite with isolate caching", async () => {
    clearTranslationCache();
    assert.deepEqual([...GEMINI_TRANSLATION_MODELS], ["gemini-2.5-flash", "gemini-2.5-flash-lite"]);
    assert.equal(shouldTranslateIssueEvent({ action: "labeled", routeToCentralSecurity: false, enableTranslation: true }), false);
    assert.equal(shouldTranslateIssueEvent({ action: "labeled", routeToCentralSecurity: true, enableTranslation: true }), true);
    assert.equal(shouldTranslateIssueEvent({ action: "opened", routeToCentralSecurity: false, enableTranslation: true }), true);
    assert.equal(shouldSkipTitleTranslation("MR-AUTON-W1 v2.5.0"), true);
    assert.equal(shouldSkipTitleTranslation("Fix Cloudflare burn rate"), false);

    const calledUrls = [];
    const origFetch = globalThis.fetch;
    globalThis.fetch = async (url) => {
      calledUrls.push(String(url));
      if (String(url).includes("generativelanguage.googleapis.com")) {
        return new Response(
          JSON.stringify({ candidates: [{ content: { parts: [{ text: "رفع مصرف کلودفلر" }] } }] }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }
      return new Response(JSON.stringify({ ok: true, result: { message_id: 1 } }), { status: 200 });
    };

    const env = {
      GITHUB_WEBHOOK_SECRET: "whsec-test-w1",
      GEMINI_API_KEY: "gem-test-key",
      BALE_BOT_TOKEN_1: "test-token-1",
    };

    try {
      // 1. Noisy issues.labeled (non-security label) -> 0 Gemini calls
      const labeledReq = await signWebhook("issues", {
        action: "labeled",
        label: { name: "stage:in-progress" },
        sender: { login: "hosseinqadiri" },
        repository: { name: "task-hub", full_name: "WORLD-OF-METARANG/task-hub", owner: { login: "WORLD-OF-METARANG" } },
        issue: {
          number: 901,
          title: "Fix Cloudflare Worker burn rate",
          body: "Routine label update",
          created_at: "2026-12-22T00:00:00Z",
          updated_at: "2026-12-22T01:00:00Z",
          labels: [{ name: "stage:in-progress" }],
          user: { login: "hosseinqadiri" },
        },
      });
      const t1 = [];
      const r1 = await workerMod.fetch(labeledReq, env, { waitUntil(p) { t1.push(p); } });
      assert.equal(r1.status, 200);
      await Promise.all(t1);
      const gemCallsAfterLabel = calledUrls.filter((u) => u.includes("generativelanguage.googleapis.com"));
      assert.equal(gemCallsAfterLabel.length, 0, "Routine issues.labeled must make 0 Gemini API calls");

      // 2. Direct translateTitle uses gemini-2.5-flash (never invalid 3.8/3.5 slugs) and caches second invocation
      const first = await translateTitle("Fix Cloudflare Worker burn rate", env);
      const second = await translateTitle("Fix Cloudflare Worker burn rate", env);
      assert.equal(first, "رفع مصرف کلودفلر");
      assert.equal(second, first);
      const gemUrls = calledUrls.filter((u) => u.includes("generativelanguage.googleapis.com"));
      assert.equal(gemUrls.length, 1, "Second identical title must hit isolate translation cache");
      assert.ok(gemUrls[0].includes("/models/gemini-2.5-flash:generateContent"), `Unexpected model URL: ${gemUrls[0]}`);
      assert.ok(!gemUrls[0].includes("gemini-3.8") && !gemUrls[0].includes("gemini-3.5"));
    } finally {
      globalThis.fetch = origFetch;
      clearTranslationCache();
    }
  });
});
