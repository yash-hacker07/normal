# ReturnIQ — R2: Returns Fraud vs. Genuine Grievance Sorter

ReturnIQ (**ReturnIQ** Next.js frontend + **ReturnIQ Core AI** FastAPI backend + **n8n Stage-2 Escalation Agent**) separates abusive return claims from genuine fit, quality, and wrong-item grievances while preserving human review, calibrating abuse risk probabilities, auditing fairness across customer groups, zooming into Indian fulfilment cities for escalated return addresses, and identifying products whose size charts cause the most fit returns.

---

## Core & Essential Capabilities

1. **Cost-Sensitive 4-Class Return Scoring (`auto_approve` / `inspect` / `escalate`):** Trains a strictly causal CatBoost + multilingual English/Hinglish/Hindi TF-IDF + size-chart deviation pipeline that respects the `10:1` false-escalation cost asymmetry while preserving human review.
2. **Explainability, Fairness & Product Intelligence:** Provides live TreeSHAP feature attributions per return, fairness group auditing (`new_vs_established`, `low_value_vs_other`, `non_english_vs_english`), and Top-5 size-chart correction product identification.
3. **Interactive Investigation & Escalated City Map:** Includes Overview metrics, zoomed-in Indian fulfilment city map for **escalated returns only** (`Global Intelligence`), Investigation Studio with adaptive evidence & checksummed dispute dossiers, Counterfactual probes, and AI Copilot.
4. **Stage-2 Autonomous Escalation Resolution (n8n + LLM):** Re-verifies escalated returns through an n8n workflow and tool-calling agent (`accept` if plausible vs. `reject` if confirmed abusive, defaulting safely to `human_review_required`).
5. **Real-Time E-Commerce Website Integrations (Production Extension):** Connects live Shopify, WooCommerce, and Amazon SP-API stores via OAuth 2.0, encrypted credentials, incremental sync, and HMAC-verified webhooks (covered in Section 7).

---

## Repository Layout

```text
.
├── README.md                                  # Complete setup, training, Supabase, Docker & real-time store guide
├── .gitignore                                 # Excludes raw data/, .env, .venv/, node_modules/; keeps trained outputs
├── submission/
│   ├── R2_predictions.csv                     # 16,932 test predictions (decision, confidence, justification)
│   └── R2_size_chart_top5.csv                 # Top 5 products requiring size-chart correction
└── FULL_CODE/
    ├── PACK_README.md                         # Original R2 problem pack README
    ├── evaluate.py                            # Official R2 scorer
    ├── train_r2.py                            # End-to-end causal feature engineering, training & export script
    ├── docker-compose.yml                     # Backend + n8n Stage-2 orchestration Docker Compose stack
    ├── .env.docker.example                    # Docker Compose / n8n environment template
    ├── baseline/
    │   └── baseline.py                        # Original rule-based baseline
    ├── data/                                  # Place R2 dataset zip / extracted CSV files here (gitignored)
    ├── scripts/
    │   ├── n8n-entrypoint.sh                  # Container entrypoint that provisions n8n & starts runtime
    │   ├── provision_n8n.mjs                  # Provisions Stage-2 workflow & credentials into n8n
    │   ├── smoke_test_external.py             # Live connectivity smoke tests (Groq, Supabase, migration003, n8n)
    │   └── start_local_stage2.ps1             # Local Windows helper to start FastAPI + n8n without Docker
    ├── workflows/
    │   └── stage2_escalation_resolution_agent.json
    ├── sample_submission.csv
    ├── sample_submission_size_chart_top5.csv
    ├── backend-returniq/                      # FastAPI + CatBoost + TreeSHAP + TF-IDF + Agents + Integrations
    │   ├── configs/
    │   │   ├── cost_matrix.json
    │   │   ├── r2_cost_matrix.json
    │   │   ├── supabase_schema.sql            # Complete Supabase schema (14 core + Stage-2 tables + RLS)
    │   │   └── migrations/
    │   │       ├── 002_investigation_evidence_fairness_rls.sql
    │   │       └── 003_stage2_n8n_escalations.sql
    │   └── models/                            # Trained R2 model & classified output dataset (tracked)
    └── frontend-returniq/
        └── returniq-frontend/                 # Next.js App Router dashboard connected to backend API
```

---

## 1. Prerequisites & Dataset Placement

1. **Python >= 3.10** (tested with Python 3.13.14), **Node.js >= 20** (tested with Node v24.15.0), and **Docker Desktop / Docker Compose** (optional for containerized backend + n8n Stage-2 orchestration).
2. Place `R2_Returns_Fraud_vs_Genuine_Grievance.zip` inside `FULL_CODE/data/` and extract its 5 CSVs directly into `FULL_CODE/data/`:
   - `return_requests_train.csv`
   - `return_requests_test.csv`
   - `products.csv`
   - `size_charts.csv`
   - `customers.csv`

