#!/usr/bin/env bash
set -euo pipefail

echo "==================================================================="
echo "  WORLD-OF-METARANG — Unified GitHub-to-Bale Router Installer"
echo "==================================================================="

# 1. Verify Cloudflare authentication
echo "[1/5] Checking Cloudflare Wrangler login..."
npx -y wrangler whoami >/dev/null 2>&1 || npx -y wrangler login

# 2. Create KV namespace if not yet configured in wrangler.toml
if grep -q "REPLACE_WITH_YOUR_KV_NAMESPACE_ID" wrangler.toml; then
  echo "[2/5] Creating Cloudflare KV Namespace (REPO_REGISTRY_KV)..."
  KV_OUT=$(npx -y wrangler kv namespace create REPO_REGISTRY_KV 2>&1 || true)
  echo "$KV_OUT"
  KV_ID=$(echo "$KV_OUT" | grep -oE 'id = "[a-f0-9]{32}"' | head -n1 | cut -d'"' -f2 || true)
  if [ -z "$KV_ID" ]; then
    echo ">>> Could not auto-detect new KV ID (maybe it already exists)."
    read -rp "Paste your REPO_REGISTRY_KV Namespace ID (32 hex chars): " KV_ID
  fi
  sed -i "s/REPLACE_WITH_YOUR_KV_NAMESPACE_ID/${KV_ID}/g" wrangler.toml
  echo "Updated wrangler.toml with KV ID: $KV_ID"
else
  echo "[2/5] KV Namespace ID already set in wrangler.toml. Skipping creation."
fi

# 3. Configure Encrypted Secrets (prompts securely in Git Bash)
echo "[3/5] Setting Cloudflare Worker Secrets..."
read -rp "Do you want to set/update the 6 Secrets now? (y/n): " SET_SECRETS
if [[ "$SET_SECRETS" =~ ^[Yy]$ ]]; then
  for SECRET_NAME in BALE_BOT_TOKEN_1 BALE_BOT_TOKEN_2 BALE_BOT_TOKEN_3 GITHUB_WEBHOOK_SECRET GEMINI_API_KEY ADMIN_API_SECRET; do
    echo "--> Enter value for ${SECRET_NAME}:"
    npx -y wrangler secret put "$SECRET_NAME"
  done
fi

# 4. Deploy Worker
echo "[4/5] Deploying metarang-github-bale-router to Cloudflare..."
DEPLOY_OUT=$(npx -y wrangler deploy 2>&1)
echo "$DEPLOY_OUT"
WORKER_URL=$(echo "$DEPLOY_OUT" | grep -oE 'https://[a-zA-Z0-9._-]+\.workers\.dev' | head -n1 || true)

if [ -z "$WORKER_URL" ]; then
  read -rp "Enter your deployed Worker URL (e.g. https://metarang-github-bale-router.xxx.workers.dev): " WORKER_URL
fi

# 5. Bulk Upload 41 KV Entries (39 Active Repos + 1 Legacy Alias + Translation Glossary)
echo "[5/5] Syncing kv-seed.json (41 entries) to REPO_REGISTRY_KV..."
read -rsp "Enter ADMIN_API_SECRET to authorize KV sync: " ADMIN_SECRET
echo ""

curl -sS -X POST "${WORKER_URL}/admin/sync-repos" \
  -H "Authorization: Bearer ${ADMIN_SECRET}" \
  -H "Content-Type: application/json" \
  --data-binary @kv-seed.json
echo ""

echo "==================================================================="
echo "  DEPLOYMENT COMPLETE!"
echo "  Worker Endpoint: ${WORKER_URL}"
echo "  Test Bot 1:      ${WORKER_URL}/?test=1&chat_id=5598386950&bot=1"
echo "  Test Bot 2:      ${WORKER_URL}/?test=1&chat_id=5598386950&bot=2"
echo "  Test Bot 3:      ${WORKER_URL}/?test=1&chat_id=5598386950&bot=3"
echo "==================================================================="
