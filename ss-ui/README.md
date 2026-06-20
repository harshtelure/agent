# Self-Service UI

Standalone React frontend for the Self-Service Agent (ChatOps).

## Quick Start

### Prerequisites

- Node.js 20 (recommended; Node 24 has a known `ajv` compatibility issue with react-scripts 5)
- Docker (for production builds)

### Local Development

```bash
cp .env.example .env.local
npm install --legacy-peer-deps
npm start
```

The dev server starts on **port 3001** by default.

### Build (production)

Use Docker for production builds (ensures Node 20 compatibility):

```bash
docker build -t ss-frontend:latest .
```

Or run via ms-infra:

```bash
cd ../ms-infra
make up-ss
```

## Project Structure

```
src/
├── components/         # Shared UI components (flat structure)
├── contexts/           # React contexts (Auth, Project, AppMode, Theme, Rbac)
├── icons/              # Custom SVG icons
├── pages/              # Route-level page components
│   ├── AuthPage/       # Login + Signup
│   ├── SelfServiceHomePage/  # Main chat interface
│   ├── WorkflowPage/   # Workflow view
│   ├── SSAdminPage/    # Admin panel
│   ├── TracesPage/     # Traces/observability
│   └── SettingsPage/   # User settings
├── services/
│   ├── api/            # API clients (auth, agent-chat, projects)
│   └── models/         # TypeScript data models
├── static/             # Static assets (images, etc.)
├── types/              # TypeScript type declarations
└── index.tsx           # App entry point with SS-only route tree
```

## API Routes

All API calls go through api-gateway → ss-backend:

| Action | Route |
|---|---|
| Login | `POST auth/login` |
| Signup | `POST auth/signup` |
| User details | `GET auth/user-details` |
| Projects | `GET project/` |
| Conversations | `GET/POST agent-chat/conversations` |
| History | `GET agent-chat/conversations/{id}/history` |
| Send message | `POST agent-chat/conversations/{id}/messages` |
| Approve action | `POST approve` |

## Environment Variables

| Variable | Default | Description |
|---|---|---|
| `REACT_APP_API_URL` | `/api/` | REST API base URL |
| `REACT_APP_CHAT_API_URL` | `/api/` | Chat/streaming API base URL |
| `SS_FRONTEND_PORT` | `3001` | Host port for Docker |

## Known Issues

- **Local builds with Node 24**: `react-scripts build` fails due to `ajv` version conflict with `fork-ts-checker-webpack-plugin`. Use Docker (Node 20) for production builds. TypeScript validation via `npx tsc --noEmit` works correctly.

