/**
 * ==============================================================================
 * WORLD-OF-METARANG — Compact Global Alert Dedup Ring-Buffer & Arbitration Parser
 * ==============================================================================
 * Task-UID: MR-PATH1-STEP4B-GOVERNANCE-STABILIZATION-AND-XP-RECALIBRATION
 *
 * Provides cross-colo, cold-isolate-safe deduplication for low-volume outbound
 * alerts (Media Discussion cards, failed workflow_run alerts, and Arbitration
 * VETO dispatches) using a single bounded JSON array in Cloudflare KV:
 *   Key: `state:global_alert_dedup_ring_v1` (max 250 canonical keys)
 *
 * Routine passed workflow runs, push/PR/comment webhooks, and deduplicated
 * replays execute strictly `0` KV writes.
 * ==============================================================================
 */

import { createSafeKV } from "./safe-kv.js";

export const GLOBAL_ALERT_DEDUP_RING_KEY = "state:global_alert_dedup_ring_v1";
export const GLOBAL_ALERT_DEDUP_RING_MAX = 250;

export function buildMediaRingKey(discussionNum, lifecycleStage, canonicalId = "") {
  const stage = String(lifecycleStage || "PUBLISHED").trim().toUpperCase();
  const num = Number(discussionNum || 0);
  if (num > 0) return `media:${num}:${stage}`;
  const cleanCid = String(canonicalId || "").trim();
  return cleanCid ? `media:${cleanCid}:${stage}` : "";
}

const AUTOMATED_BOT_BRANCH_RE = /^(?:dependabot\/|renovate\/|chore\/auto-)/i;
const DEPENDABOT_LOCKFILE_MANIFEST_RE =
  /(?:package-lock\.json|package\.json|yarn\.lock|pnpm-lock\.yaml|npm-shrinkwrap\.json|go\.sum|go\.mod|composer\.lock|composer\.json|requirements[-_.a-z0-9]*\.txt|pyproject\.toml|poetry\.lock|cargo\.lock|cargo\.toml|gemfile\.lock|uv\.lock|foundry\.toml|remappings\.txt|\.gitmodules)/i;
const NON_TH04_BLOCKING_VETO_RE =
  /\b(?:SEC-[A-Z0-9-]+|CI-05|AUD-\d+|CG-[A-Z0-9-]+|TH-0[1235]|AE-[A-Z0-9-]+|AUTH-[A-Z0-9-]+)\b/i;

export function isAutomatedBotBranch(branch = "") {
  return AUTOMATED_BOT_BRANCH_RE.test(String(branch || "").trim());
}

export function isDependabotTh04LockfileQueueVeto({
  prAuthor = "",
  prHeadRef = "",
  prTitle = "",
  summaryText = "",
  reasons = [],
  vetoArbiters = [],
  leaseHolderAuthor = "",
} = {}) {
  const authorLower = String(prAuthor || "").trim().toLowerCase();
  const headLower = String(prHeadRef || "").trim().toLowerCase();
  const combinedReasons = [
    String(summaryText || ""),
    String(prTitle || ""),
    ...(Array.isArray(reasons) ? reasons.map((r) => String(r || "")) : []),
  ].join("\n");

  const isDepPr =
    authorLower === "dependabot[bot]" ||
    authorLower === "dependabot" ||
    authorLower === "app/dependabot" ||
    headLower.startsWith("dependabot/") ||
    /\bMR-MAINT-DEPS-/i.test(combinedReasons) ||
    /\bdependabot\[bot\]/i.test(combinedReasons);
  if (!isDepPr) return false;

  if (!/\bTH-04-QUEUED\b/i.test(combinedReasons)) return false;
  if (NON_TH04_BLOCKING_VETO_RE.test(combinedReasons)) return false;

  const normalizedArbiters = (Array.isArray(vetoArbiters) ? vetoArbiters : [])
    .map((a) => String(a || "").trim().toLowerCase())
    .filter(Boolean);
  if (
    normalizedArbiters.length > 0 &&
    normalizedArbiters.some((a) => a !== "arbiter:task-hub" && a !== "arbiter:governance-council")
  ) {
    return false;
  }

  const holderLower = String(leaseHolderAuthor || "").trim().toLowerCase();
  if (
    holderLower &&
    holderLower !== "dependabot[bot]" &&
    holderLower !== "dependabot" &&
    holderLower !== "app/dependabot"
  ) {
    return false;
  }

  return DEPENDABOT_LOCKFILE_MANIFEST_RE.test(combinedReasons);
}

