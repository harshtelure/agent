# knowledge-agents — Claude Code Context

## Monorepo Layout

All repos must be siblings under the same parent directory. The `ms-infra` repo
is the orchestration hub — **all `make` and `docker compose` commands run from there**.

```
knowledge-agents/
├── ms-infra/           ← Docker Compose hub (run everything from here)
├── kadb-backend/       ← KADB: knowledge graph + RAG backend (FastAPI + LangGraph)
├── ms-ui/              ← Shared React frontend (KADB UI + Self-Service UI)
├── self-service/       ← Self-Service: RCA / agentic workflow backend (FastAPI + LangGraph)
├── user-service/       ← User management + JWT auth service
├── api-gateway/        ← Nginx reverse proxy
└── scripts/
```

## Service Map

| Service                | Repo               | Port  | Health endpoint          |
|------------------------|--------------------|-------|--------------------------|
| KADB Backend           | kadb-backend       | 8000  | /health/live             |
| User Mgmt API          | user-service       | 8002  | /health                  |
| API Gateway            | api-gateway        | 8080  | —                        |
| KADB Frontend          | ms-ui              | 3000  | —                        |
| Self-Service Frontend  | ms-ui              | 3001  | —                        |
| Self-Service Backend   | self-service       | 9000  | /health/live             |
| Neo4j Browser          | —                  | 7474  | —                        |
| KADB Postgres          | —                  | 5432  | —                        |
| Self-Service Postgres  | —                  | 5532  | —                        |
| User Mgmt Postgres     | —                  | 5632  | —                        |
| KADB Redis             | —                  | 6379  | —                        |
| Self-Service Redis     | —                  | 6479  | —                        |

## Key Make Commands (run from ms-infra/)

```bash
make up              # start everything
make down            # stop all (preserves volumes)
make down-v          # stop all + wipe volumes ⚠️ DATA LOSS
make status          # health check all services with URLs
make ps              # list containers
make build           # rebuild all images
make build-ss        # rebuild self-service image only
make build-kadb      # rebuild kadb-backend image only
make up-ss           # recreate self-service container
make up-kadb         # recreate kadb stack
make logs-ss         # self-service logs
make logs-kadb       # kadb-backend logs
make logs-frontend   # frontend logs
make shell-kadb-db   # psql into KADB postgres
make shell-ss-db     # psql into Self-Service postgres
make seed-kadb       # seed KADB with demo data
```

## Critical: Code Changes Require Image Rebuild

self-service and kadb-backend code is **baked into Docker images** (not volume-mounted).
After editing Python files you must rebuild before the change takes effect:

```bash
# self-service change
make build-ss && make up-ss

# kadb-backend change
make build-kadb && make up-kadb
```

## Environment Config

The canonical env file is **`ms-infra/.env`** — this is the only file docker-compose
reads for `${...}` interpolation. Sub-repo `.env` files (e.g. `ss-backend/.env`) are
used only for standalone/include variable substitution and must be kept in sync.

The self-service backend (ss-backend) also reads `ss-backend/config/app.yaml` at startup. Env vars take
precedence over yaml values for `KADB_SERVICE_KEY` (by design).

After editing `ms-infra/.env` you must recreate the affected container:
```bash
make up-ss   # or make up for all services
```

## KADB Service Key (Service-to-Service Auth)

Self-service backend (ss-backend) authenticates to KADB using a bcrypt-hashed service key. Three files
must always hold the same valid key:

| File | Variable |
|------|----------|
| `ms-infra/.env` | `KADB_SERVICE_KEY` |
| `ss-backend/.env` | `KADB_SERVICE_KEY` |
| `ss-backend/config/app.yaml` | `knowledge.kadb.auth.service_key` |

**To rotate the key** (run inside the kadb-backend container):
```python
from src.db.session import SessionLocal
from src.dao.service_client_dao import get_service_client_by_name, rotate_service_client_key
db = SessionLocal()
client = get_service_client_by_name(db, 'self-service')
_, raw_key = rotate_service_client_key(db, client.id)
print(raw_key)
```
Then update all three files above and run `make build-ss && make up-ss`.

## KADB API Structure

| API                | Base path    | Auth              |
|--------------------|--------------|-------------------|
| User API           | `/api/v1/`   | Bearer JWT        |
| Service-to-service | `/service/v1/` | `X-Service-Key` header |

SS Backend must always call the **service API** (`/service/v1/`) using the service key —
not the user API with forwarded JWTs.

## Self-Service Backend Config System

Primary config: `ss-backend/config/app.yaml` (loaded at startup via `backend/config/loader.py`)
Config path overridden by `CONFIG_PATH` or `SS_CONFIG_PATH` env vars.
No env var substitution inside the YAML — values are literal.

Key config sections: `channels`, `agent`, `knowledge`, `actions`, `observability`, `queue`, `session`.

## Common Gotchas

1. **Container shows old code** — rebuild the image; code is baked in, not mounted.
2. **KADB service key "Invalid"** — check all three locations above; they may have drifted.
   The container env var (`docker exec <c> env | grep KADB`) is the source of truth at runtime.
3. **Self-service backend slow to start** — it downloads `sentence-transformers/all-MiniLM-L6-v2`
   (~80 MB) on first start after a fresh image. Subsequent starts use the cache.
4. **`make ps` returns nothing** — run from `ms-infra/` directory.
5. **CORS errors from frontend** — `kadb-backend/app.py` has a static `origins` list;
   add new origins there and rebuild the image.

## Coding Standards (enforced)

- **LLM calls** — always via `src.llm_client.llm_provider.get_llm()`. Never import provider libs directly.
- **Embeddings** — always via `src.services.embedding_factory`. Never call providers directly.
- **KG entity upserts** — must acquire `pg_advisory_xact_lock` before SAVEPOINT to avoid deadlocks.
- **Celery tasks** — set `soft_time_limit` + `time_limit`; cap backoff at 15s; per-chunk commits.
- **Chat history endpoint** — `GET conversations/{id}/messages` (not `/history`).
- **Commit messages** — no Claude co-author lines.
- **kadb.epam.local** — port 80 is a pass-through to `kadb-frontend:80`; do not add per-route logic.

## Developer Toolkit (Claude Agents + Commands)

Agents — delegate tasks by mentioning them:
- `@kadb-dev` — KADB backend development, architecture guidance
- `@ss-dev` — Self-service backend (ss-backend) development, config and integration guidance
- `@ms-reviewer` — architecture-aware code review
- `@gcp-deployer` — GCP deployment, Terraform, Secret Manager, IAP SSH, VM troubleshooting

Slash commands:
- `/build [service]` — rebuild + restart a service (`kadb`, `ss`, `frontend`, `gateway`, `all`)
- `/status` — health check all containers with URLs
- `/pipeline [project_key]` — check KG pipeline state in Redis + DB
- `/review [staged|last-commit|file]` — full architecture-aware code review
- `/deploy-gcp [service]` — deploy to GCP (all repos or a single service)

Hooks (automatic, in `.claude/settings.json`):
- Editing a `.py` file in a Docker-baked service → rebuild reminder injected
- `git commit` with Claude co-author line → blocked
