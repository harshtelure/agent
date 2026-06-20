# Celery + Redis + PostgreSQL Production Standards

> Applies to: kadb-backend worker/beat tasks
> Use `use context7` to pull live Celery / SQLAlchemy / redis-py docs before implementing.

---

## Celery Task Design

### Idempotency (non-negotiable)
- Every task MUST be idempotent — broker can deliver more than once.
- Use database-level guards: `INSERT ... ON CONFLICT DO NOTHING` or upsert. Never pre-check then insert (TOCTOU race).
- External side effects (email, webhook): use **outbox table** pattern — write intent in same DB transaction, deliver via separate task.
- Task arguments must be **serializable primitives** (int, str, UUID-as-string, dict). Never ORM objects.

### Time Limits
- Every task must declare `soft_time_limit` and `time_limit`:
  ```python
  @app.task(bind=True, soft_time_limit=240, time_limit=270)
  ```
- `soft_time_limit` raises `SoftTimeLimitExceeded` (catchable). `time_limit` sends SIGKILL.

### Retries
- Set `max_retries=3–5` on every task. **Never** leave unlimited.
- Retry only transient errors (network timeout, DB connection, rate limit). Let permanent errors go to `on_failure`.
- Exponential backoff capped at 15s:
  ```python
  raise self.retry(exc=exc, countdown=min(2 ** self.request.retries * 30, 15))
  ```

### Chord / Group / Chain
- **Chain**: failure in any step propagates. Always attach `.on_error()` on critical chains.
- **Group**: subtasks run in parallel; partial failures don't stop others — check each result.
- **Chord**: callback fires only after ALL group tasks succeed. If any fail, callback receives exception. **Set `acks_late=True` + `reject_on_worker_lost=True`** or chords can hang forever on worker death.
- Chord result TTL must be `>` chord execution time. Set `result_expires >= 2× max_runtime`.
- Never nest chords — quadratic result-backend overhead.

---

## Celery Reliability Settings (Required Defaults)

```python
# celery_config.py
task_acks_late = True                    # ACK after return, not on receipt
task_reject_on_worker_lost = True        # NACK + requeue on SIGKILL/OOM
task_acks_on_failure_or_timeout = True   # ACK on exception (prevents poison loops)
task_max_retries = 5
result_expires = 3600
broker_transport_options = {
    "visibility_timeout": 300,           # must be > longest task runtime
}
```

### Visibility Timeout
- Must be **greater than the longest task's expected runtime**.
- If a task takes 5+ minutes, set to at least 600s. Our project uses 300s with finalizer beat for recovery.
- Default Redis visibility_timeout is 3600s — never leave at default without measuring task durations.

### Task Routing
- Minimum queues: `default`, `high_priority`, `long_running`, `beat`.
- Configure via `task_routes` in config — not `apply_async(queue=...)` scattered in code.
- Dedicate workers to `long_running` with `--concurrency=1` to prevent starving short tasks.

---

## Celery Beat

- **Run exactly one beat instance**. Multiple instances double-fire every periodic task.
- In containers: deployment `replicas: 1`, no horizontal scaling on beat pod.
- Use `celery-redbeat` (Redis-backed) or `django-celery-beat` — never the default pickle file in containerized environments.
- For tasks that must not run concurrently, use a **Redis lock inside the task body**:
  ```python
  lock = redis.set(f"task_lock:{task_name}", "1", nx=True, px=lock_ttl_ms)
  if not lock:
      return   # already running
  try:
      do_work()
  finally:
      redis.delete(f"task_lock:{task_name}")
  ```
- `crontab` for wall-clock times (midnight cleanup). `timedelta` for cadence-based tasks.
- Never schedule intervals < 30s in beat — use a long-running loop or Redis stream consumer instead.

---

## Redis

### Key Naming
- Pattern: `{service}:{domain}:{entity}:{id}:{field}` — e.g., `kadb:pipeline:project:abc123:status`
- Separator: `:` (Redis convention, compatible with RedisInsight)
- Maintain a registry of all key patterns with: type, TTL, owner service, eviction policy.

### TTL Policy (non-negotiable)
- **Every key written by application code must have an explicit TTL.** No TTL = memory leak.
- TTL categories: session/context 1800–86400s, task locks 2× max runtime, rate limit windows = window size, result backend 3600s.
- Use `EXPIREAT` for wall-clock expiry (quota resets). Use `EXPIRE` for relative TTL.

### Pipelines
- Use `pipeline()` for 3+ independent sequential commands (single round-trip):
  ```python
  pipe = redis.pipeline(transaction=False)  # no atomicity overhead unless needed
  pipe.set("k1", "v1", ex=300)
  pipe.set("k2", "v2", ex=300)
  pipe.execute()
  ```
