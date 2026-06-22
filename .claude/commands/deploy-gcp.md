Deploy managed-services to GCP. Packages repo(s), uploads to GCS, triggers redeploy on the VM via IAP SSH.

Argument: $ARGUMENTS (optional — service/repo name for partial deploy, or empty for full deploy)

## Steps

### 0. Pre-flight checks

Check `gcloud auth list` to confirm an active account. If not authenticated, tell the user:
```
gcloud auth login
gcloud auth application-default login
```

Check Terraform outputs are available:
```bash
cd ms-infra/terraform/gcp/environments/gcp-prod && terraform output -raw instance_name
```
If this fails, infrastructure hasn't been provisioned. Tell the user to run:
```bash
cd ms-infra/terraform/gcp/environments/gcp-prod
terraform init && terraform apply
```

### 1. Determine deploy scope

| Argument | Action |
|----------|--------|
| empty / `all` | `make deploy-gcp` (all repos) |
| `kadb`, `kadb-backend` | `make deploy-gcp-repo REPO=kadb-backend` |
| `ss`, `ss-backend`, `self-service` | `make deploy-gcp-repo REPO=ss-backend` |
| `frontend`, `ms-ui` | `make deploy-gcp-repo REPO=ms-ui` |
| `ss-ui` | `make deploy-gcp-repo REPO=ss-ui` |
| `infra`, `ms-infra` | `make deploy-gcp-repo REPO=ms-infra` |
| `gateway`, `api-gateway` | `make deploy-gcp-repo REPO=api-gateway` |
| `user-service`, `user-mgmt` | `make deploy-gcp-repo REPO=user-service` |

All `make` commands must be run from `ms-infra/`.

### 2. Run deploy

Run the appropriate command and stream output to the user.

Expected output pattern:
- `Packaging <repo>...` — git archive running
- `Uploading <repo> → gs://...` — GCS upload
- `Triggering redeploy on <vm>...` — IAP SSH connecting
- On the VM: `Building images...` then `Starting services...` then `=== Redeploy complete ===`

### 3. Post-deploy verification

After `=== Redeploy complete ===`, run:
```bash
cd ms-infra/terraform/gcp/environments/gcp-prod
EXTERNAL_IP=$(terraform output -raw external_ip)
ZONE=$(terraform output -raw zone)
PROJECT=$(terraform output -raw project_id)
VM=$(terraform output -raw instance_name)
```

Report to the user:
- **EPAM VPN access**: `http://<external_ip>` (requires EPAM VPN)
- **IAP tunnel** (no VPN needed): `gcloud compute start-iap-tunnel <vm> 80 --local-host-port=localhost:8080 --zone=<zone> --project=<project>`
- **SSH**: `gcloud compute ssh <vm> --tunnel-through-iap --zone=<zone> --project=<project>`

### 4. If deploy fails

Common failure modes:
- **IAP auth error** — run `gcloud auth login` then retry
- **GCS upload fails** — run `gcloud auth application-default login`
- **Terraform output fails** — Terraform not applied; run `terraform apply` first
- **VM build fails** — SSH into VM and check: `gcloud compute ssh <vm> --tunnel-through-iap --zone=<zone> --project=<project> -- 'tail -100 /data/logs/kadb-redeploy.log'`
- **Services not healthy after deploy** — check logs via IAP SSH: `bash /data/scripts/redeploy.sh` (re-runs safely)

### 5. Secrets not set

If you see `WARNING: <secret> not set` in the VM log, tell the user to populate the Secret Manager secret:
```bash
# Example for kadb-backend env file:
gcloud secrets versions add kadb-env-kadb-backend --data-file=kadb-backend/.env --project=<project>
# Then re-run redeploy:
gcloud compute ssh <vm> --tunnel-through-iap --zone=<zone> --project=<project> -- 'bash /data/scripts/redeploy.sh'
```

## Secret Manager Layout

| Secret ID | Content |
|-----------|---------|
| `kadb-env-kadb-backend` | Full `kadb-backend/.env` file contents |
| `kadb-env-ms-infra` | Full `ms-infra/.env` file contents |
| `kadb-env-user-service` | Full `user-service/.env` file contents |
| `kadb-env-ss-backend` | Full `ss-backend/.env` file contents |
| `kadb-env-ms-ui` | Full `ms-ui/.env` file contents |

## Terraform Outputs Reference

| Output | Use |
|--------|-----|
| `external_ip` | Static public IP (EPAM VPN access) |
| `instance_name` | VM name for gcloud commands |
| `zone` | GCP zone |
| `project_id` | GCP project |
| `artifacts_bucket` | GCS bucket holding repo tarballs |
| `registry_url` | Artifact Registry URL for Docker images |
| `ssh_iap_command` | Ready-to-run IAP SSH command |
| `http_iap_tunnel_command` | Ready-to-run IAP HTTP tunnel command |
| `secrets_to_populate` | `gcloud` commands to populate all secrets |