```powershell
# From repository root:
python -c "import zipfile, pathlib, shutil; z=zipfile.ZipFile('FULL_CODE/data/R2_Returns_Fraud_vs_Genuine_Grievance.zip'); out=pathlib.Path('FULL_CODE/data'); [shutil.copyfileobj(z.open(n), open(out / pathlib.Path(n).name, 'wb')) for n in z.namelist() if n.startswith('R2_Returns_Fraud_vs_Genuine_Grievance/data/') and n.endswith('.csv')]"
```

---

## 2. Core Backend Setup, Model Training & Local Run

### Step 1: Create Virtual Environment & Configure `.env`

```powershell
cd FULL_CODE\backend-returniq
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install --upgrade pip
pip install -r requirements.txt
copy .env.example .env
```

### Step 2: Train the R2 Model & Export Classified Outputs

Run `train_r2.py` from the repository root. It engineers **only the 45 causal R2 features** (37 numeric + 8 categorical, plus multilingual English/Hinglish/Hindi TF-IDF + LogisticRegression text probabilities and size-chart measurement deviations), evaluates on the strict temporal validation split (`2026-05-01` to `2026-06-30`), exports all trained artifacts and the classified test snapshot (`r2_test_scored.csv`) to `FULL_CODE/backend-returniq/models/`, and writes `submission/R2_predictions.csv` & `submission/R2_size_chart_top5.csv`:

```powershell
# From repository root:
FULL_CODE\backend-returniq\.venv\Scripts\python.exe -u FULL_CODE\train_r2.py
```

Once training completes, set `RETURNIQ_RUNTIME_MODE=production` in `FULL_CODE/backend-returniq/.env`.

### Verified Temporal Validation Results (`May–June 2026`, `9,515` returns)

- **Cost Savings (`savings`):** `0.3327` (reduces validation cost from `788.0` all-auto-approve to `525.8`; baseline `0.0301`)
- **Primary Score (without hidden size-chart truth):** `0.3799` (estimated `0.4799` with `5/5` size-chart match)
- **Fairness Score:** `0.7348` (`new_vs_established`: `1.41x`, `low_value_vs_other`: `1.21x`, `non_english_vs_english`: `1.18x`; genuine returns escalated: `2 / 8,727`)
- **Calibration (`P(abusive)`):** Brier = `0.0372`, ECE (10 bins) = `0.0068`, Average Precision = `0.7422`
- **Abuse Detection:** Flag precision = `0.7905`, Flag recall = `0.5939`
- **Test Decision Breakdown (`16,932` rows):** `15,907` `auto_approve`, `869` `inspect`, `156` `escalate`
- **Top 5 Size-Chart Correction Products:** `PRD-YIME3XJ6`, `PRD-6JG12RLX`, `PRD-OSNR3LA5`, `PRD-7NDH0OJO`, `PRD-THXMYY0T`

### Step 3: Run Backend Tests & Start FastAPI (`http://localhost:8000`)

```powershell
cd FULL_CODE\backend-returniq
.\.venv\Scripts\python.exe -m pytest -v
.\.venv\Scripts\python.exe -m uvicorn app.main:app --host 0.0.0.0 --port 8000
```

OpenAPI docs: `http://localhost:8000/docs`

---

## 3. Running the Next.js Frontend (`http://localhost:3000`)

```powershell
cd FULL_CODE\frontend-returniq\returniq-frontend
npm install
npm run dev
```

*(Optional)* Create `FULL_CODE/frontend-returniq/returniq-frontend/.env.local` if pointing to a custom backend URL or organization:

```env
NEXT_PUBLIC_API_BASE_URL=http://localhost:8000
NEXT_PUBLIC_ORGANIZATION_ID=org_saffron_retail
```

Open `http://localhost:3000` in your browser, sign in on `/login` (`xyz@returniq.demo` / `ReturnIQ123`), and explore all workspaces (Overview, Global Intelligence with zoomed escalated return city pins, Investigation Studio, Grievance Intelligence, Analytics & Reports, Product Intelligence, Customer Insights, AI Copilot, Audit Trail, and Settings).

Validate frontend lint and production build:

```powershell
cd FULL_CODE\frontend-returniq\returniq-frontend
npm run lint
npm run build
```

---

## 4. Decision Policy & Fairness Principles

- **Cost Matrix (`10:1` asymmetry):** Under the R2 cost matrix (`genuine`: `auto_approve=0`, `inspect=0.5`, `escalate=10`; `abusive`: `auto_approve=1`, `inspect=0.3`, `escalate=0`), expected-cost minimization routes returns with calibrated `P(abusive) >= 0.4167` to `inspect` and `P(abusive) >= 0.9694` to `escalate`.
- **Human Review Preserved:** No customer return is automatically rejected; flagged returns preserve human investigation, TreeSHAP feature attributions, adaptive evidence requests, counterfactual probes, and checksummed dispute dossiers.

