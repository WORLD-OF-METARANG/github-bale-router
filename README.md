<!-- METARANG-7LANG-HEADER-START -->
<div itemscope itemtype="https://schema.org/SoftwareSourceCode">
  <meta itemprop="name" content="WORLD-OF-METARANG / github-bale-router" />
  <meta itemprop="codeRepository" content="https://github.com/WORLD-OF-METARANG/github-bale-router" />
  <meta itemprop="programmingLanguage" content="Cloudflare Workers, KV, Bale Bot API" />
  <meta itemprop="version" content="AUDIT-v2026.12.19-R3" />
  <meta itemprop="inLanguage" content="en-US" />
</div>

![Audit Version](https://raw.githubusercontent.com/WORLD-OF-METARANG/audit-engine/main/badges/org-audit-version.svg) ![40-Repo Readiness](https://raw.githubusercontent.com/WORLD-OF-METARANG/audit-engine/main/badges/org-stability.svg) ![8 Operational Flows](https://raw.githubusercontent.com/WORLD-OF-METARANG/audit-engine/main/badges/org-operational-flows.svg)

**Official Languages (7/7):** [English](https://github.com/WORLD-OF-METARANG/github-bale-router/blob/main/README.md) · [فارسی](https://github.com/WORLD-OF-METARANG/github-bale-router/blob/main/docs/i18n/README.fa.md) · [العربية](https://github.com/WORLD-OF-METARANG/github-bale-router/blob/main/docs/i18n/README.ar.md) · [Русский](https://github.com/WORLD-OF-METARANG/github-bale-router/blob/main/docs/i18n/README.ru.md) · [简体中文](https://github.com/WORLD-OF-METARANG/github-bale-router/blob/main/docs/i18n/README.zh.md) · [Türkçe](https://github.com/WORLD-OF-METARANG/github-bale-router/blob/main/docs/i18n/README.tr.md) · [日本語](https://github.com/WORLD-OF-METARANG/github-bale-router/blob/main/docs/i18n/README.ja.md)
> **Architectural Role (`DevSecOps & Git Governance`):** Three-bot load-balanced GitHub-to-Bale notification router with post-HTTP-200 KV receipts, semantic deduplication, and 22-column media briefs.
<!-- METARANG-7LANG-HEADER-END -->

# WORLD-OF-METARANG — Unified GitHub-to-Bale Router

Centralized Cloudflare Worker (`metarang-github-bale-router`) routing all `WORLD-OF-METARANG` Organization Webhook events to Bale groups.

## Quick Deploy
Run `./deploy.sh` in Git Bash.
