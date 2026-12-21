/**
 * Canonical 41-Repository Forensic Dossier & Source Permalink Resolver
 * Task-UID: MR-STAGE1-CROSSREPO-ARBITER-TH04-AND-DOSSIER-LINKS
 *
 * Ensures every Bale alert, security issue card, and arbitration snippet renders
 * verified, clickable GitHub blob URLs for FORENSIC_DOSSIER.md and file:line anchors
 * (never bare `WORLD-OF-METARANG/audit-engine/...` strings).
 */

export const AUDIT_ENGINE_BLOB_BASE =
  "https://github.com/WORLD-OF-METARANG/audit-engine/blob/main";

export const CANONICAL_DOSSIER_CATEGORY_BY_REPO = Object.freeze({
  ".github": "devops-cybersecurity",
  "admin-panel": "frontend-engineering",
  "ai-mcp-server": "ai-mcp-graph",
  "ai-npc-engine": "ai-mcp-graph",
  "app-reactjs": "frontend-engineering",
  "assets-3d-models": "3d-spatial-unity",
  "audit-engine": "devops-cybersecurity",
  "blockchain-abi": "blockchain-cryptography",
  "ci-actions": "devops-cybersecurity",
  "code-graph": "ai-mcp-graph",
  "contracts-citizen-levels": "blockchain-cryptography",
  "contracts-sovereign-assets": "blockchain-cryptography",
  "core-algorithms": "architecture-topology",
  "core-microservices": "backend-distributed",
  "dao-governance": "blockchain-cryptography",
  "defi-uniswap-liquidity": "blockchain-cryptography",
  "executive-specs": "architecture-topology",
  "faqhub-api": "backend-distributed",
  "faqhub-web": "frontend-engineering",
  "geo-maps": "3d-spatial-unity",
  "github-bale-router": "devops-cybersecurity",
  "i18n-engine": "ui-ux-design-systems",
  "map-api": "3d-spatial-unity",
  "map-web": "3d-spatial-unity",
  "metarang-media": "ai-mcp-graph",
  "multiverse-foundation": "ai-mcp-graph",
  "repo-topology": "architecture-topology",
  "security-http3-api": "devops-cybersecurity",
  "shared-contracts": "architecture-topology",
  "shared-sdk": "frontend-engineering",
  "shop-3d-api": "backend-distributed",
  "shop-3d-web": "frontend-engineering",
  "sso-core": "backend-distributed",
  "sso-web": "frontend-engineering",
  "task-hub": "architecture-topology",
  "token-psc": "blockchain-cryptography",
  "token-psd": "blockchain-cryptography",
  "ui-ux": "ui-ux-design-systems",
  "web-nextjs": "frontend-engineering",
  "world-3d-client": "3d-spatial-unity",
  "world-3d-server": "3d-spatial-unity",
});