---

## 5. Supabase Database, Tables, RLS & Auth Setup

ReturnIQ supports in-memory persistence for quick local runs (`RETURNIQ_PERSISTENCE_BACKEND=memory`) or full PostgreSQL persistence via Supabase PostgREST (`RETURNIQ_PERSISTENCE_BACKEND=supabase`).

### Step 1: Create Tables, Indexes & Row-Level Security (RLS)

In your Supabase project's **SQL Editor**, run the SQL scripts in order:

1. [`FULL_CODE/backend-returniq/configs/supabase_schema.sql`](FULL_CODE/backend-returniq/configs/supabase_schema.sql) — creates `return_predictions`, `platform_connections`, `sync_jobs`, `webhook_events`, `integration_audit_logs`, `investigations`, `investigation_reports`, `evidence_records`, `evidence_requests`, `dispute_dossiers`, `counterfactual_results`, `decision_audit_history`, `n8n_workflows`, `escalation_automations`, plus `public.returniq_jwt_org_id()` and `org_isolation_policy` RLS on each table.
2. [`FULL_CODE/backend-returniq/configs/migrations/002_investigation_evidence_fairness_rls.sql`](FULL_CODE/backend-returniq/configs/migrations/002_investigation_evidence_fairness_rls.sql) — adds `fairness_outcomes` and ensures all investigation/evidence/dossier/counterfactual/audit indexes and RLS policies exist.
3. [`FULL_CODE/backend-returniq/configs/migrations/003_stage2_n8n_escalations.sql`](FULL_CODE/backend-returniq/configs/migrations/003_stage2_n8n_escalations.sql) — idempotently ensures `n8n_workflows` and `escalation_automations` + RLS exist.

### Step 2: Configure Supabase Environment Keys

In `FULL_CODE/backend-returniq/.env`, set your Supabase project credentials:

```env
RETURNIQ_PERSISTENCE_BACKEND=supabase
RETURNIQ_SUPABASE_URL=https://<your-project-ref>.supabase.co
RETURNIQ_SUPABASE_SERVICE_ROLE_KEY=<your-service-role-or-secret-key>
RETURNIQ_SUPABASE_JWT_SECRET=<your-supabase-jwt-secret>
RETURNIQ_SUPABASE_JWT_AUDIENCE=authenticated
RETURNIQ_SUPABASE_SCHEMA=public
# Set true when enforcing verified Supabase Bearer JWTs on API endpoints:
RETURNIQ_REQUIRE_VERIFIED_AUTH=true
```

### Step 3: JWT Organization Claims & Verification

- When `RETURNIQ_REQUIRE_VERIFIED_AUTH=true`, API clients must pass `Authorization: Bearer <supabase-jwt>` containing an `organization_id` (or `org_id`) claim at the top level, inside `app_metadata`, or inside `user_metadata`, matching `X-Organization-ID`.
- When `RETURNIQ_ENVIRONMENT=production`, startup validation enforces `RETURNIQ_REQUIRE_VERIFIED_AUTH=true`, non-wildcard CORS when credentials are enabled, and a `RETURNIQ_N8N_WEBHOOK_SHARED_SECRET` of at least 16 characters (if set).

```powershell
# Verify Supabase & migration 003 from repository root:
FULL_CODE\backend-returniq\.venv\Scripts\python.exe FULL_CODE\scripts\smoke_test_external.py --check supabase
FULL_CODE\backend-returniq\.venv\Scripts\python.exe FULL_CODE\scripts\smoke_test_external.py --check migration003
```

---

## 6. LLM & Stage-2 n8n Docker Orchestration Setup

This section documents the Windows PowerShell + Docker setup used to run the ReturnIQ FastAPI backend and the n8n Stage-2 escalation workflow. Commands assume PowerShell is opened in `FULL_CODE`, the directory containing `docker-compose.yml`.

> **Security:** Keep `.env`, `.env.docker`, n8n credential exports, and backups private. Never commit or share secrets. The n8n encryption key must remain consistent with the key used by the existing n8n data volume. Do not delete the `full_code_n8n_data` volume during routine troubleshooting.

### Step 1: Prerequisites

Install Docker Desktop with Docker Compose v2 and Python 3.10 or later. The project was tested with Python 3.13.

```powershell
cd "$HOME\Documents\trueclaim-ai\FULL_CODE"
docker --version
docker compose version
python --version
```

### Step 2: Configure the backend environment

If the backend environment has not already been created:

```powershell
cd backend-returniq
copy .env.example .env
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install --upgrade pip
pip install -r requirements.txt
```

For the local Docker integration test, the backend was configured in development/mock mode with in-memory persistence. Verify these settings in `backend-returniq\.env`:

