# /ui — MS-UI Development Guidance

Provides structured guidance for working on the ms-ui React frontend.

## Usage

```
/ui [topic]
```

**Topics:**
- `/ui theme` — UUI electric theme tokens, dark mode, SCSS patterns
- `/ui auth` — AuthContext, user object, RBAC checks
- `/ui org` — OrgContext, project switching, org membership
- `/ui chat` — Streaming chat UI, SSE, AbortController patterns
- `/ui build` — Rebuild and restart the frontend container
- `/ui component [name]` — Find and explain a specific component

---

## Quick Reference

### Theme tokens (light / dark)

| Token | Light | Dark |
|---|---|---|
| `--bg-primary` | `#F5F6FA` | `#1D1E26` |
| `--bg-secondary` | `#FFFFFF` | `#303240` |
| `--accent` | `#0A68F1` | `#0A68F1` |
| `--text-primary` | `#1D1E26` | `#FAFAFC` |
| `--text-secondary` | `#474A59` | `#ACAFBF` |
| `--status-success` | `#07A956` | `#07A956` |
| `--status-warning` | `#FCAA00` | `#FCAA00` |
| `--status-error` | `#FF4242` | `#FF4242` |

Font: `'Source Sans Pro', sans-serif` · Mono: `'Roboto Mono', monospace`
Radius: `--radius-sm: 3px` · `--radius-md: 6px` · `--radius-lg: 9px`

Dark mode: `[data-theme="dark"]` on `<html>`, toggled by `ThemeContext`. UUI dark overrides in `src/index.scss`.

### Auth / RBAC

```typescript
const { user, isAuthenticated } = useAuth();
const isSuperuser = user?.is_super_user === true;
const role = user?.projects_active_in.find(p => p.project_key === key)?.role_name;
const canUpload = role === 'admin' || role === 'editor';
```

User object source: kadb-backend `/api/v1/users/me` (includes org-level access).

### Org / Project switching

```typescript
const { selectedOrg } = useOrg();
const { selectedProject } = useProject();
```

`OrgSwitcherDropdown` drives both. User's org membership determines visible projects.

### Streaming chat

Use `fetch` + `ReadableStream` with `AbortController` in `useRef`. Cancel on unmount and re-submit. Event schema: `{ type: 'token' | 'done' | 'error', content?: string }`.

### Build

```bash
# From ms-infra/:
make build-kadb && make up-kadb
make logs-frontend
```

### Key files

| File | Purpose |
|---|---|
| `src/index.tsx` | App entry, providers, router |
| `src/index.scss` | Global CSS vars, dark overrides, UUI overrides |
| `public/index.html` | `<body class="uui-theme-electric">` |
| `src/contexts/ThemeContext.tsx` | `data-theme` toggle, localStorage persist |
| `src/contexts/AuthContext.tsx` | User state, login/logout |
| `src/contexts/OrgContext.tsx` | Org + project selection |
| `src/common/components/Menu/` | Left nav rail |
| `src/services/api/auth.ts` | Calls `/users/me` for user details |

### Rules

- Never mix UUI loveship/promo tokens with electric tokens
- All dark overrides under `[data-theme="dark"] .uui-theme-electric` in `index.scss`
- No `any` — use `unknown` + type guards
- SCSS Modules for all component styles
- Never change graph visualization styles during theme work
- Rebuild required after any code change (`make build-kadb && make up-kadb`)
