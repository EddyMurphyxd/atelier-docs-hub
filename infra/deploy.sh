#!/usr/bin/env bash
# ─────────────────────────────────────────────────────────────────────────────
# deploy.sh — One-command deploy to AWS (ECS Fargate + RDS + S3)
#
# Usage:
#   ./infra/deploy.sh                          # full stack deploy
#   ./infra/deploy.sh --frontend-only          # rebuild & redeploy frontend only
#   ./infra/deploy.sh --mcp-only               # rebuild & redeploy MCP server only
#   ./infra/deploy.sh --destroy                # tear down all infra
#
# --frontend-only is fast (~2 min) and does NOT restart MCP/backend.
# Use it to rebake VITE_MCP_SERVER_URL when the public MCP URL changes:
#   VITE_MCP_SERVER_URL=https://example.workers.dev/mcp ./infra/deploy.sh --frontend-only
#
# HTTPS for /mcp is fronted by a Cloudflare Worker that reverse-proxies to
# the ALB. The Worker URL is stable across deploys, so VITE_MCP_SERVER_URL
# defaults to MCP_PUBLIC_URL below — override only if the Worker is renamed.
#
# Prerequisites:
#   - aws CLI configured (aws sts get-caller-identity must work)
#   - terraform >= 1.9 on PATH
#   - docker on PATH with buildx support
#   - pnpm bootstrap already run (so .dev/keys/ exist)
# ─────────────────────────────────────────────────────────────────────────────
set -euo pipefail

REPO_ROOT="$(cd "$(dirname "$0")/.." && pwd)"
TF_DIR="$REPO_ROOT/infra/terraform"
REGION="${AWS_REGION:-us-east-1}"
ACCOUNT_ID="$(aws sts get-caller-identity --query Account --output text)"
TAG="$(git -C "$REPO_ROOT" rev-parse --short HEAD)"
CLUSTER_NAME="ai-content-prod-cluster"

# Stable HTTPS endpoints (Cloudflare Workers reverse-proxying the ALB):
#   APP_PUBLIC_URL — UI + /api/* + /auth/* + /s/* (everything except /mcp).
#   MCP_PUBLIC_URL — /mcp* only; kept on its own Worker so MCP traffic and
#                    rate-limit budgets are isolated from regular browser hits.
APP_PUBLIC_URL="${APP_PUBLIC_URL:-https://atelier-artihub.vladislav-fang.workers.dev}"
MCP_PUBLIC_URL="${MCP_PUBLIC_URL:-https://arthub-mcp.vladislav-fang.workers.dev}"

# ── Colour helpers ─────────────────────────────────────────────────────────
info()  { echo -e "\033[1;34m[deploy]\033[0m $*"; }
ok()    { echo -e "\033[1;32m[deploy]\033[0m $*"; }
die()   { echo -e "\033[1;31m[deploy]\033[0m $*" >&2; exit 1; }

# ── Frontend-only mode ────────────────────────────────────────────────────
if [[ "${1:-}" == "--frontend-only" ]]; then
  info "Frontend-only deploy — MCP/backend will NOT be restarted"

  : "${VITE_MCP_SERVER_URL:=$MCP_PUBLIC_URL}"
  ok "Using VITE_MCP_SERVER_URL=$VITE_MCP_SERVER_URL"

  cd "$TF_DIR"
  ECR_FRONTEND="$(terraform output -raw ecr_frontend_uri)"
  ECR_BACKEND="$(terraform output -raw ecr_backend_uri)"
  ECR_MCP="$(terraform output -raw ecr_mcp_uri)"

  info "Logging into ECR …"
  aws ecr get-login-password --region "$REGION" \
    | docker login --username AWS --password-stdin "${ACCOUNT_ID}.dkr.ecr.${REGION}.amazonaws.com"

  cd "$REPO_ROOT"
  info "Building frontend with VITE_MCP_SERVER_URL=$VITE_MCP_SERVER_URL …"
  docker buildx build \
    --platform linux/amd64 \
    --no-cache \
    --file "apps/frontend/Dockerfile" \
    --build-arg "VITE_MCP_SERVER_URL=$VITE_MCP_SERVER_URL" \
    --tag "$ECR_FRONTEND:$TAG" \
    --tag "$ECR_FRONTEND:latest" \
    --push \
    .
  ok "frontend pushed → $ECR_FRONTEND:$TAG"

  JWT_PRIVATE_KEY="$(cat "$REPO_ROOT/.dev/keys/private.pem")"
  JWT_PUBLIC_KEY="$(cat "$REPO_ROOT/.dev/keys/public.pem")"

  cd "$TF_DIR"
  terraform apply -auto-approve -input=false \
    -target=aws_ecs_task_definition.frontend \
    -target=aws_ecs_service.frontend \
    -var="db_password=${TF_VAR_db_password:?set TF_VAR_db_password}" \
    -var="jwt_private_key=$JWT_PRIVATE_KEY" \
    -var="jwt_public_key=$JWT_PUBLIC_KEY" \
    -var="backend_image=$ECR_BACKEND:latest" \
    -var="frontend_image=$ECR_FRONTEND:$TAG" \
    -var="mcp_image=$ECR_MCP:latest" \
    -var="frontend_public_url=$APP_PUBLIC_URL"

  aws ecs update-service \
    --region "$REGION" \
    --cluster "$CLUSTER_NAME" \
    --service "ai-content-prod-frontend" \
    --force-new-deployment \
    --query 'service.serviceName' --output text

  echo ""
  ok "Frontend redeployed."
  ok "  UI:         $APP_PUBLIC_URL"
  ok "  MCP URL:    $VITE_MCP_SERVER_URL"
  exit 0