```env
RETURNIQ_ENVIRONMENT=development
RETURNIQ_RUNTIME_MODE=mock_development
RETURNIQ_PERSISTENCE_BACKEND=memory
RETURNIQ_N8N_INTEGRATION_ENABLED=true
RETURNIQ_REQUIRE_VERIFIED_AUTH=false
```

Set the backend service shared secret here as well; it must exactly match the value in `.env.docker`:

```env
RETURNIQ_N8N_WEBHOOK_SHARED_SECRET=<same-generated-shared-secret-as-env-docker>
```

Return to `FULL_CODE`:

```powershell
cd ..
```

### Step 3: Configure Docker Compose and generate secrets

Create `.env.docker` from the example:

```powershell
copy .env.docker.example .env.docker
```

Generate fresh values:

```powershell
python -c "import secrets; print('N8N_ENCRYPTION_KEY=' + secrets.token_hex(32)); print('RETURNIQ_N8N_WEBHOOK_SHARED_SECRET=' + secrets.token_urlsafe(32)); print('N8N_STAGE2_WEBHOOK_SECRET=' + secrets.token_urlsafe(24))"
```

Copy the generated values into `.env.docker` and set the same `RETURNIQ_N8N_WEBHOOK_SHARED_SECRET` in `backend-returniq\.env`.

Use these development settings as a guide, retaining any additional variables already present in `.env.docker.example`:

```env
RETURNIQ_ENV_FILE=./backend-returniq/.env
RETURNIQ_ENVIRONMENT=development
RETURNIQ_PORT=8000
RETURNIQ_REQUIRE_VERIFIED_AUTH=false
RETURNIQ_N8N_WEBHOOK_SHARED_SECRET=<same-value-as-backend-env>

N8N_HOST=localhost
N8N_PORT=5678
N8N_PROTOCOL=http
N8N_WEBHOOK_URL=http://127.0.0.1:5678/
N8N_ENCRYPTION_KEY=<generated-64-hex-character-key>
N8N_TRUSTED_ORGANIZATION_IDS=org_demo,org_saffron_retail
N8N_STAGE2_WEBHOOK_HEADER_NAME=X-Webhook-Token
N8N_STAGE2_WEBHOOK_SECRET=<generated-webhook-token>
N8N_AUTO_PUBLISH_STAGE2=false
```

**Existing installation warning:** Do not generate a new `N8N_ENCRYPTION_KEY` for an existing n8n data volume. The key must match the key stored in the existing n8n configuration, otherwise stored credentials cannot be decrypted. Back up the volume and preserve the existing key. The working setup restored the saved key into `.env.docker` before recreating n8n.

### Step 4: Start the backend and n8n containers

From `FULL_CODE`:

```powershell
docker compose --env-file .env.docker up -d --build
docker compose --env-file .env.docker ps
```

Check backend health:

```powershell
Invoke-RestMethod http://127.0.0.1:8000/health | ConvertTo-Json -Depth 5
```

Open:
- FastAPI docs: `http://127.0.0.1:8000/docs`
- n8n: `http://127.0.0.1:5678`

View logs if needed:

```powershell
docker compose --env-file .env.docker logs --tail 150 backend
docker compose --env-file .env.docker logs --tail 150 n8n
```

For Windows PowerShell 5.1, capture backend logs through CMD if native Docker stderr causes display issues:

```powershell
cmd /c "docker logs --since 15m returniq-backend > backend_debug.txt 2>&1"
Get-Content .\backend_debug.txt -Tail 150
```

### Step 5: Verify n8n provisioning and credentials

The n8n container entrypoint runs `scripts/provision_n8n.mjs` before starting n8n. Check its logs:

```powershell
docker logs --tail 200 returniq-n8n
```

The successful setup logged the import of **2 credentials** and **1 workflow**. The workflow name was:

`TrueClaim – Autonomous Stage-2 Escalation Resolution Agent`

Open `http://127.0.0.1:5678` and verify the workflow and credentials.

The workflow JSON is:

```text
workflows/stage2_escalation_resolution_agent.json
```

Two credentials are required:

1. **TrueClaim FastAPI Service Auth**
   - Type: Header Auth
   - Header: `X-ReturnIQ-N8N-Secret`
   - Value: `RETURNIQ_N8N_WEBHOOK_SHARED_SECRET`

2. **TrueClaim Escalation Webhook Auth**
   - Type: Header Auth
   - Header: `X-Webhook-Token`
   - Value: `N8N_STAGE2_WEBHOOK_SECRET`

The `Call Stage-2 Investigation` HTTP Request node must use the first credential. It also sends `X-Organization-ID` and `X-Actor-ID`. Do not add a duplicate manual service-secret header if the credential already supplies it.

The `Receive Stage-1 Escalation` Webhook node must use the second credential, with method `POST` and path `returniq/escalation`.

For testing, keep the workflow unpublished and use the **Test URL**. Click **Execute Workflow** in n8n immediately before each test request. The test listener is temporary and normally accepts one call.

### Step 6: Register the workflow with the backend

