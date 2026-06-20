# Python / FastAPI Production Standards

> Applies to: kadb-backend, ss-backend, user-service
> Use `use context7` to pull live FastAPI / SQLAlchemy / Pydantic docs before implementing.

---

## FastAPI

### Lifespan — startup/shutdown
```python
# CORRECT: use lifespan= (FastAPI 0.93+)
@asynccontextmanager
async def lifespan(app: FastAPI):
    await db_pool.connect()
    yield
    await db_pool.disconnect()

app = FastAPI(lifespan=lifespan)
```
**NEVER** use `@app.on_event("startup")` — deprecated.

### Dependency Injection
- Use `Depends()` with `yield` for all resource-lifecycle dependencies (DB sessions, auth, rate limits).
- Use `Annotated` alias to avoid repeating `Depends()`:
  ```python
  DBSession = Annotated[AsyncSession, Depends(get_db)]
  ```
- **NEVER** create sessions inside route handlers directly.

### Request / Response Models
- Always set `response_model` on routes; use `response_model_exclude_unset=True`.
- Separate schemas: `ItemCreate` / `ItemUpdate` for input, `ItemRead` for output. Never reuse.
- Use `Query(min_length=1, max_length=100)` for constrained query params — no manual validation.

### Error Handling
- Single `ErrorResponse(detail, code, request_id)` Pydantic model — used everywhere.
- Register exception handlers **globally**, not inside routes.
- Never let 500s leak stack traces. Catch `Exception`, log `exc_info=True`, return generic 500.

### Background Tasks
- `BackgroundTasks` only for fire-and-forget short tasks. **Never** for durable/retriable work → use Celery.
- Pass **primitives** to background tasks, not DB session or ORM objects.

---

## Async Python

### Blocking the Event Loop — NEVER do this in `async def`
| Blocked | Use instead |
|---------|-------------|
| `requests.get()` | `httpx.AsyncClient` |
| `time.sleep(n)` | `await asyncio.sleep(n)` |
| Sync SQLAlchemy in async context | `AsyncSession` |
| Large file reads | `asyncio.to_thread` / `aiofiles` |

- `asyncio.to_thread()` only for CPU-bound or blocking-I/O with no async API.

---

## SQLAlchemy 2.x

### Engine Setup (once at startup)
```python
engine = create_async_engine(
    DATABASE_URL,
    pool_size=10, max_overflow=20,
    pool_pre_ping=True,   # prevents stale connection errors
    pool_recycle=300,     # safe in cloud; avoids idle TCP drops
)
async_session_factory = async_sessionmaker(engine, expire_on_commit=False)
#                                                  ^^^^ critical in async
```

### Session Scoping
- One session per request, always. Never share across requests or threads.
- `expire_on_commit=False` — without this, attribute access after `commit()` triggers a lazy load that fails in async.

### Relationships
- All relationships must be `lazy="raise"` in models. Catch accidental lazy loads at dev time.
- Load eagerly: `selectinload` (for collections), `joinedload` (for single FK).

### Queries — use 2.x style
```python
stmt = select(User).where(User.email == email).options(selectinload(User.roles))
result = await session.execute(stmt)
user = result.scalar_one_or_none()
```
**NEVER** use `session.query()` — legacy 1.x API.

### SAVEPOINT / Nested Transactions
```python
async with session.begin():
    session.add(parent)
    async with session.begin_nested():   # SAVEPOINT
        session.add(risky_child)         # rollback only child on failure
```

### Advisory Locks (PostgreSQL) — transaction-level only
```python
# transaction-level: auto-released on commit/rollback, safe with pools
await session.execute(text("SELECT pg_advisory_xact_lock(:key)"), {"key": lock_key})
```
- **NEVER** use `pg_advisory_lock` (session-level) when a connection pool is active — the lock outlives the transaction and poisons pooled connections.

---

## Pydantic v2

- `model_dump()` not `.dict()` (removed in v2)
- `model_dump(mode="json")` for JSON-safe types (dates as ISO strings, UUIDs as strings)
- `model_dump(exclude_unset=True)` for PATCH endpoints
- `@model_validator(mode="after")` not `@root_validator` (removed in v2)
- `@field_validator("field", mode="before")` for input coercion
- `computed_field` for derived properties included in serialization
- Mark secrets as `SecretStr`; access via `.get_secret_value()` only

---

## Security

- JWT: validate `exp`, `iss`, `aud` — never skip audience validation in multi-service systems.
- SQL: always parameterized — `text("... :param")` with `{"param": value}`. Never string interpolation.
- Secrets: `BaseSettings` from `pydantic-settings`, env-only. No secrets in defaults or `__repr__`.
- Rate limiting: `slowapi` per-endpoint; limit by user ID for authenticated endpoints.
- Input sanitization: Pydantic for structure; `nh3` for HTML fields.

---

## Observability

### Logging (loguru)
```python
# Production: JSON lines
logger.add(sys.stdout, format="{message}", serialize=True, level="INFO")

# Per-request correlation ID
with logger.contextualize(request_id=request_id):
    ...
```
**NEVER** use stdlib `logging` in new code.

### Health Endpoints — two separate
```python
@router.get("/health/live")   # liveness: process alive? Never touch DB.
async def liveness():
    return {"status": "ok"}

@router.get("/health/ready")  # readiness: can serve traffic? Check DB.
async def readiness(db: DBSession):
    await db.execute(text("SELECT 1"))
    return {"status": "ok"}
```

---

## Testing

- `asyncio_mode = "auto"` in `pyproject.toml` (pytest-asyncio 0.21+)
- SAVEPOINT rollback pattern for DB isolation — 10-50x faster than truncating
- `httpx.AsyncClient(transport=ASGITransport(app=app))` — not `TestClient` (breaks async lifespan)
- `factory_boy` + `SQLAlchemyModelFactory` for test data — never hand-craft fixture dicts
