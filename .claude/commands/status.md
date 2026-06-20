Check the health of all managed-services containers and show a summary.

Run the following from `ms-infra/`:

1. Run `make status` to get the health check output
2. Run `docker ps --format "table {{.Names}}\t{{.Status}}\t{{.Ports}}"` to get port mappings

Then summarize:
- Which services are healthy vs unhealthy/down
- Any containers that have recently restarted (check for "Restarting" or recent start times)
- Quick-access URLs for healthy services:
  - KADB UI: http://kadb.epam.local or http://localhost:3000
  - KADB API: http://localhost:8080
  - SS Frontend: http://localhost:3001
  - SS API: http://localhost:9000
  - Neo4j Browser: http://localhost:7474
  - User Mgmt API: http://localhost:8002

If any service is unhealthy, show the last 20 lines of its logs automatically.
