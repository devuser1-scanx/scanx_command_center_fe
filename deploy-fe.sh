#!/usr/bin/env bash
# Build, push and deploy the Command Center frontend to Cloud Run.
#
# Usage (from Git Bash):   ./deploy-fe.sh
#
# One-time setup, if Docker isn't authenticated with Artifact Registry yet:
#   gcloud auth configure-docker us-central1-docker.pkg.dev

# Stop at the first failure, so a broken build is never pushed or deployed.
set -euo pipefail

PROJECT="vernal-maker-473121-k4"
REGION="us-central1"
SERVICE="scanx-command-center-fe"
API_BASE_URL="https://scanx-command-center-staging-794794356928.us-central1.run.app"
IMAGE="${REGION}-docker.pkg.dev/${PROJECT}/scanx-docker-repo/${SERVICE}:latest"

# The Docker build context is this script's folder, wherever it's run from.
cd "$(dirname "${BASH_SOURCE[0]}")"

echo "==> Building ${IMAGE}"
docker build \
  --build-arg NEXT_PUBLIC_API_BASE_URL="${API_BASE_URL}" \
  -t "${IMAGE}" .

echo "==> Pushing ${IMAGE}"
docker push "${IMAGE}"

echo "==> Deploying ${SERVICE} to Cloud Run"
gcloud run deploy "${SERVICE}" \
  --image "${IMAGE}" \
  --project "${PROJECT}" \
  --region "${REGION}" \
  --platform managed \
  --port 8080 \
  --allow-unauthenticated

echo "==> Done"