fi

# ── MCP-only mode ────────────────────────────────────────────────────────
if [[ "${1:-}" == "--mcp-only" ]]; then
  info "MCP-only deploy — frontend/backend will NOT be restarted"

  cd "$TF_DIR"
  ECR_FRONTEND="$(terraform output -raw ecr_frontend_uri)"
  ECR_BACKEND="$(terraform output -raw ecr_backend_uri)"
  ECR_MCP="$(terraform output -raw ecr_mcp_uri)"

  info "Logging into ECR …"
  aws ecr get-login-password --region "$REGION" \
    | docker login --username AWS --password-stdin "${ACCOUNT_ID}.dkr.ecr.${REGION}.amazonaws.com"

  cd "$REPO_ROOT"
  info "Building MCP server …"
  docker buildx build \
    --platform linux/amd64 \
    --no-cache \
    --file "packages/mcp-server/Dockerfile" \
    --tag "$ECR_MCP:$TAG" \
    --tag "$ECR_MCP:latest" \
    --push \
    .
  ok "mcp-server pushed → $ECR_MCP:$TAG"

  JWT_PRIVATE_KEY="$(cat "$REPO_ROOT/.dev/keys/private.pem")"
  JWT_PUBLIC_KEY="$(cat "$REPO_ROOT/.dev/keys/public.pem")"

  cd "$TF_DIR"
  terraform apply -auto-approve -input=false \
    -target=aws_ecs_task_definition.mcp \
    -target=aws_ecs_service.mcp \
    -var="db_password=${TF_VAR_db_password:?set TF_VAR_db_password}" \
    -var="jwt_private_key=$JWT_PRIVATE_KEY" \
    -var="jwt_public_key=$JWT_PUBLIC_KEY" \
    -var="backend_image=$ECR_BACKEND:latest" \
    -var="frontend_image=$ECR_FRONTEND:latest" \
    -var="mcp_image=$ECR_MCP:$TAG"

  aws ecs update-service \
    --region "$REGION" \
    --cluster "$CLUSTER_NAME" \
    --service "ai-content-prod-mcp" \
    --force-new-deployment \
    --query 'service.serviceName' --output text

  echo ""
  ok "MCP server redeployed."
  ok "  MCP server: $MCP_PUBLIC_URL"
  exit 0
fi

