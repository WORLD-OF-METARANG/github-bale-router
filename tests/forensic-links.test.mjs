import { describe, it } from "node:test";
import assert from "node:assert/strict";

import workerDefault, {
  CANONICAL_DOSSIER_CATEGORY_BY_REPO,
  resolveCanonicalDossierUrl,
  buildSourcePermalink,
  extractSourcePermalinksFromAnchor,
  extractForensicReferencesFromIssue,
  enrichForensicLinksInText,
  cleanSnippet,
  extractVetoArbitersFromBody,
  formatArbitrationVetoCard,
  computeHmacSha256Hex,
  KV_SEED_FALLBACK,
  CENTRAL_CHANNELS,
} from "../worker.js";

describe("MR-STAGE1: Clickable FORENSIC_DOSSIER & Source Permalink Formatting", () => {
  it("maps all 41 active repositories to canonical audit-engine blob URLs", () => {
    const keys = Object.keys(CANONICAL_DOSSIER_CATEGORY_BY_REPO);
    assert.equal(keys.length, 41);
    for (const slug of keys) {
      const url = resolveCanonicalDossierUrl(slug);
      assert.match(
        url,
        /^https:\/\/github\.com\/WORLD-OF-METARANG\/audit-engine\/blob\/main\/catalog\/[a-z0-9-]+\/[A-Za-z0-9._-]+\/FORENSIC_DOSSIER\.md$/
      );
    }
    assert.equal(
      resolveCanonicalDossierUrl("repo-topology"),
      "https://github.com/WORLD-OF-METARANG/audit-engine/blob/main/catalog/architecture-topology/repo-topology/FORENSIC_DOSSIER.md"
    );
  });

  it("upgrades bare SEC-RT-02 dossier paths and preserves #L9-L17 anchors in cleanSnippet", () => {
    const rawBody = [
      "- **Forensic Anchor (`file:line`):** `scripts/analyze_snapshots.py:9-17, 93, 117`",
      "- **Forensic Dossier:** `WORLD-OF-METARANG/audit-engine/catalog/architecture-topology/repo-topology/FORENSIC_DOSSIER.md`",
    ].join("\n");

    const refs = extractForensicReferencesFromIssue(rawBody, "repo-topology");
    assert.equal(
      refs.dossierUrl,
      "https://github.com/WORLD-OF-METARANG/audit-engine/blob/main/catalog/architecture-topology/repo-topology/FORENSIC_DOSSIER.md"
    );
    assert.equal(refs.sourcePermalinks.length, 3);
    assert.equal(
      refs.sourcePermalinks[0].url,
      "https://github.com/WORLD-OF-METARANG/repo-topology/blob/main/scripts/analyze_snapshots.py#L9-L17"
    );
    assert.equal(
      refs.sourcePermalinks[1].url,
      "https://github.com/WORLD-OF-METARANG/repo-topology/blob/main/scripts/analyze_snapshots.py#L93"
    );

    const cleaned = cleanSnippet(rawBody, 1500, { repoSlug: "repo-topology" });
    assert.ok(
      cleaned.includes(
        "https://github.com/WORLD-OF-METARANG/audit-engine/blob/main/catalog/architecture-topology/repo-topology/FORENSIC_DOSSIER.md"
      )
    );
    assert.ok(
      cleaned.includes(
        "https://github.com/WORLD-OF-METARANG/repo-topology/blob/main/scripts/analyze_snapshots.py#L9-L17"
      ),
      `Expected #L9-L17 to be preserved in cleaned snippet: ${cleaned}`
    );
  });

  it("corrects mismatched catalog categories inside dossier URLs", () => {
    const fixed = enrichForensicLinksInText(
      "See WORLD-OF-METARANG/audit-engine/catalog/wrong-branch/repo-topology/FORENSIC_DOSSIER.md",
      "repo-topology"
    );
    assert.equal(
      fixed,
      "See https://github.com/WORLD-OF-METARANG/audit-engine/blob/main/catalog/architecture-topology/repo-topology/FORENSIC_DOSSIER.md"
    );
    assert.equal(
      buildSourcePermalink("repo-topology", "scripts/analyze_snapshots.py", 9, 17),
      "https://github.com/WORLD-OF-METARANG/repo-topology/blob/main/scripts/analyze_snapshots.py#L9-L17"
    );
    assert.equal(extractSourcePermalinksFromAnchor("no line numbers here", "repo-topology").length, 0);
  });

  it("emits clickable dossier and source anchor URLs in live security issue Bale alerts", async () => {
    const secret = "test-sec-rt-02-secret";
    const sent = [];
    const origFetch = globalThis.fetch;
    globalThis.fetch = async (url, opts) => {
      if (String(url).includes("tapi.bale.ai")) {
        const body = JSON.parse(opts.body);
        sent.push(body);
        return new Response(JSON.stringify({ ok: true, result: { message_id: 9001 } }), { status: 200 });
      }
      return origFetch(url, opts);
    };

    try {
      const payload = {
        action: "opened",
        repository: {
          name: "repo-topology",
          full_name: "WORLD-OF-METARANG/repo-topology",
          owner: { login: "WORLD-OF-METARANG" },
          html_url: "https://github.com/WORLD-OF-METARANG/repo-topology",
        },
        sender: { login: "hosseinqadiri" },
        issue: {
          number: 13,
          title: "[MR-FIX-REPOTO-SEC-RT-02] رفع یافته ممیزی SEC-RT-02",
          html_url: "https://github.com/WORLD-OF-METARANG/repo-topology/issues/13",
          user: { login: "hosseinqadiri" },
          labels: [{ name: "bug" }, { name: "security" }],
          assignees: [],
          created_at: "2026-12-21T10:00:00Z",
          updated_at: "2026-12-21T10:00:00Z",
          body: [
            "- **Forensic Anchor (`file:line`):** `scripts/analyze_snapshots.py:9-17, 93, 117`",
            "- **Forensic Dossier:** `WORLD-OF-METARANG/audit-engine/catalog/architecture-topology/repo-topology/FORENSIC_DOSSIER.md`",
          ].join("\n"),
        },
      };
      const raw = JSON.stringify(payload);
      const sig = await computeHmacSha256Hex(raw, secret);
      const req = new Request("https://router.metarang.com/", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-GitHub-Event": "issues",
          "X-GitHub-Delivery": "sec-rt-02-delivery-1",
          "X-Hub-Signature-256": `sha256=${sig}`,
        },
        body: raw,
      });

      const store = new Map(Object.entries(KV_SEED_FALLBACK).map(([k, v]) => [k, JSON.stringify(v)]));
      const env = {
        GITHUB_WEBHOOK_SECRET: secret,
        BALE_BOT_TOKEN_1: "test-token-1",
        REPO_REGISTRY_KV: {
          async get(k) { return store.has(k) ? store.get(k) : null; },
          async put(k, v) { store.set(k, String(v)); },
        },
      };

      const bg = [];
      const res = await workerDefault.fetch(req, env, { waitUntil(p) { bg.push(p); } });
      await Promise.all(bg);
      assert.equal(res.status, 200);
      const secMsg = sent.find((m) => String(m.chat_id) === String(CENTRAL_CHANNELS.SECURITY_AND_GATE));
      assert.ok(secMsg, "Security channel alert must be dispatched");
      assert.ok(
        secMsg.text.includes(
          "https://github.com/WORLD-OF-METARANG/audit-engine/blob/main/catalog/architecture-topology/repo-topology/FORENSIC_DOSSIER.md"
        )
      );
      assert.ok(
        secMsg.text.includes(
          "https://github.com/WORLD-OF-METARANG/repo-topology/blob/main/scripts/analyze_snapshots.py#L9-L17"
        )
      );
    } finally {
      globalThis.fetch = origFetch;
    }
  });

  it("extracts consumer arbiter IDs and renders dynamic quorum totals in arbitration cards", () => {
    const arbiters = extractVetoArbitersFromBody(
      "VETO by `arbiter:consumer:web-nextjs` and `arbiter:task-hub`"
    );
    assert.deepEqual(arbiters, ["arbiter:consumer:web-nextjs", "arbiter:task-hub"]);

    const card = formatArbitrationVetoCard({
      repo_slug: "core-microservices",
      pr_number: 260,
      pr_title: "fix(api): rename profile DTO field",
      pr_author: "hosseinqadiri",
      approved_count: 5,
      veto_count: 1,
      veto_arbiters: ["arbiter:consumer:web-nextjs"],
      reasons: ["Breaking API/Contract impact detected for web-nextjs"],
    });
    assert.ok(card.includes("5/6 تأیید | 1/6 وتو"));
    assert.ok(card.includes("arbiter:consumer:web-nextjs"));
  });
});
