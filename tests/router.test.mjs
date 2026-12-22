import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, "..");

const REQUIRED_40_REPOS = [
  ".github", "admin-panel", "ai-mcp-server", "ai-npc-engine", "app-reactjs",
  "assets-3d-models", "audit-engine", "blockchain-abi", "ci-actions", "code-graph",
  "contracts-citizen-levels", "contracts-sovereign-assets", "core-algorithms",
  "core-microservices", "dao-governance", "defi-uniswap-liquidity",
  "executive-specs", "faqhub-api", "faqhub-web", "geo-maps",
  "github-bale-router", "i18n-engine", "map-api", "map-web", "metarang-media", "multiverse-foundation",
  "repo-topology", "security-http3-api", "shared-contracts", "shared-sdk",
  "shop-3d-api", "shop-3d-web", "sso-core", "sso-web", "task-hub",
  "token-psc", "token-psd", "ui-ux", "web-nextjs", "world-3d-client",
  "world-3d-server"
];

const TEST_GH_SECRET = "unit-test-github-webhook-key";
const TEST_XP_SECRET = "unit-test-xp-award-hmac-key";
const TEST_ADMIN_TOKEN = "unit-test-admin-sync-token";

function createMemoryKV(seedObj = {}) {
  const store = new Map();
  for (const [k, v] of Object.entries(seedObj)) {
    store.set(k, typeof v === "string" ? v : JSON.stringify(v));
  }
  return {
    store,
    async get(key) { return store.has(key) ? store.get(key) : null; },
    async put(key, val) { store.set(key, String(val)); }
  };
}

async function signGitHubRequest(workerMod, url, eventName, deliveryId, bodyObj, secret = TEST_GH_SECRET) {
  const rawBody = JSON.stringify(bodyObj);
  const sigHex = await workerMod.computeHmacSha256Hex(rawBody, secret);
  return new Request(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-GitHub-Event": eventName,
      "X-GitHub-Delivery": deliveryId,
      "X-Hub-Signature-256": `sha256=${sigHex}`
    },
    body: rawBody
  });
}

async function signXpRequest(workerMod, bodyObj, secret = TEST_XP_SECRET, { ts = Math.floor(Date.now() / 1000), includeTs = true, deliveryId = "" } = {}) {
  const rawBody = JSON.stringify(bodyObj);
  const signingInput = includeTs ? `${ts}.${rawBody}` : rawBody;
  const sigHex = await workerMod.computeHmacSha256Hex(signingInput, secret);
  const headers = {
    "Content-Type": "application/json",
    "X-MetaRang-Signature-256": `sha256=${sigHex}`
  };
  if (includeTs) headers["X-MetaRang-Timestamp"] = String(ts);
  if (deliveryId) headers["X-MetaRang-Delivery-Id"] = deliveryId;
  return new Request("https://router.metarang.com/api/xp-award", {
    method: "POST",
    headers,
    body: rawBody
  });
}

function buildSampleXpPayload(overrides = {}) {
  return {
    schema_version: "1.1.0",
    delivery_id: "web-nextjs:pr-88:MR-XP-BALE-NOTIFY-01",
    event_source: "pull_request.closed",
    repo_slug: "web-nextjs",
    task_uid: "MR-XP-BALE-NOTIFY-01",
    activity_title: "feat(portal): ship live XP notification widget and schema parity",
    xp_awarded: 1125.5,
    base_score: 900,
    q_exec: 1.25,
    gamma_multiplier: 1.25,
    review_quality_note: "0 دور اصلاح · اعتبار 98.5/100",
    github_login: "hosseinqadiri",
    citizen_id: "HM-2000001",
    total_xp: 7450.5,
    developer_level: "⚡ Principal Engineer / مهندس راهبر",
    tier_slug: "L3_Principal",
    leaderboard_rank: 1,
    total_contributors: 14,
    delivered_tasks_count: 19,
    science_branch: "frontend-engineering",
    branch_xp: 3820.0,
    resume_url: "https://github.com/WORLD-OF-METARANG/task-hub/blob/main/contributors/profiles/HM-2000001.md",
    pr_or_issue_url: "https://github.com/WORLD-OF-METARANG/web-nextjs/pull/88",
    ...overrides
  };
}