# ── Migrate-only mode ─────────────────────────────────────────────────────
# Useful if the full deploy completed but migrations need to be re-run (e.g. a
# new migration was merged, or the initial task silently failed).
if [[ "${1:-}" == "--migrate-only" ]]; then
  info "Running Prisma migrations only …"

  BACKEND_TD="$(aws ecs list-task-definitions \
    --family-prefix "ai-content-prod-backend" \
    --region "$REGION" --sort DESC \
    --query 'taskDefinitionArns[0]' --output text)"

  SG="$(aws ec2 describe-security-groups --region "$REGION" \
    --filters "Name=group-name,Values=ai-content-prod-ecs-sg" \
    --query 'SecurityGroups[0].GroupId' --output text)"

  SUBNET="$(aws ec2 describe-subnets --region "$REGION" \
    --filters "Name=tag:Name,Values=ai-content-prod-private-0" \
    --query 'Subnets[0].SubnetId' --output text)"

  TASK_ARN="$(aws ecs run-task \
    --region "$REGION" \
    --cluster "$CLUSTER_NAME" \
    --task-definition "$BACKEND_TD" \
    --launch-type FARGATE \
    --network-configuration "awsvpcConfiguration={subnets=[$SUBNET],securityGroups=[$SG],assignPublicIp=DISABLED}" \
    --overrides '{"containerOverrides":[{"name":"backend","command":["sh","-c","/app/packages/db/node_modules/.bin/prisma migrate deploy --schema /app/packages/db/prisma/schema.prisma"]}]}' \
    --count 1 \
    --query 'tasks[0].taskArn' --output text)"

  info "Waiting for migration task $TASK_ARN …"
  aws ecs wait tasks-stopped --region "$REGION" --cluster "$CLUSTER_NAME" --tasks "$TASK_ARN"
  TASK_INFO="$(aws ecs describe-tasks --region "$REGION" --cluster "$CLUSTER_NAME" --tasks "$TASK_ARN")"
  EXIT_CODE="$(echo "$TASK_INFO" | python3 -c "import sys,json; t=json.load(sys.stdin)['tasks'][0]; c=t['containers'][0]; print(c.get('exitCode','None'))")"
  STOP_REASON="$(echo "$TASK_INFO" | python3 -c "import sys,json; t=json.load(sys.stdin)['tasks'][0]; print(t.get('stoppedReason',''))")"
  if [[ "$EXIT_CODE" != "0" ]]; then
    die "Migration task failed (exitCode=$EXIT_CODE, reason: $STOP_REASON) — check CloudWatch: /ecs/ai-content-prod/backend"
  fi
  ok "Migrations applied."
  exit 0
fi

# ── Destroy mode ──────────────────────────────────────────────────────────
if [[ "${1:-}" == "--destroy" ]]; then
  info "Running terraform destroy …"
  cd "$TF_DIR"
  terraform destroy -auto-approve \
    -var="db_password=${TF_VAR_db_password:?set TF_VAR_db_password}" \
    -var="jwt_private_key=${TF_VAR_jwt_private_key:?}" \
    -var="jwt_public_key=${TF_VAR_jwt_public_key:?}" \
    -var="backend_image=placeholder" \
    -var="frontend_image=placeholder" \
    -var="mcp_image=placeholder"
  ok "Destroyed."
  exit 0
fi

# ── Step 1: read JWT keys ─────────────────────────────────────────────────
info "Reading JWT keys from .dev/keys/ …"
PRIV_KEY_PATH="$REPO_ROOT/.dev/keys/private.pem"
PUB_KEY_PATH="$REPO_ROOT/.dev/keys/public.pem"
[[ -f "$PRIV_KEY_PATH" ]] || die "Missing $PRIV_KEY_PATH — run: pnpm bootstrap"
[[ -f "$PUB_KEY_PATH" ]]  || die "Missing $PUB_KEY_PATH — run: pnpm bootstrap"
JWT_PRIVATE_KEY="$(cat "$PRIV_KEY_PATH")"
JWT_PUBLIC_KEY="$(cat "$PUB_KEY_PATH")"

# ── Step 2: terraform phase-1 — create ECR repos first ────────────────────
info "Terraform init …"
cd "$TF_DIR"
terraform init -upgrade

info "Terraform apply (ECR only, to get image URIs) …"
# We need ECR repos before we can push images.
# Use placeholder image vars for the first apply pass.
terraform apply -auto-approve -input=false \
  -target=aws_ecr_repository.backend \
  -target=aws_ecr_repository.frontend \
  -target=aws_ecr_repository.mcp \
  -var="db_password=${TF_VAR_db_password:?set TF_VAR_db_password}" \
  -var="jwt_private_key=$JWT_PRIVATE_KEY" \
  -var="jwt_public_key=$JWT_PUBLIC_KEY" \
  -var="backend_image=placeholder" \
  -var="frontend_image=placeholder" \
  -var="mcp_image=placeholder"

ECR_BACKEND="$(terraform output -raw ecr_backend_uri)"
ECR_FRONTEND="$(terraform output -raw ecr_frontend_uri)"
ECR_MCP="$(terraform output -raw ecr_mcp_uri)"

