#!/bin/sh
set -eu

echo "[returniq-n8n] Provisioning Stage-2 workflow and credentials..."
node /opt/returniq/scripts/provision_n8n.mjs

echo "[returniq-n8n] Starting n8n runtime..."
exec n8n start