export function buildWorkflowRunRingKey(
  repoName,
  runId,
  runAttempt = 1,
  conclusion = "failure",
  options = {}
) {
  const cleanRepo = String(repoName || "").replace(/^WORLD-OF-METARANG\//i, "").trim().toLowerCase();
  const concl = String(conclusion || "failure").trim().toLowerCase();
  const headBranch = String(options?.headBranch || options?.head_branch || "").trim();
  const headSha = String(options?.headSha || options?.head_sha || "").trim().toLowerCase();

  if (cleanRepo && headBranch && headSha && isAutomatedBotBranch(headBranch)) {
    return `wfbot:${cleanRepo}:${headBranch.toLowerCase()}:${headSha.slice(0, 40)}:${concl}`;
  }

  const cleanRunId = String(runId || "").trim();
  if (!cleanRepo || !cleanRunId || cleanRunId === "0") return "";
  const attempt = Math.max(1, Number(runAttempt || 1) || 1);
  return `wf:${cleanRepo}:${cleanRunId}:${attempt}:${concl}`;
}

export function buildVetoRingKey(repoName, prNumber, headShaOrCheckId = "") {
  const cleanRepo = String(repoName || "").replace(/^WORLD-OF-METARANG\//i, "").trim().toLowerCase();
  const prNum = Number(prNumber || 0) || 0;
  const marker = String(headShaOrCheckId || "").trim().slice(0, 40) || "latest";
  if (!cleanRepo) return "";
  return `veto:${cleanRepo}:${prNum}:${marker}`;
}

function parseRingArray(raw) {
  if (!raw) return [];
  try {
    const parsed = typeof raw === "string" ? JSON.parse(raw) : raw;
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map((item) => String(item || "").trim())
      .filter(Boolean)
      .slice(-GLOBAL_ALERT_DEDUP_RING_MAX);
  } catch {
    return [];
  }
}

export async function readGlobalAlertRing(env) {
  if (!env || !env.REPO_REGISTRY_KV) return [];
  const safeKv = createSafeKV(env);
  try {
    const raw = await safeKv.get(GLOBAL_ALERT_DEDUP_RING_KEY);
    return parseRingArray(raw);
  } catch {
    return [];
  }
}

export async function isKeyInGlobalAlertRing(ringKey, env) {
  const cleanKey = String(ringKey || "").trim();
  if (!cleanKey || !env || !env.REPO_REGISTRY_KV) return false;
  const ring = await readGlobalAlertRing(env);
  return ring.includes(cleanKey);
}

export async function recordKeyInGlobalAlertRing(ringKey, env) {
  const cleanKey = String(ringKey || "").trim();
  if (!cleanKey || !env || !env.REPO_REGISTRY_KV) {
    return { recorded: false, alreadyPresent: false, size: 0 };
  }
  const safeKv = createSafeKV(env);
  const existing = await readGlobalAlertRing(env);
  if (existing.includes(cleanKey)) {
    return { recorded: false, alreadyPresent: true, size: existing.length };
  }
  const nextRing = [...existing, cleanKey].slice(-GLOBAL_ALERT_DEDUP_RING_MAX);
  try {
    await safeKv.put(GLOBAL_ALERT_DEDUP_RING_KEY, JSON.stringify(nextRing));
    return { recorded: true, alreadyPresent: false, size: nextRing.length };
  } catch {
    return { recorded: false, alreadyPresent: false, size: nextRing.length };
  }
}

/**
 * Extracts strictly the VETOing arbiters and accurate approved/veto counts from
 * a `governance-arbitration-quorum` check_run title/summary without falsely
 * counting `APPROVE` rows in the 5-arbiter Markdown table (eliminates `0/5` misparses).
 */
export function parseArbitrationVetoSummary(summaryText = "", titleText = "") {
  const text = String(summaryText || "");
  const title = String(titleText || "");
  const lines = text.split(/\r?\n/);

  const vetoArbiters = new Set();
  const approvedArbiters = new Set();
  const arbiterRegex = /arbiter:[a-z0-9._-]+(?::[a-z0-9._-]+)*/gi;

  for (const line of lines) {
    const found = [...line.matchAll(arbiterRegex)].map((m) => m[0].toLowerCase());
    if (!found.length) continue;
    const isVetoLine = /\bVETO\b|⛔|وتو/i.test(line);
    const isApproveLine = /\bAPPROVE(?:D)?\b|✅|تأیید/i.test(line);
    if (isVetoLine && !isApproveLine) {
      for (const a of found) vetoArbiters.add(a);
    } else if (isApproveLine && !isVetoLine) {
      for (const a of found) approvedArbiters.add(a);
    } else if (isVetoLine) {
      for (const a of found) vetoArbiters.add(a);
    }
  }

  // Fallback for single-sentence non-table VETO text (only if no table approve/veto rows matched)
  if (vetoArbiters.size === 0 && approvedArbiters.size === 0) {
    const allFound = [...`${title}\n${text}`.matchAll(arbiterRegex)].map((m) => m[0].toLowerCase());
    for (const a of allFound) vetoArbiters.add(a);
  }

  // Parse explicit ratio if present in title/summary (e.g., "4/5" or "4/5 approved, 1/5 veto")
  const combined = `${title}\n${text}`;
  const explicitApproved = combined.match(/(\d+)\s*\/\s*(\d+)\s*(?:approved|approve|تأیید)/i);
  const explicitVeto = combined.match(/(\d+)\s*\/\s*(\d+)\s*(?:veto|وتو)/i);

  const vetoList = [...vetoArbiters];
  let vetoCount = explicitVeto ? Number(explicitVeto[1]) : vetoList.length;
  if (vetoCount <= 0) vetoCount = Math.max(1, vetoList.length);

  let totalArbiters = explicitApproved
    ? Number(explicitApproved[2])
    : explicitVeto
      ? Number(explicitVeto[2])
      : Math.max(5, approvedArbiters.size + vetoCount);

  let approvedCount;
  if (explicitApproved) {
    approvedCount = Number(explicitApproved[1]);
  } else if (approvedArbiters.size > 0) {
    approvedCount = approvedArbiters.size;
  } else {
    approvedCount = Math.max(0, totalArbiters - vetoCount);
  }
  totalArbiters = Math.max(totalArbiters, approvedCount + vetoCount);

  return {
    veto_arbiters: vetoList.length ? vetoList : ["arbiter:governance-council"],
    veto_count: vetoCount,
    approved_count: approvedCount,
    total_arbiters: totalArbiters,
  };
}