The backend Stage-2 registry must know the workflow. The successful local registration returned:

```text
n8nwf_89aaf6350f5e4ba3
```

This ID belongs to that local backend instance; it is not a universal ID. Use the ID returned by your own registration/import response. The imported n8n workflow's external ID was `1A3RnUKxpOzeDSSx`; do not confuse it with the backend registry ID.

The workflow's **Validate Input** node must pass the backend registry ID as `workflow_id`. The backend registry uses in-memory persistence in the tested setup, so restarting the backend can clear it. Re-register/import the workflow after such a restart if the backend reports that the workflow cannot be found.

### Step 7: Prepare and send a Stage-2 test webhook

Test URL:

```text
http://127.0.0.1:5678/webhook-test/returniq/escalation
```

Production URL (only after the workflow is activated):

```text
http://127.0.0.1:5678/webhook/returniq/escalation
```

Read the webhook token from `.env.docker` without printing it:

```powershell
$secretLine = Get-Content ".env.docker" | Where-Object { $_ -match '^N8N_STAGE2_WEBHOOK_SECRET=' } | Select-Object -First 1
$webhookSecret = $secretLine.Substring("N8N_STAGE2_WEBHOOK_SECRET=".Length).Trim().Trim('"').Trim("'")
$headers = @{ "X-Webhook-Token" = $webhookSecret; "Accept" = "application/json" }
```

The JSON request body must contain these top-level fields:

- `organization_id`
- `actor_id`
- `return_id`
- `prediction_id`
- `investigation_id`
- `workflow_id` (the backend registry ID)
- `trigger_reason`
- `payload`

The nested `payload` must contain `return_request`, `customer`, `order`, `order_item`, and `product` objects.

Important schema and timestamp notes from the integration test:

- Use `reason_code` and `reason_text`; do not use an unsupported `reason` property.
- Do not include `order.items_count`; the schema rejects it as an extra field.
- Use timezone-aware ISO 8601 timestamps consistently for date-time fields. The first request failed because `requested_at` was timezone-aware but `order_placed_at` was date-only/timezone-naive.
- The corrected test used `2026-11-20T00:00:00Z`, `2026-12-15T00:00:00Z`, and `2026-12-18T10:30:00Z`.

If a prepared JSON request is already stored in the PowerShell variable `$webhookBody`, normalize its timestamps with:

```powershell
$webhookBodyObject = $webhookBody | ConvertFrom-Json
$webhookBodyObject.payload.order.order_placed_at = "2026-11-20T00:00:00Z"
$webhookBodyObject.payload.order.delivered_at = "2026-12-15T00:00:00Z"
$webhookBodyObject.payload.return_request.requested_at = "2026-12-18T10:30:00Z"
$webhookBody = $webhookBodyObject | ConvertTo-Json -Depth 10
```

Click **Execute Workflow** in n8n, then send the prepared request:

```powershell
Invoke-RestMethod -Uri "http://127.0.0.1:5678/webhook-test/returniq/escalation" -Method Post -Headers $headers -ContentType "application/json" -Body $webhookBody | ConvertTo-Json -Depth 15
```

Clear the token variables when finished:

```powershell
Remove-Variable webhookSecret, secretLine -ErrorAction SilentlyContinue
```

### Step 8: Verify the successful integration response

The successful test returned:

| Field | Result |
|---|---|
| `backend_http_status` | `201` |
| `execution_status` | `completed` |
| `status` | `plausible_genuine_accept_recommended` |
| `outcome` / `routing_outcome` | `accept` |
| `confidence` | `0.72` |
| `human_review_required` | `false` |
| Completed investigation checks | `6` |
| `backend_audit_persisted` | `true` |
| `error_code` | `null` |

The Stage-2 result recommended accepting the test return based on genuine-customer and product-quality signals. This is a recommendation record, not a completed refund or merchant-side action.

### Step 9: Known limitations of the tested environment

The successful response also reported:

- `agent_execution_mode=llm_not_configured`: the configured Groq model was not actually used by that execution; the backend used its non-LLM execution path.
- `merchant_action=not_executed_external_merchant_integration_not_configured`: no live merchant-side return/refund action was performed.
- Backend health reported `runtime_mode=mock_development`, `model_status=model_not_trained`, `persistence_backend=memory`, and `supabase_configured=false`.

Therefore, this test verifies the local n8n-to-FastAPI webhook integration and Stage-2 routing path. It does not prove live LLM execution, durable database persistence, live merchant execution, or production readiness.

### Step 10: Troubleshooting

