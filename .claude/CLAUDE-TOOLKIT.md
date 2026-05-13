# Claude Code Developer Toolkit — managed-services

This guide explains the AI-assisted development setup for the managed-services monorepo. It covers how to get started, what works automatically, what you need to invoke, and how each piece helps you write correct, consistent code.

---

## Quick Start

1. Install [Claude Code](https://claude.ai/code) CLI
2. Open a terminal in any repo under `managed-services/`
3. Run `claude` — the toolkit is active immediately

No configuration needed. The rules, hooks, and agents are committed to the repo.

---

## What Happens Automatically

### Project Rules (always in context)

Every Claude Code session loads `CLAUDE.md` at startup. This gives Claude instant knowledge of:
- The full service map and port layout
- Which `make` commands do what
- The Docker rebuild requirement after Python changes
- The three-file KADB service key sync requirement
- API surface conventions (`/api/v1/` vs `/service/v1/`)
- All coding standards and known gotchas

You never need to explain these to Claude. It already knows.

### Hooks (fire on tool events)

Two guardrails run automatically without any action from you:

| Event | What fires | Effect |
|-------|-----------|--------|
| You edit a `.py` file in `kadb-backend/`, `ss-backend/`, or `user-service/` | Rebuild reminder hook | Claude is reminded to tell you to run `make build-X && make up-X` before testing |
| Claude tries to commit with a Claude co-author line | Commit guard hook | The commit is blocked before it executes |

---

## Specialist Agents

Agents are domain experts with deep knowledge of specific parts of the stack. Claude may delegate to them automatically based on your task, or you can invoke them explicitly with `@agent-name`.

### Available Agents

| Agent | Invoke with | Use for |
|-------|------------|---------|
| `kadb-dev` | `@kadb-dev` | kadb-backend development — KG pipeline, Celery tasks, API endpoints, advisory locks, embedding/LLM factories |
| `ss-dev` | `@ss-dev` | ss-backend development — config system, KADB service key, MCP adapters, LangGraph orchestration |
| `genai-dev` | `@genai-dev` | LangGraph nodes, RAG pipelines, LLM calling patterns, streaming, tool use, memory |
| `frontend-dev` | `@frontend-dev` | React/TypeScript — chat UI, streaming, auth token handling, API client, TanStack Query |
| `ms-reviewer` | `@ms-reviewer` | Pre-merge code review against architecture standards |

### How Auto-Delegation Works

Claude reads each agent's description and decides whether to delegate based on your task. For example:

```
You: "Add a reranking step to the RAG retrieval pipeline"
→ Claude auto-delegates to @genai-dev

You: "Fix the streaming SSE response in the chat endpoint"
→ Claude auto-delegates to @genai-dev + @kadb-dev

You: "The login form isn't showing error states correctly"
→ Claude auto-delegates to @frontend-dev
```

If auto-delegation doesn't happen or you want to be explicit:

```
@kadb-dev implement a new Celery task for batch document re-embedding
@frontend-dev add a retry button to the streaming message bubble
@ms-reviewer review my staged changes before I push
```

---

## Slash Commands

Commands are workflows you trigger explicitly with `/`. Run them from within a Claude Code session.

### `/build [service]`

Rebuilds and restarts a Docker service after code changes.

```
/build kadb          → make build-kadb && make up-kadb
/build ss            → make build-ss && make up-ss
/build frontend      → rebuilds kadb-frontend
/build gateway       → rebuilds api-gateway
/build all           → make build (everything)
```

Accepts common aliases: `kadb-backend`, `backend`, `ss-backend`, `self-service`, `ms-ui`, `api-gateway`.

> **Why**: Python code is baked into Docker images. You must rebuild after every `.py` change. `/build` picks the right make target so you don't have to remember which one.

---

### `/status`

Health check all containers and show quick-access URLs.

```
/status
```

Shows: healthy/unhealthy containers, recent restart warnings, and direct links to:
- KADB UI: `http://kadb.epam.local` or `http://localhost:3000`
- SS Frontend: `http://localhost:3001`
- Neo4j Browser: `http://localhost:7474`
- API Gateway: `http://localhost:8080`

If any service is unhealthy, automatically shows its last 20 log lines.

---

### `/pipeline [project_key]`

Inspect the KG extraction pipeline for a KADB project.

```
/pipeline                    → list all active pipeline keys
/pipeline my_project_key     → detailed status for one project
```

Shows: Redis pipeline state (status, topics, communities, hierarchy), DB chunk counts (extracted vs total), whether the finalizer beat task will recover it on the next 5-minute tick.

> **Why**: The pipeline runs asynchronously across Celery workers. This command gives you a unified view without having to query Redis and Postgres separately.

---

### `/review [target]`

Full architecture-aware code review against project standards.

```
/review              → review staged changes (git diff --staged)
/review staged       → same as above
/review last-commit  → review the most recent commit
/review src/foo.py   → review a specific file
```

The review checks:
- Docker rebuild requirement (Python files in baked services)
- LLM/embedding factory compliance (no direct provider imports)
- API surface (user JWT vs service key planes)
- KG entity advisory locks
- Service key three-file sync
- Celery task reliability settings
- React/TypeScript standards (streaming, auth token storage, Zod schemas)
- Security (parameterized SQL, no hardcoded secrets, JWT validation)

Output: findings grouped as **CRITICAL** / **WARNING** / **SUGGESTION**, each with file:line citation and the corrected code. Ends with `APPROVED`, `APPROVED WITH SUGGESTIONS`, or `CHANGES REQUIRED`.

---

## Live Documentation (context7)

Every agent is instructed to fetch live, version-pinned documentation before implementing anything with a third-party library. You'll see this happen automatically:

```
Agent: "use context7"
→ Pulls current FastAPI / LangGraph / SQLAlchemy / React docs
→ Implements against the actual current API, not training-data assumptions
```

This prevents stale API usage (e.g. `@app.on_event` deprecated in FastAPI 0.93, `@root_validator` removed in Pydantic v2, LangGraph `NodeInterrupt` replaced by `interrupt()` in 0.2).

You can also trigger it yourself in any session:

```
use context7 to look up how AsyncPostgresSaver is configured in LangGraph 0.3
```

---

## Coding Standards (enforced by agents and review)

All standards live in `.claude/rules/`. Agents cross-reference these when implementing and reviewing.

| Rules file | Covers |
|-----------|--------|
| `rules/python-fastapi.md` | FastAPI lifespan, DI, SQLAlchemy 2.x async, Pydantic v2, JWT security, loguru, health endpoints, testing |
| `rules/genai-langgraph.md` | LangGraph state/checkpointers/interrupt, RAG chunking/retrieval/reranking, LLM calling, streaming SSE, tool calling, memory, cost tracking |
| `rules/celery-redis-postgres.md` | Celery idempotency, chord failure modes, visibility timeout, beat reliability, Redis key naming/TTL, advisory locks, zero-downtime migrations |
| `rules/react-typescript.md` | TypeScript strict config, Zod validation, API client architecture, streaming with fetch+ReadableStream, AbortController, useReducer for chat state, TanStack Query v5 |

### Top Rules Every Developer Must Know

**Python services (kadb-backend, ss-backend):**
- After editing `.py` files → `make build-X && make up-X` before testing. No exceptions.
- All LLM calls → `get_llm()` from `src.llm_client.llm_provider`. Never import provider libs directly.
- All embeddings → `embed_query()` / `embed_documents()` from `src.services.embedding_factory`.
- KG entity upserts → acquire `pg_advisory_xact_lock` before every SAVEPOINT.
- Celery tasks → always set `soft_time_limit`, `time_limit`, `max_retries`. Cap backoff at 15s.
- SQLAlchemy → `expire_on_commit=False`, `lazy="raise"` on all relationships, `select()` not `session.query()`.
- Pydantic → `model_dump()` not `.dict()`, `@model_validator(mode="after")` not `@root_validator`.

**Frontend (ms-ui):**
- TypeScript → `strict: true`, `noUncheckedIndexedAccess: true`. No `any`.
- Chat history → `GET conversations/{id}/messages` (not `/history`).
- Access token → module-level variable (memory), not `localStorage`.
- Streaming → `fetch` + `ReadableStream`, not `EventSource`. `AbortController` in `useRef`.
- All async results → discriminated union `{ status: 'success' | 'error' | 'loading' }`.
- API errors → normalize to `AppError` at client boundary. No silent `catch {}`.

**Service key sync (KADB ↔ SS):**
If `KADB_SERVICE_KEY` changes anywhere, update all three:
1. `ms-infra/.env`
2. `ss-backend/.env`
3. `ss-backend/config/app.yaml` → `knowledge.kadb.auth.service_key`

---

## MCP Servers

Configured in `.mcp.json` at the project root. Active for all developers.

| Server | Purpose |
|--------|---------|
| **context7** | Live library docs — FastAPI, LangGraph, SQLAlchemy, React, Celery, etc. Agents use this automatically. |
| **serena** | Semantic code navigation across the monorepo — symbol search, cross-service impact analysis, refactoring. |
| **gitlab-epam** | EPAM GitLab — create/review MRs, manage issues, check CI pipelines, browse wikis. Requires OAuth login on first use. |

> MCP servers activate when you start Claude Code. First use of gitlab-epam will prompt for OAuth authentication via browser.

---

## Typical Development Workflows

### Starting a new feature

```
You: "@kadb-dev add a new API endpoint to export a project's knowledge graph as GraphML"

→ Agent fetches FastAPI + NetworkX docs via context7
→ Implements with correct lifespan, Depends(), response_model, async session
→ Reminds you to run: make build-kadb && make up-kadb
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
→ Checks factory compliance, advisory locks, API surface, security
→ Returns: CHANGES REQUIRED
   CRITICAL [kadb-backend/src/tasks/new_task.py:45]: Missing soft_time_limit on Celery task
   WARNING  [kadb-backend/src/tasks/new_task.py:82]: No advisory lock before entity SAVEPOINT
```

### Implementing a LangGraph workflow

```
You: "@genai-dev implement a self-healing RAG node that retries with query expansion on empty retrieval"

→ Agent says "use context7" → pulls LangGraph 0.3 docs
→ Implements correct state schema with error/retry_count fields
→ Uses conditional edge with Literal return type
→ Sets asyncio.wait_for timeout on retrieval tool
→ Caps retry backoff at 15s
```

---

## File Structure Reference

```
managed-services/
├── CLAUDE.md                    ← Project rules (auto-loaded every session)
├── .mcp.json                    ← MCP server config (context7, serena, gitlab-epam)
└── .claude/
    ├── settings.json            ← Team hooks + permissions (committed)
    ├── agents/
    │   ├── kadb-dev.md          ← KADB backend specialist
    │   ├── ss-dev.md            ← SS backend specialist
    │   ├── genai-dev.md         ← LangGraph / RAG / LLM specialist
    │   ├── frontend-dev.md      ← React / TypeScript specialist
    │   └── ms-reviewer.md       ← Pre-merge code reviewer
    ├── commands/
    │   ├── build.md             ← /build [service]
    │   ├── status.md            ← /status
    │   ├── pipeline.md          ← /pipeline [project_key]
    │   └── review.md            ← /review [target]
    └── rules/
        ├── python-fastapi.md    ← FastAPI + SQLAlchemy + Pydantic v2 + security
        ├── genai-langgraph.md   ← LangGraph + RAG + LLM calling + streaming
        ├── celery-redis-postgres.md  ← Celery + Redis + PostgreSQL standards
        └── react-typescript.md  ← React + TypeScript + streaming UI
```

---

## Updating the Toolkit

The toolkit is only as useful as it is accurate. When you discover a new pattern, fix a bug caused by a wrong standard, or add a new service:

1. **Update the relevant rules file** in `.claude/rules/`
2. **Update the relevant agent** if the architectural constraint is service-specific
3. **Update `CLAUDE.md`** if it's a project-wide gotcha every developer must know

Submit updates as an MR so the whole team benefits.
