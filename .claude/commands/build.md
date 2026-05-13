Build and restart a managed-services Docker service after code changes.

Argument: $ARGUMENTS (service name)

Determine the correct make commands based on the service name provided:

| Input | Commands to run |
|-------|----------------|
| `kadb`, `kadb-backend`, `backend` | `make build-kadb && make up-kadb` |
| `ss`, `ss-backend`, `self-service` | `make build-ss && make up-ss` |
| `frontend`, `kadb-frontend`, `ms-ui` | `make build-kadb` then recreate `kadb-frontend` |
| `ss-frontend` | `make rebuild-ss-ui` |
| `gateway`, `api-gateway` | `docker compose build api-gateway && docker compose up -d api-gateway` |
| `user-service`, `user-mgmt` | Build user-service image and recreate container |
| `all` | `make build` |

All commands must be run from `ms-infra/` directory.

Steps:
1. Run the appropriate build command(s)
2. Wait for the build to complete
3. Run the appropriate up/recreate command
4. Verify the container is healthy (check `docker ps` output)
5. Report which service was rebuilt and its current status

If no argument is provided, ask the user which service they want to rebuild.