| Symptom | Likely cause / action |
|---|---|
| `Authorization data is wrong!` | Check the Webhook Header Auth credential and send `X-Webhook-Token` with the matching `N8N_STAGE2_WEBHOOK_SECRET`. |
| Test URL returns 404 | Click **Execute Workflow** again and confirm the path is `returniq/escalation`. |
| `MISSING_ORGANIZATION` | Ensure `organization_id` is present at the top level of the request body. |
| HTTP 422 | Check required nested objects and field names; remove unsupported fields such as `order.items_count`. |
| HTTP 500 with naive/aware datetime TypeError | Use timezone-aware ISO 8601 timestamps consistently for all date-time fields. |
| Workflow registry reports not found | Re-register/import the workflow after a backend restart; the tested registry uses memory persistence. |
| n8n encryption-key mismatch | Restore the original `N8N_ENCRYPTION_KEY` associated with the existing n8n data volume. Do not delete the volume. |
| Existing credentials cannot be decrypted | Check the encryption key and restore the matching key from the protected backup/configuration. |

### Step 11: Stop and restart safely

Stop the containers without deleting persistent data:

```powershell
docker compose --env-file .env.docker stop
```

Start them again:

```powershell
docker compose --env-file .env.docker up -d
```

Rebuild after code or image changes:

```powershell
docker compose --env-file .env.docker up -d --build
```

Do **not** use `docker compose down -v` for routine cleanup. The `-v` option can delete the n8n data volume and its stored credentials/workflow state. Back up the n8n data volume before changing encryption or volume settings.

---

## 7. Real-Time E-Commerce Website Integrations (Shopify, WooCommerce, Amazon SP-API)

Once the core ReturnIQ platform is running, you can connect live merchant stores to ingest real-time return requests via OAuth 2.0, encrypted tokens at rest, incremental pagination sync, and HMAC-verified webhooks. (When store credentials are left blank in development, ReturnIQ uses deterministic mock adapters automatically.)

### Step 1: Credential Encryption & OAuth Callback Base URL

Generate a Fernet encryption key and configure the OAuth redirect base URL in `FULL_CODE/backend-returniq/.env`:

```powershell
FULL_CODE\backend-returniq\.venv\Scripts\python.exe -c "from cryptography.fernet import Fernet; print(Fernet.generate_key().decode())"
```

```env
RETURNIQ_CREDENTIAL_ENCRYPTION_KEY=<generated-fernet-key>
RETURNIQ_OAUTH_REDIRECT_BASE_URL=http://localhost:8000/api/v1/integrations
```

### Step 2: Configure Store Apps & OAuth Redirect URLs

1. **Shopify (OAuth 2.0 + Real-Time Webhooks)**
   - In **Shopify Partners**, register the OAuth redirect URL:
     `{RETURNIQ_OAUTH_REDIRECT_BASE_URL}/shopify/callback` (default: `http://localhost:8000/api/v1/integrations/shopify/callback`)
   - Request scopes `read_orders`, `read_returns`, `read_customers`, `read_products` (requires Shopify Protected Customer Data approval for live stores).
   - Set `RETURNIQ_SHOPIFY_CLIENT_ID`, `RETURNIQ_SHOPIFY_CLIENT_SECRET`, and `RETURNIQ_SHOPIFY_WEBHOOK_SECRET`.
2. **WooCommerce (REST API v3 / WC Auth + Real-Time Webhooks)**
   - Ensure the merchant WordPress store uses HTTPS; ReturnIQ initiates `/wc-auth/v1/authorize` with callback URL:
     `{RETURNIQ_OAUTH_REDIRECT_BASE_URL}/woocommerce/callback`
   - Set `RETURNIQ_WOOCOMMERCE_CLIENT_KEY`, `RETURNIQ_WOOCOMMERCE_CLIENT_SECRET`, and `RETURNIQ_WOOCOMMERCE_WEBHOOK_SECRET`.
3. **Amazon SP-API (Login with Amazon / LWA + Real-Time Webhooks)**
   - In **Seller Central Developer Portal**, register the OAuth redirect URL:
     `{RETURNIQ_OAUTH_REDIRECT_BASE_URL}/amazon_sp_api/callback`
   - Set `RETURNIQ_AMAZON_LWA_CLIENT_ID`, `RETURNIQ_AMAZON_LWA_CLIENT_SECRET`, `RETURNIQ_AMAZON_APP_ID`, `RETURNIQ_AMAZON_WEBHOOK_SECRET`, and `RETURNIQ_AMAZON_SP_API_REGION` (`na`, `eu`, or `fe`). Restricted Data Token (RDT) / PII role approval is required on Amazon for buyer PII.

### Step 3: Connect, Sync & Receive Webhooks

1. Call `POST /api/v1/integrations/{platform}/connect` (with `X-Organization-ID`) to generate the store OAuth consent URL.
2. Complete store authorization; the platform redirects to `GET /api/v1/integrations/{platform}/callback` and stores Fernet-encrypted credentials in `platform_connections`.
3. Run incremental backfills via `POST /api/v1/integrations/{connection_id}/sync` or point store webhooks to `POST /api/v1/integrations/{platform}/webhooks` for real-time AI scoring and Stage-2 escalation.