# ── Step 3: build & push Docker images ────────────────────────────────────
info "Logging into ECR …"
aws ecr get-login-password --region "$REGION" \
  | docker login --username AWS --password-stdin "${ACCOUNT_ID}.dkr.ecr.${REGION}.amazonaws.com"

cd "$REPO_ROOT"

build_push() {
  local name="$1" dockerfile="$2" uri="$3"
  info "Building $name …"
  docker buildx build \
    --platform linux/amd64 \
    --file "$dockerfile" \
    --tag "$uri:$TAG" \
    --tag "$uri:latest" \
    --push \
    .
  ok "$name pushed → $uri:$TAG"
}

build_push "backend"    "apps/backend/Dockerfile"        "$ECR_BACKEND"
build_push "mcp-server" "packages/mcp-server/Dockerfile" "$ECR_MCP"

# Frontend is built after the full terraform apply so we have the real ALB DNS
# to bake VITE_MCP_SERVER_URL into the SPA bundle.

# ── Step 4: full terraform apply ──────────────────────────────────────────
info "Terraform apply (full stack) …"
cd "$TF_DIR"
terraform apply -auto-approve -input=false \
  -var="db_password=${TF_VAR_db_password}" \
  -var="jwt_private_key=$JWT_PRIVATE_KEY" \
  -var="jwt_public_key=$JWT_PUBLIC_KEY" \
  -var="backend_image=$ECR_BACKEND:$TAG" \
  -var="frontend_image=$ECR_FRONTEND:$TAG-placeholder" \
  -var="mcp_image=$ECR_MCP:$TAG" \
  -var="frontend_public_url=$APP_PUBLIC_URL"

ALB_DNS="$(terraform output -raw alb_dns)"
BASE_URL="$(terraform output -raw base_url)"
S3_BUCKET="$(terraform output -raw s3_bucket)"
ok "Infrastructure ready — $BASE_URL"

# MCP URL baked into the frontend bundle. Defaults to the stable Cloudflare
# Worker proxy; override VITE_MCP_SERVER_URL only when pointing the SPA at a
# different reverse proxy (e.g. a custom domain).
FRONTEND_MCP_URL="${VITE_MCP_SERVER_URL:-$MCP_PUBLIC_URL}"
info "Using MCP URL: $FRONTEND_MCP_URL"

cd "$REPO_ROOT"
info "Building frontend with VITE_MCP_SERVER_URL=$FRONTEND_MCP_URL …"
docker buildx build \
  --platform linux/amd64 \
  --file "apps/frontend/Dockerfile" \
  --build-arg "VITE_MCP_SERVER_URL=$FRONTEND_MCP_URL" \
  --tag "$ECR_FRONTEND:$TAG" \
  --tag "$ECR_FRONTEND:latest" \
  --push \
  .
ok "frontend pushed → $ECR_FRONTEND:$TAG"

# Re-apply to update frontend ECS task definition to the real image tag
cd "$TF_DIR"
terraform apply -auto-approve -input=false \
  -target=aws_ecs_task_definition.frontend \
  -target=aws_ecs_service.frontend \
  -var="db_password=${TF_VAR_db_password}" \
  -var="jwt_private_key=$JWT_PRIVATE_KEY" \
  -var="jwt_public_key=$JWT_PUBLIC_KEY" \
  -var="backend_image=$ECR_BACKEND:$TAG" \
  -var="frontend_image=$ECR_FRONTEND:$TAG" \
  -var="mcp_image=$ECR_MCP:$TAG" \
  -var="frontend_public_url=$APP_PUBLIC_URL"

# ── Step 5: run DB migrations (only when migrations changed) ──────────────
SSM_MIGRATION_HASH_KEY="/ai-content-prod/migrations-hash"
MIGRATIONS_DIR="$REPO_ROOT/packages/db/prisma/migrations"

# Stable hash of all migration SQL files (sorted for determinism).
LOCAL_MIGRATION_HASH="$(find "$MIGRATIONS_DIR" -name '*.sql' | sort | xargs sha256sum 2>/dev/null | sha256sum | awk '{print $1}')"

DEPLOYED_MIGRATION_HASH="$(aws ssm get-parameter \
  --region "$REGION" \
  --name "$SSM_MIGRATION_HASH_KEY" \
  --query 'Parameter.Value' --output text 2>/dev/null || echo "none")"

