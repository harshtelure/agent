# GenAI / LangGraph / LangChain Production Standards

> Applies to: kadb-backend (agentic RAG), ss-backend (RCA orchestration)
> Use `use context7` to pull live LangGraph / LangChain docs before implementing.

---

## LangGraph State

### Schema
- Use `TypedDict` by default. `dataclass` only when you need `field(default_factory=...)`.
- Always annotate list fields with **reducers** — default is `replace` (silently drops parallel writes):
  ```python
  from langgraph.graph import add_messages
  messages: Annotated[list, add_messages]
  ```
- Keep state **flat**. Nested dicts require custom reducers and are opaque to diffing.
- Every production graph state must have `error: str | None` and `retry_count: int`.
- **Never** store raw document blobs in state — store chunk IDs / references only.

### Checkpointers
- **Production**: `AsyncPostgresSaver`. `MemorySaver` is for unit tests only.
- Call `checkpointer.setup()` in FastAPI `lifespan` (idempotent DDL migration).
- Always pass `thread_id` and `checkpoint_ns` in every graph invocation config.
- Set a DB-level TTL policy on checkpoint rows (7 days interactive, 30 days audit).

### Interrupt / Resume (LangGraph ≥ 0.2)
```python
from langgraph.types import interrupt
decision = interrupt({"question": "Approve?", "payload": state["plan"]})

# Resume:
await graph.ainvoke(Command(resume=user_response), config=config)
```
- **Never** re-invoke with original input after interrupt — re-executes from start.
- Store interrupt payload in your session DB too — frontend needs it after page refresh.

---

## LangGraph Graph Design

### Node Rules
- **One node = one LLM call or one external I/O**. Never combine.
- Nodes must be stateless functions. Inject shared resources via `config["configurable"]`.
- Pure transformations (formatting, filtering) go in helpers, not separate nodes.

### Conditional Edges
- Edge functions must be **pure and synchronous** — no I/O, no LLM calls.
- Use `Literal` return types for static validation:
  ```python
  def route(state: State) -> Literal["generate", "clarify", "error_handler"]: ...
  ```
- Every return value **must** map to a node — missing mappings cause silent graph termination.

### Error Recovery
- Dedicated `error_handler` node in every graph.
- Nodes catch exceptions, write to `state["error"]`, and return — router decides recovery.
- `max_retries` constant in graph config, not hardcoded in nodes.
- Exponential backoff for rate limits: `await asyncio.sleep(2 ** state["retry_count"])`.

### Subgraphs
- Extract recurring patterns (retrieve → rerank → generate) into compiled, independently-tested subgraphs.
- Subgraph state must be scoped via `input_schema` / `output_schema`.

---

## LangChain LCEL

- LCEL (`|`) for linear pipelines only. Use LangGraph for branching / looping / state.
- Name every step: `.with_config(run_name="step_name")` — essential for LangSmith cost attribution.
- **Always** use `ainvoke` / `astream` in FastAPI — never sync `invoke`.
- `.with_retry()` at the **LLM level**, not chain level. Only retries the model call.
- `.with_fallbacks([backup_llm])` for provider failover: DIAL → Copilot → Bedrock Claude.

### Streaming Events
```python
async for event in chain.astream_events(input, version="v2"):
    if event["event"] == "on_chat_model_stream":
        yield event["data"]["chunk"].content
```
Use `version="v2"` — provides full lineage metadata.

---

## RAG Pipeline

### Chunking
- Default: `RecursiveCharacterTextSplitter`, `chunk_size=512–1024` tokens, `chunk_overlap=10–15%`.
- Narrative docs: `SemanticChunker` (topic boundaries matter more than fixed size).
- Structured data (tables, code): embed whole unit — do not split.
- Store parent + child chunks. Retrieve by child, return parent to LLM (parent-document pattern).
- Required metadata per chunk: `source_id`, `chunk_index`, `doc_type`, `created_at`, `embedding_model`.

### Retrieval
- **MMR** for redundant sources: `lambda_mult=0.5`, `fetch_k=20`, return `k=6`.
- Similarity threshold: `0.75` cosine (normalized). Log when fewer than 2 chunks pass — index quality signal.
- Hybrid search (BM25 + dense) for keyword-heavy domains: `weights=[0.4, 0.6]`.
- Query expansion: generate 3–5 alternative phrasings, retrieve for each, deduplicate by chunk ID, rerank merged set.

### Reranking
- Always rerank: retrieve `k=20`, rerank to `top_k=5`.
- Cross-encoder rerankers outperform embedding similarity for final selection.
- Latency-sensitive (&lt;2s): `FlashrankRerank` (local). Accuracy-critical: Cohere Rerank.
- Discard chunks with rerank score &lt; 0.1.

---

## LLM Calling