---

## 8. Complete Environment Variables Reference

### A. Core & Essential Backend Keys (`FULL_CODE/backend-returniq/.env`)

| Variable | Default / Recommended | Where to get / how to set & purpose |
|---|---|---|
| `RETURNIQ_APP_NAME` | `ReturnIQ Core AI Backend` | Display name returned by `GET /health` and OpenAPI metadata. |
| `RETURNIQ_ENVIRONMENT` | `development` | `development` or `production`. When `production`, enforces verified JWT auth and non-wildcard CORS. |
| `RETURNIQ_RUNTIME_MODE` | `production` (after training) | Use `production` once `train_r2.py` exports `models/`, or `mock_development` before training. |
| `RETURNIQ_LOG_LEVEL` | `INFO` | Logging level (`DEBUG`, `INFO`, `WARNING`, `ERROR`). |
| `RETURNIQ_LOG_JSON` | `true` | Emit structured JSON logs (`true` / `false`). |
| `RETURNIQ_HOST` | `0.0.0.0` | Uvicorn bind host. |
| `RETURNIQ_PORT` | `8000` | Uvicorn bind port. |
| `RETURNIQ_CORS_ORIGINS` | `http://localhost:3000,http://127.0.0.1:3000` | Comma-separated or JSON array of allowed frontend origins. |
| `RETURNIQ_MODELS_DIR` | `models` | Directory holding `.cbm`, `.joblib`, `model_metadata.json`, and `r2_test_scored.csv` (overridden to `/app/models` in Docker). |
| `RETURNIQ_COST_MATRIX_PATH` | `configs/cost_matrix.json` | Cost-matrix JSON path (overridden to `/app/configs/cost_matrix.json` in Docker). |
| `RETURNIQ_NLP_MODEL_NAME` | `xlm-roberta-base` | Optional local Hugging Face transformer model name. |
| `RETURNIQ_NLP_LOCAL_FILES_ONLY` | `true` | Keeps transformer loading offline unless set to `false`. |
| `RETURNIQ_PERSISTENCE_BACKEND` | `memory` / `supabase` | Set to `supabase` to persist predictions, investigations, evidence, dossiers, workflows, and escalations in Supabase PostgreSQL. |
| `RETURNIQ_SUPABASE_URL` | Required if `supabase` | Supabase Dashboard → **Project Settings → Data API → Project URL** (`https://<ref>.supabase.co`). |
| `RETURNIQ_SUPABASE_SERVICE_ROLE_KEY` | Required if `supabase` | Supabase Dashboard → **Project Settings → API Keys → `service_role` / Secret key** (server-side only). |
| `RETURNIQ_SUPABASE_JWT_SECRET` | Required for verified JWT auth | Supabase Dashboard → **Project Settings → JWT Keys / Legacy JWT Secret** (HS256 token verification). |
| `RETURNIQ_SUPABASE_JWT_AUDIENCE` | `authenticated` | Expected JWT `aud` claim (Supabase default is `authenticated`). |
| `RETURNIQ_SUPABASE_SCHEMA` | `public` | PostgreSQL schema used by PostgREST queries. |
| `RETURNIQ_REQUIRE_VERIFIED_AUTH` | `false` (dev) / `true` (prod) | Require `Authorization: Bearer <jwt>` with an `organization_id` claim matching `X-Organization-ID`. |
| `RETURNIQ_LLM_PROVIDER` | `groq` | LLM provider: `groq`, `openai`, `anthropic`, `gemini`, or `openai_compatible`. |
| `RETURNIQ_LLM_MODEL` | `openai/gpt-oss-120b` | Primary model for Investigation Agent, Stage-2 Escalation Agent, and Copilot. |
| `RETURNIQ_LLM_FALLBACK_MODELS` | `qwen/qwen3.8-27b,openai/gpt-oss-20b` | Comma-separated fallback models tried automatically on primary model errors/rate limits. |
| `RETURNIQ_LLM_BASE_URL` | `https://api.groq.com/openai/v1` | OpenAI-compatible chat completions endpoint. |
| `RETURNIQ_GROQ_API_KEY` | Optional (required for live LLM) | Groq API key from console.groq.com (or set `RETURNIQ_LLM_API_KEY`). |
| `RETURNIQ_LLM_API_KEY` | Optional | Generic LLM API key if using `openai` / `openai_compatible` instead of `RETURNIQ_GROQ_API_KEY`. |
| `RETURNIQ_N8N_INTEGRATION_ENABLED` | `true` | Enables `/api/v1/escalations/*` Stage-2 n8n orchestration routes. |
| `RETURNIQ_N8N_WEBHOOK_SHARED_SECRET` | Required for n8n service auth | Strong random secret (≥ 24 chars in production) sent by n8n as `X-ReturnIQ-N8N-Secret`; must match `FULL_CODE/.env.docker`. |