describe("WORLD-OF-METARANG GitHub-to-Bale Router v2.3.0", async () => {
  const seed = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, "kv-seed.json"), "utf8"));
  const workerMod = await import("../worker.js");

  it("maps 100% of all 40 active repositories (including audit-engine) in kv-seed.json with valid team_chat_id", () => {
    assert.ok(REQUIRED_40_REPOS.length >= 41);
    for (const repo of REQUIRED_40_REPOS) {
      const entry = seed[`repo:${repo}`];
      assert.ok(entry, `Missing kv-seed.json entry for repo:${repo}`);
      assert.ok(
        /^\d{7,15}$/.test(String(entry.team_chat_id || "")),
        `Invalid team_chat_id for repo:${repo}`
      );
    }
    assert.equal(seed["repo:audit-engine"]?.team_chat_id, "5620033592");
    assert.equal(seed["repo:security-gate"]?.alias_of, "security-http3-api");
  });

  it("resolves direct repos, legacy aliases, and kv-seed.json fallback on KV miss via resolveRepoConfig", async () => {
    const kv = createMemoryKV(seed);
    const env = { REPO_REGISTRY_KV: kv, FALLBACK_DEV_CHAT_ID: "11111111" };

    const cg = await workerMod.resolveRepoConfig("code-graph", env);
    assert.equal(cg.team_chat_id, "5436258085");

    const legacy = await workerMod.resolveRepoConfig("security-gate", env);
    assert.equal(legacy.team_chat_id, "5598386950");

    // Empty KV should still resolve deterministically from embedded kv-seed.json
    const emptyKvEnv = { REPO_REGISTRY_KV: createMemoryKV({}), FALLBACK_DEV_CHAT_ID: "11111111" };
    const webCfg = await workerMod.resolveRepoConfig("web-nextjs", emptyKvEnv);
    assert.equal(webCfg.team_chat_id, "5243326621");
    const auditCfg = await workerMod.resolveRepoConfig("WORLD-OF-METARANG/audit-engine", emptyKvEnv);
    assert.equal(auditCfg.team_chat_id, "5620033592");
  });

  it("dispatches sub-issue fan-out notifications via BaleRouterRPC.notifySubIssueFanout", async () => {
    const sent = [];
    const origFetch = globalThis.fetch;
    globalThis.fetch = async (url, init) => {
      sent.push({ url: String(url), body: JSON.parse(init.body) });
      return new Response(JSON.stringify({ ok: true }), { status: 200 });
    };

    try {
      const env = {
        REPO_REGISTRY_KV: createMemoryKV(seed),
        BALE_BOT_TOKEN_1: "test-token-1",
        BALE_BOT_TOKEN_2: "test-token-2",
        BALE_BOT_TOKEN_3: "test-token-3",
        FALLBACK_DEV_CHAT_ID: "11111111"
      };
      const rpc = new workerMod.BaleRouterRPC({}, env);
      const res = await rpc.notifySubIssueFanout({
        task_uid: "MR-INFRA-04-WORKER",
        title: "[MR-INFRA-04-WORKER] Automated Sub-Issue Fan-Out",
        fanout_mode: "SPLIT_PER_REPO",
        hub_issue_url: "https://github.com/WORLD-OF-METARANG/task-hub/issues/20",
        mirrored: [
          { repo: "WORLD-OF-METARANG/github-bale-router", url: "https://github.com/WORLD-OF-METARANG/github-bale-router/issues/1" },
          { repo: "code-graph", url: "https://github.com/WORLD-OF-METARANG/code-graph/issues/2" }
        ]
      });

      assert.equal(res.ok, true);
      assert.equal(res.mirrored_count, 2);
      assert.equal(sent.length, 3);
      assert.equal(sent[0].body.chat_id, workerMod.CENTRAL_CHANNELS.TASKS_AND_FEATURES);
    } finally {
      globalThis.fetch = origFetch;
    }
  });

  it("suppresses automated bot archive push spam on metarang-media while delivering Actionable Media Briefs on new discussions", async () => {
    const sent = [];
    const origFetch = globalThis.fetch;
    globalThis.fetch = async (url, init) => {
      sent.push({ url: String(url), body: JSON.parse(init.body) });
      return new Response(JSON.stringify({ ok: true }), { status: 200 });
    };

    try {
      const env = {
        REPO_REGISTRY_KV: createMemoryKV(seed),
        GITHUB_WEBHOOK_SECRET: TEST_GH_SECRET,
        BALE_BOT_TOKEN_1: "test-token-1",
        BALE_BOT_TOKEN_2: "test-token-2",
        BALE_BOT_TOKEN_3: "test-token-3",
        FALLBACK_DEV_CHAT_ID: "11111111"
      };
      const ctxMock = { promises: [], waitUntil(p) { this.promises.push(p); } };

      const botPushReq = await signGitHubRequest(workerMod, "https://router.metarang.com/", "push", "t-push-1", {
        ref: "refs/heads/main",
        repository: { name: "metarang-media", full_name: "WORLD-OF-METARANG/metarang-media", owner: { login: "WORLD-OF-METARANG" } },
        sender: { login: "world-of-metarang-governance-app[bot]", type: "Bot" },
        commits: [{ id: "abc1234", message: "chore: 30-min archive", modified: ["archives/2026/12/W51/18/media-status.json"] }]
      });
      await workerMod.default.fetch(botPushReq, env, ctxMock);
      await Promise.all(ctxMock.promises);
      assert.equal(sent.length, 0);

      ctxMock.promises = [];
      const discReq = await signGitHubRequest(workerMod, "https://router.metarang.com/", "discussion", "t-disc-1", {
        action: "created",
        repository: { name: "metarang-media", full_name: "WORLD-OF-METARANG/metarang-media", owner: { login: "WORLD-OF-METARANG" } },
        sender: { login: "world-of-metarang-governance-app[bot]", type: "Bot" },
        discussion: {
          number: 25,
          title: "[TASK DELIVERY] MR-INFRA-07-CONTRACTS Completed",
          html_url: "https://github.com/WORLD-OF-METARANG/metarang-media/discussions/25",
          category: { slug: "task-deliveries", name: "Task Deliveries" },
          body: "Citizen: HM-2000001 | Award: 4106.6 XP | SLA: ON-TIME"
        }
      });
      await workerMod.default.fetch(discReq, env, ctxMock);
      await Promise.all(ctxMock.promises);
      assert.equal(sent.length, 1);
      assert.ok(sent[0].body.text.includes("بسته خبری آماده بازنشر"));
    } finally {
      globalThis.fetch = origFetch;
    }
  });

  it("includes exact Central Google Sheet title, Discussions_Queue tab, row number, and K/L/M/N/O + P/Q/R/S cell coordinates in Media Briefs", async () => {
    const sent = [];
    const origFetch = globalThis.fetch;
    globalThis.fetch = async (url, init) => {
      sent.push({ url: String(url), body: JSON.parse(init.body) });
      return new Response(JSON.stringify({ ok: true }), { status: 200 });
    };

    try {
      const env = {
        REPO_REGISTRY_KV: createMemoryKV(seed),
        GITHUB_WEBHOOK_SECRET: TEST_GH_SECRET,
        BALE_BOT_TOKEN_1: "test-token-1",
        BALE_BOT_TOKEN_2: "test-token-2",
        BALE_BOT_TOKEN_3: "test-token-3",
        FALLBACK_DEV_CHAT_ID: "11111111"
      };
      const payloadObj = {
        action: "edited",
        repository: { name: "metarang-media", full_name: "WORLD-OF-METARANG/metarang-media", owner: { login: "WORLD-OF-METARANG" } },
        sender: { login: "hosseinqadiri", type: "User" },
        discussion: {
          number: 30,
          title: "[TASK DELIVERY] MR-INFRA-01-HUB: Verified Task Completion",
          html_url: "https://github.com/WORLD-OF-METARANG/metarang-media/discussions/30",
          category: { slug: "task-deliveries", name: "Task Deliveries" },
          body: [
            "<!-- METARANG-CANONICAL-DISC-ID: DELIVERY:MR-INFRA-01-HUB -->",
            "<!-- METARANG-SHEET-ROW: 26 -->",
            "<!-- METARANG-MEDIA-BROADCAST-STAMP: TEST-COORDS-V2 -->",
            "**Total Analytical Depth:** `1424` pure prose words",
            "WORLD-OF-METARANG/task-hub | Citizen: HM-2000001 | +1736.0 XP | ON-TIME",
            "### ۱. زمینه معماری",
            "استقرار هسته مرکزی حاکمیت تسک‌ها در سازمان متارنگ."
          ].join("\n")
        }
      };

      const ctx1 = { promises: [], waitUntil(p) { this.promises.push(p); } };
      const req = await signGitHubRequest(workerMod, "https://router.metarang.com/", "discussion", "d-coord-1", payloadObj);
      await workerMod.default.fetch(req, env, ctx1);
      await Promise.all(ctx1.promises);
      assert.equal(sent.length, 1);
      const msgText = sent[0].body.text;
      assert.ok(msgText.includes("WORLD-OF-METARANG — Task Hub V2 (Master Registry & Issues Queue)"));
      assert.ok(msgText.includes("Discussions_Queue"));
      assert.ok(msgText.includes("سطر 26"));
      assert.ok(msgText.includes("M26"));
      assert.ok(msgText.includes("N26"));
      assert.ok(msgText.includes("P26"));
      assert.ok(msgText.includes("S26"));
      assert.ok(msgText.includes("یوتیوب در T26"));
      assert.ok(msgText.includes("دانشگاه متاورس در U26"));
    } finally {
      globalThis.fetch = origFetch;
    }
  });

  it("recommends Metaverse University and YouTube in channelGuides across tutorials-guides, articles, algorithms, executive-docs, and technologies", async () => {
    const sent = [];
    const origFetch = globalThis.fetch;
    globalThis.fetch = async (url, init) => {
      sent.push({ url: String(url), body: JSON.parse(init.body) });
      return new Response(JSON.stringify({ ok: true }), { status: 200 });
    };
    try {
      const env = {
        REPO_REGISTRY_KV: createMemoryKV(seed),
        GITHUB_WEBHOOK_SECRET: TEST_GH_SECRET,
        BALE_BOT_TOKEN_1: "test-token-1",
        BALE_BOT_TOKEN_2: "test-token-2",
        BALE_BOT_TOKEN_3: "test-token-3",
        FALLBACK_DEV_CHAT_ID: "11111111"
      };
      for (const [idx, catSlug] of ["tutorials-guides", "articles", "algorithms", "executive-docs", "technologies"].entries()) {
        const ctx = { promises: [], waitUntil(p) { this.promises.push(p); } };
        const req = await signGitHubRequest(workerMod, "https://router.metarang.com/", "discussion", `d-mat-${idx}`, {
          action: "created",
          repository: { name: "metarang-media", full_name: "WORLD-OF-METARANG/metarang-media", owner: { login: "WORLD-OF-METARANG" } },
          sender: { login: "hosseinqadiri", type: "User" },
          discussion: {
            number: 200 + idx,
            title: `[TEST] ${catSlug}`,
            html_url: `https://github.com/WORLD-OF-METARANG/metarang-media/discussions/${200 + idx}`,
            category: { slug: catSlug, name: catSlug },
            body: `<!-- METARANG-SHEET-ROW: 26 -->\nSample body`
          }
        });
        await workerMod.default.fetch(req, env, ctx);
        await Promise.all(ctx.promises);
      }
      assert.equal(sent.length, 5);
      for (const s of sent) {
        assert.ok(s.body.text.includes("یوتیوب در T26"));
        assert.ok(s.body.text.includes("دانشگاه متاورس در U26"));
        assert.ok(s.body.text.includes("دانشگاه متاورس"));
        assert.ok(s.body.text.includes("YouTube"));
      }
    } finally {
      globalThis.fetch = origFetch;
    }
  });

  it("stores verified KV delivery receipt AFTER Bale HTTP 200 and exposes authenticated GET /audit/bale-receipts & Group 6129972728 routing", async () => {
    const sent = [];
    const origFetch = globalThis.fetch;
    globalThis.fetch = async (url, init) => {
      sent.push({ url: String(url), body: JSON.parse(init.body) });
      return new Response(JSON.stringify({ ok: true }), { status: 200 });
    };
    try {
      const kv = createMemoryKV(seed);
      const env = {
        REPO_REGISTRY_KV: kv,
        GITHUB_WEBHOOK_SECRET: TEST_GH_SECRET,
        AUDIT_API_KEY: "audit-secret-key-test",
        BALE_BOT_TOKEN_1: "t1",
        BALE_BOT_TOKEN_2: "t2",
        BALE_BOT_TOKEN_3: "t3",
        FALLBACK_DEV_CHAT_ID: "11111111"
      };
      const ctx = { promises: [], waitUntil(p) { this.promises.push(p); } };
      const req = await signGitHubRequest(workerMod, "https://router.metarang.com/", "issues", "deliv-audit-6129", {
        action: "opened",
        repository: { name: "audit-engine", full_name: "WORLD-OF-METARANG/audit-engine", owner: { login: "WORLD-OF-METARANG" } },
        sender: { login: "hosseinqadiri" },
        issue: { number: 1, title: "[MR-AUDIT-02] Infra check", html_url: "https://github.com/WORLD-OF-METARANG/audit-engine/issues/1" }
      });
      await workerMod.default.fetch(req, env, ctx);
      await Promise.all(ctx.promises);
      assert.equal(sent.length, 1);
      assert.equal(String(sent[0].body.chat_id), "5620033592");

      const unauth = await workerMod.default.fetch(new Request("https://router.metarang.com/audit/bale-receipts"), env, ctx);
      assert.equal(unauth.status, 401);

      const authRes = await workerMod.default.fetch(new Request("https://router.metarang.com/audit/bale-receipts", {
        headers: { "X-Audit-Key": "audit-secret-key-test" }
      }), env, ctx);
      assert.equal(authRes.status, 200);
      const data = await authRes.json();
      assert.equal(data.ok, true);
      assert.equal(data.infra_audit_group_id, "6129972728");
      assert.ok(data.recent_delivered.length >= 1);
      assert.equal(data.recent_delivered[0].delivered_ok, true);
    } finally {
      globalThis.fetch = origFetch;
    }
  });

  it("suppresses duplicate concurrent release and workflow_run webhooks arriving in the same millisecond with different X-GitHub-Delivery IDs", async () => {
    const sent = [];
    const origFetch = globalThis.fetch;
    globalThis.fetch = async (url, init) => {
      sent.push({ url: String(url), body: JSON.parse(init.body) });
      return new Response(JSON.stringify({ ok: true }), { status: 200 });
    };
    try {
      const kv = createMemoryKV(seed);
      const env = {
        REPO_REGISTRY_KV: kv,
        GITHUB_WEBHOOK_SECRET: TEST_GH_SECRET,
        BALE_BOT_TOKEN_1: "t1",
        BALE_BOT_TOKEN_2: "t2",
        BALE_BOT_TOKEN_3: "t3",
        FALLBACK_DEV_CHAT_ID: "11111111"
      };
      const makeRelReq = (action, delivId) => signGitHubRequest(workerMod, "https://router.metarang.com/", "release", delivId, {
        action,
        repository: { name: "task-hub", full_name: "WORLD-OF-METARANG/task-hub", owner: { login: "WORLD-OF-METARANG" } },
        sender: { login: "hosseinqadiri" },
        release: { tag_name: "v1.19.2", name: "v1.19.2", html_url: "https://github.com/WORLD-OF-METARANG/task-hub/releases/tag/v1.19.2" }
      });
      const ctx1 = { promises: [], waitUntil(p) { this.promises.push(p); } };
      const ctx2 = { promises: [], waitUntil(p) { this.promises.push(p); } };
      const ctx3 = { promises: [], waitUntil(p) { this.promises.push(p); } };
      const [r1, r2, r3] = await Promise.all([
        makeRelReq("created", "rel-uuid-created"),
        makeRelReq("published", "rel-uuid-org-hook"),
        makeRelReq("published", "rel-uuid-app-hook")
      ]);
      await Promise.all([
        workerMod.default.fetch(r1, env, ctx1),
        workerMod.default.fetch(r2, env, ctx2),
        workerMod.default.fetch(r3, env, ctx3),
      ]);
      await Promise.all([...ctx1.promises, ...ctx2.promises, ...ctx3.promises]);

      const byChat = {};
      for (const s of sent) {
        const cid = String(s.body.chat_id);
        byChat[cid] = (byChat[cid] || 0) + 1;
      }
      for (const [cid, count] of Object.entries(byChat)) {
        assert.equal(count, 1, `Expected 1 release message for chat ${cid}, got ${count}`);
      }
    } finally {
      globalThis.fetch = origFetch;
    }
  });

  // ============================================================================
  // MR-XP-BALE-NOTIFY-01: Signed POST /api/xp-award, BaleRouterRPC.notifyXpAward,
  // 11-Field Rich Persian Card, KV Idempotency & SEC-BR-01 / SEC-BR-02 Hardening
  // ============================================================================

  it("enforces fail-closed HMAC-SHA256 authentication & replay guard on POST /api/xp-award", async () => {
    const envNoSecret = { REPO_REGISTRY_KV: createMemoryKV(seed), BALE_BOT_TOKEN_1: "t1" };
    const sample = buildSampleXpPayload();
    const resNoSecret = await workerMod.default.fetch(
      await signXpRequest(workerMod, sample, TEST_XP_SECRET),
      envNoSecret,
      { waitUntil() {} }
    );
    assert.equal(resNoSecret.status, 503);

    const env = {
      REPO_REGISTRY_KV: createMemoryKV(seed),
      XP_AWARD_HMAC_SECRET: TEST_XP_SECRET,
      BALE_BOT_TOKEN_1: "t1"
    };

    // Missing signature -> 401
    const resMissingSig = await workerMod.default.fetch(
      new Request("https://router.metarang.com/api/xp-award", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(sample)
      }),
      env,
      { waitUntil() {} }
    );
    assert.equal(resMissingSig.status, 401);

    // Invalid signature -> 401
    const resBadSig = await workerMod.default.fetch(
      await signXpRequest(workerMod, sample, "wrong-hmac-key"),
      env,
      { waitUntil() {} }
    );
    assert.equal(resBadSig.status, 401);

    // Expired timestamp (>300s) -> 401
    const expiredTs = Math.floor(Date.now() / 1000) - 600;
    const resExpired = await workerMod.default.fetch(
      await signXpRequest(workerMod, sample, TEST_XP_SECRET, { ts: expiredTs }),
      env,
      { waitUntil() {} }
    );
    assert.equal(resExpired.status, 401);

    // Invalid payload schema -> 400
    const resBadPayload = await workerMod.default.fetch(
      await signXpRequest(workerMod, { repo_slug: "web-nextjs", task_uid: "MR-BAD" }, TEST_XP_SECRET),
      env,
      { waitUntil() {} }
    );
    assert.equal(resBadPayload.status, 400);
  });

  it("delivers all 6 mandatory + 5 extra fields in Persian plain-text via POST /api/xp-award, supports honors broadcast, and deduplicates retries in KV", async () => {
    const sent = [];
    const origFetch = globalThis.fetch;
    globalThis.fetch = async (url, init) => {
      sent.push({ url: String(url), body: JSON.parse(init.body) });
      return new Response(JSON.stringify({ ok: true }), { status: 200 });
    };

    try {
      const kv = createMemoryKV(seed);
      const env = {
        REPO_REGISTRY_KV: kv,
        XP_AWARD_HMAC_SECRET: TEST_XP_SECRET,
        BALE_XP_HONORS_CHAT_ID: "9988776655",
        BALE_BOT_TOKEN_1: "t1",
        BALE_BOT_TOKEN_2: "t2",
        BALE_BOT_TOKEN_3: "t3",
        FALLBACK_DEV_CHAT_ID: "4812582801"
      };
      const payload = buildSampleXpPayload();

      // 1st delivery (signed timestamped HMAC)
      const req1 = await signXpRequest(workerMod, payload, TEST_XP_SECRET);
      const res1 = await workerMod.default.fetch(req1, env, { waitUntil() {} });
      assert.equal(res1.status, 200);
      const body1 = await res1.json();
      assert.equal(body1.ok, true);
      assert.equal(body1.deduplicated, false);
      assert.equal(body1.chat_id, "5243326621"); // repo:web-nextjs
      assert.equal(body1.honors_chat_id, "9988776655");
      assert.equal(body1.honors_delivered, true);

      // Should have sent to repo:web-nextjs group + honors group, with zero parse_mode
      assert.equal(sent.length, 2);
      assert.equal(String(sent[0].body.chat_id), "5243326621");
      assert.equal(String(sent[1].body.chat_id), "9988776655");
      assert.equal(sent[0].body.parse_mode, undefined);

      const card = sent[0].body.text;
      // Verify all 6 mandatory fields + 5 high-value extra fields
      assert.ok(card.includes("عنوان فعالیت تکمیل‌شده:"), "Mandatory 1: activity title label");
      assert.ok(card.includes(payload.activity_title), "Mandatory 1: activity title text");
      assert.ok(card.includes("MR-XP-BALE-NOTIFY-01"), "Mandatory 1: Task-UID");
      assert.ok(card.includes("WORLD-OF-METARANG/web-nextjs"), "Mandatory 1: repo slug");
      assert.ok(card.includes("+1,125.5 XP"), "Mandatory 2: xp_awarded");
      assert.ok(card.includes("پایه 900 × Q_exec: 1.25 × γ: 1.25"), "Extra 1: formula breakdown");
      assert.ok(card.includes("0 دور اصلاح · اعتبار 98.5/100"), "Extra 1: review quality note");
      assert.ok(card.includes("@hosseinqadiri (Citizen-ID: HM-2000001)"), "Extra 2: specialist & Citizen-ID");
      assert.ok(card.includes("7,450.5 XP"), "Mandatory 3: cumulative total_xp");
      assert.ok(card.includes("Principal Engineer / مهندس راهبر"), "Mandatory 4: developer level/tier");
      assert.ok(card.includes("رتبه #1 از 14"), "Extra 3: organization leaderboard rank");
      assert.ok(/[▓░]{10}/.test(card), "Extra 4: visual progress bar");
      assert.ok(card.includes("2,549.5 XP باقی‌مانده"), "Extra 4: remaining XP to next tier");
      assert.ok(card.includes("19 تسک"), "Mandatory 5: integer delivered_tasks_count");
      assert.ok(card.includes("مهندسی فرانت‌اند مدرن"), "Extra 5: Persian science branch");
      assert.ok(card.includes("Modern Frontend Engineering"), "Extra 5: English science branch");
      assert.ok(card.includes("3,820 XP"), "Extra 5: branch XP");
      assert.ok(card.includes("https://github.com/WORLD-OF-METARANG/task-hub/blob/main/contributors/profiles/HM-2000001.md"), "Mandatory 6: direct resume URL");
      assert.ok(card.includes("https://github.com/WORLD-OF-METARANG/web-nextjs/pull/88"), "Mandatory 6: direct PR URL");

      // Verify KV idempotency key persisted
      assert.ok(kv.store.has(`xp_award_sent:${payload.delivery_id}`));

      // 2nd delivery with identical delivery_id -> deduplicated cleanly, zero extra Bale messages!
      const req2 = await signXpRequest(workerMod, payload, TEST_XP_SECRET);
      const res2 = await workerMod.default.fetch(req2, env, { waitUntil() {} });
      assert.equal(res2.status, 200);
      const body2 = await res2.json();
      assert.equal(body2.ok, true);
      assert.equal(body2.deduplicated, true);
      assert.equal(sent.length, 2);
    } finally {
      globalThis.fetch = origFetch;
    }
  });

  it("delivers XP awards via BaleRouterRPC.notifyXpAward (and fallback resume URL for pending Citizen-ID) + backward-compatible notifyRepo", async () => {
    const sent = [];
    const origFetch = globalThis.fetch;
    globalThis.fetch = async (url, init) => {
      sent.push({ url: String(url), body: JSON.parse(init.body) });
      return new Response(JSON.stringify({ ok: true }), { status: 200 });
    };

    try {
      const kv = createMemoryKV({}); // empty KV exercises kv-seed.json fallback!
      const env = {
        REPO_REGISTRY_KV: kv,
        BALE_BOT_TOKEN_1: "t1",
        BALE_BOT_TOKEN_2: "t2",
        BALE_BOT_TOKEN_3: "t3",
        FALLBACK_DEV_CHAT_ID: "4812582801"
      };
      const rpc = new workerMod.BaleRouterRPC({}, env);

      // Guest/pending Citizen-ID -> graceful task-hub#readme fallback
      const res = await rpc.notifyXpAward(buildSampleXpPayload({
        delivery_id: "sso-web:pr-44:MR-XP-GUEST",
        repo_slug: "sso-web",
        citizen_id: "HM-PENDING",
        github_login: "newcomer-dev",
        total_xp: 450,
        developer_level: undefined,
        delivered_tasks_count: 2,
        resume_url: "",
        pr_or_issue_url: "https://github.com/WORLD-OF-METARANG/sso-web/pull/44"
      }));
      assert.equal(res.ok, true);
      assert.equal(res.chat_id, "5893559597"); // repo:sso-web from kv-seed fallback
      assert.equal(sent.length, 1);
      assert.ok(sent[0].body.text.includes("https://github.com/WORLD-OF-METARANG/task-hub#readme"));
      assert.ok(sent[0].body.text.includes("Open-Source Pioneer / پیشگام متن‌باز"));

      // Backward-compatible notifyRepo with plain text still routes to target repo group
      const plainRes = await rpc.notifyRepo("app-reactjs", "پیام ساده سازگار با نسخه قبل", { task_uid: "MR-LEGACY-1" });
      assert.equal(plainRes.ok, true);
      assert.equal(plainRes.chat_id, "5619503559");
      assert.equal(sent.length, 2);
    } finally {
      globalThis.fetch = origFetch;
    }
  });

  it("hardens GET /?test=1 behind ADMIN_SYNC_TOKEN and fails closed on missing GITHUB_WEBHOOK_SECRET (SEC-BR-01 & SEC-BR-02)", async () => {
    const kv = createMemoryKV(seed);

    // GET /?test=1 fails closed (503) when no admin token configured
    const res503 = await workerMod.default.fetch(
      new Request("https://router.metarang.com/?test=1"),
      { REPO_REGISTRY_KV: kv },
      { waitUntil() {} }
    );
    assert.equal(res503.status, 503);

    const env = {
      REPO_REGISTRY_KV: kv,
      ADMIN_SYNC_TOKEN: TEST_ADMIN_TOKEN,
      BALE_BOT_TOKEN_1: "t1"
    };

    // GET /?test=1 rejects anonymous & wrong Bearer tokens (401)
    const resAnon = await workerMod.default.fetch(
      new Request("https://router.metarang.com/?test=1"),
      env,
      { waitUntil() {} }
    );
    assert.equal(resAnon.status, 401);

    const resWrong = await workerMod.default.fetch(
      new Request("https://router.metarang.com/?test=1", {
        headers: { Authorization: "Bearer wrong-admin-token" }
      }),
      env,
      { waitUntil() {} }
    );
    assert.equal(resWrong.status, 401);

    // GET /?test=1 succeeds (200) with valid ADMIN_SYNC_TOKEN Bearer header
    const resOk = await workerMod.default.fetch(
      new Request("https://router.metarang.com/?test=1"),
      env,
      { waitUntil() {} }
    );
    assert.equal(resOk.status, 401); // sanity check: missing header still 401

    const resAuthed = await workerMod.default.fetch(
      new Request("https://router.metarang.com/?test=1", {
        headers: { Authorization: `Bearer ${TEST_ADMIN_TOKEN}` }
      }),
      env,
      { waitUntil() {} }
    );
    assert.equal(resAuthed.status, 200);
    const bodyOk = await resAuthed.json();
    assert.equal(bodyOk.ok, true);

    // GitHub webhook POST / fails closed (503) when GITHUB_WEBHOOK_SECRET is missing
    const ghNoSecret = await workerMod.default.fetch(
      new Request("https://router.metarang.com/", {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-GitHub-Event": "push", "X-GitHub-Delivery": "d-1" },
        body: JSON.stringify({ repository: { name: "task-hub", owner: { login: "WORLD-OF-METARANG" } } })
      }),
      env,
      { waitUntil() {} }
    );
    assert.equal(ghNoSecret.status, 503);

    // GitHub webhook POST / rejects invalid signature (401)
    const ghBadSig = await workerMod.default.fetch(
      await signGitHubRequest(workerMod, "https://router.metarang.com/", "push", "d-2", {
        repository: { name: "task-hub", owner: { login: "WORLD-OF-METARANG" } }
      }, "wrong-gh-secret"),
      { ...env, GITHUB_WEBHOOK_SECRET: TEST_GH_SECRET },
      { waitUntil() {} }
    );
    assert.equal(ghBadSig.status, 401);
  });

  // ============================================================================
  // MR-GOV-OPS-HARDEN-01: >80% Cloudflare KV Daily Write Reduction
  // ============================================================================

  it("executes zero KV writes and zero KV reads on routine bundled-repo webhooks and rotates 3 bots in isolate memory", async () => {
    const sent = [];
    const origFetch = globalThis.fetch;
    globalThis.fetch = async (url, init) => {
      sent.push({ url: String(url), body: JSON.parse(init.body) });
      return new Response(JSON.stringify({ ok: true }), { status: 200 });
    };

    try {
      let kvGets = 0;
      let kvPuts = 0;
      const baseKv = createMemoryKV(seed);
      const trackedKv = {
        store: baseKv.store,
        async get(key) { kvGets++; return baseKv.get(key); },
        async put(key, val, opts) { kvPuts++; return baseKv.put(key, val, opts); },
      };

      const env = {
        REPO_REGISTRY_KV: trackedKv,
        GITHUB_WEBHOOK_SECRET: TEST_GH_SECRET,
        BALE_BOT_TOKEN_1: "test-token-1",
        BALE_BOT_TOKEN_2: "test-token-2",
        BALE_BOT_TOKEN_3: "test-token-3",
        FALLBACK_DEV_CHAT_ID: "4812582801"
      };

      // Send 3 distinct routine push webhooks -> should rotate across bots 1, 2, 3 with 0 KV writes & 0 KV reads!
      for (let i = 1; i <= 3; i++) {
        const ctx = { promises: [], waitUntil(p) { this.promises.push(p); } };
        const req = await signGitHubRequest(workerMod, "https://router.metarang.com/", "push", `kv-opt-push-${i}`, {
          ref: "refs/heads/main",
          repository: { name: "web-nextjs", full_name: "WORLD-OF-METARANG/web-nextjs", owner: { login: "WORLD-OF-METARANG" } },
          sender: { login: "hosseinqadiri", type: "User" },
          commits: [{ id: `abc000${i}`, message: `feat(ui): change ${i}`, url: `https://github.com/WORLD-OF-METARANG/web-nextjs/commit/abc000${i}` }]
        });
        await workerMod.default.fetch(req, env, ctx);
        await Promise.all(ctx.promises);
      }

      assert.equal(sent.length, 3);
      assert.equal(kvPuts, 0, `Expected 0 KV.put calls for 3 routine push webhooks, got ${kvPuts}`);
      assert.equal(kvGets, 0, `Expected 0 KV.get calls for bundled repo routing & glossary, got ${kvGets}`);
      const usedBots = new Set(sent.map((s) => s.url.match(/bot(test-token-\d)/)?.[1]));
      assert.equal(usedBots.size, 3, `Expected round-robin rotation across all 3 bots, got ${[...usedBots].join(",")}`);
    } finally {
      globalThis.fetch = origFetch;
    }
  });

  it("restricts POST /api/xp-award runtime KV writes strictly to xp_award_sent:<delivery_id> (1 write total)", async () => {
    const origFetch = globalThis.fetch;
    globalThis.fetch = async () => new Response(JSON.stringify({ ok: true }), { status: 200 });

    try {
      const putKeys = [];
      const baseKv = createMemoryKV(seed);
      const trackedKv = {
        store: baseKv.store,
        async get(key) { return baseKv.get(key); },
        async put(key, val, opts) { putKeys.push(key); return baseKv.put(key, val, opts); },
      };

      const env = {
        REPO_REGISTRY_KV: trackedKv,
        XP_AWARD_HMAC_SECRET: TEST_XP_SECRET,
        BALE_BOT_TOKEN_1: "test-token-1",
        BALE_BOT_TOKEN_2: "test-token-2",
        BALE_BOT_TOKEN_3: "test-token-3",
        FALLBACK_DEV_CHAT_ID: "4812582801"
      };

      const payload = buildSampleXpPayload({ delivery_id: "shared-sdk:pr-5:MR-README-01-WAVE1", repo_slug: "shared-sdk" });
      const req = await signXpRequest(workerMod, payload, TEST_XP_SECRET);
      const res = await workerMod.default.fetch(req, env, { waitUntil() {} });
      assert.equal(res.status, 200);
      assert.deepEqual(putKeys, ["xp_award_sent:shared-sdk:pr-5:MR-README-01-WAVE1"]);
    } finally {
      globalThis.fetch = origFetch;
    }
  });

  it("performs diff-only KV.put in POST /admin/sync-repos (0 writes on identical seed, 1 write on single modified repo)", async () => {
    const putKeys = [];
    const baseKv = createMemoryKV(seed);
    const trackedKv = {
      store: baseKv.store,
      async get(key) { return baseKv.get(key); },
      async put(key, val, opts) { putKeys.push(key); return baseKv.put(key, val, opts); },
    };

    const env = {
      REPO_REGISTRY_KV: trackedKv,
      ADMIN_SYNC_TOKEN: TEST_ADMIN_TOKEN,
      BALE_BOT_TOKEN_1: "test-token-1"
    };

    // 1. Sync identical seed -> 0 KV writes!
    const res1 = await workerMod.default.fetch(
      new Request("https://router.metarang.com/admin/sync-repos", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${TEST_ADMIN_TOKEN}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify(seed)
      }),
      env,
      { waitUntil() {} }
    );
    assert.equal(res1.status, 200);
    const json1 = await res1.json();
    assert.equal(json1.ok, true);
    assert.equal(json1.synced_keys, 0);
    assert.equal(json1.skipped_unchanged_keys, Object.keys(seed).length);
    assert.equal(putKeys.length, 0);

    // 2. Modify exactly 1 entry -> strictly 1 KV write!
    const modifiedSeed = structuredClone(seed);
    modifiedSeed["repo:shared-sdk"].project_title_en = "MetaRang Shared SDK (Updated)";
    const res2 = await workerMod.default.fetch(
      new Request("https://router.metarang.com/admin/sync-repos", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${TEST_ADMIN_TOKEN}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify(modifiedSeed)
      }),
      env,
      { waitUntil() {} }
    );
    assert.equal(res2.status, 200);
    const json2 = await res2.json();
    assert.equal(json2.ok, true);
    assert.equal(json2.synced_keys, 1);
    assert.equal(json2.skipped_unchanged_keys, Object.keys(seed).length - 1);
    assert.deepEqual(putKeys, ["repo:shared-sdk"]);
  });

  // ============================================================================
  // MR-RESUME-PILOT-01: Per-Specialist Historical Dossier Bale Card
  // ============================================================================

  it("formats claimed, unclaimed, and negative-net-XP Persian specialist summary cards with zero parse_mode", () => {
    const unclaimedCard = workerMod.formatHistoricalSpecialistCard(
      {
        repo_slug: "web-nextjs",
        github_login: "warchief98",
        citizen_id: "PENDING_CITIZEN_ID",
        merged_pr_count: 37,
        merged_pr_xp: 19300,
        direct_push_count: 0,
        direct_push_raw_xp: 0,
        direct_push_xp: 0,
        live_task_hub_xp: 0,
        incidents_count: 3,
        incidents_xp: -1150,
        preview_miss_count: 0,
        preview_miss_xp: 0,
        assigned_bug_issues_count: 2,
        cumulative_net_xp: 18150,
        leaderboard_rank: 3,
        total_contributors: 9,
      },
      seed["repo:web-nextjs"]
    );
    assert.ok(unclaimedCard.includes("وب‌سایت و پرتال عمومی متارنگ (Next.js)"));
    assert.ok(unclaimedCard.includes("@warchief98"));
    assert.ok(unclaimedCard.includes("در انتظار ثبت شناسه شهروندی — پروفایل Unclaimed"));
    assert.ok(unclaimedCard.includes("+19,300 XP"));
    assert.ok(unclaimedCard.includes("-1,150 XP"));
    assert.ok(unclaimedCard.includes("75% Self-Remediated"));
    assert.ok(unclaimedCard.includes("+18,150 XP"));
    assert.ok(unclaimedCard.includes("contributors/profiles/unclaimed/warchief98.md"));

    const negCard = workerMod.formatHistoricalSpecialistCard(
      {
        repo_slug: "web-nextjs",
        github_login: "negdev",
        citizen_id: "HM-2000099",
        merged_pr_count: 0,
        merged_pr_xp: 0,
        direct_push_count: 1,
        direct_push_raw_xp: 350,
        direct_push_xp: 175,
        live_task_hub_xp: 0,
        incidents_count: 1,
        incidents_xp: -400,
        preview_miss_count: 1,
        preview_miss_xp: -132,
        cumulative_net_xp: -357,
        leaderboard_rank: 9,
        total_contributors: 9,
      },
      seed["repo:web-nextjs"]
    );
    assert.ok(negCard.includes("HM-2000099"));
    assert.ok(negCard.includes("۵۰٪ از 350 XP پایه"));
    assert.ok(negCard.includes("-357 XP"));
    assert.ok(negCard.includes("Remediation Required"));
    assert.ok(negCard.includes("contributors/profiles/HM-2000099.md"));
  });

  it("enforces fail-closed HMAC auth, routes to repo:web-nextjs (5243326621), writes strictly 1 KV key, and deduplicates retries on POST /api/historical-specialist-summary & RPC", async () => {
    const sent = [];
    const origFetch = globalThis.fetch;
    globalThis.fetch = async (url, init) => {
      sent.push({ url: String(url), body: JSON.parse(init.body) });
      return new Response(JSON.stringify({ ok: true }), { status: 200 });
    };

    try {
      const samplePayload = {
        repo_slug: "web-nextjs",
        github_login: "theAwmin",
        citizen_id: "HM-2000007",
        merged_pr_count: 70,
        merged_pr_xp: 32000,
        direct_push_count: 92,
        direct_push_raw_xp: 28550,
        direct_push_xp: 14275,
        live_task_hub_xp: 7030,
        incidents_count: 7,
        incidents_xp: -2450,
        preview_miss_count: 2,
        preview_miss_xp: -181.5,
        assigned_bug_issues_count: 7,
        cumulative_net_xp: 50673.5,
        leaderboard_rank: 2,
        total_contributors: 9,
      };

      const signHistReq = async (bodyObj, secret = TEST_XP_SECRET, ts = Math.floor(Date.now() / 1000)) => {
        const raw = JSON.stringify(bodyObj);
        const sigHex = await workerMod.computeHmacSha256Hex(`${ts}.${raw}`, secret);
        return new Request("https://router.metarang.com/api/historical-specialist-summary", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-MetaRang-Timestamp": String(ts),
            "X-MetaRang-Signature-256": `sha256=${sigHex}`,
          },
          body: raw,
        });
      };

      // Fail closed (503) without secret
      const res503 = await workerMod.default.fetch(
        await signHistReq(samplePayload),
        { REPO_REGISTRY_KV: createMemoryKV(seed), BALE_BOT_TOKEN_1: "t1" },
        { waitUntil() {} }
      );
      assert.equal(res503.status, 503);

      const putKeys = [];
      const baseKv = createMemoryKV(seed);
      const trackedKv = {
        store: baseKv.store,
        async get(k) { return baseKv.get(k); },
        async put(k, v, opts) { putKeys.push(k); return baseKv.put(k, v, opts); },
      };
      const env = {
        REPO_REGISTRY_KV: trackedKv,
        XP_AWARD_HMAC_SECRET: TEST_XP_SECRET,
        BALE_BOT_TOKEN_1: "t1",
        BALE_BOT_TOKEN_2: "t2",
        BALE_BOT_TOKEN_3: "t3",
        FALLBACK_DEV_CHAT_ID: "4812582801",
      };

      // Bad signature -> 401
      const resBadSig = await workerMod.default.fetch(
        await signHistReq(samplePayload, "wrong-secret"),
        env,
        { waitUntil() {} }
      );
      assert.equal(resBadSig.status, 401);

      // 1st valid HTTP POST -> delivers to repo:web-nextjs (5243326621) with 0 parse_mode and strictly 1 KV write!
      const res1 = await workerMod.default.fetch(
        await signHistReq(samplePayload),
        env,
        { waitUntil() {} }
      );
      assert.equal(res1.status, 200);
      const body1 = await res1.json();
      assert.equal(body1.ok, true);
      assert.equal(body1.deduplicated, false);
      assert.equal(body1.chat_id, "5243326621");
      assert.equal(body1.idempotency_key, "hist_summary_sent:web-nextjs:theawmin");
      assert.deepEqual(putKeys, ["hist_summary_sent:web-nextjs:theawmin"]);
      assert.equal(sent.length, 1);
      assert.equal(sent[0].body.parse_mode, undefined);
      assert.ok(sent[0].body.text.includes("وب‌سایت و پرتال عمومی متارنگ (Next.js)"));
      assert.ok(sent[0].body.text.includes("HM-2000007"));
      assert.ok(sent[0].body.text.includes("-181.5 XP"));

      // 2nd identical HTTP POST -> deduplicated cleanly with 0 extra sends & 0 extra KV writes!
      const res2 = await workerMod.default.fetch(
        await signHistReq(samplePayload),
        env,
        { waitUntil() {} }
      );
      assert.equal(res2.status, 200);
      const body2 = await res2.json();
      assert.equal(body2.deduplicated, true);
      assert.equal(sent.length, 1);
      assert.equal(putKeys.length, 1);

      // BaleRouterRPC.notifyHistoricalSpecialistSummary for a second specialist
      const rpc = new workerMod.BaleRouterRPC({}, env);
      const rpcRes = await rpc.notifyHistoricalSpecialistSummary({
        ...samplePayload,
        github_login: "parsabr80",
        citizen_id: "PENDING_CITIZEN_ID",
        cumulative_net_xp: 3650,
      });
      assert.equal(rpcRes.ok, true);
      assert.equal(rpcRes.deduplicated, false);
      assert.equal(rpcRes.chat_id, "5243326621");
      assert.equal(sent.length, 2);
      assert.deepEqual(putKeys, [
        "hist_summary_sent:web-nextjs:theawmin",
        "hist_summary_sent:web-nextjs:parsabr80",
      ]);
    } finally {
      globalThis.fetch = origFetch;
    }
  });

  it("suppresses workflow_run failure webhooks older than 30 minutes with 0 Bale sends and 0 KV writes (MR-KV-SHIELD-01)", async () => {
    const workerMod = await import("../worker.js");
    const putKeys = [];
    const kv = createMemoryKV();
    const origPut = kv.put.bind(kv);
    kv.put = async (k, v, opts) => {
      putKeys.push(k);
      return origPut(k, v, opts);
    };
    const sent = [];
    const origFetch = globalThis.fetch;
    globalThis.fetch = async (url, init) => {
      sent.push({ url: String(url), body: JSON.parse(init?.body || "{}") });
      return new Response(JSON.stringify({ ok: true, result: { message_id: 999 } }), { status: 200 });
    };
    const env = {
      GITHUB_WEBHOOK_SECRET: TEST_GH_SECRET,
      REPO_REGISTRY_KV: kv,
      BALE_BOT_TOKEN_1: "test-token-stale-1",
    };
    try {
      const staleIso = new Date(Date.now() - 45 * 60 * 1000).toISOString();
      const req = await signGitHubRequest(
        workerMod,
        "https://router.metarang.com/",
        "workflow_run",
        "stale-wf-run-001",
        {
          action: "completed",
          repository: { name: "web-nextjs", full_name: "WORLD-OF-METARANG/web-nextjs", html_url: "https://github.com/WORLD-OF-METARANG/web-nextjs" },
          sender: { login: "hosseinqadiri" },
          workflow_run: {
            name: "MetaRang Unified Governance & CI",
            conclusion: "failure",
            head_branch: "main",
            updated_at: staleIso,
            html_url: "https://github.com/WORLD-OF-METARANG/web-nextjs/actions/runs/1",
          },
        }
      );
      const res = await workerMod.default.fetch(req, env, { waitUntil() {} });
      assert.equal(res.status, 200);
      assert.equal(sent.length, 0);
      assert.equal(putKeys.length, 0);
    } finally {
      globalThis.fetch = origFetch;
    }
  });

  it("renders human reviewers alongside the 5-Arbiter Governance Council on PR cards and dispatches dedicated VETO alerts (MR-ARBITRATION-GATE-AND-MEDIA-FIX-01)", async () => {
    const workerMod = await import("../worker.js");

    // 1. PR Reviewers line with human reviewers + APPROVED council
    const withHuman = workerMod.formatPrReviewersLine(
      { requested_reviewers: [{ login: "hosseinqadiri" }], labels: [] },
      { verdict: "APPROVE", approved_count: 5, veto_count: 0 }
    );
    assert.ok(withHuman.includes("hosseinqadiri"));
    assert.ok(withHuman.includes("🤖 شورای داوری حاکمیتی (5 داور کنترل‌پلین)"));
    assert.ok(withHuman.includes("✅ تأیید اجماع (5/5)"));

    // 2. PR Reviewers line with no human reviewers + VETO badge (never bare تعیین نشده)
    const vetoOnly = workerMod.formatPrReviewersLine(
      { requested_reviewers: [], labels: [{ name: "arbitration:veto" }] }
    );
    assert.ok(vetoOnly.includes("🤖 شورای داوری حاکمیتی (5 داور کنترل‌پلین)"));
    assert.ok(vetoOnly.includes("⛔ وتو حاکمیتی (VETO"));
    assert.ok(!vetoOnly.includes("تعیین نشده"));

    // 3. Full pull_request webhook -> central MAIN_PRS card includes the 5-arbiter council line
    const sent = [];
    const origFetch = globalThis.fetch;
    globalThis.fetch = async (url, init) => {
      sent.push({ url: String(url), body: JSON.parse(init?.body || "{}") });
      return new Response(JSON.stringify({ ok: true, result: { message_id: 1001 } }), { status: 200 });
    };
    const env = {
      GITHUB_WEBHOOK_SECRET: TEST_GH_SECRET,
      REPO_REGISTRY_KV: createMemoryKV(seed),
      BALE_BOT_TOKEN_1: "test-token-arb-1",
      BALE_BOT_TOKEN_2: "test-token-arb-2",
      BALE_BOT_TOKEN_3: "test-token-arb-3",
      FALLBACK_DEV_CHAT_ID: "11111111",
    };
    try {
      const waitTasks = [];
      const prReq = await signGitHubRequest(
        workerMod,
        "https://router.metarang.com/",
        "pull_request",
        "arb-pr-card-001",
        {
          action: "opened",
          repository: {
            name: "task-hub",
            full_name: "WORLD-OF-METARANG/task-hub",
            html_url: "https://github.com/WORLD-OF-METARANG/task-hub",
            owner: { login: "WORLD-OF-METARANG" },
          },
          sender: { login: "hosseinqadiri" },
          pull_request: {
            number: 115,
            title: "feat(governance): 5-vault arbitration council",
            body: "Refs WORLD-OF-METARANG/task-hub#120",
            html_url: "https://github.com/WORLD-OF-METARANG/task-hub/pull/115",
            user: { login: "hosseinqadiri" },
            base: { ref: "main" },
            head: { ref: "feat/mr-gov-dynamic-n-01" },
            labels: [{ name: "domain:devops" }],
            requested_reviewers: [],
            assignees: [{ login: "hosseinqadiri" }],
            commits: 2,
            changed_files: 4,
            additions: 120,
            deletions: 10,
          },
        }
      );
      const res = await workerMod.default.fetch(prReq, env, { waitUntil(p) { waitTasks.push(p); } });
      assert.equal(res.status, 200);
      await Promise.all(waitTasks);

      const mainCard = sent.find((m) => String(m.body?.chat_id) === workerMod.CENTRAL_CHANNELS.MAIN_PRS);
      assert.ok(mainCard, "Expected central MAIN_PRS card");
      assert.ok(mainCard.body.text.includes("👀 داوران (Reviewers): 🤖 شورای داوری حاکمیتی (5 داور کنترل‌پلین)"));

      // 4. Bot pull_request_review CHANGES_REQUESTED with METARANG-ARBITRATION-VETO MUST be suppressed (eliminates dual 4/5 vs 0/5 VETO cards)
      sent.length = 0;
      waitTasks.length = 0;
      const revReq = await signGitHubRequest(
        workerMod,
        "https://router.metarang.com/",
        "pull_request_review",
        "arb-pr-veto-review-001",
        {
          action: "submitted",
          repository: {
            name: "task-hub",
            full_name: "WORLD-OF-METARANG/task-hub",
            html_url: "https://github.com/WORLD-OF-METARANG/task-hub",
            owner: { login: "WORLD-OF-METARANG" },
          },
          sender: { login: "world-of-metarang-governance-app[bot]", type: "Bot" },
          pull_request: {
            number: 115,
            title: "feat(governance): 5-vault arbitration council",
            html_url: "https://github.com/WORLD-OF-METARANG/task-hub/pull/115",
            user: { login: "hosseinqadiri" },
          },
          review: {
            state: "changes_requested",
            body: "<!-- METARANG-ARBITRATION-VETO --> VETO cast by arbiter:audit-engine on governance-arbitration-quorum.",
            html_url: "https://github.com/WORLD-OF-METARANG/task-hub/pull/115#pullrequestreview-1",
          },
        }
      );
      const revRes = await workerMod.default.fetch(revReq, env, { waitUntil(p) { waitTasks.push(p); } });
      assert.equal(revRes.status, 200);
      await Promise.all(waitTasks);
      assert.equal(sent.length, 0, "Bot pull_request_review.submitted VETO MUST be suppressed in favor of canonical check_run");

      // 4b. Canonical check_run (governance-arbitration-quorum failure) parses 4/5 APPROVE + 1/5 VETO accurately (never 0/5!)
      sent.length = 0;
      waitTasks.length = 0;
      const checkRunSummaryTable = [
        "| Arbiter | Vote | Rule Codes |",
        "| :--- | :---: | :--- |",
        "| `arbiter:task-hub` | ✅ APPROVE | `TH-PASS` |",
        "| `arbiter:ci-actions` | ✅ APPROVE | `CI-PASS` |",
        "| `arbiter:repo-topology-code-graph` | ✅ APPROVE | `TOPO-PASS` |",
        "| `arbiter:metarang-media-docs` | ✅ APPROVE | `DOC-PASS` |",
        "| `arbiter:audit-engine` | ⛔ VETO | `AUD-01` |",
      ].join("\n");
      const crReq = await signGitHubRequest(
        workerMod,
        "https://router.metarang.com/",
        "check_run",
        "arb-check-run-veto-001",
        {
          action: "completed",
          repository: {
            name: "task-hub",
            full_name: "WORLD-OF-METARANG/task-hub",
            html_url: "https://github.com/WORLD-OF-METARANG/task-hub",
            owner: { login: "WORLD-OF-METARANG" },
          },
          sender: { login: "github-actions[bot]", type: "Bot" },
          check_run: {
            id: 987654,
            name: "governance-arbitration-quorum",
            conclusion: "failure",
            head_sha: "abc1234567890def",
            html_url: "https://github.com/WORLD-OF-METARANG/task-hub/runs/987654",
            pull_requests: [{ number: 115 }],
            output: {
              title: "Arbitration Quorum VETO (4/5 approved, 1/5 veto)",
              summary: checkRunSummaryTable,
            },
          },
        }
      );
      const crRes = await workerMod.default.fetch(crReq, env, { waitUntil(p) { waitTasks.push(p); } });
      assert.equal(crRes.status, 200);
      await Promise.all(waitTasks);
      assert.equal(sent.length, 2, "Canonical check_run VETO dispatches strictly once to team chat + MAIN_PRS");
      assert.ok(sent[0].body.text.includes("⛔ هشدار وتو شورای داوری حاکمیتی (VETO)"));
      assert.ok(sent[0].body.text.includes("4/5 تأیید | 1/5 وتو"), `Expected 4/5 approved | 1/5 veto, got:\n${sent[0].body.text}`);
      assert.ok(!sent[0].body.text.includes("0/5 تأیید"), "Must NEVER emit misparsed 0/5 VETO card");
      assert.ok(sent[0].body.text.includes("arbiter:audit-engine"));
      assert.ok(!sent[0].body.text.includes("داور(های) وتوکننده: arbiter:task-hub"), "Approving arbiters must NOT be listed as vetoing arbiters");

      // 5. Dedicated VETO alert via BaleRouterRPC.notifyArbitrationVerdict
      sent.length = 0;
      const rpc = new workerMod.BaleRouterRPC({}, env);
      const vetoRes = await rpc.notifyArbitrationVerdict({
        repo_slug: "task-hub",
        pr_number: 115,
        pr_title: "feat(governance): 5-vault arbitration council",
        pr_author: "hosseinqadiri",
        pr_url: "https://github.com/WORLD-OF-METARANG/task-hub/pull/115",
        verdict: "VETO",
        approved_count: 4,
        veto_count: 1,
        veto_arbiters: ["arbiter:audit-engine"],
        reasons: ["Deleted unit test file worker/tests/kv-shield.test.mjs"],
      });
      assert.equal(vetoRes.ok, true);
      assert.equal(vetoRes.verdict, "VETO");
      assert.equal(sent.length, 2); // team chat + CENTRAL_CHANNELS.MAIN_PRS
      assert.ok(sent[0].body.text.includes("⛔ هشدار وتو شورای داوری حاکمیتی (VETO)"));
      assert.ok(sent[0].body.text.includes("arbiter:audit-engine"));
      assert.ok(sent[0].body.text.includes("governance-arbitration-quorum"));
    } finally {
      globalThis.fetch = origFetch;
    }
  });

  it("absorbs Cloudflare KV 429 quota exhaustion via SafeKV, trips UTC-midnight breaker, makes 0 subsequent KV calls & still delivers Bale cards", async () => {
    const sent = [];
    const origFetch = globalThis.fetch;
    globalThis.fetch = async (url, init) => {
      sent.push({ url: String(url), body: JSON.parse(init.body) });
      return new Response(JSON.stringify({ ok: true }), { status: 200 });
    };

    try {
      let kvGetCalls = 0;
      let kvPutCalls = 0;
      const quotaFailingKv = {
        async get(_key) {
          kvGetCalls += 1;
          return null;
        },
        async put(_key, _val) {
          kvPutCalls += 1;
          const err = new Error("KV put() limit exceeded for the day (HTTP 429)");
          err.status = 429;
          throw err;
        },
        async delete(_key) {
          const err = new Error("KV delete() quota exceeded (429)");
          err.status = 429;
          throw err;
        },
      };

      const env = {
        REPO_REGISTRY_KV: quotaFailingKv,
        GITHUB_WEBHOOK_SECRET: TEST_GH_SECRET,
        BALE_BOT_TOKEN_1: "test-token-1",
        BALE_BOT_TOKEN_2: "test-token-2",
        BALE_BOT_TOKEN_3: "test-token-3",
        FALLBACK_DEV_CHAT_ID: "4812582801",
      };

      // 1. Trigger a discussion webhook (writes KV dedup + KV receipt -> KV.put throws 429!)
      const waitTasks1 = [];
      const req1 = await signGitHubRequest(workerMod, "https://router.metarang.com/", "discussion", "safekv-disc-1", {
        action: "created",
        repository: { name: "metarang-media", full_name: "WORLD-OF-METARANG/metarang-media", owner: { login: "WORLD-OF-METARANG" } },
        sender: { login: "hosseinqadiri", type: "User" },
        discussion: {
          number: 501,
          title: "SafeKV 429 Resilience Verification",
          body: "<!-- METARANG-CANONICAL-DISC-ID: TASK:MR-SAFEKV-TEST -->\n<!-- METARANG-SHEET-ROW: 150 -->\nWORLD-OF-METARANG/github-bale-router",
          html_url: "https://github.com/WORLD-OF-METARANG/metarang-media/discussions/501",
          category: { slug: "news", name: "News" },
        },
      });
      const res1 = await workerMod.default.fetch(req1, env, { waitUntil(p) { waitTasks1.push(p); } });
      assert.equal(res1.status, 200);
      await Promise.all(waitTasks1);

      // Bale message MUST have been delivered cleanly even when compact KV ring write hits 429!
      assert.equal(sent.length, 1);
      assert.ok(sent[0].body.text.includes("دیسکاشن #501"));
      assert.equal(kvPutCalls, 1, "Discussion outbound send attempts strictly 1 compact KV ring write which SafeKV absorbs on 429");

      // SafeKV breaker is ALREADY open from the 429; subsequent /config write uses in-memory LRU with 0 KV calls!
      const safeKv = workerMod.createSafeKV(env);
      const putRes = await safeKv.put("group_sub:501", JSON.stringify({ chat_id: "501" }));
      assert.equal(putRes.ok, true);
      assert.equal(putRes.fallback, true);
      assert.equal(safeKv.isCircuitOpen(), true);
      assert.ok(safeKv.quotaExhaustedUntilUtcMidnight > Date.now());
      const resetIso = new Date(safeKv.quotaExhaustedUntilUtcMidnight).toISOString();
      assert.ok(resetIso.endsWith("T00:00:00.000Z"), `Expected UTC midnight reset, got ${resetIso}`);

      // 2. Subsequent operations make ZERO failing KV calls and read/write cleanly via in-memory LRU!
      const putsBefore = kvPutCalls;
      const getsBefore = kvGetCalls;
      assert.equal(await safeKv.get("group_sub:501"), JSON.stringify({ chat_id: "501" }));
      await safeKv.put("group_sub:99001", JSON.stringify({ chat_id: "99001" }));
      assert.equal(await safeKv.get("group_sub:99001"), JSON.stringify({ chat_id: "99001" }));
      assert.equal(kvPutCalls, putsBefore, "Expected 0 raw KV.put calls while circuit breaker is open");
      assert.equal(kvGetCalls, getsBefore, "Expected 0 raw KV.get calls while circuit breaker is open");

      // 3. Verify bounded LRU cap evicts oldest keys cleanly
      const boundedKv = workerMod.createSafeKV({ REPO_REGISTRY_KV: null }, { maxKeys: 3, useGlobalMem: true });
      workerMod.resetSafeKvGlobalState();
      await boundedKv.put("k1", "v1");
      await boundedKv.put("k2", "v2");
      await boundedKv.put("k3", "v3");
      await boundedKv.put("k4", "v4");
      assert.equal(globalThis.__METARANG_SAFE_KV_MEM.size, 3);
      assert.equal(await boundedKv.get("k1"), null);
      assert.equal(await boundedKv.get("k4"), "v4");
      workerMod.resetSafeKvGlobalState();
    } finally {
      globalThis.fetch = origFetch;
    }
  });

  it("enforces admin vs non-admin access control on /bale/webhook/:botRole for /config & callback_query and persists KV strictly on Save click", async () => {
    const baleApiCalls = [];
    const origFetch = globalThis.fetch;
    globalThis.fetch = async (url, init) => {
      const u = String(url);
      const body = JSON.parse(init.body);
      baleApiCalls.push({ url: u, body });
      if (u.endsWith("/getChatMember")) {
        const isAdmin = String(body.user_id) === "777001";
        return new Response(
          JSON.stringify({ ok: true, result: { status: isAdmin ? "administrator" : "member" } }),
          { status: 200 }
        );
      }
      return new Response(JSON.stringify({ ok: true, result: { message_id: 901 } }), { status: 200 });
    };

    try {
      let kvPuts = 0;
      const baseKv = createMemoryKV({});
      const trackedKv = {
        store: baseKv.store,
        async get(k) { return baseKv.get(k); },
        async put(k, v) { kvPuts += 1; return baseKv.put(k, v); },
      };

      const env = {
        REPO_REGISTRY_KV: trackedKv,
        BALE_WEBHOOK_SECRET: "unit-test-bale-secret",
        BALE_BOT_TOKEN_1: "test-token-1",
        BALE_BOT_TOKEN_2: "test-token-2",
        BALE_BOT_TOKEN_3: "test-token-3",
      };

      // 1. Fail-closed webhook secret verification
      const unauthReq = new Request("https://router.metarang.com/bale/webhook/gov", {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Bale-Secret-Token": "wrong-secret" },
        body: JSON.stringify({ message: { chat: { id: 88001, type: "group" }, from: { id: 777001 }, text: "/config" } }),
      });
      const unauthRes = await workerMod.default.fetch(unauthReq, env, { waitUntil() {} });
      assert.equal(unauthRes.status, 401);

      // 2. Non-admin `/config` is silently ignored (0 sendMessage, 0 KV writes)
      baleApiCalls.length = 0;
      const nonAdminMsgReq = new Request("https://router.metarang.com/bale/webhook/gov", {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Bale-Secret-Token": "unit-test-bale-secret" },
        body: JSON.stringify({
          message: { chat: { id: 88001, type: "group" }, from: { id: 555002 }, text: "/config" },
        }),
      });
      const nonAdminMsgRes = await workerMod.default.fetch(nonAdminMsgReq, env, { waitUntil() {} });
      assert.equal(nonAdminMsgRes.status, 200);
      const nonAdminMsgJson = await nonAdminMsgRes.json();
      assert.equal(nonAdminMsgJson.authorized, false);
      assert.equal(baleApiCalls.filter((c) => c.url.endsWith("/sendMessage")).length, 0);
      assert.equal(kvPuts, 0);

      // 3. Non-admin `callback_query` gets ephemeral alert & 0 state mutations
      baleApiCalls.length = 0;
      const nonAdminCbReq = new Request("https://router.metarang.com/bale/webhook/ci", {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Bale-Secret-Token": "unit-test-bale-secret" },
        body: JSON.stringify({
          callback_query: {
            id: "cb-non-admin-1",
            from: { id: 555002 },
            message: { message_id: 901, chat: { id: 88001, type: "group" } },
            data: "cfg:save",
          },
        }),
      });
      const nonAdminCbRes = await workerMod.default.fetch(nonAdminCbReq, env, { waitUntil() {} });
      assert.equal(nonAdminCbRes.status, 200);
      const nonAdminCbJson = await nonAdminCbRes.json();
      assert.equal(nonAdminCbJson.authorized, false);
      const alertCall = baleApiCalls.find((c) => c.url.endsWith("/answerCallbackQuery"));
      assert.ok(alertCall && alertCall.body.show_alert === true);
      assert.equal(kvPuts, 0);

      // 4. Authorized group admin opens `/config`, toggles template & preview -> 0 KV writes until Save click!
      baleApiCalls.length = 0;
      const adminCmdReq = new Request("https://router.metarang.com/bale/webhook/sec", {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Bale-Secret-Token": "unit-test-bale-secret" },
        body: JSON.stringify({
          message: { chat: { id: 88001, type: "group" }, from: { id: 777001 }, text: "/config" },
        }),
      });
      const adminCmdRes = await workerMod.default.fetch(adminCmdReq, env, { waitUntil() {} });
      assert.equal(adminCmdRes.status, 200);
      const menuSend = baleApiCalls.find((c) => c.url.endsWith("/sendMessage"));
      assert.ok(menuSend);
      assert.equal(menuSend.body.parse_mode, undefined);
      assert.ok(Array.isArray(menuSend.body.reply_markup?.inline_keyboard));
      assert.equal(kvPuts, 0);

      // Admin clicks T4_MINIMAL_EXEC and Preview -> still 0 KV writes
      for (const cbData of ["cfg:tp:T4_MINIMAL_EXEC", "cfg:preview"]) {
        const cbReq = new Request("https://router.metarang.com/bale/webhook/sec", {
          method: "POST",
          headers: { "Content-Type": "application/json", "X-Bale-Secret-Token": "unit-test-bale-secret" },
          body: JSON.stringify({
            callback_query: {
              id: `cb-${cbData}`,
              from: { id: 777001 },
              message: { message_id: 901, chat: { id: 88001, type: "group" } },
              data: cbData,
            },
          }),
        });
        const cbRes = await workerMod.default.fetch(cbReq, env, { waitUntil() {} });
        assert.equal(cbRes.status, 200);
      }
      assert.equal(kvPuts, 0, "Expected 0 KV writes before admin clicks Save");

      // 5. Admin clicks Save (`cfg:save`) -> persists `group_sub:88001` & `group_subs_index`
      const saveReq = new Request("https://router.metarang.com/bale/webhook/sec", {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Bale-Secret-Token": "unit-test-bale-secret" },
        body: JSON.stringify({
          callback_query: {
            id: "cb-save",
            from: { id: 777001 },
            message: { message_id: 901, chat: { id: 88001, type: "group" } },
            data: "cfg:save",
          },
        }),
      });
      const saveRes = await workerMod.default.fetch(saveReq, env, { waitUntil() {} });
      assert.equal(saveRes.status, 200);
      const saveJson = await saveRes.json();
      assert.equal(saveJson.saved, true);
      assert.equal(kvPuts, 2); // group_sub:88001 + group_subs_index
      const persisted = JSON.parse(baseKv.store.get("group_sub:88001"));
      assert.equal(persisted.template, "T4_MINIMAL_EXEC");
      assert.equal(persisted.bot_role, "sec");
      assert.deepEqual(JSON.parse(baseKv.store.get("group_subs_index")), ["88001"]);
    } finally {
      globalThis.fetch = origFetch;
    }
  });

  it("filters dynamic groups by Scope + Event and renders 4 Preset Templates and ultra-minimal custom Bug-Issue cards [title, repo_link, timestamp]", async () => {
    const sent = [];
    const origFetch = globalThis.fetch;
    globalThis.fetch = async (url, init) => {
      sent.push({ url: String(url), body: JSON.parse(init.body) });
      return new Response(JSON.stringify({ ok: true }), { status: 200 });
    };

    try {
      const kv = createMemoryKV({});
      const env = {
        REPO_REGISTRY_KV: kv,
        GITHUB_WEBHOOK_SECRET: TEST_GH_SECRET,
        BALE_BOT_TOKEN_1: "test-token-1",
        BALE_BOT_TOKEN_2: "test-token-2",
        BALE_BOT_TOKEN_3: "test-token-3",
        FALLBACK_DEV_CHAT_ID: "4812582801",
      };

      // Group A (991001): ONLY `web-nextjs` PRs with T2_DEV_PR_FOCUS
      await workerMod.saveGroupSubscription(
        {
          chat_id: "991001",
          bot_role: "ci",
          scope: { mode: "specific_repo", repos: ["web-nextjs"], science_branches: [] },
          events: { prs: true, bug_issues: false, all_issues: false, ci_failures: false, security_arbitration: false, xp_resumes: false, media_packages: false },
          template: "T2_DEV_PR_FOCUS",
          custom_fields_enabled: false,
        },
        env
      );

      // Group B (991002): ONLY Bug Issues across all repos with custom fields [title, repo_link, timestamp]
      await workerMod.saveGroupSubscription(
        {
          chat_id: "991002",
          bot_role: "gov",
          scope: { mode: "all_repos", repos: [], science_branches: [] },
          events: { prs: false, bug_issues: true, all_issues: false, ci_failures: false, security_arbitration: false, xp_resumes: false, media_packages: false },
          template: "T3_BUG_SECURITY_TRIAGE",
          custom_fields_enabled: true,
          custom_fields: ["title", "repo_link", "timestamp"],
        },
        env
      );

      // 1. PR on `web-nextjs` -> Group A receives it, Group B does NOT
      const wt1 = [];
      const prReq = await signGitHubRequest(workerMod, "https://router.metarang.com/", "pull_request", "dyn-pr-web-1", {
        action: "opened",
        repository: { name: "web-nextjs", full_name: "WORLD-OF-METARANG/web-nextjs", html_url: "https://github.com/WORLD-OF-METARANG/web-nextjs", owner: { login: "WORLD-OF-METARANG" } },
        sender: { login: "hosseinqadiri", type: "User" },
        pull_request: {
          number: 301,
          title: "feat(header): dark RTL navigation polish",
          html_url: "https://github.com/WORLD-OF-METARANG/web-nextjs/pull/301",
          user: { login: "hosseinqadiri" },
          head: { ref: "feat/header" },
          base: { ref: "staging" },
          additions: 45,
          deletions: 12,
          changed_files: 3,
          labels: [{ name: "domain:nextjs" }],
          requested_reviewers: [],
        },
      });
      await workerMod.default.fetch(prReq, env, { waitUntil(p) { wt1.push(p); } });
      await Promise.all(wt1);

      const groupAMsgs = sent.filter((s) => String(s.body.chat_id) === "991001");
      const groupBMsgs = sent.filter((s) => String(s.body.chat_id) === "991002");
      assert.equal(groupAMsgs.length, 1);
      assert.equal(groupBMsgs.length, 0);
      assert.ok(groupAMsgs[0].body.text.includes("feat(header): dark RTL navigation polish"));
      assert.ok(groupAMsgs[0].body.text.includes("+45 اضافه / -12 حذف"));

      // 2. PR on `sso-core` -> neither Group A nor Group B receives it
      sent.length = 0;
      const wt2 = [];
      const prSsoReq = await signGitHubRequest(workerMod, "https://router.metarang.com/", "pull_request", "dyn-pr-sso-1", {
        action: "opened",
        repository: { name: "sso-core", full_name: "WORLD-OF-METARANG/sso-core", html_url: "https://github.com/WORLD-OF-METARANG/sso-core", owner: { login: "WORLD-OF-METARANG" } },
        sender: { login: "hosseinqadiri", type: "User" },
        pull_request: {
          number: 88,
          title: "fix(jwt): rotate key",
          html_url: "https://github.com/WORLD-OF-METARANG/sso-core/pull/88",
          user: { login: "hosseinqadiri" },
          head: { ref: "fix/jwt" },
          base: { ref: "staging" },
        },
      });
      await workerMod.default.fetch(prSsoReq, env, { waitUntil(p) { wt2.push(p); } });
      await Promise.all(wt2);
      assert.equal(sent.filter((s) => ["991001", "991002"].includes(String(s.body.chat_id))).length, 0);

      // 3. Bug Issue on `web-nextjs` -> Group B receives ultra-clean card with ONLY [title, repo_link, timestamp], Group A does NOT
      sent.length = 0;
      const wt3 = [];
      const bugReq = await signGitHubRequest(workerMod, "https://router.metarang.com/", "issues", "dyn-bug-web-1", {
        action: "opened",
        repository: { name: "web-nextjs", full_name: "WORLD-OF-METARANG/web-nextjs", html_url: "https://github.com/WORLD-OF-METARANG/web-nextjs", owner: { login: "WORLD-OF-METARANG" } },
        sender: { login: "dev_reporter", type: "User" },
        issue: {
          number: 142,
          title: "Fix Hydration mismatch on Dark RTL header",
          body: "Detailed stack trace that MUST be hidden when description_excerpt is off.",
          html_url: "https://github.com/WORLD-OF-METARANG/web-nextjs/issues/142",
          user: { login: "dev_reporter" },
          labels: [{ name: "kind:bug" }, { name: "priority:high" }],
          assignees: [{ login: "hosseinqadiri" }],
        },
      });
      await workerMod.default.fetch(bugReq, env, { waitUntil(p) { wt3.push(p); } });
      await Promise.all(wt3);

      const bugToGroupA = sent.filter((s) => String(s.body.chat_id) === "991001");
      const bugToGroupB = sent.filter((s) => String(s.body.chat_id) === "991002");
      assert.equal(bugToGroupA.length, 0);
      assert.equal(bugToGroupB.length, 1);
      const customCard = bugToGroupB[0].body.text;
      assert.ok(customCard.includes("📌 عنوان: Fix Hydration mismatch on Dark RTL header"));
      assert.ok(customCard.includes("🕒 ساعت:"));
      assert.ok(customCard.includes("🔗 لینک: https://github.com/WORLD-OF-METARANG/web-nextjs/issues/142"));
      assert.ok(!customCard.includes("dev_reporter"), "author field must be hidden");
      assert.ok(!customCard.includes("priority:high"), "labels field must be hidden");
      assert.ok(!customCard.includes("Detailed stack trace"), "description_excerpt field must be hidden");

      // 4. Verify all 4 preset templates render cleanly (and T4_MINIMAL_EXEC is strictly 3 lines)
      const sampleEv = workerMod.buildSampleEventForConfig(workerMod.createDefaultGroupSubscription("991001"));
      for (const tplId of ["T1_FULL_GOV", "T2_DEV_PR_FOCUS", "T3_BUG_SECURITY_TRIAGE", "T4_MINIMAL_EXEC"]) {
        const rendered = workerMod.renderSubscriptionCard(sampleEv, { template: tplId, custom_fields_enabled: false });
        assert.ok(rendered.length > 30);
        if (tplId === "T4_MINIMAL_EXEC") {
          assert.equal(rendered.split("\n").length, 3, "T4_MINIMAL_EXEC must be strictly 3 lines");
        }
      }
    } finally {
      globalThis.fetch = origFetch;
    }
  });

  it("enforces per-group anti-flood token-bucket rate limiter and coalesces excess rapid events into a compact digest card", () => {
    const kv = createMemoryKV({});
    const env = { REPO_REGISTRY_KV: kv, BALE_BOT_TOKEN_1: "test-token-1" };
    const rateCfg = { max_burst: 3, max_per_minute: 5, digest_flush_threshold: 3 };
    const baseTime = 1_766_300_000_000;

    // Events 1..3 within same second -> send_now (consumes burst tokens 3 -> 0)
    for (let i = 1; i <= 3; i++) {
      const r = workerMod.evaluateGroupRateLimit(
        "998877",
        { repo: "web-nextjs", number: i, event_badge_fa: "🐛 باگ", title: `Rapid Bug #${i}`, repo_link: `https://github.com/WORLD-OF-METARANG/web-nextjs/issues/${i}` },
        env,
        rateCfg,
        baseTime + i * 10
      );
      assert.equal(r.action, "send_now");
    }

    // Events 4 & 5 -> coalesced in digest queue (no flood!)
    const r4 = workerMod.evaluateGroupRateLimit(
      "998877",
      { repo: "web-nextjs", number: 4, event_badge_fa: "🐛 باگ", title: "Rapid Bug #4", repo_link: "https://github.com/WORLD-OF-METARANG/web-nextjs/issues/4" },
      env,
      rateCfg,
      baseTime + 40
    );
    assert.equal(r4.action, "coalesced");
    assert.equal(r4.pending_digest_count, 1);

    const r5 = workerMod.evaluateGroupRateLimit(
      "998877",
      { repo: "web-nextjs", number: 5, event_badge_fa: "🐛 باگ", title: "Rapid Bug #5", repo_link: "https://github.com/WORLD-OF-METARANG/web-nextjs/issues/5" },
      env,
      rateCfg,
      baseTime + 50
    );
    assert.equal(r5.action, "coalesced");
    assert.equal(r5.pending_digest_count, 2);

    // Event 6 hits digest_flush_threshold=3 -> emits 1 compact digest summarizing all 3 coalesced events
    const r6 = workerMod.evaluateGroupRateLimit(
      "998877",
      { repo: "web-nextjs", number: 6, event_badge_fa: "🐛 باگ", title: "Rapid Bug #6", repo_link: "https://github.com/WORLD-OF-METARANG/web-nextjs/issues/6" },
      env,
      rateCfg,
      baseTime + 60
    );
    assert.equal(r6.action, "send_digest");
    assert.equal(r6.coalesced_count, 3);
    assert.ok(r6.digest_text.includes("خلاصه تجمیعی اعلان‌ها"));
    assert.ok(r6.digest_text.includes("Rapid Bug #4"));
    assert.ok(r6.digest_text.includes("Rapid Bug #6"));
  });

  it("MR-MEDIA-DEDUP-AND-REGRESSION-GUARD-01: prevents Discussion #144 dual broadcast across RPC, webhook & HTTP /api/media-package, emits rich K129..U129 card, formats task-hub (PR-123) cleanly, and permits OPEN_TASK -> COMPLETED once", async () => {
    const sent = [];
    const origFetch = globalThis.fetch;
    globalThis.fetch = async (url, init) => {
      const u = String(url);
      if (u.includes("/sendMessage")) {
        sent.push({ url: u, body: JSON.parse(init.body) });
        return new Response(JSON.stringify({ ok: true, result: { message_id: 9000 + sent.length } }), { status: 200 });
      }
      return new Response(JSON.stringify({ ok: false }), { status: 404 });
    };

    try {
      const canonicalId = "DELIVERY:task-hub:MR-BALE-DYNAMIC-UI-AND-KV-FAILSAFE-01:PR-123";
      const kv = createMemoryKV(seed);
      const env = {
        REPO_REGISTRY_KV: kv,
        GITHUB_WEBHOOK_SECRET: TEST_GH_SECRET,
        XP_AWARD_HMAC_SECRET: TEST_GH_SECRET,
        BALE_BOT_TOKEN_1: "test-token-1",
        BALE_BOT_TOKEN_2: "test-token-2",
        BALE_BOT_TOKEN_3: "test-token-3",
        FALLBACK_DEV_CHAT_ID: "4812582801",
      };

      const rpc = new workerMod.BaleRouterRPC({}, env);

      // 1. Primary RPC dispatch for Discussion #144 (Row 129, COMPLETED delivery with raw task-hub#123 in title)
      const rpcRes1 = await rpc.notifyMediaPackage({
        discussion_number: 144,
        canonical_id: canonicalId,
        sheet_row: 129,
        category_slug: "task-deliveries",
        category_name: "Task Deliveries",
        target_repo: "task-hub",
        lifecycle_stage: "COMPLETED",
        title: "[COMPLETED] MR-BALE-DYNAMIC-UI-AND-KV-FAILSAFE-01: SafeKV Shield — task-hub#123 (+2250 XP)",
        specialist_github: "hosseinqadiri",
        citizen_id: "HM-2000001",
        final_xp: 2250,
        sla_status: "ON_TIME",
        total_prose_words: 810,
        summary_fa_excerpt: "توسعه سپر SafeKV و رابط کاربری ۳ ربات بله با ارجاع Issue task-hub#122.",
      });

      assert.equal(rpcRes1.ok, true);
      assert.equal(rpcRes1.deduplicated, false);
      assert.equal(rpcRes1.sent, 1);
      assert.equal(sent.length, 1);

      const deliveredText = sent[0].body.text;
      assert.ok(deliveredText.includes("دیسکاشن #144"));
      assert.ok(deliveredText.includes("📊 موقعیت دقیق برداشت و ثبت در گوگل شیت مرکزی:"));
      assert.ok(deliveredText.includes("سطر 129"));
      for (const col of ["A129", "K129", "L129", "M129", "N129", "O129", "P129", "Q129", "R129", "S129", "T129", "U129"]) {
        assert.ok(deliveredText.includes(col), `Rich 3-block card must contain exact cell coordinate ${col}`);
      }
      assert.ok(deliveredText.includes("📡 کانال‌های پیشنهادی بازنشر:"));
      assert.ok(deliveredText.includes("#MetaRang"));
      assert.ok(deliveredText.includes("task-hub (PR-123)"), "task-hub#123 must render cleanly as task-hub (PR-123)");
      assert.ok(!deliveredText.includes("task-hub123"), "Must NEVER collapse task-hub#123 into task-hub123");
      assert.ok(deliveredText.includes("task-hub (Issue-122)"), "Issue task-hub#122 must render cleanly as task-hub (Issue-122)");

      // Verify both shared canonical locks are persisted in ephemeral edge cache (0 KV.put writes)
      assert.equal(await workerMod.ephemeralCacheGet("media_pkg_sent:144:COMPLETED", env), "1");
      assert.equal(await workerMod.ephemeralCacheGet(`media_canonical_sent:${canonicalId}:COMPLETED`, env), "1");

      // 2. Simulate 500ms-later GitHub `discussion.created` webhook for Discussion #144 -> MUST deduplicate (0 extra sends)
      await new Promise((resolve) => setTimeout(resolve, 25));
      const webhookTasks = [];
      const webhookReq = await signGitHubRequest(workerMod, "https://router.metarang.com/", "discussion", "disc-144-created", {
        action: "created",
        repository: { name: "metarang-media", full_name: "WORLD-OF-METARANG/metarang-media", owner: { login: "WORLD-OF-METARANG" } },
        sender: { login: "world-of-metarang-governance-app[bot]", type: "Bot" },
        discussion: {
          number: 144,
          title: "[COMPLETED] MR-BALE-DYNAMIC-UI-AND-KV-FAILSAFE-01: SafeKV Shield — task-hub#123 (+2250 XP)",
          html_url: "https://github.com/WORLD-OF-METARANG/metarang-media/discussions/144",
          category: { slug: "task-deliveries", name: "Task Deliveries" },
          body: `<!-- METARANG-CANONICAL-DISC-ID: ${canonicalId} -->\n<!-- METARANG-SHEET-ROW: 129 -->\nWORLD-OF-METARANG/task-hub | HM-2000001 | +2250 XP`,
        },
      });
      const whRes = await workerMod.default.fetch(webhookReq, env, { waitUntil(p) { webhookTasks.push(p); } });
      assert.equal(whRes.status, 200);
      await Promise.all(webhookTasks);
      assert.equal(sent.length, 1, "Webhook 500ms after RPC MUST NOT emit a duplicate Bale sendMessage");

      // 3. Repeated RPC retry (including force_retry) -> MUST return deduplicated=true, sent=0
      const rpcRetry = await rpc.notifyMediaPackage({
        discussion_number: 144,
        canonical_id: canonicalId,
        sheet_row: 129,
        category_slug: "task-deliveries",
        target_repo: "task-hub",
        lifecycle_stage: "COMPLETED",
        force_retry: true,
      });
      assert.equal(rpcRetry.ok, true);
      assert.equal(rpcRetry.deduplicated, true);
      assert.equal(rpcRetry.sent, 0);
      assert.equal(sent.length, 1);

      // 4. Signed HTTP POST /api/media-package for same Discussion #144 -> MUST also share lock & deduplicate
      const httpBody = JSON.stringify({
        discussion_number: 144,
        canonical_id: canonicalId,
        sheet_row: 129,
        category_slug: "task-deliveries",
        target_repo: "task-hub",
        lifecycle_stage: "COMPLETED",
      });
      const httpSig = `sha256=${await workerMod.computeHmacSha256Hex(httpBody, TEST_GH_SECRET)}`;
      const httpReq = new Request("https://router.metarang.com/api/media-package", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-MetaRang-Signature-256": httpSig,
        },
        body: httpBody,
      });
      const httpRes = await workerMod.default.fetch(httpReq, env, { waitUntil() {} });
      assert.equal(httpRes.status, 200);
      const httpJson = await httpRes.json();
      assert.equal(httpJson.ok, true);
      assert.equal(httpJson.deduplicated, true);
      assert.equal(httpJson.sent, 0);
      assert.equal(sent.length, 1, "Exact Bale API sendMessage count across RPC + webhook + retry + HTTP MUST be 1");

      // 5. Lifecycle stage upgrade on same Discussion (OPEN_TASK -> COMPLETED) IS permitted strictly once per stage (total 2)
      const stageSentBefore = sent.length;
      const kv2 = createMemoryKV(seed);
      const env2 = { ...env, REPO_REGISTRY_KV: kv2 };
      const rpc2 = new workerMod.BaleRouterRPC({}, env2);

      // Stage 1: OPEN_TASK
      const openRpc = await rpc2.notifyMediaPackage({
        discussion_number: 144,
        canonical_id: "TASK:MR-MEDIA-DEDUP-AND-REGRESSION-GUARD-01",
        sheet_row: 130,
        category_slug: "tasks",
        target_repo: "task-hub",
        lifecycle_stage: "OPEN_TASK",
        title: "[OPEN TASK] MR-MEDIA-DEDUP-AND-REGRESSION-GUARD-01: Issue task-hub#124",
      });
      assert.equal(openRpc.ok, true);
      assert.equal(openRpc.deduplicated, false);
      assert.equal(openRpc.sent, 1);
      assert.equal(sent.length - stageSentBefore, 1);

      // Duplicate OPEN_TASK webhook -> blocked
      const openWhTasks = [];
      const openWhReq = await signGitHubRequest(workerMod, "https://router.metarang.com/", "discussion", "disc-144-open-dup", {
        action: "created",
        repository: { name: "metarang-media", full_name: "WORLD-OF-METARANG/metarang-media", owner: { login: "WORLD-OF-METARANG" } },
        sender: { login: "hosseinqadiri", type: "User" },
        discussion: {
          number: 144,
          title: "[OPEN TASK] MR-MEDIA-DEDUP-AND-REGRESSION-GUARD-01",
          html_url: "https://github.com/WORLD-OF-METARANG/metarang-media/discussions/144",
          category: { slug: "tasks", name: "Tasks" },
          body: "<!-- METARANG-CANONICAL-DISC-ID: TASK:MR-MEDIA-DEDUP-AND-REGRESSION-GUARD-01 -->\n<!-- METARANG-SHEET-ROW: 130 -->",
        },
      });
      await workerMod.default.fetch(openWhReq, env2, { waitUntil(p) { openWhTasks.push(p); } });
      await Promise.all(openWhTasks);
      assert.equal(sent.length - stageSentBefore, 1);

      // Stage 2: Upgrade SAME Discussion #144 from OPEN_TASK -> COMPLETED -> permitted ONCE!
      const compWhTasks = [];
      const compWhReq = await signGitHubRequest(workerMod, "https://router.metarang.com/", "discussion", "disc-144-comp-upgrade", {
        action: "edited",
        repository: { name: "metarang-media", full_name: "WORLD-OF-METARANG/metarang-media", owner: { login: "WORLD-OF-METARANG" } },
        sender: { login: "world-of-metarang-governance-app[bot]", type: "Bot" },
        discussion: {
          number: 144,
          title: "[COMPLETED] MR-MEDIA-DEDUP-AND-REGRESSION-GUARD-01 — task-hub#125 (+625 XP)",
          html_url: "https://github.com/WORLD-OF-METARANG/metarang-media/discussions/144",
          category: { slug: "tasks", name: "Tasks" },
          body: "<!-- METARANG-CANONICAL-DISC-ID: TASK:MR-MEDIA-DEDUP-AND-REGRESSION-GUARD-01 -->\n<!-- METARANG-SHEET-ROW: 130 -->\n**[COMPLETED]** HM-2000001 +625 XP",
        },
      });
      await workerMod.default.fetch(compWhReq, env2, { waitUntil(p) { compWhTasks.push(p); } });
      await Promise.all(compWhTasks);
      assert.equal(sent.length - stageSentBefore, 2, "OPEN_TASK -> COMPLETED upgrade on same Discussion MUST be permitted once (total 2)");

      // Duplicate COMPLETED RPC on same Discussion #144 -> blocked (still 2)
      const compDupRpc = await rpc2.notifyMediaPackage({
        discussion_number: 144,
        canonical_id: "TASK:MR-MEDIA-DEDUP-AND-REGRESSION-GUARD-01",
        sheet_row: 130,
        category_slug: "task-deliveries",
        target_repo: "task-hub",
        lifecycle_stage: "COMPLETED",
      });
      assert.equal(compDupRpc.ok, true);
      assert.equal(compDupRpc.deduplicated, true);
      assert.equal(compDupRpc.sent, 0);
      assert.equal(sent.length - stageSentBefore, 2, "Total sends across OPEN_TASK + COMPLETED lifecycle stages MUST be exactly 2 (1 per stage)");
    } finally {
      globalThis.fetch = origFetch;
    }
  });

  it("MR-PATH1-STEP1: performs strictly 0 KV.put writes across issue, PR, release, discussion webhooks and media broadcasts while deduplicating via Cache API", async () => {
    const sent = [];
    const origFetch = globalThis.fetch;
    globalThis.fetch = async (url, init) => {
      const u = String(url);
      if (u.includes("/sendMessage")) {
        sent.push({ url: u, body: JSON.parse(init.body) });
        return new Response(JSON.stringify({ ok: true, result: { message_id: 9500 + sent.length } }), { status: 200 });
      }
      return new Response(JSON.stringify({ ok: false }), { status: 404 });
    };

    const kvPutCalls = [];
    const baseKv = createMemoryKV(seed);
    const instrumentedKv = {
      get: (k) => baseKv.get(k),
      put: async (k, v, opts) => {
        kvPutCalls.push({ key: k, opts });
        return baseKv.put(k, v, opts);
      },
      delete: (k) => baseKv.delete(k),
    };

    const edgeCacheStore = new Map();
    const mockEdgeCache = {
      async match(req) {
        const hit = edgeCacheStore.get(req.url);
        return hit ? hit.clone() : undefined;
      },
      async put(req, res) {
        edgeCacheStore.set(req.url, res.clone());
      },
      async delete(req) {
        return edgeCacheStore.delete(req.url);
      },
    };

    try {
      const env = {
        REPO_REGISTRY_KV: instrumentedKv,
        EDGE_CACHE: mockEdgeCache,
        GITHUB_WEBHOOK_SECRET: TEST_GH_SECRET,
        XP_AWARD_HMAC_SECRET: TEST_GH_SECRET,
        BALE_BOT_TOKEN_1: "test-token-1",
        BALE_BOT_TOKEN_2: "test-token-2",
        BALE_BOT_TOKEN_3: "test-token-3",
        FALLBACK_DEV_CHAT_ID: "4812582801",
      };

      const dispatchWebhook = async (event, deliveryId, payload) => {
        const tasks = [];
        const req = await signGitHubRequest(workerMod, "https://router.metarang.com/", event, deliveryId, payload);
        const res = await workerMod.default.fetch(req, env, { waitUntil(p) { tasks.push(p); } });
        assert.equal(res.status, 200);
        await Promise.all(tasks);
      };

      await dispatchWebhook("issues", "zero-kv-issue-1", {
        action: "opened",
        repository: { name: "task-hub", full_name: "WORLD-OF-METARANG/task-hub", owner: { login: "WORLD-OF-METARANG" } },
        sender: { login: "hosseinqadiri" },
        issue: { number: 145, title: "[MR-PATH1-STEP1] KV Shield", html_url: "https://github.com/WORLD-OF-METARANG/task-hub/issues/145" },
      });

      await dispatchWebhook("pull_request", "zero-kv-pr-1", {
        action: "opened",
        repository: { name: "github-bale-router", full_name: "WORLD-OF-METARANG/github-bale-router", owner: { login: "WORLD-OF-METARANG" } },
        sender: { login: "hosseinqadiri" },
        pull_request: {
          number: 99,
          title: "feat(kv-shield): zero routine KV writes",
          html_url: "https://github.com/WORLD-OF-METARANG/github-bale-router/pull/99",
          head: { ref: "feat/kv-shield" },
          base: { ref: "main" },
          user: { login: "hosseinqadiri" },
        },
      });

      await dispatchWebhook("release", "zero-kv-rel-1", {
        action: "published",
        repository: { name: "ci-actions", full_name: "WORLD-OF-METARANG/ci-actions", owner: { login: "WORLD-OF-METARANG" } },
        sender: { login: "hosseinqadiri" },
        release: { tag_name: "v2.5.0", name: "v2.5.0", html_url: "https://github.com/WORLD-OF-METARANG/ci-actions/releases/tag/v2.5.0" },
      });

      const rpc = new workerMod.BaleRouterRPC({}, env);
      const mediaRes1 = await rpc.notifyMediaPackage({
        discussion_number: 204,
        canonical_id: "TASK:MR-STAGE3-FULL-MAIN-ANCESTRY-CONTRIBUTORS",
        sheet_row: 177,
        category_slug: "task-deliveries",
        target_repo: "task-hub",
        lifecycle_stage: "COMPLETED",
        title: "[COMPLETED] MR-STAGE3-FULL-MAIN-ANCESTRY-CONTRIBUTORS: feat(ledger): recover full origin/main ancestry (MR-STAGE3-FULL-MAIN-ANCESTRY-CONTRIBUTORS)",
      });
      assert.equal(mediaRes1.ok, true);
      assert.equal(mediaRes1.sent, 1);

      // Simulate a second cold isolate sharing only EDGE_CACHE (caches.default)
      const secondIsolateEnv = {
        ...env,
        REPO_REGISTRY_KV: {
          get: (k) => baseKv.get(k),
          put: async (k, v, opts) => {
            kvPutCalls.push({ key: k, opts });
            return baseKv.put(k, v, opts);
          },
          delete: (k) => baseKv.delete(k),
        },
      };
      const rpcIsolate2 = new workerMod.BaleRouterRPC({}, secondIsolateEnv);
      const mediaRes2 = await rpcIsolate2.notifyMediaPackage({
        discussion_number: 204,
        canonical_id: "TASK:MR-STAGE3-FULL-MAIN-ANCESTRY-CONTRIBUTORS",
        sheet_row: 177,
        category_slug: "task-deliveries",
        target_repo: "task-hub",
        lifecycle_stage: "COMPLETED",
      });
      assert.equal(mediaRes2.ok, true);
      assert.equal(mediaRes2.deduplicated, true, "Second isolate MUST deduplicate via Cloudflare Cache API (caches.default)");
      assert.equal(mediaRes2.sent, 0);

      // Routine issue/PR/release webhooks perform 0 KV writes; only the 1 actual outbound Media card updates state:global_alert_dedup_ring_v1
      assert.equal(
        kvPutCalls.length,
        1,
        `Expected strictly 1 compact KV ring write for outbound media card (0 for issue/PR/release/replay), got ${kvPutCalls.length}: ${JSON.stringify(kvPutCalls)}`
      );
      assert.equal(kvPutCalls[0].key, workerMod.GLOBAL_ALERT_DEDUP_RING_KEY);
      assert.ok(edgeCacheStore.size > 0, "Ephemeral dedup/receipt keys must be written to Cache API instead of KV");
    } finally {
      globalThis.fetch = origFetch;
    }
  });

  it("MR-PATH1-STEP1: fixes all 4 Discussion #204 media broadcast card formatting defects (title echo & EN/FA budget, Persian excerpt guillemets, localized category, Asia/Tehran IRST timestamp)", () => {
    const disc204Body = [
      "<!-- METARANG-CANONICAL-DISC-ID: TASK:MR-STAGE3-FULL-MAIN-ANCESTRY-CONTRIBUTORS -->",
      "<!-- METARANG-SHEET-ROW: 177 -->",
      "# 🌐 feat(ledger): recover full origin/main ancestry, GitFlow feature->dev->main PRs & umbrella deduplication across 41 repos (MR-STAGE3-FULL-MAIN-ANCESTRY-CONTRIBUTORS)",
      "## 🇮🇷 [تکمیل‌شده] [MR-STAGE3-FULL-MAIN-ANCESTRY-CONTRIBUTORS] بازیابی کامل تاریخچه main، attribution جریان GitFlow و حذف تکرار PRهای جامع در ۴۱ مخزن (MR-STAGE3-FULL-MAIN-ANCESTRY-CONTRIBUTORS)",
      "",
      "### ۱. دامنه تسک، مخزن هدف و جایگاه معماری در اکوسیستم ۴۱ مخزنی",
      "",
      "تسک `MR-STAGE3-FULL-MAIN-ANCESTRY-CONTRIBUTORS` روی مخزن `WORLD-OF-METARANG/task-hub` متمرکز است. عنوان و مأموریت اجرایی: «feat(ledger): recover full origin/main ancestry, GitFlow feature->dev->main PRs & umbrella deduplication across 41 repos (MR-STAGE3-FULL-MAIN-ANCESTRY-CONTRIBUTORS)». پشته فنی این مخزن مبتنی بر governance-hub runtime stack بوده و هماهنگی میان‌مخزنی آن با task-hub و ci-actions با پوشش تست کامل، شفافیت دفترکل شایسته‌سالاری و گزارش‌های تحویل دوزبانه انجام می‌شود.",
    ].join("\n");

    const card = workerMod.buildRichMediaSyndicationCard({
      discussion_number: 204,
      canonical_id: "TASK:MR-STAGE3-FULL-MAIN-ANCESTRY-CONTRIBUTORS",
      sheet_row: 177,
      category_slug: "task-deliveries",
      category_name: "task-deliveries",
      target_repo: "task-hub",
      title: "[COMPLETED] MR-STAGE3-FULL-MAIN-ANCESTRY-CONTRIBUTORS: feat(ledger): recover full origin/main ancestry, GitFlow feature->dev->main PRs & umbrella deduplication across 41 repos (MR-STAGE3-FULL-MAIN-ANCESTRY-CONTRIBUTORS) | [تکمیل‌شده] [MR-ST",
      body: disc204Body,
      citizen_id: "HM-2000001",
      final_xp: 310,
      sla_status: "ON_TIME",
      total_prose_words: 933,
    });

    assert.ok(!card.discTitle.includes("(MR-STAGE3-FULL-MAIN-ANCESTRY-CONTRIBUTORS)"), "Duplicate parenthetical (TASK-UID) echo must be stripped");
    assert.ok(!card.discTitle.endsWith("[MR-ST"), "Persian half must not remain truncated mid-token");
    assert.ok(card.discTitle.includes("[تکمیل‌شده]"), "Persian [تکمیل‌شده] segment must be preserved intact");
    assert.ok(card.discTitle.includes(" | "), "Both EN and FA halves must be budgeted independently");

    assert.ok(card.faExcerpt.includes("«بازیابی کامل تاریخچه"), "Persian task title must be preferred inside «...»");
    const openG = (card.faExcerpt.match(/«/g) || []).length;
    const closeG = (card.faExcerpt.match(/»/g) || []).length;
    assert.equal(openG, closeG, "Every opened Persian guillemet « must be closed with »");

    const forcedTrunc = workerMod.formatMediaFaExcerpt(
      {
        summary_fa_excerpt: "گزارش ماموریت اجرایی این تسک مهم: «" + "بازسازی ساختار زیرساختی کلان ".repeat(25) + "»",
      },
      "",
      140
    );
    assert.ok(forcedTrunc.endsWith("…»"), `Truncated guillemet excerpt must end cleanly with …», got: ${forcedTrunc}`);
    assert.equal((forcedTrunc.match(/«/g) || []).length, (forcedTrunc.match(/»/g) || []).length);

    assert.ok(card.text.includes("📂 دسته‌بندی: تحویل تسک‌ها (task-deliveries)"), "Category must use localized Persian display label");
    assert.ok(!card.text.includes("task-deliveries (task-deliveries)"), "Must never echo raw slug twice");

    assert.ok(card.text.includes("🕒 زمان مخابره:") && card.text.includes("(IRST / UTC+03:30)"), "Timestamp must carry explicit (IRST / UTC+03:30) Tehran label");
  });

  it("MR-PATH1-STEP4: prevents Discussion #219 concurrent duplicate broadcasts via in-flight Promise lock + Cache-Control: public, max-age=604800 + compact KV ring and eliminates EN/FA title echo", async () => {
    const sent = [];
    const origFetch = globalThis.fetch;
    globalThis.fetch = async (url, init) => {
      const u = String(url);
      if (u.includes("/sendMessage")) {
        // Introduce slight async latency so concurrent callers overlap in flight
        await new Promise((r) => setTimeout(r, 20));
        sent.push({ url: u, body: JSON.parse(init.body) });
        return new Response(JSON.stringify({ ok: true, result: { message_id: 9700 + sent.length } }), { status: 200 });
      }
      return new Response(JSON.stringify({ ok: false }), { status: 404 });
    };

    const kvPutCalls = [];
    const baseKv = createMemoryKV(seed);
    const instrumentedKv = {
      get: (k) => baseKv.get(k),
      put: async (k, v, opts) => {
        kvPutCalls.push({ key: k, opts });
        return baseKv.put(k, v, opts);
      },
      delete: (k) => baseKv.delete(k),
    };

    const edgeCacheEntries = new Map();
    const mockEdgeCache = {
      async match(req) {
        const hit = edgeCacheEntries.get(req.url);
        return hit ? hit.clone() : undefined;
      },
      async put(req, res) {
        edgeCacheEntries.set(req.url, res.clone());
      },
      async delete(req) {
        return edgeCacheEntries.delete(req.url);
      },
    };

    try {
      const env = {
        REPO_REGISTRY_KV: instrumentedKv,
        EDGE_CACHE: mockEdgeCache,
        GITHUB_WEBHOOK_SECRET: TEST_GH_SECRET,
        XP_AWARD_HMAC_SECRET: TEST_GH_SECRET,
        BALE_BOT_TOKEN_1: "test-token-1",
        BALE_BOT_TOKEN_2: "test-token-2",
        BALE_BOT_TOKEN_3: "test-token-3",
        FALLBACK_DEV_CHAT_ID: "4812582801",
      };

      const rpc = new workerMod.BaleRouterRPC({}, env);
      const payload219 = {
        discussion_number: 219,
        canonical_id: "TASK:MR-PATH1-STEP3-ZERO-HARDCODE-10TAB-SHEETS-AND-ABOUT-SCHEMA",
        sheet_row: 185,
        category_slug: "task-hub-announcements",
        target_repo: "task-hub",
        lifecycle_stage: "OPEN_TASK",
        title: "[OPEN TASK] MR-PATH1-STEP3: 10-Tab Sheets Automation | [تسک باز] MR-PATH1-STEP3: 10-Tab Sheets Automation",
      };

      // Concurrent race: 2 RPC calls + 1 webhook call simultaneously for Discussion #219 OPEN_TASK
      const webhookTasks = [];
      const webhookReq = await signGitHubRequest(workerMod, "https://router.metarang.com/", "discussion", "disc-219-race", {
        action: "created",
        repository: { name: "metarang-media", full_name: "WORLD-OF-METARANG/metarang-media", owner: { login: "WORLD-OF-METARANG" } },
        sender: { login: "world-of-metarang-governance-app[bot]", type: "Bot" },
        discussion: {
          number: 219,
          title: payload219.title,
          html_url: "https://github.com/orgs/WORLD-OF-METARANG/discussions/219",
          category: { slug: "task-hub-announcements", name: "Announcements" },
          body: "<!-- METARANG-CANONICAL-DISC-ID: TASK:MR-PATH1-STEP3-ZERO-HARDCODE-10TAB-SHEETS-AND-ABOUT-SCHEMA -->\n<!-- METARANG-SHEET-ROW: 185 -->",
        },
      });

      const [r1, r2, whRes] = await Promise.all([
        rpc.notifyMediaPackage(payload219),
        rpc.notifyMediaPackage({ ...payload219, broadcast_stamp: "non-owner-stamp-219" }),
        workerMod.default.fetch(webhookReq, env, { waitUntil(p) { webhookTasks.push(p); } }),
      ]);
      assert.equal(whRes.status, 200);
      await Promise.all(webhookTasks);

      assert.equal(sent.length, 1, "Concurrent Discussion #219 calls must produce strictly 1 Bale broadcast");
      assert.equal(r1.sent + r2.sent, 1, "Exactly one concurrent RPC caller may send");
      assert.equal(kvPutCalls.length, 1, "Strictly 1 compact ring-buffer KV write for the winning outbound media broadcast");
      assert.equal(kvPutCalls[0].key, workerMod.GLOBAL_ALERT_DEDUP_RING_KEY);

      // Cold-colo isolate (empty EDGE_CACHE + fresh isolate KV wrapper) MUST deduplicate via state:global_alert_dedup_ring_v1 with 0 KV writes
      const coldColoEnv = {
        ...env,
        EDGE_CACHE: {
          async match() { return undefined; },
          async put() {},
          async delete() {},
        },
        REPO_REGISTRY_KV: {
          get: (k) => baseKv.get(k),
          put: async (k, v, opts) => {
            kvPutCalls.push({ key: k, opts });
            return baseKv.put(k, v, opts);
          },
          delete: (k) => baseKv.delete(k),
        },
      };
      const coldRpc = new workerMod.BaleRouterRPC({}, coldColoEnv);
      const coldRes = await coldRpc.notifyMediaPackage(payload219);
      assert.equal(coldRes.ok, true);
      assert.equal(coldRes.deduplicated, true);
      assert.equal(coldRes.kv_ring_hit, true, "Cold colo with empty caches.default MUST dedup via global KV ring");
      assert.equal(coldRes.sent, 0);
      assert.equal(kvPutCalls.length, 1, "KV ring dedup hit MUST perform 0 additional KV writes");

      // Verify explicit Cache-Control: public, max-age=604800 on caches.default synthetic Response
      let foundMediaPkgCache = false;
      for (const [url, resp] of edgeCacheEntries.entries()) {
        if (url.includes(encodeURIComponent("media_pkg_sent:219:OPEN_TASK"))) {
          foundMediaPkgCache = true;
          assert.equal(resp.headers.get("Cache-Control"), "public, max-age=604800");
        }
      }
      assert.ok(foundMediaPkgCache, "Canonical (219, OPEN_TASK) lock must be stored in caches.default with max-age=604800");

      // Verify title echo suppression & localized status badge
      const renderedTitleEcho = workerMod.formatMediaCardTitle({
        title: "[OPEN TASK] MR-PATH1-STEP3: 10-Tab Sheets Automation | [تسک باز] MR-PATH1-STEP3: 10-Tab Sheets Automation",
        lifecycle_stage: "OPEN_TASK",
      });
      assert.ok(renderedTitleEcho.startsWith("[تسک باز] "), `Expected [تسک باز] prefix, got: ${renderedTitleEcho}`);
      assert.ok(!renderedTitleEcho.includes(" | "), `Echoed English text across | must be suppressed, got: ${renderedTitleEcho}`);

      const renderedTitleAbsentFa = workerMod.formatMediaCardTitle({
        title: "[COMPLETED] MR-PATH1-STEP3: 10-Tab Sheets Automation",
        lifecycle_stage: "COMPLETED",
      });
      assert.ok(renderedTitleAbsentFa.startsWith("[تکمیل‌شده] "), `Expected [تکمیل‌شده] prefix, got: ${renderedTitleAbsentFa}`);
      assert.ok(!renderedTitleAbsentFa.includes(" | "), `Absent Persian half must render a single clean title, got: ${renderedTitleAbsentFa}`);
      assert.ok(!renderedTitleAbsentFa.includes("[COMPLETED]"), "Raw English [COMPLETED] badge must be replaced by localized [تکمیل‌شده]");
    } finally {
      globalThis.fetch = origFetch;
    }
  });

  it("MR-PATH1-STEP4B: deduplicates failed workflow_run alerts across cold isolates via bounded 250-key KV ring while routine passed runs perform 0 KV writes", async () => {
    const sent = [];
    const origFetch = globalThis.fetch;
    globalThis.fetch = async (url, init) => {
      const u = String(url);
      if (u.includes("/sendMessage")) {
        sent.push({ url: u, body: JSON.parse(init.body) });
        return new Response(JSON.stringify({ ok: true, result: { message_id: 9800 + sent.length } }), { status: 200 });
      }
      return new Response(JSON.stringify({ ok: false }), { status: 404 });
    };

    const kvPutKeys = [];
    const baseKv = createMemoryKV(seed);
    const makeEnv = () => ({
      REPO_REGISTRY_KV: {
        get: (k) => baseKv.get(k),
        put: async (k, v, opts) => {
          kvPutKeys.push(k);
          return baseKv.put(k, v, opts);
        },
        delete: (k) => baseKv.delete(k),
      },
      EDGE_CACHE: {
        async match() { return undefined; },
        async put() {},
        async delete() {},
      },
      GITHUB_WEBHOOK_SECRET: TEST_GH_SECRET,
      BALE_BOT_TOKEN_1: "test-token-1",
      BALE_BOT_TOKEN_2: "test-token-2",
      BALE_BOT_TOKEN_3: "test-token-3",
      FALLBACK_DEV_CHAT_ID: "4812582801",
    });

    try {
      const nowIso = new Date().toISOString();
      // 1. Routine passed workflow_run -> 0 messages, 0 KV writes
      const passTasks = [];
      const passReq = await signGitHubRequest(workerMod, "https://router.metarang.com/", "workflow_run", "wf-pass-1", {
        action: "completed",
        repository: { name: "multiverse-foundation", full_name: "WORLD-OF-METARANG/multiverse-foundation", owner: { login: "WORLD-OF-METARANG" } },
        sender: { login: "hosseinqadiri" },
        workflow_run: { id: 51039413999, run_attempt: 1, name: "MetaRang Unified Governance & CI", conclusion: "success", head_branch: "main", updated_at: nowIso },
      });
      await workerMod.default.fetch(passReq, makeEnv(), { waitUntil(p) { passTasks.push(p); } });
      await Promise.all(passTasks);
      assert.equal(sent.length, 0);
      assert.equal(kvPutKeys.length, 0, "Routine passed workflow_run MUST perform 0 KV writes");

      // 2. First failed workflow_run 51039413487 -> dispatches once to 4972413973 and records compact ring key
      const failPayload = {
        action: "completed",
        repository: { name: "multiverse-foundation", full_name: "WORLD-OF-METARANG/multiverse-foundation", owner: { login: "WORLD-OF-METARANG" } },
        sender: { login: "hosseinqadiri" },
        workflow_run: { id: 51039413487, run_attempt: 1, name: "MetaRang Unified Governance & CI", conclusion: "failure", head_branch: "main", html_url: "https://github.com/WORLD-OF-METARANG/multiverse-foundation/actions/runs/51039413487", updated_at: nowIso },
      };
      const failTasks1 = [];
      const failReq1 = await signGitHubRequest(workerMod, "https://router.metarang.com/", "workflow_run", "wf-fail-1", failPayload);
      await workerMod.default.fetch(failReq1, makeEnv(), { waitUntil(p) { failTasks1.push(p); } });
      await Promise.all(failTasks1);
      assert.equal(sent.length, 1);
      assert.equal(String(sent[0].body.chat_id), "4972413973");
      assert.equal(kvPutKeys.length, 1);
      assert.equal(kvPutKeys[0], workerMod.GLOBAL_ALERT_DEDUP_RING_KEY);

      // 3. Cold-isolate replay of identical workflow_run 51039413487 -> suppressed with 0 additional sends & 0 KV writes
      const failTasks2 = [];
      const failReq2 = await signGitHubRequest(workerMod, "https://router.metarang.com/", "workflow_run", "wf-fail-2-replay", failPayload);
      await workerMod.default.fetch(failReq2, makeEnv(), { waitUntil(p) { failTasks2.push(p); } });
      await Promise.all(failTasks2);
      assert.equal(sent.length, 1, "Duplicate cold-isolate workflow_run failure alert MUST be suppressed via KV ring");
      assert.equal(kvPutKeys.length, 1, "Deduplicated workflow_run hit MUST perform 0 additional KV writes");

      // 4. Verify strict 250-entry ring buffer cap
      const ringEnv = makeEnv();
      for (let i = 1; i <= 260; i++) {
        await workerMod.recordKeyInGlobalAlertRing(`media:${1000 + i}:COMPLETED`, ringEnv);
      }
      const storedRing = await workerMod.readGlobalAlertRing(ringEnv);
      assert.equal(storedRing.length, workerMod.GLOBAL_ALERT_DEDUP_RING_MAX);
      assert.equal(storedRing.length, 250);
      assert.equal(storedRing[0], "media:1011:COMPLETED");
      assert.equal(storedRing[249], "media:1260:COMPLETED");
    } finally {
      globalThis.fetch = origFetch;
    }
  });
});

