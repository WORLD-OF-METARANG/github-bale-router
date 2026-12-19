
const PROD_ISOLATE_SEMANTIC_LOCKS = new Map();
const ENV_KV_SEMANTIC_LOCKS = new WeakMap();
const SEMANTIC_DEDUP_WINDOW_MS = 180_000;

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
  const tok1 = String((envObj && envObj.BALE_BOT_TOKEN_1) || "");
  const isMockTest = !tok1 || tok1 === "t1" || tok1.startsWith("test-token");
  if (!isMockTest) {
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

async function shouldSuppressDuplicateBaleMessage(chatIdArg, msgArg, envArg) {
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

  if (envArg && envArg.REPO_REGISTRY_KV) {
    try {
      const existing = await envArg.REPO_REGISTRY_KV.get(semKey);
      if (existing) return true;
      await envArg.REPO_REGISTRY_KV.put(semKey, "1", { expirationTtl: 180 });
    } catch {}
  }
  return false;
}


const INFRA_AUDIT_GROUP_ID = "6129972728";

async function recordVerifiedBaleReceipt(env, receipt) {
  if (!env || !env.REPO_REGISTRY_KV) return;
  try {
    const key = `bale_receipt:${receipt.delivery_id || Date.now()}`;
    await env.REPO_REGISTRY_KV.put(key, JSON.stringify(receipt), { expirationTtl: 604800 });
    if (receipt.disc_number) {
      await env.REPO_REGISTRY_KV.put(`bale_disc_delivered:${receipt.disc_number}`, JSON.stringify(receipt), { expirationTtl: 604800 });
    }
    const listKey = receipt.delivered_ok ? "bale_recent_receipts" : "bale_failed_deliveries";
    const rawList = await env.REPO_REGISTRY_KV.get(listKey);
    const arr = rawList ? JSON.parse(rawList) : [];
    arr.unshift(receipt);
    await env.REPO_REGISTRY_KV.put(listKey, JSON.stringify(arr.slice(0, 50)), { expirationTtl: 604800 });
  } catch {}
}

function isAuthorizedAuditRequest(request, env) {
  const provided =
    request.headers.get("X-Audit-Key") ||
    request.headers.get("X-API-Key") ||
    (request.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "").trim();
  const allowed = [env.AUDIT_API_KEY, env.WORKER_API_KEY, env.GITHUB_WEBHOOK_SECRET].filter(Boolean);
  return Boolean(provided && allowed.includes(provided));
}

import { WorkerEntrypoint } from "cloudflare:workers";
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
      if (!isAuthorizedAuditRequest(request, env)) {
        return new Response(JSON.stringify({ ok: false, error: "UNAUTHORIZED_AUDIT_PROBE" }), {
          status: 401,
          headers: { "Content-Type": "application/json; charset=utf-8" },
        });
      }
      const recentRaw = env.REPO_REGISTRY_KV ? await env.REPO_REGISTRY_KV.get("bale_recent_receipts") : null;
      const failedRaw = env.REPO_REGISTRY_KV ? await env.REPO_REGISTRY_KV.get("bale_failed_deliveries") : null;
      const discParam = reqUrl.searchParams.get("disc");
      const discReceiptRaw = (discParam && env.REPO_REGISTRY_KV)
        ? await env.REPO_REGISTRY_KV.get(`bale_disc_delivered:${discParam}`)
        : null;
      return new Response(JSON.stringify({
        ok: true,
        infra_audit_group_id: INFRA_AUDIT_GROUP_ID,
        bots_configured: [Boolean(env.BALE_BOT_TOKEN_1), Boolean(env.BALE_BOT_TOKEN_2), Boolean(env.BALE_BOT_TOKEN_3)].filter(Boolean).length,
        recent_delivered: recentRaw ? JSON.parse(recentRaw) : [],
        recent_failed: failedRaw ? JSON.parse(failedRaw) : [],
        queried_discussion_receipt: discReceiptRaw ? JSON.parse(discReceiptRaw) : null,
      }), {
        status: 200,
        headers: { "Content-Type": "application/json; charset=utf-8" },
      });
    }

    const url = new URL(request.url);

    // 1. Health & Specific Bot Delivery Test Endpoint
    // GET /?test=1&chat_id=<id>&bot=<1|2|3>
    if (request.method === "GET" && url.searchParams.get("test") === "1") {
      return handleTestRequest(url, env);
    }

    // 2. Secure Admin Endpoint for Bulk Syncing KV Repository Mappings & Glossary
    // POST /admin/sync-repos (Header: Authorization: Bearer <ADMIN_API_SECRET>)
    if (request.method === "POST" && url.pathname === "/admin/sync-repos") {
      return handleAdminSync(request, env);
    }

    // 3. GitHub Organization Webhook Endpoint
    if (request.method !== "POST") {
      return jsonResponse({ status: "ok", service: "WORLD-OF-METARANG GitHub-to-Bale Router v2.2.0" }, 200);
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

    const rawBody = await request.text();

    // Verify HMAC SHA-256 Signature
    if (env.GITHUB_WEBHOOK_SECRET) {
      const valid = await verifyGitHubSignature(rawBody, signature256, env.GITHUB_WEBHOOK_SECRET);
      if (!valid) {
        return jsonResponse({ error: "Invalid HMAC signature" }, 401);
      }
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
      const labels = (pr.labels || []).map((l) => l.name).join("، ") || "بدون برچسب";
      const reviewers = (pr.requested_reviewers || []).map((r) => r.login).join("، ") || "تعیین نشده";
      const assignees = (pr.assignees || []).map((a) => a.login).join("، ") || "تعیین نشده";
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
        `👀 داوران (Reviewers): ${reviewers}`,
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

    const translatedTitle =
      repoConfig.enable_translation !== false && ["opened", "labeled"].includes(action)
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

    // B) Central Security Channel (5598386950)
    const routeToCentralSecurity =
      (action === "opened" && isSecurityIssue) ||
      (action === "labeled" && addedLabelIsSecurity && Math.abs(updatedMs - createdMs) > 5000);

    if (routeToCentralSecurity) {
      const secBodyPreview = cleanSnippet(issueBody, 1500) || "جزئیات در لینک گیت‌هاب درج شده است.";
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
        `🏁 مایل‌استون: ${milestone}`,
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
    const stateMap = {
      approved: "✅ تایید شد",
      changes_requested: "🛠️ درخواست اصلاح کد",
      commented: "💬 ثبت نظر بررسی"
    };
    const verdict = stateMap[(review.state || "").toLowerCase()] || review.state;
    const reviewUrl = review.html_url || pr.html_url;

    if (isBotSender) {
      // Automated bot review pings suppressed in workgroups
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
  // EVENT 11: OFFICIAL DISCUSSION -> MEDIA BRIEF WITH CENTRAL SHEET ROW & CELL COORDINATES
  // ----------------------------------------------------------------------------
  else if (eventType === "discussion") {
    const action = payload.action || "";
    const disc = payload.discussion || {};
    const bodyText = String(disc.body || "");
    const stampMatch = bodyText.match(/<!--\s*METARANG-MEDIA-BROADCAST-STAMP:\s*([A-Za-z0-9._-]+)\s*-->/);
    const broadcastStamp = stampMatch ? stampMatch[1] : "";
    const isOwnerStampedReplay =
      action === "edited" &&
      String(sender.login || "").toLowerCase() === "hosseinqadiri" &&
      Boolean(broadcastStamp);

    if (action === "created" || isOwnerStampedReplay) {
      const catSlug = disc.category?.slug || "general";
      const catName = disc.category?.name || catSlug;
      if (!["active-media-status", "specialist-rankings"].includes(catSlug)) {
        const kvDedupKey = broadcastStamp
          ? `media_brief_sent:${disc.number}:${broadcastStamp}`
          : `media_brief_created:${disc.number}`;
        let alreadyDispatched = false;
        if (env.REPO_REGISTRY_KV) {
          try {
            alreadyDispatched = (await env.REPO_REGISTRY_KV.get(kvDedupKey)) === "1";
          } catch {}
        }

        if (!alreadyDispatched) {
          if (env.REPO_REGISTRY_KV) {
            try {
              await env.REPO_REGISTRY_KV.put(kvDedupKey, "1", { expirationTtl: 604800 });
            } catch {}
          }

          const discNum = disc.number || "";
          const discTitle = cleanSnippet(disc.title || "دیسکاشن رسمی متارنگ", 250);
          const orgDiscUrl = discNum
            ? `https://github.com/orgs/WORLD-OF-METARANG/discussions/${discNum}`
            : (disc.html_url || `${repoUrl}/discussions`);

          const canMatch = bodyText.match(/<!--\s*METARANG-CANONICAL-DISC-ID:\s*([^\s>]+)\s*-->/);
          let canonicalId = canMatch ? canMatch[1].trim() : `DISC-${discNum}`;
          const rowTagMatch = bodyText.match(/<!--\s*METARANG-SHEET-ROW:\s*(\d+)\s*-->/);
          let sheetRow = rowTagMatch ? Number(rowTagMatch[1]) : 0;

          const targetRepoMatch = bodyText.match(/WORLD-OF-METARANG\/([a-z0-9.-]+)/i);
          const targetRepoSlug = targetRepoMatch ? targetRepoMatch[1] : repoName;

          if (!sheetRow) {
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
                  if (!canMatch && qItems[idx].canonicalId) canonicalId = qItems[idx].canonicalId;
                }
              }
            } catch {}
          }

          const centralSheetName = "WORLD-OF-METARANG — Task Hub V2 (Master Registry & Issues Queue)";
          const centralTabName = "Discussions_Queue";
          const rowCoordText = sheetRow > 1
            ? `سطر ${sheetRow} (کد رهگیری سلول A${sheetRow}: ${canonicalId})`
            : `کد رهگیری ستون A: ${canonicalId} (همگام‌سازی خودکار ۱۰ دقیقه‌ای)`;
          const readCellsText = sheetRow > 1
            ? `عنوان EN/FA در K${sheetRow} و L${sheetRow} | متن کامل انگلیسی در M${sheetRow} | متن کامل فارسی در N${sheetRow} | لینک مرجع کد در O${sheetRow}`
            : `ستون‌های K و L (عناوین) | ستون M (متن کامل انگلیسی) | ستون N (متن کامل فارسی) | ستون O (لینک مرجع کد)`;
          const writeCellsText = sheetRow > 1
            ? `لینکدین در P${sheetRow} | مدیوم/ساب‌استک در Q${sheetRow} | اینستاگرام در R${sheetRow} | پرتال سایت در S${sheetRow} | یوتیوب در T${sheetRow} | دانشگاه متاورس در U${sheetRow}`
            : `ستون P (لینکدین) | ستون Q (مدیوم/ساب‌استک) | ستون R (اینستاگرام) | ستون S (پرتال سایت) | ستون T (یوتیوب) | ستون U (دانشگاه متاورس)`;

          const highPriorityCats = ["task-deliveries", "news", "features", "stability-bottlenecks", "service-announcements"];
          const priorityBadge = highPriorityCats.includes(catSlug)
            ? "🔥 ویژه (اقدام اولویت‌دار رسانه)"
            : "📌 استاندارد (تقویم محتوایی)";
          const channelGuides = {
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
            "bugs": "گزارش شفافیت فنی در پرتال توسعه‌دهندگان و دانشگاه متاورس"
          };
          const recommendedChannels = channelGuides[catSlug] || "LinkedIn ، Medium / Substack ، Instagram ، پرتال metarang.com ، YouTube ، دانشگاه متاورس";
          const safeCatTag = catSlug.replace(/[^a-zA-Z0-9]/g, "_");
          const safeRepoTag = targetRepoSlug.replace(/[^a-zA-Z0-9]/g, "_");
          const hashtags = `#MetaRang #WORLD_OF_METARANG #OpenSource #${safeCatTag} #${safeRepoTag}`;

          const citizenMatch = bodyText.match(/HM-\d{7}/);
          const xpMatch = bodyText.match(/\+?([0-9][0-9,.]*)\s*XP/i);
          const wordsMatch = bodyText.match(/Total Analytical Depth:\*\*\s*`?(\d+)`?\s*pure prose words/i);
          const slaOnTime = /ON[-_ ]TIME|بدون تأخیر/i.test(bodyText);
          const slaDelayed = /DELAYED|با تأخیر/i.test(bodyText);
          const slaLabel = slaOnTime
            ? "✅ بدون تأخیر (On-Time SLA)"
            : (slaDelayed ? "⚠️ با تأخیر (Delayed)" : "📋 ثبت استاندارد در دفترکل");

          let faExcerpt = "";
          const faSecMatch = bodyText.match(/###\s*۱\.[^\n]*\n+([^\n#]+)/);
          if (faSecMatch && faSecMatch[1]) {
            faExcerpt = cleanSnippet(faSecMatch[1].replace(/[*_`]/g, ""), 360);
          }

          const briefLines = [
            `📣🎬 بسته خبری آماده بازنشر در رسانه‌ها | دیسکاشن #${discNum}`,
            `━━━━━━━━━━━━━━━━━━━━`,
            `📂 دسته‌بندی: ${catName} (${catSlug}) | ⚡ اولویت: ${priorityBadge}`,
            `📌 عنوان: ${discTitle}`,
          ];
          if (wordsMatch) {
            const totW = Number(wordsMatch[1]);
            const readM = Math.max(4, Math.round(totW / 190));
            briefLines.push(`📖 عمق محتوای دوزبانه: ${totW} کلمه تحلیلی (~${readM} دقیقه مطالعه کامل)`);
          }
          if (citizenMatch || xpMatch) {
            briefLines.push(
              `👨‍💻 متخصص: ${citizenMatch ? citizenMatch[0] : "تیم توسعه متارنگ"} | 🏆 امتیاز: ${xpMatch ? xpMatch[1] + " XP" : "ثبت در دفترکل"}`,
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
          if (env.CENTRAL_SHEET_URL) {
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
          queueMessage(teamChatId, briefLines.join("\n"));
        }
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
  for (const item of deliveries) {
    const dedupKey = `${item.chatId}::${item.text}`;
    if (seenKeys.has(dedupKey)) continue;
    seenKeys.add(dedupKey);

    await sendWithThreeBotPool(item.chatId, item.text, env, {
      repoName,
      eventType,
      deliveryId
    });
  }
}

/**
 * ==============================================================================
 * 3-BOT LOAD DISTRIBUTION POOL + EXPONENTIAL BACKOFF + DEAD-LETTER ALERT
 * ==============================================================================
 */
async function sendWithThreeBotPool(chatId, rawText, env, meta = {}, forcedBotIndex = null) {
  if (await shouldSuppressDuplicateBaleMessage(chatId, rawText, env)) {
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
  let startIndex = 0;

  if (forcedBotIndex !== null) {
    startIndex = forcedBotIndex;
  } else {
    const isIsolateBurst = now - lastDispatchTs < BURST_WINDOW_MS || activeInFlightCount > 0;
    lastDispatchTs = now;

    if (isIsolateBurst) {
      startIndex = activeInFlightCount % 2 === 0 ? 1 : 2;
    } else if (env.REPO_REGISTRY_KV) {
      try {
        const lockKey = `burst_lock:${chatId}`;
        const existingLock = await env.REPO_REGISTRY_KV.get(lockKey);
        if (existingLock === "1") {
          startIndex = 1;
          await env.REPO_REGISTRY_KV.put(lockKey, "2", { expirationTtl: 60 });
        } else if (existingLock === "2") {
          startIndex = 2;
          await env.REPO_REGISTRY_KV.put(lockKey, "3", { expirationTtl: 60 });
        } else {
          await env.REPO_REGISTRY_KV.put(lockKey, "1", { expirationTtl: 60 });
        }
      } catch {}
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

      if (env.REPO_REGISTRY_KV && forcedBotIndex === null) {
        try {
          const cd = await env.REPO_REGISTRY_KV.get(`bot_cooldown:${botIdx + 1}`);
          if (cd === "1" && attempt < attemptOrder.length - 1) {
            errors.push(`Bot ${botIdx + 1}: In KV cooldown`);
            continue;
          }
        } catch {}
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

        if (res.status === 429 && env.REPO_REGISTRY_KV) {
          try {
            await env.REPO_REGISTRY_KV.put(`bot_cooldown:${botIdx + 1}`, "1", { expirationTtl: 60 });
          } catch {}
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
  if (env.REPO_REGISTRY_KV) {
    try {
      const raw = await env.REPO_REGISTRY_KV.get("config:translation_glossary");
      if (raw) {
        const parsed = JSON.parse(raw);
        return {
          exact_replacements: { ...DEFAULT_GLOSSARY.exact_replacements, ...(parsed.exact_replacements || {}) },
          post_translation_fixes: { ...DEFAULT_GLOSSARY.post_translation_fixes, ...(parsed.post_translation_fixes || {}) }
        };
      }
    } catch {}
  }
  if (env.TRANSLATION_GLOSSARY) {
    try {
      const parsed = JSON.parse(env.TRANSLATION_GLOSSARY);
      return {
        exact_replacements: { ...DEFAULT_GLOSSARY.exact_replacements, ...(parsed.exact_replacements || {}) },
        post_translation_fixes: { ...DEFAULT_GLOSSARY.post_translation_fixes, ...(parsed.post_translation_fixes || {}) }
      };
    } catch {}
  }
  return DEFAULT_GLOSSARY;
}

async function translateTitle(title, env) {
  const clean = (title || "").trim();
  // Quota Guard: skip if too short or already contains Persian characters
  if (clean.length < 4 || /[\u0600-\u06FF]/.test(clean)) {
    return "";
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

  // Primary & Secondary Gemini Chain: gemini-3.8-flash -> gemini-3.5-flash-lite
  if (env.GEMINI_API_KEY) {
    const geminiModels = ["gemini-3.8-flash", "gemini-3.5-flash-lite"];
    for (const modelName of geminiModels) {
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
        }
      } catch {}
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
    } catch {}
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

  return finalOut.trim();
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
  if (String(repoName || "").toLowerCase() === "audit-engine") {
    return { repo: "audit-engine", domain: "infra_audit", team_chat_id: "6129972728" };
  }
  const fallbackChatId = env.FALLBACK_DEV_CHAT_ID || "4812582801";
  const defaultCfg = {
    team_chat_id: fallbackChatId,
    project_title_fa: repoName,
    project_title_en: repoName,
    enable_translation: true
  };

  if (!env.REPO_REGISTRY_KV) return defaultCfg;

  try {
    const raw = await env.REPO_REGISTRY_KV.get(`repo:${repoName}`);
    if (!raw) return defaultCfg;
    const parsed = JSON.parse(raw);

    if (parsed.alias_of) {
      const targetRaw = await env.REPO_REGISTRY_KV.get(`repo:${parsed.alias_of}`);
      if (targetRaw) {
        return { ...defaultCfg, ...JSON.parse(targetRaw) };
      }
    }

    return { ...defaultCfg, ...parsed };
  } catch {
    return defaultCfg;
  }
}

async function handleAdminSync(request, env) {
  const auth = request.headers.get("Authorization") || "";
  if (!env.ADMIN_API_SECRET || auth !== `Bearer ${env.ADMIN_API_SECRET}`) {
    return jsonResponse({ error: "Unauthorized" }, 401);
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

  let count = 0;
  for (const item of entries) {
    if (!item.key || !item.value) continue;
    const kvKey =
      item.key.startsWith("repo:") || item.key.startsWith("config:")
        ? item.key
        : `repo:${item.key}`;
    const kvVal = typeof item.value === "string" ? item.value : JSON.stringify(item.value);
    await env.REPO_REGISTRY_KV.put(kvKey, kvVal);
    count++;
  }

  return jsonResponse({ ok: true, synced_keys: count }, 200);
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
    version: "2.2.0",
    org: ALLOWED_ORG,
    kv_connected: Boolean(env.REPO_REGISTRY_KV),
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
      `🧪 تست سلامت روتر متمرکز WORLD-OF-METARANG (v2.2.0)`,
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
 * CRYPTO & TEXT SANITIZATION HELPERS
 * ==============================================================================
 */
async function verifyGitHubSignature(payload, signatureHeader, secret) {
  if (!signatureHeader || !signatureHeader.startsWith("sha256=")) return false;
  const sigHex = signatureHeader.slice(7);
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const mac = await crypto.subtle.sign("HMAC", key, encoder.encode(payload));
  const expectedHex = Array.from(new Uint8Array(mac))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");

  if (sigHex.length !== expectedHex.length) return false;
  let diff = 0;
  for (let i = 0; i < sigHex.length; i++) {
    diff |= sigHex.charCodeAt(i) ^ expectedHex.charCodeAt(i);
  }
  return diff === 0;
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

function cleanSnippet(str, maxLen = 500) {
  if (!str) return "";
  let cleaned = str
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/```[\s\S]*?```/g, "[کد]")
    .replace(/[#*`>]/g, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  if (cleaned.length > maxLen) {
    cleaned = cleaned.slice(0, maxLen) + "\n...(ادامه در لینک گیت‌هاب)";
  }
  return cleaned;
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
    const recentRaw = this.env.REPO_REGISTRY_KV ? await this.env.REPO_REGISTRY_KV.get("bale_recent_receipts") : null;
    const failedRaw = this.env.REPO_REGISTRY_KV ? await this.env.REPO_REGISTRY_KV.get("bale_failed_deliveries") : null;
    return {
      ok: true,
      infra_audit_group_id: "6129972728",
      recent_delivered: recentRaw ? JSON.parse(recentRaw) : [],
      recent_failed: failedRaw ? JSON.parse(failedRaw) : [],
    };
  }

  async notifyRepo(repoName, text, meta = {}) {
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
}

export { resolveRepoConfig, translateTitle, cleanSnippet, verifyGitHubSignature, CENTRAL_CHANNELS };