export function resolveCanonicalDossierUrl(repoSlug = "", fallbackCategory = "") {
  const cleanRepo = String(repoSlug || "")
    .replace(/^WORLD-OF-METARANG\//i, "")
    .trim();
  const category = CANONICAL_DOSSIER_CATEGORY_BY_REPO[cleanRepo] || String(fallbackCategory || "").trim();
  if (!cleanRepo || !category) return "";
  return `${AUDIT_ENGINE_BLOB_BASE}/catalog/${category}/${cleanRepo}/FORENSIC_DOSSIER.md`;
}

export function buildSourcePermalink(repoSlug = "", filePath = "", startLine = null, endLine = null, branch = "main") {
  const cleanRepo = String(repoSlug || "")
    .replace(/^WORLD-OF-METARANG\//i, "")
    .trim();
  const cleanPath = String(filePath || "")
    .trim()
    .replace(/^\/+/, "");
  if (!cleanRepo || !cleanPath || cleanPath.includes("..") || /\s/.test(cleanPath)) {
    return "";
  }
  const baseUrl = `https://github.com/WORLD-OF-METARANG/${cleanRepo}/blob/${branch}/${cleanPath}`;
  const s = Number(startLine);
  const e = Number(endLine);
  if (Number.isInteger(s) && s > 0) {
    if (Number.isInteger(e) && e >= s) {
      return `${baseUrl}#L${s}-L${e}`;
    }
    return `${baseUrl}#L${s}`;
  }
  return baseUrl;
}

export function extractSourcePermalinksFromAnchor(anchorText = "", repoSlug = "", branch = "main") {
  const cleanRepo = String(repoSlug || "")
    .replace(/^WORLD-OF-METARANG\//i, "")
    .trim();
  if (!cleanRepo || !anchorText) return [];
  const results = [];
  const seen = new Set();
  const text = String(anchorText);
  // Matches `path/to/file.ext:9-17, 93, 117` or `path/to/file.ext:42`
  const fileAnchorRe =
    /(?<![A-Za-z0-9_/:.-])([A-Za-z0-9._-]+(?:\/[A-Za-z0-9._-]+)*\.[A-Za-z0-9]+):(\d+(?:-\d+)?(?:\s*,\s*\d+(?:-\d+)?)*)/g;
  let match;
  while ((match = fileAnchorRe.exec(text)) !== null) {
    const filePath = match[1];
    const ranges = match[2].split(/\s*,\s*/).filter(Boolean);
    for (const r of ranges) {
      const [sStr, eStr] = r.split("-");
      const url = buildSourcePermalink(cleanRepo, filePath, Number(sStr), eStr ? Number(eStr) : null, branch);
      if (url && !seen.has(url)) {
        seen.add(url);
        results.push({ filePath, range: r, url });
      }
    }
  }
  return results;
}

export function extractForensicReferencesFromIssue(issueBody = "", repoSlug = "") {
  const text = String(issueBody || "");
  const cleanRepo = String(repoSlug || "")
    .replace(/^WORLD-OF-METARANG\//i, "")
    .trim();

  let dossierUrl = "";
  const fullUrlMatch = text.match(
    /https:\/\/github\.com\/WORLD-OF-METARANG\/audit-engine\/blob\/main\/catalog\/([a-z0-9-]+)\/([A-Za-z0-9._-]+)\/FORENSIC_DOSSIER\.md/i
  );
  if (fullUrlMatch) {
    dossierUrl = resolveCanonicalDossierUrl(fullUrlMatch[2], fullUrlMatch[1]);
  } else {
    const bareMatch = text.match(
      /(?:WORLD-OF-METARANG\/)?audit-engine\/catalog\/([a-z0-9-]+)\/([A-Za-z0-9._-]+)\/FORENSIC_DOSSIER\.md/i
    );
    if (bareMatch) {
      dossierUrl = resolveCanonicalDossierUrl(bareMatch[2], bareMatch[1]);
    } else if (cleanRepo && /Forensic Dossier|FORENSIC_DOSSIER/i.test(text)) {
      dossierUrl = resolveCanonicalDossierUrl(cleanRepo);
    }
  }

  const anchorLineMatch = text.match(/Forensic Anchor[^\n\r:]*:\*?\*?\s*([^\n\r]+)/i);
  const sourcePermalinks = anchorLineMatch
    ? extractSourcePermalinksFromAnchor(anchorLineMatch[1], cleanRepo)
    : [];

  return {
    dossierUrl,
    sourcePermalinks,
  };
}

export function enrichForensicLinksInText(text = "", repoSlug = "") {
  let out = String(text || "");
  if (!out) return "";

  // 1. Convert Markdown links [label](https://github.com/...) into plain clickable URLs for Bale
  out = out.replace(/\[([^\]]+)\]\((https:\/\/github\.com\/[^)\s]+)\)/g, (_m, label, url) => {
    const cleanLabel = String(label || "").replace(/[`*]/g, "").trim();
    if (!cleanLabel || cleanLabel === url || url.endsWith(cleanLabel)) {
      return url;
    }
    return `${cleanLabel}: ${url}`;
  });

  // 2. Canonicalize existing full GitHub audit-engine dossier URLs (fixes any mismatched catalog category)
  out = out.replace(
    /https:\/\/github\.com\/WORLD-OF-METARANG\/audit-engine\/blob\/main\/catalog\/([a-z0-9-]+)\/([A-Za-z0-9._-]+)\/FORENSIC_DOSSIER\.md/gi,
    (_m, cat, slug) => resolveCanonicalDossierUrl(slug, cat) || _m
  );

  // 3. Upgrade bare `WORLD-OF-METARANG/audit-engine/catalog/.../FORENSIC_DOSSIER.md` (and without org prefix)
  out = out.replace(
    /(?<!https:\/\/github\.com\/)(?<!blob\/main\/)`?(?:WORLD-OF-METARANG\/)?audit-engine\/catalog\/([a-z0-9-]+)\/([A-Za-z0-9._-]+)\/FORENSIC_DOSSIER\.md`?/gi,
    (_m, cat, slug) => resolveCanonicalDossierUrl(slug, cat) || _m
  );

  // 4. If a repoSlug is provided, append clickable source permalink next to Forensic Anchor line when absent
  const cleanRepo = String(repoSlug || "").replace(/^WORLD-OF-METARANG\//i, "").trim();
  if (cleanRepo) {
    out = out.replace(
      /(Forensic Anchor[^\n\r:]*:\*?\*?\s*)([^\n\r]+)/gi,
      (full, prefix, val) => {
        if (val.includes("https://github.com/WORLD-OF-METARANG/")) return full;
        const links = extractSourcePermalinksFromAnchor(val, cleanRepo);
        if (!links.length) return full;
        return `${prefix}${val.trim()} (${links[0].url})`;
      }
    );
  }

  return out;
}