describe("MR-PATH1-STEP4B: 4 newly created Bale workgroups in kv-seed.json", () => {
  it("maps audit-engine, multiverse-foundation, executive-specs/repo-topology/.github, and shared-contracts/shared-sdk to their dedicated workgroups", async () => {
    const fs = await import("node:fs");
    const seedDoc = JSON.parse(fs.readFileSync(new URL("../kv-seed.json", import.meta.url), "utf8"));
    const expected = {
      "repo:audit-engine": { chatId: "5620033592", url: "http://ble.ir/audit_engine" },
      "repo:multiverse-foundation": { chatId: "4972413973", url: "http://ble.ir/multiverse_foundation" },
      "repo:executive-specs": { chatId: "4360311841", url: "http://ble.ir/executive_specs_repo_topology" },
      "repo:repo-topology": { chatId: "4360311841", url: "http://ble.ir/executive_specs_repo_topology" },
      "repo:.github": { chatId: "4360311841", url: "http://ble.ir/executive_specs_repo_topology" },
      "repo:shared-contracts": { chatId: "5243673563", url: "http://ble.ir/shared_contracts_shared_sdk" },
      "repo:shared-sdk": { chatId: "5243673563", url: "http://ble.ir/shared_contracts_shared_sdk" },
    };
    for (const [key, exp] of Object.entries(expected)) {
      const cfg = seedDoc[key];
      assert.ok(cfg, `${key} missing from kv-seed.json`);
      assert.equal(cfg.team_chat_id, exp.chatId, `${key} expected team_chat_id=${exp.chatId}, got ${cfg.team_chat_id}`);
      assert.equal(cfg.bale_group_url, exp.url, `${key} expected bale_group_url=${exp.url}`);
      assert.equal(cfg.enable_translation, true);
    }
    assert.match(seedDoc["repo:multiverse-foundation"].project_title_en, /Multiverse Foundation/i);
  });
});

