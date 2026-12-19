import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, "..");

const REQUIRED_39_REPOS = [
  ".github", "admin-panel", "ai-mcp-server", "ai-npc-engine", "app-reactjs",
  "assets-3d-models", "blockchain-abi", "ci-actions", "code-graph",
  "contracts-citizen-levels", "contracts-sovereign-assets", "core-algorithms",
  "core-microservices", "dao-governance", "defi-uniswap-liquidity",
  "executive-specs", "faqhub-api", "faqhub-web", "geo-maps",
  "github-bale-router", "i18n-engine", "map-api", "map-web", "metarang-media",
  "repo-topology", "security-http3-api", "shared-contracts", "shared-sdk",
  "shop-3d-api", "shop-3d-web", "sso-core", "sso-web", "task-hub",
  "token-psc", "token-psd", "ui-ux", "web-nextjs", "world-3d-client",
  "world-3d-server"
];

function createMemoryKV(seedObj) {
  const store = new Map();
  for (const [k, v] of Object.entries(seedObj)) {
    store.set(k, typeof v === "string" ? v : JSON.stringify(v));
  }
  return {
    async get(key) { return store.has(key) ? store.get(key) : null; },
    async put(key, val) { store.set(key, String(val)); }
  };
}

describe("WORLD-OF-METARANG GitHub-to-Bale Router v2.2.0", async () => {
  const seed = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, "kv-seed.json"), "utf8"));
  const workerMod = await import("../worker.js");

  it("maps 100% of all 39 active repositories in kv-seed.json with valid team_chat_id", () => {
    assert.equal(REQUIRED_39_REPOS.length, 39);
    for (const repo of REQUIRED_39_REPOS) {
      const entry = seed[`repo:${repo}`];
      assert.ok(entry, `Missing kv-seed.json entry for repo:${repo}`);
      assert.ok(
        /^\d{7,15}$/.test(String(entry.team_chat_id || "")),
        `Invalid team_chat_id for repo:${repo}`
      );
    }
    assert.equal(seed["repo:security-gate"]?.alias_of, "security-http3-api");
  });

  it("resolves direct repos and legacy aliases cleanly via resolveRepoConfig", async () => {
    const kv = createMemoryKV(seed);
    const env = { REPO_REGISTRY_KV: kv, FALLBACK_DEV_CHAT_ID: "11111111" };

    const cg = await workerMod.resolveRepoConfig("code-graph", env);
    assert.equal(cg.team_chat_id, "5436258085");

    const legacy = await workerMod.resolveRepoConfig("security-gate", env);
    assert.equal(legacy.team_chat_id, "5598386950");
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
        BALE_BOT_TOKEN_1: "test-token-1",
        BALE_BOT_TOKEN_2: "test-token-2",
        BALE_BOT_TOKEN_3: "test-token-3",
        FALLBACK_DEV_CHAT_ID: "11111111"
      };
      const ctxMock = { promises: [], waitUntil(p) { this.promises.push(p); } };

      const botPushReq = new Request("https://router.metarang.com/", {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-GitHub-Event": "push", "X-GitHub-Delivery": "t-push-1" },
        body: JSON.stringify({
          ref: "refs/heads/main",
          repository: { name: "metarang-media", full_name: "WORLD-OF-METARANG/metarang-media", owner: { login: "WORLD-OF-METARANG" } },
          sender: { login: "world-of-metarang-governance-app[bot]", type: "Bot" },
          commits: [{ id: "abc1234", message: "chore: 30-min archive", modified: ["archives/2026/12/W51/18/media-status.json"] }]
        })
      });
      await workerMod.default.fetch(botPushReq, env, ctxMock);
      await Promise.all(ctxMock.promises);
      assert.equal(sent.length, 0);

      ctxMock.promises = [];
      const discReq = new Request("https://router.metarang.com/", {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-GitHub-Event": "discussion", "X-GitHub-Delivery": "t-disc-1" },
        body: JSON.stringify({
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
        })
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
      await workerMod.default.fetch(new Request("https://router.metarang.com/", {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-GitHub-Event": "discussion", "X-GitHub-Delivery": "d-coord-1" },
        body: JSON.stringify(payloadObj)
      }), env, ctx1);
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
        BALE_BOT_TOKEN_1: "test-token-1",
        BALE_BOT_TOKEN_2: "test-token-2",
        BALE_BOT_TOKEN_3: "test-token-3",
        FALLBACK_DEV_CHAT_ID: "11111111"
      };
      for (const [idx, catSlug] of ["tutorials-guides", "articles", "algorithms", "executive-docs", "technologies"].entries()) {
        const ctx = { promises: [], waitUntil(p) { this.promises.push(p); } };
        await workerMod.default.fetch(new Request("https://router.metarang.com/", {
          method: "POST",
          headers: { "Content-Type": "application/json", "X-GitHub-Event": "discussion", "X-GitHub-Delivery": `d-mat-${idx}` },
          body: JSON.stringify({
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
          })
        }), env, ctx);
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
        AUDIT_API_KEY: "audit-secret-key-test",
        BALE_BOT_TOKEN_1: "t1",
        BALE_BOT_TOKEN_2: "t2",
        BALE_BOT_TOKEN_3: "t3",
        FALLBACK_DEV_CHAT_ID: "11111111"
      };
      const ctx = { promises: [], waitUntil(p) { this.promises.push(p); } };
      await workerMod.default.fetch(new Request("https://router.metarang.com/", {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-GitHub-Event": "issues", "X-GitHub-Delivery": "deliv-audit-6129" },
        body: JSON.stringify({
          action: "opened",
          repository: { name: "audit-engine", full_name: "WORLD-OF-METARANG/audit-engine", owner: { login: "WORLD-OF-METARANG" } },
          sender: { login: "hosseinqadiri" },
          issue: { number: 1, title: "[MR-AUDIT-02] Infra check", html_url: "https://github.com/WORLD-OF-METARANG/audit-engine/issues/1" }
        })
      }), env, ctx);
      await Promise.all(ctx.promises);
      assert.equal(sent.length, 1);
      assert.equal(String(sent[0].body.chat_id), "6129972728");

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
        BALE_BOT_TOKEN_1: "t1",
        BALE_BOT_TOKEN_2: "t2",
        BALE_BOT_TOKEN_3: "t3",
        FALLBACK_DEV_CHAT_ID: "11111111"
      };
      const makeRelReq = (action, delivId) => new Request("https://router.metarang.com/", {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-GitHub-Event": "release", "X-GitHub-Delivery": delivId },
        body: JSON.stringify({
          action,
          repository: { name: "task-hub", full_name: "WORLD-OF-METARANG/task-hub", owner: { login: "WORLD-OF-METARANG" } },
          sender: { login: "hosseinqadiri" },
          release: { tag_name: "v1.19.2", name: "v1.19.2", html_url: "https://github.com/WORLD-OF-METARANG/task-hub/releases/tag/v1.19.2" }
        })
      });
      const ctx1 = { promises: [], waitUntil(p) { this.promises.push(p); } };
      const ctx2 = { promises: [], waitUntil(p) { this.promises.push(p); } };
      const ctx3 = { promises: [], waitUntil(p) { this.promises.push(p); } };
      // Fire `created` + TWO concurrent `published` deliveries (simulating Org Webhook + App Webhook at 15:20:20!)
      await Promise.all([
        workerMod.default.fetch(makeRelReq("created", "rel-uuid-created"), env, ctx1),
        workerMod.default.fetch(makeRelReq("published", "rel-uuid-org-hook"), env, ctx2),
        workerMod.default.fetch(makeRelReq("published", "rel-uuid-app-hook"), env, ctx3),
      ]);
      await Promise.all([...ctx1.promises, ...ctx2.promises, ...ctx3.promises]);

      // Count messages per target chat_id: each target channel must receive AT MOST 1 message (never 2 duplicates!)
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

});
