## What does this PR do?

<!-- One-sentence summary of the change -->

## Affected services

<!-- Check all that apply -->
- [ ] kadb-backend
- [ ] ss-backend (self-service)
- [ ] ms-ui (KADB frontend)
- [ ] ss-ui (self-service frontend)
- [ ] user-service
- [ ] api-gateway
- [ ] ms-infra (docker-compose / env / Makefile)

## Type of change

- [ ] Bug fix
- [ ] New feature
- [ ] Config / infra change
- [ ] Refactor

## Checklist

- [ ] Rebuilt affected images locally (`make build-ss` / `make build-kadb`) and verified the fix
- [ ] `make status` shows all services healthy after the change
- [ ] If KADB service key was rotated: updated `ms-infra/.env`, `ss-backend/.env`, and `ss-backend/config/app.yaml`
- [ ] If new env vars added: updated `ms-infra/.env.example` and documented in CONTRIBUTING.md
- [ ] If API path changed between user API (`/api/v1/`) and service API (`/service/v1/`): verified correct auth header is used
- [ ] Commit message does not include Claude co-author line

## How to test

<!-- Steps a reviewer can follow to verify this locally -->
1.
2.