if [[ "$LOCAL_MIGRATION_HASH" == "$DEPLOYED_MIGRATION_HASH" ]]; then
  ok "No migration changes detected (hash $LOCAL_MIGRATION_HASH) — skipping."
else
  info "Migration changes detected — running Prisma migrate deploy …"

  BACKEND_TD="$(aws ecs list-task-definitions \
    --family-prefix "ai-content-prod-backend" \
    --region "$REGION" --sort DESC \
    --query 'taskDefinitionArns[0]' --output text)"

  SG="$(aws ec2 describe-security-groups --region "$REGION" \
    --filters "Name=group-name,Values=ai-content-prod-ecs-sg" \
    --query 'SecurityGroups[0].GroupId' --output text)"

  SUBNET="$(aws ec2 describe-subnets --region "$REGION" \
    --filters "Name=tag:Name,Values=ai-content-prod-private-0" \
    --query 'Subnets[0].SubnetId' --output text)"

  TASK_ARN="$(aws ecs run-task \
    --region "$REGION" \
    --cluster "$CLUSTER_NAME" \
    --task-definition "$BACKEND_TD" \
    --launch-type FARGATE \
    --network-configuration "awsvpcConfiguration={subnets=[$SUBNET],securityGroups=[$SG],assignPublicIp=DISABLED}" \
    --overrides '{"containerOverrides":[{"name":"backend","command":["sh","-c","/app/packages/db/node_modules/.bin/prisma migrate deploy --schema /app/packages/db/prisma/schema.prisma"]}]}' \
    --count 1 \
    --query 'tasks[0].taskArn' --output text)"

  info "Waiting for migration task $TASK_ARN …"
  aws ecs wait tasks-stopped --region "$REGION" --cluster "$CLUSTER_NAME" --tasks "$TASK_ARN"

  # Exit code is 'None' when the task fails to provision (e.g. image pull error).
  TASK_INFO="$(aws ecs describe-tasks --region "$REGION" --cluster "$CLUSTER_NAME" --tasks "$TASK_ARN")"
  EXIT_CODE="$(echo "$TASK_INFO" | python3 -c "import sys,json; t=json.load(sys.stdin)['tasks'][0]; c=t['containers'][0]; print(c.get('exitCode','None'))")"
  STOP_REASON="$(echo "$TASK_INFO" | python3 -c "import sys,json; t=json.load(sys.stdin)['tasks'][0]; print(t.get('stoppedReason',''))")"

  if [[ "$EXIT_CODE" != "0" ]]; then
    die "Migration task failed (exitCode=$EXIT_CODE, reason: $STOP_REASON) — check CloudWatch: /ecs/ai-content-prod/backend"
  fi

  # Record the hash so subsequent deploys without SQL changes skip this step.
  aws ssm put-parameter \
    --region "$REGION" \
    --name "$SSM_MIGRATION_HASH_KEY" \
    --value "$LOCAL_MIGRATION_HASH" \
    --type String \
    --overwrite \
    --no-cli-pager
  # Seed default users immediately after migrations (only runs when migrations run).
  info "Seeding default users …"
  SEED_B64="aW1wb3J0IHsgUHJpc21hQ2xpZW50IH0gZnJvbSAnL2FwcC9ub2RlX21vZHVsZXMvLnBucG0vQHByaXNtYStjbGllbnRANS4yMi4wX3ByaXNtYUA1LjIyLjAvbm9kZV9tb2R1bGVzL0BwcmlzbWEvY2xpZW50L2luZGV4LmpzJzsKY29uc3QgcCA9IG5ldyBQcmlzbWFDbGllbnQoKTsKYXdhaXQgcC4kZXhlY3V0ZVJhd1Vuc2FmZShgCiAgSU5TRVJUIElOVE8gIlVzZXIiKGlkLGVtYWlsLCJwYXNzd29yZEhhc2giLCJkaXNwbGF5TmFtZSIscm9sZSxhY3RpdmUsImNyZWF0ZWRBdCIsInVwZGF0ZWRBdCIpCiAgVkFMVUVTCiAgICAoZ2VuX3JhbmRvbV91dWlkKCksJ2FkbWluQGxvY2FsLnRlc3QnLCckMmEkMTAkdHk1Qk9YSjBmLnBENlZqbWFGelNiLnY0UFoub3lzdUhTMHQzOTB2S05SWHJCL3YzbjhIODYnLCdMb2NhbCBBZG1pbicsJ0FETUlOJyx0cnVlLG5vdygpLG5vdygpKSwKICAgIChnZW5fcmFuZG9tX3V1aWQoKSwnY3JlYXRvckBsb2NhbC50ZXN0JywnJDJhJDEwJHRiN1k4eGFiY1NQZHNTczZSL1VTR2VEcm1BdXRYZEZNQmVicWxyZTZSMHhjZTgvbkJSSlgyJywnTG9jYWwgQ3JlYXRvcicsJ0NSRUFUT1InLHRydWUsbm93KCksbm93KCkpLAogICAgKGdlbl9yYW5kb21fdXVpZCgpLCdyZXZpZXdlckBsb2NhbC50ZXN0JywnJDJhJDEwJE9GOWtZV1V2UmZyWHpweWxONFg1RXV4d2pWcHFCL1QxeEFTUUtyV0p2S3Q3N096NDkyeTdPJywnTG9jYWwgUmV2aWV3ZXInLCdSRVZJRVdFUicsdHJ1ZSxub3coKSxub3coKSkKICBPTiBDT05GTElDVChlbWFpbCkgRE8gVVBEQVRFIFNFVCAicGFzc3dvcmRIYXNoIj1FWENMVURFRC4icGFzc3dvcmRIYXNoIgpgKTsKYXdhaXQgcC4kZGlzY29ubmVjdCgpOwpjb25zb2xlLmxvZygnc2VlZCBkb25lJyk7Cg=="

  SEED_TASK_ARN="$(aws ecs run-task \
    --region "$REGION" --cluster "$CLUSTER_NAME" \
    --task-definition "$BACKEND_TD" --launch-type FARGATE \
    --network-configuration "awsvpcConfiguration={subnets=[$SUBNET],securityGroups=[$SG],assignPublicIp=DISABLED}" \
    --overrides "{\"containerOverrides\":[{\"name\":\"backend\",\"command\":[\"sh\",\"-c\",\"echo $SEED_B64 | base64 -d > /tmp/seed.mjs && node --input-type=module < /tmp/seed.mjs\"]}]}" \
    --count 1 --query 'tasks[0].taskArn' --output text)"
  aws ecs wait tasks-stopped --region "$REGION" --cluster "$CLUSTER_NAME" --tasks "$SEED_TASK_ARN"
  SEED_EXIT="$(aws ecs describe-tasks --region "$REGION" --cluster "$CLUSTER_NAME" --tasks "$SEED_TASK_ARN" \
    --query 'tasks[0].containers[0].exitCode' --output text)"
  [[ "$SEED_EXIT" == "0" ]] || die "Seed task exited with code $SEED_EXIT"
  ok "Default users seeded."

  ok "Migrations applied and hash recorded ($LOCAL_MIGRATION_HASH)."
