# React / TypeScript Production Standards

> Applies to: ms-ui (kadb-frontend, ss-frontend)
> Use `use context7` to pull live React / TypeScript / TanStack Query docs before implementing.

---

## TypeScript Config (required)

```json
{
  "strict": true,
  "noUncheckedIndexedAccess": true,
  "noImplicitReturns": true,
  "exactOptionalPropertyTypes": true
}
```

`noUncheckedIndexedAccess` is the highest-impact addition — forces handling `undefined` on every array/object index.

### Rules
- **No `any`** — use `unknown` for external data, narrow with type guards or Zod.
- All async results use discriminated union:
  ```typescript
  type ApiResult<T> =
    | { status: 'success'; data: T }
    | { status: 'error'; code: string; message: string }
    | { status: 'loading' }
    | { status: 'idle' };
  ```
- Zod schema first, `z.infer<typeof Schema>` for the type — never define both separately.
- Validate at the API boundary once. Trust types inside the app — don't re-validate.

---

## React Patterns

### Custom Hooks
- One hook per domain concern, named after the domain: `useConversation`, `useStreamingMessage`.
- Hooks **own their cleanup** — every subscription, AbortController, timeout closed in return cleanup.
- **Never return raw `setState` setters** — return narrowly-typed action functions.
- Hooks with async work must expose a stable `abort` function via `useRef` (refs don't re-render).

### Context API
- Split contexts by update frequency: `AuthContext` (rarely), `ChatContext` (frequently), `UIPrefsContext` (rarely).
- Use **StateContext + DispatchContext split** to prevent dispatch consumers from re-rendering on every state change.
- Always write a typed accessor hook that throws if context is null:
  ```typescript
  export function useChatDispatch() {
    const ctx = useContext(ChatDispatchContext);
    if (!ctx) throw new Error('useChatDispatch must be inside ChatProvider');
    return ctx;
  }
  ```

### Memoization — only when needed
- `useMemo` / `useCallback` only when: prop to a `React.memo` child AND parent re-renders frequently, OR expensive computation (>1ms), OR context value object.
- **Do NOT memo by default** — adds complexity, hides bugs. Profile first.
- Use `eslint-plugin-react-hooks` with `exhaustive-deps` set to `error`.

### Component Structure
- Max 150 lines per component — extract hooks or child components beyond that.
- Composition over configuration: >5 boolean flags = split into composed primitives.
- Co-locate: `features/chat/ChatPanel.tsx`, `useChatPanel.ts`, `chatPanel.types.ts`, `chatPanel.test.tsx`.

---

## API Client

### Architecture
```
src/lib/api/
  client.ts        ← base fetch, auth headers, 401 refresh, error normalization
  chat.api.ts      ← chat endpoints + Zod schemas
  knowledge.api.ts ← KG endpoints + Zod schemas
  auth.api.ts      ← login, refresh, logout
```

- **Raw `fetch` never called directly in components or hooks** — always through typed client.
- All errors normalized to `AppError { code, message, retryable, context? }` at client boundary.
- Retry: exponential backoff with jitter, max 3 attempts, 5xx + 429 only. **Never retry 4xx. Never retry streams.**

### Authentication
```typescript
// Access token: module-level variable (memory only — not localStorage)
let accessToken: string | null = null;
export const getAccessToken = () => accessToken;
export const setAccessToken = (t: string) => { accessToken = t; };
```
- Refresh token: `sessionStorage` (not `localStorage`).
- Refresh singleton promise to prevent concurrent refresh race.
- Proactive silent refresh ~60s before `exp` — not reactive on 401.
- 401 in client: refresh → retry → clear tokens → redirect to `/login`.

---

## Streaming (SSE / Fetch)

- Use `fetch` + `ReadableStream`, **not** `EventSource` — `EventSource` is GET-only, no auth headers.
- `AbortController` in `useRef` (not state). Cancel on unmount and on re-submit:
  ```typescript
  const abortRef = useRef<AbortController | null>(null);
  // on submit:
  abortRef.current?.abort();
  abortRef.current = new AbortController();
  // on unmount:
  useEffect(() => () => { abortRef.current?.abort(); }, []);
  ```
- **Optimistic**: add user message + skeleton assistant bubble before first byte — never wait.
- State updates during streaming use functional updater to avoid stale closures.
- Throttle with `startTransition` if token rate > 30/sec — marks updates as non-urgent.
- Streaming errors: surface inline with retry button, **not** a toast.

---

## Chat UI

### Message State
- `useReducer` with explicit action types — not `useState` with array mutation:
  ```typescript
  type ChatAction =
    | { type: 'ADD_USER_MESSAGE'; message: Message }
    | { type: 'ADD_ASSISTANT_SKELETON'; id: string }
    | { type: 'APPEND_CHUNK'; id: string; delta: string }
    | { type: 'FINALIZE_MESSAGE'; id: string }
    | { type: 'SET_ERROR'; id: string; error: string }
  ```
- Message IDs: `crypto.randomUUID()` client-side **before** the network call.

### Scroll
- Auto-scroll only if user is already at bottom OR a new user message was just submitted.
- `behavior: 'instant'` during streaming — not `'smooth'` (races with new content).

### Virtualization
- Virtualize with `@tanstack/react-virtual` for >50 messages (supports dynamic heights).
- Keep the actively-streaming message outside the virtualizer — merge after `status === 'done'`.

### Error Boundaries
```
App
├── GlobalErrorBoundary
│   ├── AuthErrorBoundary
│   ├── ChatErrorBoundary
│   │   └── StreamingErrorBoundary (per-message)
│   └── GraphErrorBoundary (KG viz)
```
- Use `react-error-boundary` package (hooks-based reset).
- Error boundaries do NOT catch async errors — use discriminated union results at hook layer.
- Partial stream: mark as `status: 'partial'`, show content + retry button. Never discard.

---

## Data Fetching

- **TanStack Query v5** for all GET REST data — handles deduplication, caching, background refresh.
- Custom hooks for mutations and streaming — TanStack Query mutation model doesn't compose well with async generators.
- Typed const query key factory:
  ```typescript
  export const queryKeys = {
    conversations: () => ['conversations'] as const,
    conversation: (id: string) => ['conversations', id] as const,
  } as const;
  ```
- Stale times: conversation list 30s, message history 5min, KG nodes 10min.
- Prefetch on hover of conversation list items.

---

## Performance

- `React.lazy` + `Suspense` for every route-level component.
- KG visualization libraries (Cytoscape, D3, React Flow) must be dynamically imported — large bundles.
- Bundle budget: main chunk < 250KB gzipped. Run `vite-bundle-analyzer` on significant dep additions.
- Named imports only — never `import * as _` from icon/utility libraries.

---

## Toasts (sonner)

- Toasts for ephemeral, non-critical feedback only.
- Severity:
  - Network timeout/503: auto-dismiss 4s
  - 401 redirect: no toast — redirect silently
  - Stream interrupted: inline error with retry (not toast)
  - File upload failure: toast with filename + reason, persist until dismissed