describe("MR-PATH1-STEP4C: Bot-Branch Storm Coalescing & Dependabot TH-04-QUEUED VETO Suppression", () => {
  it("coalesces multiple failed workflow_run alerts on dependabot/*, renovate/*, and chore/auto-* by (repo, head_branch, head_sha, conclusion) to at most 1 card", async () => {
    const workerMod = await import("../worker.js");
    const origFetch = globalThis.fetch;
    const sent = [];
    const kvStore = new Map();

    globalThis.fetch = async (url, init = {}) => {
      const u = String(url);
      if (u.includes("tapi.bale.ai")) {
        sent.push({ url: u, body: JSON.parse(init.body || "{}") });
        return new Response(JSON.stringify({ ok: true, result: { message_id: sent.length } }), { status: 200 });
      }
      return new Response(JSON.stringify({ ok: true }), { status: 200 });
    };

    const makeEnv = () => ({
      GITHUB_WEBHOOK_SECRET: TEST_GH_SECRET,
      BALE_BOT_TOKEN: "bot-token-1",
      BALE_BOT_TOKEN_2: "bot-token-2",
      BALE_BOT_TOKEN_3: "bot-token-3",
      FALLBACK_DEV_CHAT_ID: "4769262518",
      REPO_REGISTRY_KV: {
        async get(k) { return kvStore.get(k) ?? null; },
        async put(k, v) { kvStore.set(k, v); },
        async delete(k) { kvStore.delete(k); },
      },
    });

    try {
      const nowIso = new Date().toISOString();
      const sha = "a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2";
      // 5 distinct workflow_run IDs on the same dependabot/* branch + SHA -> strictly 1 Bale diagnostic card
      for (let i = 1; i <= 5; i++) {
        const wfPayload = {
          action: "completed",
          repository: { name: "contracts-sovereign-assets", full_name: "WORLD-OF-METARANG/contracts-sovereign-assets", owner: { login: "WORLD-OF-METARANG" } },
          sender: { login: "dependabot[bot]" },
          workflow_run: {
            id: 900000 + i,
            run_attempt: 1,
            name: `Workflow Run #${i}`,
            conclusion: "failure",
            head_branch: "dependabot/npm_and_yarn/mocha-10.7.0",
            head_sha: sha,
            html_url: `https://github.com/WORLD-OF-METARANG/contracts-sovereign-assets/actions/runs/${900000 + i}`,
            updated_at: nowIso,
          },
        };
        const tasks = [];
        const req = await signGitHubRequest(workerMod, "https://router.metarang.com/", "workflow_run", `dep-storm-${i}`, wfPayload);
        await workerMod.default.fetch(req, makeEnv(), { waitUntil(p) { tasks.push(p); } });
        await Promise.all(tasks);
      }
      assert.equal(sent.length, 1, "Multiple failed workflow runs on same dependabot/* SHA must coalesce to strictly 1 card");

      // Different bot branch (chore/auto-*) on new SHA sends 1 card and coalesces repeat run IDs on that SHA
      for (let i = 1; i <= 3; i++) {
        const autoPayload = {
          action: "completed",
          repository: { name: "task-hub", full_name: "WORLD-OF-METARANG/task-hub", owner: { login: "WORLD-OF-METARANG" } },
          sender: { login: "world-of-metarang-governance-app[bot]" },
          workflow_run: {
            id: 910000 + i,
            run_attempt: 1,
            name: "MetaRang Unified Governance & CI",
            conclusion: "failure",
            head_branch: "chore/auto-rebuild-science-resume",
            head_sha: "bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb",
            html_url: `https://github.com/WORLD-OF-METARANG/task-hub/actions/runs/${910000 + i}`,
            updated_at: nowIso,
          },
        };
        const tasks = [];
        const req = await signGitHubRequest(workerMod, "https://router.metarang.com/", "workflow_run", `auto-storm-${i}`, autoPayload);
        await workerMod.default.fetch(req, makeEnv(), { waitUntil(p) { tasks.push(p); } });
        await Promise.all(tasks);
      }
      assert.equal(sent.length, 2, "chore/auto-* storm on identical SHA must coalesce to 1 additional card");
    } finally {
      globalThis.fetch = origFetch;
    }
  });

  it("suppresses TH-04-QUEUED VETO pings to Git Manager when dependabot[bot] is queued behind another dependabot[bot] lockfile PR, while keeping real security VETOs active", async () => {
    const workerMod = await import("../worker.js");
    const origFetch = globalThis.fetch;
    const sent = [];
    const kvStore = new Map();

    globalThis.fetch = async (url, init = {}) => {
      const u = String(url);
      if (u.includes("tapi.bale.ai")) {
        sent.push({ url: u, body: JSON.parse(init.body || "{}") });
        return new Response(JSON.stringify({ ok: true, result: { message_id: sent.length } }), { status: 200 });
      }
      return new Response(JSON.stringify({ ok: true }), { status: 200 });
    };

    const env = {
      GITHUB_WEBHOOK_SECRET: TEST_GH_SECRET,
      BALE_BOT_TOKEN: "bot-token-1",
      BALE_BOT_TOKEN_2: "bot-token-2",
      BALE_BOT_TOKEN_3: "bot-token-3",
      FALLBACK_DEV_CHAT_ID: "4769262518",
      REPO_REGISTRY_KV: {
        async get(k) { return kvStore.get(k) ?? null; },
        async put(k, v) { kvStore.set(k, v); },
        async delete(k) { kvStore.delete(k); },
      },
    };

    try {
      // 1. check_run TH-04-QUEUED VETO for dependabot[bot] lockfile queue -> SUPPRESSED (0 Bale messages)
      const depQueuePayload = {
        action: "completed",
        repository: { name: "contracts-sovereign-assets", full_name: "WORLD-OF-METARANG/contracts-sovereign-assets", owner: { login: "WORLD-OF-METARANG" } },
        sender: { login: "dependabot[bot]" },
        check_run: {
          id: 777001,
          name: "governance-arbitration-quorum",
          conclusion: "failure",
          head_sha: "cccccccccccccccccccccccccccccccccccccccc",
          html_url: "https://github.com/WORLD-OF-METARANG/contracts-sovereign-assets/pull/66",
          pull_requests: [{ number: 66, head: { ref: "dependabot/npm_and_yarn/vitest-2.1.9" } }],
          output: {
            title: "VETO (4/5 approved, 1/5 veto) — MR-MAINT-DEPS-CONTRACTS-SOVEREIGN-ASSETS",
            summary: "| `arbiter:task-hub` | ⛔ VETO | TH-04-QUEUED: Queued behind active Lease-Holder PR #37 on overlapping file(s): package-lock.json |",
          },
        },
      };
      const t1 = [];
      const req1 = await signGitHubRequest(workerMod, "https://router.metarang.com/", "check_run", "dep-th04-queue-1", depQueuePayload);
      await workerMod.default.fetch(req1, env, { waitUntil(p) { t1.push(p); } });
      await Promise.all(t1);
      assert.equal(sent.length, 0, "Dependabot TH-04-QUEUED lockfile VETO must be suppressed with 0 Git Manager pings");

      // 2. RPC notifyArbitrationVerdict for dependabot[bot] queued behind dependabot[bot] -> SUPPRESSED
      const rpc = new workerMod.BaleRouterRPC({}, env);
      const rpcRes = await rpc.notifyArbitrationVerdict({
        repo_slug: "contracts-sovereign-assets",
        pr_number: 66,
        pr_title: "build(deps): bump vitest",
        pr_author: "dependabot[bot]",
        pr_head_ref: "dependabot/npm_and_yarn/vitest-2.1.9",
        lease_holder_author: "dependabot[bot]",
        head_sha: "dddddddddddddddddddddddddddddddddddddddd",
        verdict: "VETO",
        approved_count: 4,
        veto_count: 1,
        veto_arbiters: ["arbiter:task-hub"],
        reasons: ["TH-04-QUEUED: Queued behind active Lease-Holder PR #37 on overlapping file(s): package-lock.json."],
      });
      assert.equal(rpcRes.suppressed, true);
      assert.equal(sent.length, 0);

      // 3. Real security VETO on dependabot[bot] -> MUST still notify Git Manager
      const secRes = await rpc.notifyArbitrationVerdict({
        repo_slug: "contracts-sovereign-assets",
        pr_number: 67,
        pr_title: "build(deps): bump compromised-pkg",
        pr_author: "dependabot[bot]",
        pr_head_ref: "dependabot/npm_and_yarn/compromised-pkg",
        head_sha: "eeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee",
        verdict: "VETO",
        approved_count: 4,
        veto_count: 1,
        veto_arbiters: ["arbiter:ci-actions"],
        reasons: ["CI-05: Malicious postinstall hook detected."],
      });
      assert.equal(secRes.suppressed, undefined);
      assert.ok(sent.length >= 1, "Non-TH04 security VETO on dependabot[bot] must still dispatch alert");
    } finally {
      globalThis.fetch = origFetch;
    }
  });

  it("accepts signed negative total_xp for Remediation_Required contributors and renders unique tasks, PRs & KPI score (GAP-GOV-012)", async () => {
    const workerMod = await import("../worker.js");
    const sent = [];
    const origFetch = globalThis.fetch;
    globalThis.fetch = async (url, init) => {
      sent.push({ url: String(url), body: JSON.parse(init.body) });
      return new Response(JSON.stringify({ ok: true }), { status: 200 });
    };
    try {
      const kv = createMemoryKV([]);
      const env = {
        REPO_REGISTRY_KV: kv,
        XP_AWARD_HMAC_SECRET: TEST_XP_SECRET,
        BALE_BOT_TOKEN_1: "t1",
        FALLBACK_DEV_CHAT_ID: "4769262518",
      };
      const negPayload = {
        ...buildSampleXpPayload(),
        delivery_id: "gap-gov-012-neg-xp-1",
        total_xp: -175.5,
        unique_tasks_count: 14,
        total_prs_count: 37,
        kpi_type: "Hist-KPI",
        kpi_score_100: 94.5,
      };
      const res = await workerMod.default.fetch(
        await signXpRequest(workerMod, negPayload, TEST_XP_SECRET),
        env,
        { waitUntil() {} }
      );
      assert.equal(res.status, 200, "Signed negative total_xp must NOT return HTTP 400");
      assert.ok(sent.length >= 1);
      const text = sent[0].body.text;
      assert.ok(text.includes("-175.5 XP"), `Expected signed negative total_xp in card: ${text}`);
      assert.ok(text.includes("✅ 14 تسک یکتا (37 پول‌ریکوئست)"), `Expected unique tasks & PRs line in card: ${text}`);
      assert.ok(text.includes("📊 شاخص کیفیت: Hist-KPI: 94.5/100"), `Expected KPI line in card: ${text}`);

      // Non-finite total_xp must still fail with HTTP 400
      const nanRes = await workerMod.default.fetch(
        await signXpRequest(workerMod, { ...buildSampleXpPayload(), delivery_id: "gap-gov-012-nan", total_xp: "not-a-number" }, TEST_XP_SECRET),
        env,
        { waitUntil() {} }
      );
      assert.equal(nanRes.status, 400);
    } finally {
      globalThis.fetch = origFetch;
    }
  });
});