fi

# ── Step 6: force new ECS deployments (picks up new images) ───────────────
info "Rolling ECS deployments …"
for svc in backend frontend mcp; do
  aws ecs update-service \
    --region "$REGION" \
    --cluster "$CLUSTER_NAME" \
    --service "ai-content-prod-$svc" \
    --force-new-deployment \
    --query 'service.serviceName' --output text
done

# ── Done ──────────────────────────────────────────────────────────────────
echo ""
ok "═══════════════════════════════════════════════════"
ok " Deployment complete!"
ok ""
ok " UI:         $APP_PUBLIC_URL  (HTTPS via Cloudflare Worker)"
ok " API:        $APP_PUBLIC_URL/api/v1"
ok " MCP server: $FRONTEND_MCP_URL/  (HTTPS via Cloudflare Worker)"
ok " ALB origin: $BASE_URL  (HTTP — Workers' upstream)"
ok " S3 bucket:  $S3_BUCKET"
ok " Region:     $REGION"
ok ""
ok " Seed credentials:"
ok "   admin@local.test   / dev-admin"
ok "   creator@local.test / dev-creator"
ok "   reviewer@local.test / dev-reviewer"
ok ""
ok " MCP config for claude.ai / CoPilot / ChatGPT Enterprise:"
ok "   transport: streamable-http"
ok "   url: $FRONTEND_MCP_URL/<your-api-key>"
ok "═══════════════════════════════════════════════════"