### Structured Output
```python
# Use with_structured_output — handles prompt, parsing, retry on failure
llm_structured = llm.with_structured_output(RCAResult, method="json_mode")
result: RCAResult = await llm_structured.ainvoke(prompt)
```
- Use `bind_tools` only when the model must **choose** which tools to call.
- Keep output schemas flat — nested models increase parse failure rates.
- **Log the raw LLM string before parsing** — essential for diagnosing schema breaks in prod.

### Token Management
- Set `max_tokens` explicitly on every call. Never rely on provider defaults.
- Track `response.usage_metadata` and emit as metrics (tagged by model, provider, node, user).
- Context window guard: count tokens before sending. If `prompt + max_tokens > context_window * 0.9`, truncate least-relevant chunks first.

### Temperature by Task
| Task | Temperature |
|------|-------------|
| Classification, extraction, structured output | 0.0 |
| Summarization, rewriting | 0.3 |
| Planning, chain-of-thought | 0.5 |
| Creative / suggestions | 0.7–0.9 |

- `temperature=0.0` for any node feeding a conditional edge — routing needs determinism.

---

## Memory

### Short-term (messages)
- Trim before LLM call with `trim_messages(strategy="last", include_system=True)` — keeps full history in state.
- Use `RemoveMessage` for summarization pruning — never delete mid-graph.
- `add_messages` reducer deduplicates by ID — critical for streaming/retry correctness.

### Long-term (vector store)
- Namespace by `(user_id, memory_type)` — prevents cross-user leakage.
- Write to long-term store **after** graph completion, not during — avoids partial-write on interrupt.

---

## Streaming (FastAPI SSE)

```python
@router.post("/chat/stream")
async def stream(request: ChatRequest):
    async def generate():
        try:
            async for event in graph.astream_events(..., version="v2"):
                if event["event"] == "on_chat_model_stream":
                    chunk = event["data"]["chunk"].content
                    if chunk:
                        yield f"data: {json.dumps({'type': 'token', 'content': chunk})}\n\n"
            yield f"data: {json.dumps({'type': 'done'})}\n\n"
        except asyncio.CancelledError:
            await cleanup()
            raise

    return StreamingResponse(
        generate(),
        media_type="text/event-stream",
        headers={"X-Accel-Buffering": "no", "Cache-Control": "no-cache"},
    )
```

- **`X-Accel-Buffering: no`** — required or Nginx buffers the entire response.
- Emit heartbeat (`{"type":"ping"}`) every 15–30s — prevents proxy idle timeout kills.
- Typed event schema: `token | tool_start | tool_end | error | done`.
- Handle `asyncio.CancelledError` in generator for clean disconnect.

---

## Production Concerns

### Cost Tracking
- Emit per-call cost metrics: `input_tokens`, `output_tokens`, tagged by model/provider/node/user.
- Per-user token budgets in Redis with TTL = billing period. Check before each LLM call.

### Latency Budgets
| Operation | Budget |
|-----------|--------|
| Embedding lookup | &lt;100ms |
| Vector search | &lt;200ms |
| Reranking (local) | &lt;300ms |
| Single LLM call | &lt;8s |
| Full RAG pipeline | &lt;12s |
| Full agentic graph | &lt;30s |

Wrap graph invocations with `asyncio.timeout(budget_seconds)`.

### Hallucination Mitigation
- Citation-forcing: instruct model to append `[source: chunk_id]` on claims. Verify chunk IDs exist in retrieved set.
- Self-consistency: run high-stakes outputs 2–3 times, flag divergence for human review.

---

## Tool Calling

### Tool Definitions
- Description = "Use this when..." (routing signal), not "This tool does..." (description).
- `verb_noun` naming: `search_knowledge_base`, `get_incident_details`.
- Max 10–12 tools per agent. Beyond this → use router + sub-agent with smaller tool set.
- Use `@tool(args_schema=InputModel)` with explicit Pydantic schema — don't rely on docstring parsing.

### Error Handling in Tools
- Tools **must never raise unhandled exceptions** — return a structured error string.
- Use `ToolNode` from `langgraph.prebuilt` — handles parallel execution and `ToolMessage` construction.
- Set `asyncio.wait_for(coro, timeout=10.0)` on every tool with external I/O.

---

## Provider Notes (This Project)

| Provider | Use for | Notes |
|----------|---------|-------|
| **DIAL** (Azure OpenAI) | Primary inference | Pin deployment name, not model name. Supports streaming. `api-key` header, not `Authorization: Bearer`. |
| **Copilot** | Fast classification, routing | Lower latency/cost. Lower RPM limits. |
| **Bedrock Claude** | Long-context, document-heavy | Best for >32k token tasks. Different streaming event format — verify `astream_events` parsing. |

Always use `get_llm()` factory in `llm_provider.py` — never instantiate providers directly in nodes.