### B. Docker Compose & Stage-2 n8n Keys (`FULL_CODE/.env.docker`)

| Variable | Default / Required | Purpose |
|---|---|---|
| `RETURNIQ_ENV_FILE` | `./backend-returniq/.env` | Env file mounted into the `returniq-backend` container. |
| `RETURNIQ_ENVIRONMENT` | `development` | Passed as `ENVIRONMENT` into `provision_n8n.mjs` (`production` enforces strict secret lengths). |
| `RETURNIQ_PORT` | `8000` | Host port mapped to backend `8000` on `127.0.0.1`. |
| `RETURNIQ_REQUIRE_VERIFIED_AUTH` | `false` | When `true`, requires `RETURNIQ_N8N_WEBHOOK_SHARED_SECRET` or `RETURNIQ_N8N_BACKEND_BEARER_TOKEN`. |
| `RETURNIQ_N8N_WEBHOOK_SHARED_SECRET` | Shared secret | Must match `RETURNIQ_N8N_WEBHOOK_SHARED_SECRET` in `backend-returniq/.env` (`X-ReturnIQ-N8N-Secret` header). |
| `RETURNIQ_N8N_BACKEND_BEARER_TOKEN` | Optional | Optional pre-minted Supabase Bearer JWT instead of `RETURNIQ_N8N_WEBHOOK_SHARED_SECRET`. |
| `N8N_HOST` / `N8N_PORT` / `N8N_PROTOCOL` / `N8N_WEBHOOK_URL` | `localhost` / `5678` / `http` / `http://127.0.0.1:5678/` | n8n container host, port, protocol, and public webhook base URL. |
| `N8N_ENCRYPTION_KEY` | **Required** (64-hex chars) | Encrypts stored n8n credentials inside the `n8n_data` Docker volume. |
| `N8N_TRUSTED_ORGANIZATION_IDS` | `org_demo,org_saffron_retail` | Comma-separated allowlist of `organization_id` values accepted by the Stage-2 webhook. |
| `N8N_STAGE2_WEBHOOK_HEADER_NAME` | `X-Webhook-Token` | Header name verified by the n8n Webhook trigger node. |
| `N8N_STAGE2_WEBHOOK_SECRET` | **Required** (≥ 16 chars in prod) | Secret token callers must send in `N8N_STAGE2_WEBHOOK_HEADER_NAME` to trigger `/webhook/returniq/escalation`. |
| `N8N_STAGE2_MIN_CONFIDENCE` | `0.7` | Minimum `verdict_confidence` required for automated Stage-2 accept/reject routing without human review. |
| `N8N_STAGE2_MIN_THOROUGH_CHECKS` | `4` | Minimum completed thorough checks required before automated Stage-2 routing. |
| `N8N_AUTO_PUBLISH_STAGE2` | `true` (once tested) | Publishes/activates the Stage-2 webhook workflow automatically when the `returniq-n8n` container starts. |

### C. Frontend Environment (`FULL_CODE/frontend-returniq/returniq-frontend/.env.local`, optional)

| Variable | Default | Purpose |
|---|---|---|
| `NEXT_PUBLIC_API_BASE_URL` | `http://localhost:8000` | Base URL for browser requests from Next.js to the FastAPI backend. |
| `NEXT_PUBLIC_ORGANIZATION_ID` | `org_saffron_retail` | Default `X-Organization-ID` header sent by workspace pages (editable in UI **Settings**). |

### D. Real-Time E-Commerce OAuth & Webhook Keys (`FULL_CODE/backend-returniq/.env`, optional for live stores)

| Variable | Default / Required | Where to get / purpose |
|---|---|---|
| `RETURNIQ_CREDENTIAL_ENCRYPTION_KEY` | Required for persistent OAuth | Fernet 32-byte base64 key (`Fernet.generate_key()`) to encrypt store tokens at rest. |
| `RETURNIQ_OAUTH_REDIRECT_BASE_URL` | `http://localhost:8000/api/v1/integrations` | Base URL used to construct `/{platform}/callback` OAuth redirect URIs. |
| `RETURNIQ_SHOPIFY_CLIENT_ID` / `_SECRET` / `_WEBHOOK_SECRET` | Optional (live Shopify) | Shopify Partner Dashboard → App → **Client credentials & Webhooks signing secret**. |
| `RETURNIQ_WOOCOMMERCE_CLIENT_KEY` / `_SECRET` / `_WEBHOOK_SECRET` | Optional (live WooCommerce) | WordPress Admin → **WooCommerce → Settings → Advanced → REST API & Webhooks**. |
| `RETURNIQ_AMAZON_LWA_CLIENT_ID` / `_SECRET` / `_APP_ID` / `_WEBHOOK_SECRET` / `_SP_API_REGION` | Optional (live Amazon SP-API) | Amazon Seller Central Developer Portal → LWA App credentials & region (`na`, `eu`, `fe`). |