- Use `pipeline(transaction=True)` only when atomicity is required.

### Pub/Sub vs Streams
- **Streams** (`XADD`/`XREADGROUP`): durable, survives restarts, supports consumer groups → use for job events, pipeline status.
- **Pub/Sub**: ephemeral fan-out, message loss acceptable → live UI push, dashboard refresh only.
- Progress reporting: Redis Stream keyed by job ID, `MAXLEN ~1000`, TTL via periodic cleanup.

### Connection Pool
```python
pool = redis.ConnectionPool.from_url(
    REDIS_URL,
    max_connections=20,       # workers × max_concurrent_calls + headroom
    socket_timeout=5,         # prevent hung workers on Redis failure
    socket_connect_timeout=2,
)
r = redis.Redis(connection_pool=pool)
```
- **Never** create a new `Redis()` client per request — each creates a new TCP connection.

---

## PostgreSQL Advisory Locks

- **Always use transaction-level locks** (`pg_advisory_xact_lock`) when a connection pool is active.
- Session-level locks (`pg_advisory_lock`) are **dangerous with pools** — lock outlives the transaction.
- Lock key design: `int(hashlib.md5(name.encode()).hexdigest()[:16], 16) % (2**31)`.
- Maintain a central registry of lock names → integers to detect collisions.
- Deadlock detection: catch `OperationalError` with PG code `40P01`, retry with backoff.
- Always acquire locks in **consistent order** across all code paths to prevent deadlocks.

---

## PostgreSQL Connection Pooling

### Pool Sizing (per process)
```python
# For Celery prefork workers (one task at a time per process):
pool_size = 1
max_overflow = 2

# For FastAPI workers (multiple concurrent requests):
pool_size = ceil(pgbouncer_pool / num_worker_processes)
max_overflow = pool_size
```

### Required Settings
```python
create_async_engine(
    url,
    pool_pre_ping=True,    # validate before checkout — prevents stale connection errors
    pool_recycle=300,      # safe in cloud; avoids TCP idle drops (AWS RDS, GCP)
    pool_timeout=30,       # raise PoolTimeout instead of hanging
    pool_size=10,
    max_overflow=20,
)
```

- Always use context managers for sessions — never manual `db.close()` in `finally`.
- `NullPool` only for migration scripts, not production APIs.

---

## Database Migrations (Alembic)

- Every migration must have a tested `downgrade()` function.
- Never modify a migration applied to any shared environment — write a new one.
- One logical change per migration file. Don't bundle add column + backfill + add index.

### Zero-Downtime Rules
| Operation | Safe? | Pattern |
|-----------|-------|---------|
| Add nullable column (no default) | ✅ Always | Direct ALTER |
| Add NOT NULL with constant default | ✅ PG 11+ | Direct ALTER |
| Add NOT NULL with volatile default | ⚠️ | 3-phase: add nullable → backfill via Celery → set NOT NULL |
| Add index | ⚠️ | `CREATE INDEX CONCURRENTLY` only |
| Rename column | ❌ | Add new → backfill → switch code → drop old |
| Drop column | ⚠️ | Deploy code that ignores column first, then drop |
| Add FK | ⚠️ | Use `NOT VALID` + separate `VALIDATE CONSTRAINT` |

```python
# Always use CONCURRENTLY for indexes in Alembic:
op.create_index("idx_name", "table", ["col"], postgresql_concurrently=True)
# Must be outside a transaction — add with op.get_context().autocommit_block()
```

---

## Background Job Status Tracking

### Jobs Table (Postgres — source of truth)
```sql
CREATE TABLE jobs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    task_name TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending',   -- pending|running|success|failed|cancelled
    input_args JSONB,
    result JSONB,
    error TEXT,
    progress INT DEFAULT 0,
    celery_task_id TEXT,
    created_at TIMESTAMPTZ DEFAULT now(),
    started_at TIMESTAMPTZ,
    completed_at TIMESTAMPTZ,
    created_by UUID REFERENCES users(id)
);
CREATE INDEX ON jobs(status, created_at);
CREATE INDEX ON jobs(celery_task_id);
```

### Cancellation
- Soft cancel: DB flag `cancelled=true` + checkpoint polling inside task body. Never rely solely on `revoke()`.
- `revoke(task_id, terminate=True)` for immediate hard stop — always pair with cleanup handler.

### Fan-Out
- Store parent/child job relationships in Postgres, not just Celery chord state — chords are not queryable.
- Large fan-outs (>1000 children): dispatch in batches of 100 via `chain` of chunks.
- Drive completion tracking from Postgres polling, not chord callbacks — survives restarts.
