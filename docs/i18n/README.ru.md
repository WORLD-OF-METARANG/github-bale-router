<!-- METARANG-7LANG-HEADER-START -->
<!-- METARANG-DOC-REV: 2026-12-20T20:34:06Z | 8e96beff9210 -->
<div dir="ltr" lang="ru-RU" itemscope itemtype="https://schema.org/SoftwareSourceCode">
  <meta itemprop="name" content="WORLD-OF-METARANG / github-bale-router" />
  <meta itemprop="codeRepository" content="https://github.com/WORLD-OF-METARANG/github-bale-router" />
  <meta itemprop="programmingLanguage" content="JavaScript (Cloudflare Workers ESM), Shell, Node.js Test Runner" />
  <meta itemprop="version" content="AUDIT-v2026.12.19-R3" />
  <meta itemprop="inLanguage" content="ru-RU" />
</div>

![Audit Version](https://raw.githubusercontent.com/WORLD-OF-METARANG/audit-engine/main/badges/org-audit-version.svg) ![Org Repo Readiness](https://raw.githubusercontent.com/WORLD-OF-METARANG/audit-engine/main/badges/org-stability.svg) ![8 Operational Flows](https://raw.githubusercontent.com/WORLD-OF-METARANG/audit-engine/main/badges/org-operational-flows.svg)

**Официальные языки (7/7):** [English](../../README.md) · [فارسی](README.fa.md) · [العربية](README.ar.md) · [Русский](README.ru.md) · [简体中文](README.zh.md) · [Türkçe](README.tr.md) · [日本語](README.ja.md)

> **Архитектурная роль (`devops-cybersecurity` · `REPO-010`):** Единый периферийный Worker Cloudflare (`metarang-github-bale-router`, операционный псевдоним `REPO-039`, `v2.2.0`), маршрутизирующий проверенные по HMAC вебхуки GitHub и внутренние вызовы `BaleRouterRPC` в экосистеме **Метавселенная Метаранг** в группы Bale (`tapi.bale.ai`) с отказоустойчивым пулом из 3 ботов, двухуровневой семантической дедупликацией, двухэтапным переводом с защитой глоссария, 22-колоночными медиа-брифами и KV-квитанциями после HTTP 200.
<!-- METARANG-7LANG-HEADER-END -->

# `WORLD-OF-METARANG / github-bale-router` (`REPO-010`)

`github-bale-router` — это stateless-плоскость уведомлений **периферийной нервной системы (Edge Nervous System)** экосистемы **Метавселенная Метаранг** (`compatibility_date = "2026-12-01"`, подтверждение вебхука быстрее `100ms` через `ctx.waitUntil`). Воркер принимает вебхуки организации `WORLD-OF-METARANG` и RPC-вызовы Cloudflare Service Binding от `task-hub`, `ci-actions`, `audit-engine` и `metarang-media`, отправляя нормализованные текстовые карточки в рабочие группы команд, центральные каналы и группу аудита инфраструктуры (`6129972728`).

---

## 1. Архитектурная роль и 4D-таксономия управления

- **Отказоустойчивый пул из 3 ботов в простом тексте (`BALE_BOT_TOKEN_1..3`):** Распределяет запросы к `https://tapi.bale.ai/bot` с контролем всплесков (`BURST_WINDOW_MS = 1500`), периодами охлаждения в KV, полным отказом от `parse_mode: "Markdown"` (исключая HTTP 400) и безопасной обрезкой до `SAFE_TRUNCATE_LEN = 3950` (`MAX_BALE_LEN = 4096`).
- **Двухуровневая семантическая дедупликация (`180s`):** Объединяет in-memory `Map` изолята (`PROD_ISOLATE_SEMANTIC_LOCKS`) и распределённые ключи KV (`sem_msg:<chatId>:<hash>`, `expirationTtl: 180`) через `computeSemanticBaleHash()`, предотвращая дубли одновременных событий `release` и `workflow_run`.
- **Двухэтапный перевод с маскированием глоссария:** Защищает доменные термины (`DEFAULT_GLOSSARY` и переопределения в KV) и переводит заголовки через Gemini (`GEMINI_API_KEY`) с автоматическим переключением на Workers AI (`@cf/meta/m2m100-1.2b`).
- **KV-квитанции после HTTP 200 и 22-колоночные медиа-брифы:** Сохраняет 7-дневные (`604800s`) доказательства доставки после HTTP 200 от Bale (`GET /audit/bale-receipts`), подавляет шум архивного бота `metarang-media`, формирует 22-колоночные карточки `Discussions_Queue` (YouTube колонка T, Metaverse University колонка U) и отслеживает `ci-actions/configs/gate-status.json` для баннеров Kill-Switch.

| Измерение управления | Подтверждённое значение (Ground-Truth) | Источник доказательств |
| :--- | :--- | :--- |
| **ID репозитория и псевдоним** | `REPO-010` (операционный псевдоним `REPO-039`) · `WORLD-OF-METARANG/github-bale-router` | `audit-engine/catalog/index-40-repos.json` |
| **Версия и среда выполнения** | `v2.2.0` (`metarang-github-bale-router`, ESM `type: "module"`) | `package.json`, `wrangler.toml` |
| **Изм. 1 — Научная ветвь** | `devops-cybersecurity` (домен DNA: `notification-routing`) | `index-40-repos.json`, `metarang.dna.json` |
| **Изм. 2 — Плоскость исполнения** | `Edge-Worker` (`cloudflare-workers-kv-ai`) | `wrangler.toml`, `metarang.dna.json` |
| **Изм. 3 — Уровень критичности** | `Tier-1-Mission-Critical` (`tier-1-core-runtime`) | `audit-engine`, `AGENTS.md` |
| **Изм. 4 — Версия аудита и готовность** | `AUDIT-v2026.12.19-R3` · индекс готовности **`90%`** | базовый профиль `audit-engine` |
| **Базовый SHA коммита** | `2cd784babb29c0be93b1f4ed50aaa70128201673` (`origin/main`) | `git rev-parse origin/main` |
| **Лицензия и владелец** | `AGPL-3.0-only` · `@hosseinqadiri` | `LICENSE`, `.github/CODEOWNERS` |
| **Размер кодовой базы** | **21** файл · `worker.js` **1,702** LOC · **1,827** LOC исходников · **2,218** всего LOC | AST-скан и дерево Git |
| **Символы и тесты** | **35** символов AST/workflow · **2** тест-файла (`391` LOC, **8** тестов `node:test`) | `code-graph`, `npm test` |
| **Группа аудита инфраструктуры** | `6129972728` (`INFRA_AUDIT_GROUP_ID`) | `worker.js:64,124` |
| **Партнёры атомарной блокировки** | `task-hub`, `ci-actions`, `audit-engine`, `metarang-media` | граф влияния `code-graph` |

---

## 2. Межрепозиторная архитектура и потоки выполнения

Любые несовместимые изменения в `wrangler.toml`, `BaleRouterRPC` или `kv-seed.json` напрямую затрагивают партнёров атомарной блокировки (`task-hub`, `ci-actions`, `audit-engine`, `metarang-media`) и требуют проверки радиуса поражения в `code-graph`.

### 2.1 Блок-схема межрепозиторной топологии и радиуса поражения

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

### 2.2 Диаграмма последовательности операционного выполнения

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

## 3. Анатомия кодовой базы, экспортируемые символы, HTTP-маршруты и `BaleRouterRPC`

### 3.1 Структура файлов репозитория

| Файл | LOC | Назначение |
| :--- | :---: | :--- |
| `worker.js` | `1,702` | Монолитный ESM Worker: `fetch()`, HMAC-SHA256, 2-уровневая дедупликация, пул 3 ботов, 2-этапный переводчик, 22-колоночные медиа-брифы, Kill-Switch, KV-квитанции и `BaleRouterRPC`. |
| `kv-seed.json` | `270` | `41` запись KV (`39` активных репо + псевдоним `repo:security-gate` -> `security-http3-api` + глоссарий), синхронизируемая через `/admin/sync-repos`. |
| `wrangler.toml` | `15` | Конфигурация `metarang-github-bale-router`, `compatibility_date = "2026-12-01"`, KV `REPO_REGISTRY_KV` (`70b0f6ddd3694c09995fbe0a9b5aec7b`), привязка `AI` и резервные чаты (`4812582801`). |
| `deploy.sh` | `65` | 5-шаговый установщик: вход в Wrangler, создание KV, ввод 6 секретов, `wrangler deploy` и синхронизация KV через `curl`. |
| `tests/router.test.mjs` | `367` | `8` тестов `node:test`: покрытие 39 репо в KV, псевдонимы, RPC fan-out, медиа-брифы, post-200 квитанции и дедупликация в пределах одной миллисекунды. |
| `tests/cf-loader.mjs` | `24` | Хук `node:module` (`registerHooks`), подменяющий `cloudflare:workers` (`WorkerEntrypoint`) для нативных тестов в Node.js 22. |
| `.github/workflows/metarang-core.yml` | `60` | Вызывает шлюзы `ci-actions@v2` (`governance`, `auto-ci`, `domain-pr-gates`, `security-gate`, `ai-spec-gate`, `semantic-release`, `issue-guard`). |

### 3.2 Полная таблица экспортируемых символов, HTTP-эндпоинтов и методов `BaleRouterRPC`

| Символ / Маршрут | Тип | Сигнатура / Параметры | Ответственность |
| :--- | :--- | :--- | :--- |
| `default.fetch` | Экспорт по умолчанию | `fetch(request, env, ctx)` | Маршрутизирует `/audit/bale-receipts`, `/?test=1`, `/admin/sync-repos` и вебхуки `POST /` (только `WORLD-OF-METARANG`). |
| `BaleRouterRPC.notifyInfraAudit` | Метод RPC | `notifyInfraAudit(text, meta)` | Отправляет отчёты аудита напрямую в группу `6129972728` через пул из 3 ботов. |
| `BaleRouterRPC.getAuditReceipts` | Метод RPC | `getAuditReceipts()` | Возвращает `bale_recent_receipts` и `bale_failed_deliveries` из KV. |
| `BaleRouterRPC.notifyRepo` | Метод RPC | `notifyRepo(repoName, text, meta)` | Определяет чат команды через `resolveRepoConfig()` и отправляет уведомление. |
| `BaleRouterRPC.notifySubIssueFanout` | Метод RPC | `notifySubIssueFanout(payload)` | Публикует сводку в `TASKS_AND_FEATURES` (`4894352955`) и дедуплицированные карточки по группам. |
| `resolveRepoConfig` | Именованный экспорт | `resolveRepoConfig(repoName, env)` | Читает `repo:<name>` из KV, раскрывает `alias_of`, фиксирует `audit-engine` -> `6129972728`. |
| `translateTitle` | Именованный экспорт | `translateTitle(title, env)` | Маскирует глоссарий, переводит через Gemini или Workers AI `@cf/meta/m2m100-1.2b`, нормализует персидский текст. |
| `cleanSnippet` | Именованный экспорт | `cleanSnippet(str, maxLen = 500)` | Удаляет HTML-комментарии/Markdown и безопасно усекает текст для карточек Bale. |
| `verifyGitHubSignature` | Именованный экспорт | `verifyGitHubSignature(payload, sig, secret)` | Проверка `HMAC-SHA256` через Web Crypto с постоянным по времени XOR-сравнением. |
| `CENTRAL_CHANNELS` | Именованный экспорт | `{ INFRA_AUDIT, TASKS_AND_FEATURES, RELEASES, SECURITY_AND_GATE, MAIN_PRS }` | ID каналов: `6129972728`, `4894352955`, `6418993466`, `5598386950`, `6245759076`. |
| `POST /` | HTTP-эндпоинт | `X-GitHub-Event`, `X-Hub-Signature-256` | Отвечает за `<100ms` (`ping` -> `PONG`) и асинхронно запускает `processGitHubEvent()`. |
| `GET /audit/bale-receipts` | HTTP-эндпоинт | `?disc=<num>` · `X-Audit-Key` / `Bearer` | Возвращает подтверждённые post-200 квитанции KV и статус готовности ботов. |
| `POST /admin/sync-repos` | HTTP-эндпоинт | `Authorization: Bearer <ADMIN_API_SECRET>` | Пакетно записывает `kv-seed.json` (`repo:*`, `config:*`) в `REPO_REGISTRY_KV`. |
| `GET /?test=1` | HTTP-эндпоинт | `?chat_id=<id>&bot=<1\|2\|3>&repo=<slug>` | Диагностическая проверка состояния и тестовой отправки (зафиксировано в `SEC-BR-01`). |

Внутренние символы в `code-graph` (всего `35`) также включают `computeSemanticBaleHash`, `getSynchronousLockMap`, `shouldSuppressDuplicateBaleMessage`, `recordVerifiedBaleReceipt`, `isAuthorizedAuditRequest`, `processGitHubEvent`, `sendWithThreeBotPool`, `getGlossary`, `handleKillSwitchBanner`, `detectAffectedModules`, `handleAdminSync`, `handleTestRequest` и `formatJalaliDateTime`.

---

## 4. Матрица верификации контрактов и примеры интеграции

### 4.1 Матрица верификации контракта

| Свойство контракта | Подтверждённое значение | Примечания по расхождениям (Drift) |
| :--- | :--- | :--- |
| `kv_seed_total_entries` | `41` | `40` ключей `repo:*` + `1` запись конфигурации глоссария |
| `kv_seed_repo_keys` | `40` | `39` активных репо + `1` устаревший псевдоним (`repo:security-gate`) |
| `kv_seed_has_audit_engine` | `false` | **Расхождение (`SEC-BR-04`):** опирается на жёсткий fallback (`worker.js:1401-1403`) |
| `kv_seed_has_legacy_security_gate` | `true` | Указывает через `alias_of` на `security-http3-api` (`5598386950`) |
| `rpc_methods_exported` | `4` | `notifyInfraAudit`, `getAuditReceipts`, `notifyRepo`, `notifySubIssueFanout` |
| `named_exports` | `6` | `BaleRouterRPC`, `resolveRepoConfig`, `translateTitle`, `cleanSnippet`, `verifyGitHubSignature`, `CENTRAL_CHANNELS` |
| `http_endpoints` | `4` | `POST /`, `GET /audit/bale-receipts`, `POST /admin/sync-repos`, `GET /?test=1` |

### 4.2 Практические фрагменты интеграции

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
# Запрос подтверждённых квитанций доставки Bale после HTTP 200
curl -fsS "https://metarang-github-bale-router.<account>.workers.dev/audit/bale-receipts?disc=42" \
  -H "X-Audit-Key: ${AUDIT_API_KEY}" | jq '{ok, infra_audit_group_id, bots_configured}'

# Синхронизация kv-seed.json (41 запись) в REPO_REGISTRY_KV
curl -fsS -X POST "https://metarang-github-bale-router.<account>.workers.dev/admin/sync-repos" \
  -H "Authorization: Bearer ${ADMIN_API_SECRET}" \
  -H "Content-Type: application/json" \
  --data-binary @kv-seed.json
```

---

## 5. Команды установки, развёртывания, синхронизации KV и тестирования

Требуется **Node.js 22+** и **Wrangler CLI**. Для запуска тестов внешние зависимости `node_modules` не требуются.

```bash
# 1. Запуск обязательного набора из 8 тестов (без npm install)
npm test
# Runs: node --import ./tests/cf-loader.mjs --test tests/router.test.mjs

# 2. Локальный предпросмотр Cloudflare Workers
npx wrangler dev

# 3. Интерактивный 5-шаговый установщик (авторизация -> KV -> 6 секретов -> деплой -> KV sync)
./deploy.sh

# 4. Ручная установка секретов и развёртывание Worker
for s in BALE_BOT_TOKEN_1 BALE_BOT_TOKEN_2 BALE_BOT_TOKEN_3 GITHUB_WEBHOOK_SECRET GEMINI_API_KEY ADMIN_API_SECRET AUDIT_API_KEY; do
  npx wrangler secret put "$s"
done
npx wrangler deploy
```

---

## 6. Матрица переменных окружения, привязок (Bindings) и секретов

Никогда не храните секреты в коде; все учётные данные задаются исключительно через `npx wrangler secret put`.

| Переменная / Привязка | Тип | Обязательно | По умолчанию / Источник | Назначение |
| :--- | :--- | :---: | :--- | :--- |
| `REPO_REGISTRY_KV` | KV Binding | Да | `wrangler.toml` (`70b0f6ddd3694c09995fbe0a9b5aec7b`) | Карта репо (`repo:*`), глоссарий, 180-с блокировки, cooldown и 7-дневные квитанции. |
| `AI` | Workers AI | Да | `wrangler.toml` (`[ai]`) | Резервный перевод `@cf/meta/m2m100-1.2b` при недоступности Gemini. |
| `FALLBACK_DEV_CHAT_ID` | Переменная | Да | `"4812582801"` | Резервная группа Bale при отсутствии записи KV для репозитория. |
| `DEAD_LETTER_CHAT_ID` | Переменная | Да | `"4812582801"` | Группа для dead-letter оповещений при отказе всех 3 ботов. |
| `BALE_BOT_TOKEN_1` | Секрет | Да | `wrangler secret put` | Основной токен бота (`<BALE_BOT_TOKEN_1>`) в пуле из 3 ботов. |
| `BALE_BOT_TOKEN_2` | Секрет | Да | `wrangler secret put` | Вторичный резервный токен бота (`<BALE_BOT_TOKEN_2>`). |
| `BALE_BOT_TOKEN_3` | Секрет | Да | `wrangler secret put` | Третичный резервный токен бота (`<BALE_BOT_TOKEN_3>`). |
| `GITHUB_WEBHOOK_SECRET` | Секрет | Да | `wrangler secret put` | Секрет HMAC-SHA256 для проверки `X-Hub-Signature-256` на `POST /`. |
| `GEMINI_API_KEY` | Секрет | Опционально | `wrangler secret put` | Основной переводчик EN->FA; при отсутствии используется `AI`. |
| `ADMIN_API_SECRET` | Секрет | Да | `wrangler secret put` | Bearer-токен для авторизации `POST /admin/sync-repos`. |
| `AUDIT_API_KEY` | Секрет | Рекомендуется | `wrangler secret put` | Выделенный ключ `X-Audit-Key` / `Bearer` для `GET /audit/bale-receipts`. |
| `WORKER_API_KEY` | Секрет | Опционально | `wrangler secret put` | Альтернативный межсервисный ключ в `isAuthorizedAuditRequest()`. |

---

## 7. Четыре обязательных шлюза `ci-actions@v2` и результаты форензик-аудита

Каждый PR проверяется через `.github/workflows/metarang-core.yml` и **Четыре обязательных шлюза ci-actions@v2**:

1. **`governance`:** Проверяет Conventional Commits, DCO (`git commit -s`), `Citizen-ID`, ссылку на задачу `task-hub` и флажки лицензии.
2. **`auto-ci` и `domain-pr-gates`:** Выполняет `npm test` (`8/8`), проверку окончаний строк `LF` и валидацию схем JSON/YAML.
3. **`security-gate`:** Запускает Gitleaks, Semgrep SAST, Trivy и проверку 40-символьных SHA без встроенных исключений обхода сканеров и без `secrets: inherit`.
4. **`ai-spec-gate`:** Запускается последовательно (`needs: [governance, security-gate]`) для сверки PR со спецификацией `task-hub`.

### Активные находки форензик-аудита (`AUDIT-v2026.12.19-R3`)

| ID находки | Критичность | Местоположение | Выявленная проблема | Задача устранения (`Task-UID`) |
| :--- | :---: | :--- | :--- | :--- |
| **`SEC-BR-01`** | **КРИТИЧ.** | `worker.js:193-195,1472-1519` | Неаутентифицированный `GET /?test=1&chat_id=<id>&bot=<1\|2\|3>` позволяет анонимно отправлять сообщения Bale, расходовать квоту AI и читать `sample_kv_lookup`. | `MR-BR-01-LOCK-TEST-ENDPOINT` (**P0**) |
| **`SEC-BR-02`** | **ВЫСОКАЯ** | `worker.js:223-228` | Fail-open проверка HMAC полностью пропускает проверку подписи при пустом `GITHUB_WEBHOOK_SECRET` вместо отказа (`500`/`401`). | `MR-BR-02-FAIL-CLOSED-HMAC` (**P0**) |
| **`SEC-BR-03`** | **ВЫСОКАЯ** | `worker.js:82-89,1433-1436` | Неконстантные по времени сравнения (`Array.includes()` / `!==`) и повторное использование `GITHUB_WEBHOOK_SECRET` для чтения аудита. | `MR-BR-02-FAIL-CLOSED-HMAC` (**P0**) |
| **`SEC-BR-04`** | **ВЫСОКАЯ** | `kv-seed.json` | Отсутствует `repo:audit-engine` (`REPO-040`) при сохранении устаревшего `repo:security-gate`, нарушая паритет 40 репо в KV. | `MR-BR-03-KV-40REPO-PARITY` (**P1**) |
| **`SEC-BR-05`** | **СРЕДНЯЯ** | `worker.js:161-251` | Отсутствует ограничение частоты и размера тела запроса перед `request.text()` / `JSON.parse()`. | `MR-BR-04-MODULARIZE-WORKER` (**P1**) |

Дорожная карта также охватывает модуляризацию монолитного `worker.js` (`PERF-BR-01` -> `MR-BR-04-MODULARIZE-WORKER`), шардирование ключа `bale_recent_receipts` (`PERF-BR-02` -> `MR-BR-05-RECEIPT-SHARDING`) и фиксацию версии `wrangler` (`DEBT-BR-01`).

---

## 8. Процесс Issue-First в `task-hub`, начисление XP и хранилища управления

**Метавселенная Метаранг** связывает идентификатор **Единый вход «Туннель времени» (SSO)** (`Citizen-ID`) с системой **Реестр опыта XP и международного резюме**:

1. **Приём через Issue-First:** Прямые коммиты в `main` запрещены. Зарегистрируйте или возьмите задачу в [`WORLD-OF-METARANG/task-hub`](https://github.com/WORLD-OF-METARANG/task-hub) для получения `Task-UID` и зеркальной подзадачи.
2. **Проверка радиуса поражения до слияния:** Изучите `code-graph/snapshots/repos/github-bale-router.symbols.json` и вызовите `dev_get_repo_topology_impact` (`ai-mcp-server`) или `get_repo_evidence_pack("github-bale-router")` (`audit-engine`) перед изменением `BaleRouterRPC`, `wrangler.toml` или `kv-seed.json`.
3. **Подписанная поставка:** Оформите документацию в `docs/tasks/<TASK-UID>/README.md`, пройдите `npm test`, подпишите коммит `git commit -s` и укажите `Task-UID`, `Citizen-ID`, `Parent Hub Issue`, `Closes WORLD-OF-METARANG/github-bale-router#<issue>` и чекбоксы DCO/лицензии в описании PR.
4. **Начисление XP:** После прохождения всех шлюзов **Четыре обязательных шлюза ci-actions@v2** и слияния вклад фиксируется в **Реестр опыта XP и международного резюме** вашего профиля **Единый вход «Туннель времени» (SSO)**.

### Перекрёстные ссылки хранилищ управления

| Хранилище / Партнёр | Артефакт | Роль в экосистеме |
| :--- | :--- | :--- |
| [`audit-engine`](https://github.com/WORLD-OF-METARANG/audit-engine) | `catalog/devops-cybersecurity/github-bale-router/FORENSIC_DOSSIER.md` | Аудит по 408 сигналам, проверки Plane B и живые SVG-бейджи. |
| [`code-graph`](https://github.com/WORLD-OF-METARANG/code-graph) | `snapshots/repos/github-bale-router.symbols.json` | AST-снимок 35 символов и граф радиуса поражения. |
| [`repo-topology`](https://github.com/WORLD-OF-METARANG/repo-topology) | `topology/repos.json` и `agents-guides/github-bale-router.GEMINI.md` | Эталонный реестр 40 репо, отражаемый в `kv-seed.json`. |
| [`task-hub`](https://github.com/WORLD-OF-METARANG/task-hub) | Главные задачи и Worker `BaleRouterRPC` | Единая точка входа управления `Task-UID` и учёта XP. |
| [`ci-actions`](https://github.com/WORLD-OF-METARANG/ci-actions) | Переиспользуемые workflow `@v2` и `configs/gate-status.json` | Движок 4 шлюзов и источник событий Kill-Switch. |
| [`metarang-media`](https://github.com/WORLD-OF-METARANG/metarang-media) | Обсуждения и 22-колоночная `Discussions_Queue` | Источник переводимых 22-колоночных медиа-брифов. |
| [`i18n-engine`](https://github.com/WORLD-OF-METARANG/i18n-engine) и [`shared-contracts`](https://github.com/WORLD-OF-METARANG/shared-contracts) | Паритет 7 языков и канонические контракты | Стандарт 7 языков (`en, fa, ar, ru, zh, tr, ja`) и общие схемы. |

Лицензия: **GNU Affero General Public License v3.0 (`AGPL-3.0-only`)**.

---

<!-- METARANG-GOV-GRAPH:START -->
## Живой граф управления, межрепозиторной топологии и Master Sheet

![GOV-STAGE-11](https://img.shields.io/badge/Governance-PR_%E2%86%92_main_(ci--actions%40v2)-10b981)

- **Каноническая роль и слой:** `github-bale-router` · `edge` / `notification-routing` (`ci_profile: cloudflare-worker`) — Zero-KV Cloudflare Worker GitHub-to-Bale bilingual router & 3-bot failover | مسیریاب دوزبانه گیت‌هاب به بله با صفر نوشتن KV و افزونگی سه‌رباتی متارنگ
- **Маршрут доставки GOV-STAGE-11:** Стандартный защищённый `PR -> main` (`dokploy_stage_enabled: false`)
- **Репозитории плоскости управления:** [`.github`](https://github.com/WORLD-OF-METARANG/.github) · [`task-hub`](https://github.com/WORLD-OF-METARANG/task-hub) · [`ci-actions`](https://github.com/WORLD-OF-METARANG/ci-actions) · [`executive-specs`](https://github.com/WORLD-OF-METARANG/executive-specs) · [`repo-topology`](https://github.com/WORLD-OF-METARANG/repo-topology) · [`code-graph`](https://github.com/WORLD-OF-METARANG/code-graph) · [`audit-engine`](https://github.com/WORLD-OF-METARANG/audit-engine) · [`ai-mcp-server`](https://github.com/WORLD-OF-METARANG/ai-mcp-server) · [`github-bale-router`](https://github.com/WORLD-OF-METARANG/github-bale-router) · [`core-algorithms`](https://github.com/WORLD-OF-METARANG/core-algorithms) · [Живая Конституция `v2.3.0`](https://github.com/WORLD-OF-METARANG/executive-specs/blob/main/constitution/governance-constitution.json)
- **Поставщики вверх по потоку (Upstream):** [`ci-actions`](https://github.com/WORLD-OF-METARANG/ci-actions)
- **Потребители вниз по потоку (`LOCKSTEP`):** [`code-graph`](https://github.com/WORLD-OF-METARANG/code-graph)
- **Каталогизированные алгоритмы ядра (`GOV-ALGO-10`):** [`ALG-SEC-05`](https://github.com/WORLD-OF-METARANG/github-bale-router/blob/main/worker.js#L208-L228) (shouldSuppressDuplicateBaleMessage) · [Центральный реестр](https://github.com/WORLD-OF-METARANG/core-algorithms/blob/main/catalog/algorithms-registry.json)
- **Единая таблица Master Google Sheet (10 вкладок, публичные ссылки):** [1. `Discussions_Queue`](https://docs.google.com/spreadsheets/d/1kl5UEoJtUgxh6dbB0bJGO4TcqtfdxfSO4j-r-L9JrFk/edit?usp=sharing&gid=1003#gid=1003) · [2. `Repo_Registry`](https://docs.google.com/spreadsheets/d/1kl5UEoJtUgxh6dbB0bJGO4TcqtfdxfSO4j-r-L9JrFk/edit?usp=sharing&gid=0#gid=0) · [3. `Issues_Queue`](https://docs.google.com/spreadsheets/d/1kl5UEoJtUgxh6dbB0bJGO4TcqtfdxfSO4j-r-L9JrFk/edit?usp=sharing&gid=1002#gid=1002) · [4. `Dashboard_Summary`](https://docs.google.com/spreadsheets/d/1kl5UEoJtUgxh6dbB0bJGO4TcqtfdxfSO4j-r-L9JrFk/edit?usp=sharing&gid=1001#gid=1001) · [5. `Repo_Readmes_Master`](https://docs.google.com/spreadsheets/d/1kl5UEoJtUgxh6dbB0bJGO4TcqtfdxfSO4j-r-L9JrFk/edit?usp=sharing&gid=656180027#gid=656180027) · [6. `Org_Audit_Snapshots`](https://docs.google.com/spreadsheets/d/1kl5UEoJtUgxh6dbB0bJGO4TcqtfdxfSO4j-r-L9JrFk/edit?usp=sharing&gid=1005#gid=1005) · [7. `Contributors_Master`](https://docs.google.com/spreadsheets/d/1kl5UEoJtUgxh6dbB0bJGO4TcqtfdxfSO4j-r-L9JrFk/edit?usp=sharing&gid=483767247#gid=483767247) · [8. `Forensic_Bugs_Tracker`](https://docs.google.com/spreadsheets/d/1kl5UEoJtUgxh6dbB0bJGO4TcqtfdxfSO4j-r-L9JrFk/edit?usp=sharing&gid=491700838#gid=491700838) · [9. `Historical_Tasks_Catalog`](https://docs.google.com/spreadsheets/d/1kl5UEoJtUgxh6dbB0bJGO4TcqtfdxfSO4j-r-L9JrFk/edit?usp=sharing&gid=25717900#gid=25717900) · [10. `Core_Algorithms_Registry`](https://docs.google.com/spreadsheets/d/1kl5UEoJtUgxh6dbB0bJGO4TcqtfdxfSO4j-r-L9JrFk/edit?usp=sharing&gid=1804485187#gid=1804485187)
<!-- METARANG-GOV-GRAPH:END -->
