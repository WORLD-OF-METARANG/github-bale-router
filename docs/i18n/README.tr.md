<!-- METARANG-7LANG-HEADER-START -->
<!-- METARANG-DOC-REV: 2026-12-20T20:34:06Z | 8e96beff9210 -->
<div dir="ltr" lang="tr-TR" itemscope itemtype="https://schema.org/SoftwareSourceCode">
  <meta itemprop="name" content="WORLD-OF-METARANG / github-bale-router" />
  <meta itemprop="codeRepository" content="https://github.com/WORLD-OF-METARANG/github-bale-router" />
  <meta itemprop="programmingLanguage" content="JavaScript (Cloudflare Workers ESM), Shell, Node.js Test Runner" />
  <meta itemprop="version" content="AUDIT-v2026.12.19-R3" />
  <meta itemprop="inLanguage" content="tr-TR" />
</div>

![Audit Version](https://raw.githubusercontent.com/WORLD-OF-METARANG/audit-engine/main/badges/org-audit-version.svg) ![Org Repo Readiness](https://raw.githubusercontent.com/WORLD-OF-METARANG/audit-engine/main/badges/org-stability.svg) ![8 Operational Flows](https://raw.githubusercontent.com/WORLD-OF-METARANG/audit-engine/main/badges/org-operational-flows.svg)

**Resmi Diller (7/7):** [English](../../README.md) · [فارسی](README.fa.md) · [العربية](README.ar.md) · [Русский](README.ru.md) · [简体中文](README.zh.md) · [Türkçe](README.tr.md) · [日本語](README.ja.md)

> **Mimari Rol (`devops-cybersecurity` · `REPO-010`):** **Metarang Açık Kaynak Metaverse** genelindeki HMAC doğrulamalı GitHub webhook'larını ve dahili `BaleRouterRPC` dağıtım çağrılarını 3 botlu yük dengelemeli yedeklilik havuzu, çift katmanlı anlamsal tekilleştirme, terim maskeli iki aşamalı Farsça çeviri, 22 sütunlu Medya Özetleri ve HTTP 200 sonrası KV teslimat makbuzlarıyla Bale gruplarına (`tapi.bale.ai`) yönlendiren birleşik Cloudflare Edge Worker (`metarang-github-bale-router`, operasyonel takma ad `REPO-039`, `v2.2.0`).
<!-- METARANG-7LANG-HEADER-END -->

# `WORLD-OF-METARANG / github-bale-router` (`REPO-010`)

`github-bale-router`, **Metarang Açık Kaynak Metaverse** ekosistemi için durumsuz (stateless) **Uç Sinir Sistemi (Edge Nervous System)** bildirim katmanıdır (`compatibility_date = "2026-12-01"`, `ctx.waitUntil` ile `<100ms` webhook onayı). `WORLD-OF-METARANG` GitHub organizasyon webhook'larını ve `task-hub`, `ci-actions`, `audit-engine` ile `metarang-media` servislerinden gelen Cloudflare Service Binding RPC çağrılarını işleyerek standart düz metin kartlarını ekip çalışma gruplarına, merkezi yönetişim kanallarına ve Altyapı Denetim Grubuna (`6129972728`) iletir.

---

## 1. Mimari Rol ve 4D Yönetişim Taksonomisi

- **3 Botlu Düz Metin Yedeklilik Havuzu (`BALE_BOT_TOKEN_1..3`):** `https://tapi.bale.ai/bot` çağrılarını ani yük kontrolü (`BURST_WINDOW_MS = 1500`) ve KV soğuma süresiyle dengeler; `parse_mode: "Markdown"` kaynaklı HTTP 400 hatalarını tamamen ortadan kaldırır ve `SAFE_TRUNCATE_LEN = 3950` (`MAX_BALE_LEN = 4096`) sınırında güvenli kesme uygular.
- **Çift Katmanlı Anlamsal Tekilleştirme (`180s`):** Bellek içi isolate `Map` (`PROD_ISOLATE_SEMANTIC_LOCKS`) ile dağıtık KV içerik özeti kilidini (`sem_msg:<chatId>:<hash>`, `expirationTtl: 180`) `computeSemanticBaleHash()` üzerinden birleştirerek aynı milisaniyede gelen eşzamanlı `release` ve `workflow_run` bildirimlerinin yinelenmesini önler.
- **İki Aşamalı Terim Maskeli Çeviri:** Korumalı teknik terimleri (`DEFAULT_GLOSSARY` ve KV geçersiz kılmaları) maskeler, Gemini (`GEMINI_API_KEY`) üzerinden çevirir ve kesinti durumunda otomatik olarak Workers AI (`@cf/meta/m2m100-1.2b`) modeline geçer.
- **HTTP 200 Sonrası KV Makbuzları ve 22 Sütunlu Medya Özetleri:** Bale HTTP 200 onayının ardından 7 günlük (`604800s`) teslimat makbuzu kaydeder (`GET /audit/bale-receipts`), `metarang-media` arşiv botu gürültüsünü bastırır, 22 sütunlu `Discussions_Queue` kartlarını (YouTube T sütunu, Metaverse University U sütunu) biçimlendirir ve Kill-Switch uyarıları için `ci-actions/configs/gate-status.json` dosyasını izler.

| Yönetişim Boyutu | Kaynak Koddan Doğrulanmış Değer | Yetkili Kanıt Kaynağı |
| :--- | :--- | :--- |
| **Depo Kimliği ve Takma Ad** | `REPO-010` (operasyonel takma ad `REPO-039`) · `WORLD-OF-METARANG/github-bale-router` | `audit-engine/catalog/index-40-repos.json` |
| **Sürüm ve Çalışma Zamanı** | `v2.2.0` (`metarang-github-bale-router`, ESM `type: "module"`) | `package.json`, `wrangler.toml` |
| **Boyut 1 — Bilim Dalı** | `devops-cybersecurity` (DNA alanı: `notification-routing`) | `index-40-repos.json`, `metarang.dna.json` |
| **Boyut 2 — Yürütme Katmanı** | `Edge-Worker` (`cloudflare-workers-kv-ai`) | `wrangler.toml`, `metarang.dna.json` |
| **Boyut 3 — Kritiklik Seviyesi** | `Tier-1-Mission-Critical` (`tier-1-core-runtime`) | `audit-engine`, `AGENTS.md` |
| **Boyut 4 — Denetim ve Hazırlık** | `AUDIT-v2026.12.19-R3` · Hazırlık Puanı **`90%`** | `audit-engine` taban çizgisi |
| **Taban Commit SHA** | `2cd784babb29c0be93b1f4ed50aaa70128201673` (`origin/main`) | `git rev-parse origin/main` |
| **Lisans ve Sahip** | `AGPL-3.0-only` · `@hosseinqadiri` | `LICENSE`, `.github/CODEOWNERS` |
| **Kod Tabanı Ölçüsü** | **21** dosya · `worker.js` **1,702** LOC · **1,827** kaynak LOC · **2,218** toplam LOC | AST ve Git ağacı taraması |
| **İndekslenen Semboller ve Testler** | **35** AST/iş akışı sembolü · **2** test dosyası (`391` LOC, **8** `node:test` vakası) | `code-graph`, `npm test` |
| **Altyapı Denetim Grubu** | `6129972728` (`INFRA_AUDIT_GROUP_ID`) | `worker.js:64,124` |
| **Atomik Kilit Eşleri** | `task-hub`, `ci-actions`, `audit-engine`, `metarang-media` | `code-graph` etki alanı grafiği |

---

## 2. Depolar Arası Mimari ve Yürütme Akışları

`wrangler.toml`, `BaleRouterRPC` veya `kv-seed.json` üzerindeki geriye dönük uyumsuz değişiklikler atomik kilit eşlerini (`task-hub`, `ci-actions`, `audit-engine`, `metarang-media`) doğrudan etkiler ve `code-graph` etki alanı doğrulaması gerektirir.

### 2.1 Depolar Arası Topoloji ve Etki Alanı Akış Şeması

```mermaid
flowchart LR
    subgraph Producers["Upstream Event & RPC Producers"]
        GH["GitHub Org Webhooks\n(Active WORLD-OF-METARANG Repos · 41)"]
        TH["task-hub Worker\n(Service Binding -> BaleRouterRPC)"]
        AE["audit-engine\n(Plane B Probes & Escalations)"]
    end

    subgraph EdgeWorker["github-bale-router v2.2.0 (Tier-1 · REPO-010)"]
        ING["fetch() Ingress\nHMAC-SHA256 · /admin/sync-repos · /audit/bale-receipts"]
        DEDUP["2-Layer Semantic Dedup\n180s Isolate Map + KV Hash Lock"]
        TR["2-Stage Translator\nGlossary Mask -> Gemini -> Workers AI m2m100"]
        POOL["3-Bot Failover Pool\nBALE_BOT_TOKEN_1..3 (Plain Text)"]
        RPC["BaleRouterRPC (WorkerEntrypoint)\nnotifyRepo · notifySubIssueFanout · notifyInfraAudit"]
        KV[("Cloudflare KV\nREPO_REGISTRY_KV")]
    end

    subgraph Destinations["Bale Messenger Groups (tapi.bale.ai)"]
        TEAM["Team Working Groups\n(Per-Repo Routing)"]
        MEDIA["Media & Central Channels\n(22-Column News Cards)"]
        INFRA["Infra Audit Group\n(6129972728)"]
    end

    GH -->|"POST / + X-Hub-Signature-256"| ING
    TH -->|"Cloudflare RPC"| RPC
    AE -->|"GET /audit/bale-receipts"| ING
    ING --> DEDUP --> TR --> POOL
    RPC --> POOL
    ING <--> KV
    POOL <--> KV
    POOL --> TEAM
    POOL --> MEDIA
    POOL --> INFRA
```

### 2.2 Operasyonel Yürütme Sıralama Diyagramı

```mermaid
sequenceDiagram
    autonumber
    participant GH as GitHub Org Webhook
    participant W as worker.js (Cloudflare Edge)
    participant KV as REPO_REGISTRY_KV
    participant AI as Gemini / Workers AI (m2m100)
    participant Bale as Bale Bot API (3-Bot Pool)

    GH->>W: POST / (X-GitHub-Event, X-Hub-Signature-256)
    W->>W: verifyGitHubSignature() (HMAC-SHA256 constant-time XOR)
    W-->>GH: 200 OK { accepted: true } (<100ms, ctx.waitUntil)
    W->>KV: resolveRepoConfig(repoName) & check semantic dedup lock (180s)
    W->>AI: translateTitle() with pre-masked glossary tokens
    AI-->>W: Normalized Persian technical summary
    W->>Bale: sendWithThreeBotPool() (Bot 1 -> Bot 2 -> Bot 3, no parse_mode)
    Bale-->>W: HTTP 200 { ok: true, result.message_id }
    W->>KV: recordVerifiedBaleReceipt() (7-day TTL)
```

---

## 3. Kod Tabanı Anatomisi, Dışa Aktarılan Semboller, HTTP Uç Noktaları ve `BaleRouterRPC`

### 3.1 Depo Dosya Anatomisi

| Dosya Yolu | LOC | Görev |
| :--- | :---: | :--- |
| `worker.js` | `1,702` | Tek parça ESM Worker: `fetch()`, HMAC-SHA256 doğrulaması, 2 katmanlı tekilleştirme, 3 bot havuzu, 2 aşamalı çevirmen, 22 sütunlu Medya Özetleri, Kill-Switch izleyicisi, KV makbuzları ve `BaleRouterRPC`. |
| `kv-seed.json` | `270` | `/admin/sync-repos` ile senkronize edilen `41` KV kaydı (`39` aktif depo + `repo:security-gate` -> `security-http3-api` eski takma adı + sözlük yapılandırması). |
| `wrangler.toml` | `15` | `metarang-github-bale-router` Worker tanımı, `compatibility_date = "2026-12-01"`, KV `REPO_REGISTRY_KV` (`70b0f6ddd3694c09995fbe0a9b5aec7b`), `AI` bağlaması ve yedek sohbet ID'leri (`4812582801`). |
| `deploy.sh` | `65` | 5 adımlı kurulum betiği: Wrangler giriş kontrolü, KV oluşturma, 6 etkileşimli gizli anahtar, `wrangler deploy` ve `curl` KV senkronizasyonu. |
| `tests/router.test.mjs` | `367` | 39 depo KV kapsamı, takma adlar, RPC fan-out, Medya Özetleri, HTTP 200 sonrası makbuzlar ve aynı milisaniyede tekilleştirmeyi doğrulayan `8` `node:test` vakası. |
| `tests/cf-loader.mjs` | `24` | Yerel Node.js 22 testleri için `cloudflare:workers` (`WorkerEntrypoint`) modülünü taklit eden `node:module` `registerHooks` yükleyicisi. |
| `.github/workflows/metarang-core.yml` | `60` | `ci-actions@v2` kapılarını (`governance`, `auto-ci`, `domain-pr-gates`, `security-gate`, `ai-spec-gate`, `semantic-release`, `issue-guard`) çağırır. |

### 3.2 Dışa Aktarılan Semboller, HTTP Rotaları ve `BaleRouterRPC` Metotları

| Sembol / Rota | Tür | İmza / Parametreler | Sorumluluk |
| :--- | :--- | :--- | :--- |
| `default.fetch` | Varsayılan Dışa Aktarım | `fetch(request, env, ctx)` | `/audit/bale-receipts`, `/?test=1`, `/admin/sync-repos` ve `POST /` webhook'larını (yalnızca `WORLD-OF-METARANG`) yönlendirir. |
| `BaleRouterRPC.notifyInfraAudit` | RPC Metodu | `notifyInfraAudit(text, meta)` | Denetim uyarılarını 3 bot havuzu üzerinden doğrudan `6129972728` grubuna gönderir. |
| `BaleRouterRPC.getAuditReceipts` | RPC Metodu | `getAuditReceipts()` | KV'den `bale_recent_receipts` ve `bale_failed_deliveries` kayıtlarını döndürür. |
| `BaleRouterRPC.notifyRepo` | RPC Metodu | `notifyRepo(repoName, text, meta)` | `resolveRepoConfig()` ile depo grubunu bulur ve hedefe bildirim yollar. |
| `BaleRouterRPC.notifySubIssueFanout` | RPC Metodu | `notifySubIssueFanout(payload)` | `TASKS_AND_FEATURES` (`4894352955`) kanalına özet ve çalışma gruplarına tekilleştirilmiş kartlar gönderir. |
| `resolveRepoConfig` | Adlandırılmış Dışa Aktarım | `resolveRepoConfig(repoName, env)` | KV'den `repo:<name>` kaydını okur, `alias_of` çözer, `audit-engine` -> `6129972728` eşler. |
| `translateTitle` | Adlandırılmış Dışa Aktarım | `translateTitle(title, env)` | Terimleri maskeler, Gemini veya Workers AI `@cf/meta/m2m100-1.2b` ile çevirir ve Farsça normalleştirir. |
| `cleanSnippet` | Adlandırılmış Dışa Aktarım | `cleanSnippet(str, maxLen = 500)` | HTML yorumlarını/Markdown sözdizimini temizler ve düz metin Bale kartları için kısaltır. |
| `verifyGitHubSignature` | Adlandırılmış Dışa Aktarım | `verifyGitHubSignature(payload, sig, secret)` | Sabit zamanlı XOR karşılaştırmasıyla Web Crypto `HMAC-SHA256` doğrulaması yapar. |
| `CENTRAL_CHANNELS` | Adlandırılmış Dışa Aktarım | `{ INFRA_AUDIT, TASKS_AND_FEATURES, RELEASES, SECURITY_AND_GATE, MAIN_PRS }` | Grup ID'leri: `6129972728`, `4894352955`, `6418993466`, `5598386950`, `6245759076`. |
| `POST /` | HTTP Uç Noktası | `X-GitHub-Event`, `X-Hub-Signature-256` | Webhook'ları `<100ms` içinde onaylar (`ping` -> `PONG`) ve `processGitHubEvent()` işlemini asenkron yürütür. |
| `GET /audit/bale-receipts` | HTTP Uç Noktası | `?disc=<num>` · `X-Audit-Key` / `Bearer` | HTTP 200 sonrası doğrulanmış KV makbuzlarını ve bot hazırlık telemetrisini sunar. |
| `POST /admin/sync-repos` | HTTP Uç Noktası | `Authorization: Bearer <ADMIN_API_SECRET>` | `kv-seed.json` (`repo:*`, `config:*`) verilerini topluca `REPO_REGISTRY_KV` içine yazar. |
| `GET /?test=1` | HTTP Uç Noktası | `?chat_id=<id>&bot=<1\|2\|3>&repo=<slug>` | Tanısal sağlık/bot testi uç noktası (kritik bulgu `SEC-BR-01` kapsamında izlenir). |

`code-graph` içinde indekslenen dahili semboller (toplam `35`) arasında `computeSemanticBaleHash`, `getSynchronousLockMap`, `shouldSuppressDuplicateBaleMessage`, `recordVerifiedBaleReceipt`, `isAuthorizedAuditRequest`, `processGitHubEvent`, `sendWithThreeBotPool`, `getGlossary`, `handleKillSwitchBanner`, `detectAffectedModules`, `handleAdminSync`, `handleTestRequest` ve `formatJalaliDateTime` bulunur.

---

## 4. Sözleşme Doğrulama Matrisi ve Gerçek Entegrasyon Örnekleri

### 4.1 Kaynak Kod Sözleşme Doğrulama Matrisi

| Sözleşme Özelliği | Doğrulanmış Değer | Sapma (Drift) ve Doğrulama Notları |
| :--- | :--- | :--- |
| `kv_seed_total_entries` | `41` | `40` `repo:*` anahtarı + `1` sözlük yapılandırma girişi |
| `kv_seed_repo_keys` | `40` | `39` aktif depo + `1` eski takma ad (`repo:security-gate`) |
| `kv_seed_has_audit_engine` | `false` | **Sapma (`SEC-BR-04`):** `worker.js:1401-1403` sabit kodlu yedeklemeye dayanır |
| `kv_seed_has_legacy_security_gate` | `true` | `alias_of` ile `security-http3-api` (`5598386950`) hedefine yönlenir |
| `rpc_methods_exported` | `4` | `notifyInfraAudit`, `getAuditReceipts`, `notifyRepo`, `notifySubIssueFanout` |
| `named_exports` | `6` | `BaleRouterRPC`, `resolveRepoConfig`, `translateTitle`, `cleanSnippet`, `verifyGitHubSignature`, `CENTRAL_CHANNELS` |
| `http_endpoints` | `4` | `POST /`, `GET /audit/bale-receipts`, `POST /admin/sync-repos`, `GET /?test=1` |

### 4.2 Üretim Entegrasyon Parçacıkları

```javascript
// Service Binding in consumer wrangler.toml:
// [[services]]
// binding = "BALE_ROUTER"
// service = "metarang-github-bale-router"
// entrypoint = "BaleRouterRPC"

export async function dispatchGovernanceFanout(env) {
  const fanout = await env.BALE_ROUTER.notifySubIssueFanout({
    task_uid: "MR-README-01-WAVE1",
    title: "7-Language README & AUDIT-v2026.12.19-R3 Rollout",
    fanout_mode: "SPLIT_PER_REPO",
    hub_issue_url: "https://github.com/WORLD-OF-METARANG/task-hub/issues/98",
    mirrored: [
      { repo: "WORLD-OF-METARANG/github-bale-router", url: "https://github.com/WORLD-OF-METARANG/github-bale-router/issues/13" }
    ]
  });
  const audit = await env.BALE_ROUTER.notifyInfraAudit(
    "AUDIT-v2026.12.19-R3: Plane B verification passed.",
    { audit_version: "AUDIT-v2026.12.19-R3" }
  );
  return { fanout, audit };
}
```

```bash
# HTTP 200 sonrası doğrulanmış Bale makbuzlarını sorgula
curl -fsS "https://metarang-github-bale-router.<account>.workers.dev/audit/bale-receipts?disc=42" \
  -H "X-Audit-Key: ${AUDIT_API_KEY}" | jq '{ok, infra_audit_group_id, bots_configured}'

# kv-seed.json (41 kayıt) dosyasını REPO_REGISTRY_KV ile senkronize et
curl -fsS -X POST "https://metarang-github-bale-router.<account>.workers.dev/admin/sync-repos" \
  -H "Authorization: Bearer ${ADMIN_API_SECRET}" \
  -H "Content-Type: application/json" \
  --data-binary @kv-seed.json
```

---

## 5. Kurulum, Dağıtım, KV Senkronizasyonu ve Test Komutları

**Node.js 22+** ve **Wrangler CLI** gerektirir. Test paketi için harici `node_modules` bağımlılığı gerekmez.

```bash
# 1. Zorunlu 8 vakalık test paketini çalıştır (npm install gerekmez)
npm test
# Runs: node --import ./tests/cf-loader.mjs --test tests/router.test.mjs

# 2. Yerel Cloudflare Workers geliştirme önizlemesi
npx wrangler dev

# 3. 5 adımlı rehberli üretim dağıtımı (Wrangler giriş -> KV -> 6 sır -> dağıtım -> KV sync)
./deploy.sh

# 4. Gizli anahtarları elle ekle ve Worker'ı dağıt
for s in BALE_BOT_TOKEN_1 BALE_BOT_TOKEN_2 BALE_BOT_TOKEN_3 GITHUB_WEBHOOK_SECRET GEMINI_API_KEY ADMIN_API_SECRET AUDIT_API_KEY; do
  npx wrangler secret put "$s"
done
npx wrangler deploy
```

---

## 6. Ortam Değişkenleri, Bağlamalar (Bindings) ve Gizli Anahtar Matrisi

Kimlik bilgilerini asla depoya eklemeyin; tüm gizli anahtarları yalnızca `npx wrangler secret put` ile saklayın.

| Değişken / Bağlama | Tür | Zorunlu | Varsayılan / Kaynak | Amaç |
| :--- | :--- | :---: | :--- | :--- |
| `REPO_REGISTRY_KV` | KV Bağlaması | Evet | `wrangler.toml` (`70b0f6ddd3694c09995fbe0a9b5aec7b`) | Depo eşlemeleri (`repo:*`), sözlük, 180s kilitler, soğuma ve 7 günlük makbuzlar. |
| `AI` | Workers AI | Evet | `wrangler.toml` (`[ai]`) | Gemini erişilemez olduğunda `@cf/meta/m2m100-1.2b` yedek çevirisini çalıştırır. |
| `FALLBACK_DEV_CHAT_ID` | Düz Değişken | Evet | `"4812582801"` | KV kaydı olmayan depolar için yedek Bale grup ID'si. |
| `DEAD_LETTER_CHAT_ID` | Düz Değişken | Evet | `"4812582801"` | 3 bot da yeniden denemelerde başarısız olursa kullanılan hata grubu. |
| `BALE_BOT_TOKEN_1` | Gizli Anahtar | Evet | `wrangler secret put` | 3 bot havuzundaki birincil bot anahtarı (`<BALE_BOT_TOKEN_1>`). |
| `BALE_BOT_TOKEN_2` | Gizli Anahtar | Evet | `wrangler secret put` | İkincil yedek bot anahtarı (`<BALE_BOT_TOKEN_2>`). |
| `BALE_BOT_TOKEN_3` | Gizli Anahtar | Evet | `wrangler secret put` | Üçüncül yedek bot anahtarı (`<BALE_BOT_TOKEN_3>`). |
| `GITHUB_WEBHOOK_SECRET` | Gizli Anahtar | Evet | `wrangler secret put` | `POST /` üzerinde `X-Hub-Signature-256` doğrulayan HMAC-SHA256 sırrı. |
| `GEMINI_API_KEY` | Gizli Anahtar | İsteğe Bağlı | `wrangler secret put` | Birincil çeviri motoru; tanımlı değilse `AI` bağlamasına düşer. |
| `ADMIN_API_SECRET` | Gizli Anahtar | Evet | `wrangler secret put` | `POST /admin/sync-repos` için Bearer yetkilendirme sırrı. |
| `AUDIT_API_KEY` | Gizli Anahtar | Önerilen | `wrangler secret put` | `GET /audit/bale-receipts` için özel `X-Audit-Key` / `Bearer` anahtarı. |
| `WORKER_API_KEY` | Gizli Anahtar | İsteğe Bağlı | `wrangler secret put` | `isAuthorizedAuditRequest()` tarafından kabul edilen alternatif servis anahtarı. |

---

## 7. `ci-actions@v2` Dörtlü Zorunlu Kalite Kapısı ve Adli Denetim Durumu

Her PR, `.github/workflows/metarang-core.yml` aracılığıyla **ci-actions@v2 Dörtlü Zorunlu Kalite Kapısı** denetiminden geçer:

1. **`governance`:** Conventional Commits, `git commit -s` DCO imzası, `Citizen-ID`, `task-hub` görev bağlantısı ve lisans onay kutularını zorunlu kılar.
2. **`auto-ci` ve `domain-pr-gates`:** `npm test` (`8/8`), katı `LF` satır sonu ve JSON/YAML şema kontrollerini çalıştırır.
3. **`security-gate`:** Satır içi tarayıcı atlama açıklamaları ve `secrets: inherit` olmaksızın Gitleaks, Semgrep SAST, Trivy ve 40 karakterlik SHA sabitlemesi uygular.
4. **`ai-spec-gate`:** PR değişikliklerini bağlı `task-hub` şartnamesine karşı sıralı olarak (`needs: [governance, security-gate]`) doğrular.

### Aktif Adli Denetim Bulguları (`AUDIT-v2026.12.19-R3`)

| Bulgu ID | Önem | Konum | Adli Tespit | İyileştirme Görevi (`Task-UID`) |
| :--- | :---: | :--- | :--- | :--- |
| **`SEC-BR-01`** | **KRİTİK** | `worker.js:193-195,1472-1519` | Kimlik doğrulamasız `GET /?test=1&chat_id=<id>&bot=<1\|2\|3>` anonim çağrıcıların 3 botla mesaj göndermesine, AI kotası tüketmesine ve `sample_kv_lookup` okumasına izin verir. | `MR-BR-01-LOCK-TEST-ENDPOINT` (**P0**) |
| **`SEC-BR-02`** | **YÜKSEK** | `worker.js:223-228` | Açık başarısız (fail-open) HMAC kontrolü, `GITHUB_WEBHOOK_SECRET` boşsa `500`/`401` döndürmek yerine imza doğrulamasını atlar. | `MR-BR-02-FAIL-CLOSED-HMAC` (**P0**) |
| **`SEC-BR-03`** | **YÜKSEK** | `worker.js:82-89,1433-1436` | Sabit zamanlı olmayan `Array.includes()` / `!==` karşılaştırmaları ve `GITHUB_WEBHOOK_SECRET` anahtarının denetim okumalarında yeniden kullanımı. | `MR-BR-02-FAIL-CLOSED-HMAC` (**P0**) |
| **`SEC-BR-04`** | **YÜKSEK** | `kv-seed.json` | Eski `repo:security-gate` kaydını tutarken `repo:audit-engine` (`REPO-040`) kaydını dışlayarak 40 depo KV denkliğinden sapar. | `MR-BR-03-KV-40REPO-PARITY` (**P1**) |
| **`SEC-BR-05`** | **ORTA** | `worker.js:161-251` | `request.text()` / `JSON.parse()` öncesinde gelen hız sınırı veya gövde boyutu üst limiti yoktur. | `MR-BR-04-MODULARIZE-WORKER` (**P1**) |

Yol haritasındaki teknik borç öğeleri ayrıca monolitik `worker.js` modülerleştirmesini (`PERF-BR-01` -> `MR-BR-04-MODULARIZE-WORKER`), tek anahtarlı `bale_recent_receipts` güncellemelerinin parçalanmasını (`PERF-BR-02` -> `MR-BR-05-RECEIPT-SHARDING`) ve `wrangler` sürümünün sabitlenmesini (`DEBT-BR-01`) kapsar.

---

## 8. `task-hub` Issue-First İş Akışı, XP Atfı ve Yönetişim Kasaları

**Metarang Açık Kaynak Metaverse**, **Zaman Tüneli Tekli Oturum Açma (SSO)** kimliğini (`Citizen-ID`) doğrudan **XP Katkı Defteri ve Uluslararası Özgeçmiş** sistemine bağlar:

1. **Issue-First Başlangıç:** `main` dalına doğrudan commit atmayın. Bir `Task-UID` ve yansıtılmış alt görev almak için [`WORLD-OF-METARANG/task-hub`](https://github.com/WORLD-OF-METARANG/task-hub) üzerinden görev açın veya üstlenin.
2. **Birleştirme Öncesi Etki Alanı Kontrolü:** `BaleRouterRPC`, `wrangler.toml` veya `kv-seed.json` dosyalarını değiştirmeden önce `code-graph/snapshots/repos/github-bale-router.symbols.json` dosyasını inceleyin ve `dev_get_repo_topology_impact` (`ai-mcp-server`) ya da `get_repo_evidence_pack("github-bale-router")` (`audit-engine`) çağrısını yürütün.
3. **İmzalı Teslimat:** Değişiklikleri `docs/tasks/<TASK-UID>/README.md` içinde belgeleyin, `npm test` çalıştırın, `git commit -s` ile imzalayın ve PR açıklamasına `Task-UID`, `Citizen-ID`, `Parent Hub Issue`, `Closes WORLD-OF-METARANG/github-bale-router#<issue>` ile DCO/Lisans onay kutularını ekleyin.
4. **XP Atfı:** **ci-actions@v2 Dörtlü Zorunlu Kalite Kapısı** aşamalarının tamamını geçip birleştirildiğinde katkınız **Zaman Tüneli Tekli Oturum Açma (SSO)** profilinize bağlı **XP Katkı Defteri ve Uluslararası Özgeçmiş** kaydına işlenir.

### Depolar Arası Yönetişim Kasası Referansları

| Kasa / Eş Depo | Yetkili Yapı | Ekosistem Rolü |
| :--- | :--- | :--- |
| [`audit-engine`](https://github.com/WORLD-OF-METARANG/audit-engine) | `catalog/devops-cybersecurity/github-bale-router/FORENSIC_DOSSIER.md` | 408 sinyalli adli denetim, Plane B yoklamaları ve canlı SVG rozetleri. |
| [`code-graph`](https://github.com/WORLD-OF-METARANG/code-graph) | `snapshots/repos/github-bale-router.symbols.json` | 35 sembollü AST anlık görüntüsü ve etki alanı grafiği. |
| [`repo-topology`](https://github.com/WORLD-OF-METARANG/repo-topology) | `topology/repos.json` ve `agents-guides/github-bale-router.GEMINI.md` | `kv-seed.json` içine yansıtılan aktif (41 depoluk) resmi topoloji kaydı. |
| [`task-hub`](https://github.com/WORLD-OF-METARANG/task-hub) | Ana Görevler ve `BaleRouterRPC` Dağıtım Worker'ı | `Task-UID` yönetişimi ve XP atfı için tek giriş noktası. |
| [`ci-actions`](https://github.com/WORLD-OF-METARANG/ci-actions) | `@v2` Yeniden Kullanılabilir İş Akışları ve `configs/gate-status.json` | Dörtlü zorunlu kapı motoru ve Kill-Switch olay kaynağı. |
| [`metarang-media`](https://github.com/WORLD-OF-METARANG/metarang-media) | Tartışmalar ve 22 Sütunlu `Discussions_Queue` | Çevrilmiş 22 sütunlu Medya Özetlerinin üst kaynağı. |
| [`i18n-engine`](https://github.com/WORLD-OF-METARANG/i18n-engine) ve [`shared-contracts`](https://github.com/WORLD-OF-METARANG/shared-contracts) | 7 Dil Denkliği ve Kanonik Sözleşmeler | 7 dil standardı (`en, fa, ar, ru, zh, tr, ja`) ve paylaşımlı şemalar. |

**GNU Affero General Public License v3.0 (`AGPL-3.0-only`)** altında lisanslanmıştır.

---

<!-- METARANG-GOV-GRAPH:START -->
## Canlı Yönetişim, Çapraz Depo Topolojisi ve Master Sheet Grafiği

![GOV-STAGE-11](https://img.shields.io/badge/Governance-PR_%E2%86%92_main_(ci--actions%40v2)-10b981)

- **Resmî Rol ve Mimari Katman:** `github-bale-router` · `edge` / `notification-routing` (`ci_profile: cloudflare-worker`) — Zero-KV Cloudflare Worker GitHub-to-Bale bilingual router & 3-bot failover | مسیریاب دوزبانه گیت‌هاب به بله با صفر نوشتن KV و افزونگی سه‌رباتی متارنگ
- **GOV-STAGE-11 Teslimat Hattı:** Standart yönetişim kapılı `PR -> main` (`dokploy_stage_enabled: false`)
- **Yönetişim Kontrol Düzlemi Depoları:** [`.github`](https://github.com/WORLD-OF-METARANG/.github) · [`task-hub`](https://github.com/WORLD-OF-METARANG/task-hub) · [`ci-actions`](https://github.com/WORLD-OF-METARANG/ci-actions) · [`executive-specs`](https://github.com/WORLD-OF-METARANG/executive-specs) · [`repo-topology`](https://github.com/WORLD-OF-METARANG/repo-topology) · [`code-graph`](https://github.com/WORLD-OF-METARANG/code-graph) · [`audit-engine`](https://github.com/WORLD-OF-METARANG/audit-engine) · [`ai-mcp-server`](https://github.com/WORLD-OF-METARANG/ai-mcp-server) · [`github-bale-router`](https://github.com/WORLD-OF-METARANG/github-bale-router) · [`core-algorithms`](https://github.com/WORLD-OF-METARANG/core-algorithms) · [Yaşayan Anayasa `v2.3.0`](https://github.com/WORLD-OF-METARANG/executive-specs/blob/main/constitution/governance-constitution.json)
- **Üst Akış Sağlayıcılar:** [`ci-actions`](https://github.com/WORLD-OF-METARANG/ci-actions)
- **Alt Akış Tüketiciler (`LOCKSTEP` Eşleri):** [`code-graph`](https://github.com/WORLD-OF-METARANG/code-graph)
- **Kataloglanmış Çekirdek Algoritmalar (`GOV-ALGO-10`):** [`ALG-SEC-05`](https://github.com/WORLD-OF-METARANG/github-bale-router/blob/main/worker.js#L208-L228) (shouldSuppressDuplicateBaleMessage) · [Merkezî Kayıt Defteri](https://github.com/WORLD-OF-METARANG/core-algorithms/blob/main/catalog/algorithms-registry.json)
- **Canlı 10 Sekmeli Master Google Sheet (Herkese Açık Yorumcu Bağlantıları):** [1. `Discussions_Queue`](https://docs.google.com/spreadsheets/d/1kl5UEoJtUgxh6dbB0bJGO4TcqtfdxfSO4j-r-L9JrFk/edit?usp=sharing&gid=1003#gid=1003) · [2. `Repo_Registry`](https://docs.google.com/spreadsheets/d/1kl5UEoJtUgxh6dbB0bJGO4TcqtfdxfSO4j-r-L9JrFk/edit?usp=sharing&gid=0#gid=0) · [3. `Issues_Queue`](https://docs.google.com/spreadsheets/d/1kl5UEoJtUgxh6dbB0bJGO4TcqtfdxfSO4j-r-L9JrFk/edit?usp=sharing&gid=1002#gid=1002) · [4. `Dashboard_Summary`](https://docs.google.com/spreadsheets/d/1kl5UEoJtUgxh6dbB0bJGO4TcqtfdxfSO4j-r-L9JrFk/edit?usp=sharing&gid=1001#gid=1001) · [5. `Repo_Readmes_Master`](https://docs.google.com/spreadsheets/d/1kl5UEoJtUgxh6dbB0bJGO4TcqtfdxfSO4j-r-L9JrFk/edit?usp=sharing&gid=656180027#gid=656180027) · [6. `Org_Audit_Snapshots`](https://docs.google.com/spreadsheets/d/1kl5UEoJtUgxh6dbB0bJGO4TcqtfdxfSO4j-r-L9JrFk/edit?usp=sharing&gid=1005#gid=1005) · [7. `Contributors_Master`](https://docs.google.com/spreadsheets/d/1kl5UEoJtUgxh6dbB0bJGO4TcqtfdxfSO4j-r-L9JrFk/edit?usp=sharing&gid=483767247#gid=483767247) · [8. `Forensic_Bugs_Tracker`](https://docs.google.com/spreadsheets/d/1kl5UEoJtUgxh6dbB0bJGO4TcqtfdxfSO4j-r-L9JrFk/edit?usp=sharing&gid=491700838#gid=491700838) · [9. `Historical_Tasks_Catalog`](https://docs.google.com/spreadsheets/d/1kl5UEoJtUgxh6dbB0bJGO4TcqtfdxfSO4j-r-L9JrFk/edit?usp=sharing&gid=25717900#gid=25717900) · [10. `Core_Algorithms_Registry`](https://docs.google.com/spreadsheets/d/1kl5UEoJtUgxh6dbB0bJGO4TcqtfdxfSO4j-r-L9JrFk/edit?usp=sharing&gid=1804485187#gid=1804485187)
<!-- METARANG-GOV-GRAPH:END -->
