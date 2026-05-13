# ms-agents — Managed Services Monorepo

AI-assisted development workspace for the managed-services platform. This meta-repo wires together all service repositories as git submodules and ships a production-grade Claude Code developer toolkit that enforces coding standards, architecture decisions, and best practices across the whole team — automatically.

---

## Repositories

| Submodule | Purpose | Port |
|-----------|---------|------|
| [`kadb-backend`](kadb-backend/) | Knowledge graph + RAG backend (FastAPI + LangGraph + Celery) | 8000 |
| [`ss-backend`](ss-backend/) | Self-service RCA orchestration backend (FastAPI + LangGraph) | 9000 |
| [`ms-ui`](ms-ui/) | Shared React frontend — KADB UI (3000) + Self-Service UI (3001) | 3000/3001 |
| [`user-service`](user-service/) | User management + JWT auth service | 8002 |
| [`api-gateway`](api-gateway/) | Nginx reverse proxy | 8080 |
| [`ms-infra`](ms-infra/) | Docker Compose orchestration hub — run all `make` commands from here | — |

---

## Getting Started

### Prerequisites

- [Claude Code](https://claude.ai/code) CLI installed (`npm install -g @anthropic-ai/claude-code`)
- Docker + Docker Compose
- Git 2.13+ (for submodule support)
- Node.js 18+ (for MCP servers)
- Python 3.11+ + `uv` (for serena MCP)

### Clone

```bash
# Clone with all submodules in one shot
git clone --recurse-submodules git@githyd.epam.com:epm-inai/managed-services-agents/ms-agents.git

# If you already cloned without submodules
git submodule update --init --recursive
```

### Start the stack

All Docker commands run from `ms-infra/`:

```bash
cd ms-infra
make up          # start everything
make status      # health check all services with URLs
```

### Activate the Claude Code toolkit

```bash
cd ms-agents     # the root of this repo
claude           # toolkit is active immediately — no configuration needed
```

---

## Claude Code Developer Toolkit

The toolkit is committed to this repo and activates the moment you run `claude` from the root. Every developer on the team gets the same agents, commands, guardrails, and live docs — with zero setup.

### What loads automatically

- **`CLAUDE.md`** — project rules injected into every Claude session: service map, make commands, Docker rebuild requirements, KADB service key sync, API surface conventions, all known gotchas
- **Hooks** — two guardrails fire on every relevant tool event, without any action from you

| Hook trigger | Effect |
|---|---|
| Edit a `.py` file in `kadb-backend/`, `ss-backend/`, or `user-service/` | Claude is reminded to tell you to run `make build-X && make up-X` before testing |
| Claude tries to `git commit` with a Claude co-author line | Commit is blocked |

---

### Specialist Agents

Five agents cover the full stack. Claude auto-delegates to the right one based on your task — or you can invoke explicitly with `@agent-name`.

| Agent | Invoke | Owns |
|-------|--------|------|
| `kadb-dev` | `@kadb-dev` | kadb-backend — KG pipeline, Celery tasks, API endpoints, advisory locks, LLM/embedding factories |
| `ss-dev` | `@ss-dev` | ss-backend — config system (app.yaml), KADB service key, MCP adapters, LangGraph orchestration |
| `genai-dev` | `@genai-dev` | LangGraph state/nodes/edges, RAG pipeline, LLM calling, streaming SSE, tool use, memory |
| `frontend-dev` | `@frontend-dev` | React/TypeScript — chat UI, streaming, auth token handling, API client, TanStack Query v5 |
| `ms-reviewer` | `@ms-reviewer` | Pre-merge architecture-aware code review |

#### Auto-delegation examples

```
"Add a reranking step to the RAG retrieval pipeline"
→ auto-delegates to @genai-dev

"Fix the streaming SSE response in the chat endpoint"
→ auto-delegates to @genai-dev + @kadb-dev

"The login form isn't showing error states correctly"
→ auto-delegates to @frontend-dev
```

#### Explicit invocation

```
@kadb-dev implement a new Celery task for batch document re-embedding
@frontend-dev add a retry button to the streaming message bubble
@ms-reviewer review my staged changes before I push
@genai-dev implement a self-healing RAG node that retries with query expansion on empty retrieval
```

---

### Slash Commands

Run these inside a Claude Code session with `/`.

#### `/build [service]`

Rebuilds and restarts a Docker service after Python code changes. Code is baked into images — you must rebuild before changes take effect.

```
/build kadb       → make build-kadb && make up-kadb
/build ss         → make build-ss && make up-ss
/build frontend   → rebuilds kadb-frontend
/build gateway    → rebuilds api-gateway
/build all        → make build (full rebuild)
```

Accepts aliases: `kadb-backend`, `backend`, `ss-backend`, `self-service`, `ms-ui`, `api-gateway`.

#### `/status`

Health check all containers and show quick-access URLs.

```
/status
```

Shows: healthy/unhealthy containers, restart warnings, and links to KADB UI, SS Frontend, Neo4j Browser, API Gateway. If a service is unhealthy, automatically tails its last 20 log lines.

#### `/pipeline [project_key]`

Inspect the KG extraction pipeline for a KADB project.

```
/pipeline                     → list all active pipeline keys
/pipeline my_project_key      → detailed status for one project
```

Shows: Redis pipeline state (status, topics, communities, hierarchy), DB chunk counts (extracted vs total), and whether the finalizer beat task will recover it on the next 5-minute tick.

#### `/review [target]`

Full architecture-aware code review against project standards.

```
/review              → review staged changes
/review staged       → same as above
/review last-commit  → review the most recent commit
/review src/foo.py   → review a specific file
```

Checks: Docker rebuild requirement, LLM/embedding factory compliance, API surface plane separation, KG advisory locks, service key three-file sync, Celery reliability settings, React/TypeScript patterns, security (parameterized SQL, no hardcoded secrets, JWT validation).

Output: findings as **CRITICAL** / **WARNING** / **SUGGESTION**, each with `file:line` citation and corrected code. Ends with `APPROVED`, `APPROVED WITH SUGGESTIONS`, or `CHANGES REQUIRED`.

---

### MCP Servers

Configured in `.mcp.json` — active for all developers from first `claude` invocation.

| Server | Purpose |
|--------|---------|
| **context7** | Live, version-pinned library docs — FastAPI, LangGraph, SQLAlchemy, React, Celery, Pydantic, and more. Agents invoke this automatically before implementing anything. |
| **serena** | Semantic code navigation across the monorepo — symbol search, cross-service impact analysis, refactoring support |
| **gitlab-epam** | EPAM GitLab integration — create/review MRs, manage issues, check CI pipelines, browse wikis. Prompts for OAuth on first use. |

You can invoke context7 yourself at any time:

```
use context7 to look up how AsyncPostgresSaver is configured in LangGraph 0.3
use context7 to check TanStack Query v5 useMutation API
```

---

### Coding Standards

Standards live in `.claude/rules/` and are enforced by every agent and the `/review` command.

| File | Covers |
|------|--------|
| `rules/python-fastapi.md` | FastAPI lifespan, Depends/Annotated DI, SQLAlchemy 2.x async, Pydantic v2, JWT security, loguru, health endpoints, testing patterns |
| `rules/genai-langgraph.md` | LangGraph state/checkpointers/interrupt, RAG chunking/retrieval/reranking, LLM calling (structured output, token tracking, fallback chains), streaming SSE, tool calling |
| `rules/celery-redis-postgres.md` | Celery idempotency, chord failure modes, visibility timeout, beat reliability, Redis key naming/TTL/pipelines, PostgreSQL advisory locks, zero-downtime migrations |
| `rules/react-typescript.md` | TypeScript strict + noUncheckedIndexedAccess, Zod at API boundary, discriminated union results, streaming with fetch+ReadableStream, AbortController, useReducer for chat state, TanStack Query v5, virtualization |

#### Critical rules — every developer must know these

**Python services (kadb-backend, ss-backend)**
- After editing `.py` files → `make build-X && make up-X` before testing. No exceptions.
- LLM calls → `get_llm()` from `src.llm_client.llm_provider`. Never import provider libs directly.
- Embeddings → `embed_query()` / `embed_documents()` from `src.services.embedding_factory`.
- KG entity upserts → acquire `pg_advisory_xact_lock` before every SAVEPOINT.
- Celery tasks → always set `soft_time_limit`, `time_limit`, `max_retries`. Cap backoff at 15s.
- SQLAlchemy → `expire_on_commit=False`, `lazy="raise"` on all relationships, `select()` not `session.query()`.
- Pydantic → `model_dump()` not `.dict()`, `@model_validator(mode="after")` not `@root_validator`.

**Frontend (ms-ui)**
- TypeScript → `strict: true`, `noUncheckedIndexedAccess: true`. No `any`.
- Chat history → `GET conversations/{id}/messages` (not `/history`).
- Access token → module-level variable (memory only), not `localStorage`.
- Streaming → `fetch` + `ReadableStream`, not `EventSource`. `AbortController` in `useRef`.
- All async results → discriminated union `{ status: 'success' | 'error' | 'loading' }`.
- API errors → normalize to `AppError` at client boundary. No silent `catch {}`.

**Service key sync (KADB ↔ SS) — three files must always match**
```
ms-infra/.env                              KADB_SERVICE_KEY=<value>
ss-backend/.env                            KADB_SERVICE_KEY=<value>
ss-backend/config/app.yaml                 knowledge.kadb.auth.service_key: <value>
```
Rotate via: `make setup-service-key` from `ms-infra/`.

---

## Typical Development Workflows

### New feature in kadb-backend

```
You: "@kadb-dev add a new API endpoint to export a project's knowledge graph as GraphML"

→ Agent says "use context7" — fetches live FastAPI + NetworkX docs
→ Implements with correct lifespan, Depends(), response_model, async session
→ Reminds you: make build-kadb && make up-kadb
```

### Implementing a LangGraph workflow

```
You: "@genai-dev implement a self-healing RAG node that retries with query expansion on empty retrieval"

→ Agent says "use context7" — pulls LangGraph 0.3 docs
→ Implements correct state schema with error/retry_count fields
→ Conditional edge with Literal return type, asyncio.wait_for on retrieval, backoff capped at 15s
```

### Debugging a stuck pipeline

```
You: "/pipeline loyalty_program_v2"

→ Shows Redis state: extraction complete, topics_status=pending
→ Shows DB: 18/18 chunks extracted
→ Advises: finalizer beat will trigger topics in next 5-minute tick, or run manually
```

### Pre-merge review

```
You: "/review"

→ Reads git diff --staged
→ Returns: CHANGES REQUIRED
   CRITICAL [kadb-backend/src/tasks/new_task.py:45]: Missing soft_time_limit on Celery task
   WARNING  [kadb-backend/src/tasks/new_task.py:82]: No advisory lock before entity SAVEPOINT
```

---

## Repository Structure

```
ms-agents/
├── CLAUDE.md                    ← Project rules (auto-loaded every Claude session)
├── .mcp.json                    ← MCP server config (context7, serena, gitlab-epam)
├── .gitmodules                  ← Submodule registry
├── .github/
│   ├── CONTRIBUTING.md
│   └── pull_request_template.md
├── .claude/
│   ├── settings.json            ← Team hooks + allowed/denied commands (committed)
│   ├── CLAUDE-TOOLKIT.md        ← Full toolkit reference for developers
│   ├── agents/
│   │   ├── kadb-dev.md          ← KADB backend specialist
│   │   ├── ss-dev.md            ← SS backend specialist
│   │   ├── genai-dev.md         ← LangGraph / RAG / LLM specialist
│   │   ├── frontend-dev.md      ← React / TypeScript specialist
│   │   └── ms-reviewer.md       ← Pre-merge code reviewer
│   ├── commands/
│   │   ├── build.md             ← /build [service]
│   │   ├── status.md            ← /status
│   │   ├── pipeline.md          ← /pipeline [project_key]
│   │   └── review.md            ← /review [target]
│   └── rules/
│       ├── python-fastapi.md    ← FastAPI + SQLAlchemy + Pydantic v2 + security
│       ├── genai-langgraph.md   ← LangGraph + RAG + LLM calling + streaming
│       ├── celery-redis-postgres.md  ← Celery + Redis + PostgreSQL standards
│       └── react-typescript.md  ← React + TypeScript + streaming UI
├── kadb-backend/                ← submodule
├── ss-backend/                  ← submodule
├── ms-ui/                       ← submodule
├── user-service/                ← submodule
├── api-gateway/                 ← submodule
└── ms-infra/                    ← submodule (run all make commands from here)
```

---

## Updating Submodules

Each service repo is developed independently. To pull the latest commits for all submodules:

```bash
git submodule update --remote --merge
```

To update a single submodule:

```bash
git submodule update --remote --merge kadb-backend
git add kadb-backend
git commit -m "chore: bump kadb-backend to latest"
```

---

## Updating the Toolkit

The toolkit is only as useful as it is accurate. When you discover a new pattern, fix a bug caused by a wrong standard, or add a new service:

1. **Update the relevant rules file** in `.claude/rules/`
2. **Update the relevant agent** in `.claude/agents/` if the constraint is service-specific
3. **Update `CLAUDE.md`** if it's a project-wide gotcha every developer must know
4. Submit an MR to this repo so the whole team gets the update on their next `git pull`

---

## Service Key Reference

| URL | Auth | Used by |
|-----|------|---------|
| `kadb-backend /api/v1/` | Bearer JWT | Frontend (user-facing) |
| `kadb-backend /service/v1/` | `X-Service-Key` header | SS Backend (service-to-service) |
| `user-service /api/v1/` | — / JWT | Auth flows |
| `ss-backend /api/v1/` | Bearer JWT | SS Frontend |

SS Backend must **always** call KADB via `/service/v1/` — never forward user JWTs.

---

## Common Make Commands

All commands run from `ms-infra/`:

```bash
make up                          # start everything
make down                        # stop all (preserves volumes)
make down-v                      # stop all + wipe volumes ⚠️ DATA LOSS
make status                      # health check with URLs
make build-kadb && make up-kadb  # rebuild + restart kadb-backend
make build-ss && make up-ss      # rebuild + restart ss-backend
make logs-kadb                   # tail kadb-backend logs
make logs-ss                     # tail ss-backend logs
make shell-kadb-db               # psql into KADB postgres
make seed-kadb                   # seed demo data
```
