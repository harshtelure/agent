# Contributing to knowledge-agents

## Repo Structure

This is a monorepo of sibling repos coordinated by `ms-infra`. Clone all repos
as siblings under the same parent directory. Run all orchestration commands from `ms-infra/`.

```
knowledge-agents/
├── ms-infra/           ← Docker Compose hub — run make commands here
├── kadb-backend/
├── ms-ui/
├── ss-backend/         (self-service backend)
├── ss-ui/              (self-service frontend)
├── user-service/
└── api-gateway/
```

## Local Setup

```bash
cd ms-infra
cp .env.example .env
# Fill in API keys (KADB_EPAM_DIAL_API_KEY, KADB_SERVICE_KEY, etc.)
make up
make status     # confirm all services healthy
```

First startup downloads the sentence-transformers model (~80 MB). Subsequent starts
use the Docker layer cache.

## Development Workflow

### Making Backend Changes

Backend code is **baked into Docker images** — changes require a rebuild:

```bash
# self-service backend (ss-backend)
make build-ss && make up-ss

# kadb-backend
make build-kadb && make up-kadb

# all services
make build && make up
```

### Watching Logs

```bash
make logs-ss        # self-service backend
make logs-kadb      # KADB backend
make logs-frontend  # both frontends
```

### Database Access

```bash
make shell-kadb-db   # psql → KADB postgres
make shell-ss-db     # psql → self-service postgres
make shell-user-db   # psql → user-mgmt postgres
```

### Seeding Data

```bash
make seed-kadb   # loads demo projects, users, and roles into KADB
make seed-ss     # loads demo config for self-service
```

## Service-to-Service Auth (KADB Service Key)

Self-service backend (ss-backend) talks to KADB using a scoped service key. The key is stored as
`bcrypt(sha256(raw_key))` in the `service_clients` table.

Three files must always hold the same valid raw key:
- `ms-infra/.env` → `KADB_SERVICE_KEY`
- `ss-backend/.env` → `KADB_SERVICE_KEY`
- `ss-backend/config/app.yaml` → `knowledge.kadb.auth.service_key`

To rotate (exec into kadb-backend container):
```python
from src.db.session import SessionLocal
from src.dao.service_client_dao import get_service_client_by_name, rotate_service_client_key
db = SessionLocal()
client = get_service_client_by_name(db, 'self-service')
_, raw_key = rotate_service_client_key(db, client.id)
print(raw_key)
```
Update all three files, then `make build-ss && make up-ss`.

## KADB API Conventions

| API type           | Base path      | Auth              |
|--------------------|----------------|-------------------|
| User-facing API    | `/api/v1/`     | `Authorization: Bearer <jwt>` |
| Service-to-service | `/service/v1/` | `X-Service-Key: <key>` |

Self-service backend must always use `/service/v1/` — never forward user JWTs to KADB.

## Self-Service Backend Config

Primary config lives in `ss-backend/config/app.yaml`. The config loader does **not**
support `${VAR}` substitution inside YAML — all values are literal. Use env vars for
secrets and override at the `projects.py` router level where needed.

## Code Style

- **Python**: `ruff` for linting, Pydantic v2 models, `structlog` for all logging
- **Imports**: `from __future__ import annotations` at the top of every Python file
- **No inline imports**: move all imports to the top of the file
- **Error handling**: catch specific exceptions; use `logger.debug/warning` not `print`
- **Config changes**: after editing `ss-backend/config/app.yaml` or `ms-infra/.env`,
  recreate the affected container (`make up-ss` / `make up`)

## Troubleshooting

| Symptom | Cause | Fix |
|---------|-------|-----|
| Code change has no effect | Image not rebuilt | `make build-ss && make up-ss` |
| `X-Service-Key: Invalid` | Stale key in one of the three locations | Rotate key; update all three files |
| `GET /api/project/` returns 404 | Wrong API path | Use `/service/v1/project` |
| self-service backend unhealthy for 2+ min | Downloading sentence-transformers model | Just wait; check `make logs-ss` |
| `make ps` returns nothing | Wrong directory | Run from `ms-infra/` |
