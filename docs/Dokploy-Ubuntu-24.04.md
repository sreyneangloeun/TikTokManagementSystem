# ReelLab on Ubuntu 24.04 with Dokploy

## Safety and storage

This deployment connects to the existing Oracle XE 21c `REELLAB` schema. It does not create, drop, recreate, or migrate the database, change the Oracle password, or delete records. Keep Oracle data on its existing persistent disk or an approved VPS volume/snapshot policy. Back up the existing database with the DBA-approved Oracle procedure before deployment.

## VPS preparation

1. Provision Ubuntu 24.04 with a static IP and private network access to Oracle.
2. Install Docker Engine and the Compose plugin using Docker's official Ubuntu instructions.
3. Install Dokploy and restrict its admin panel to a trusted IP or VPN.
4. Allow only SSH, HTTP, and HTTPS at the firewall. Never expose Oracle port 1521 publicly; allow it only from the backend host/network.
5. Clone this repository into the Dokploy-managed project directory.

## Dokploy environment

Create production secrets in Dokploy's environment settings. Never commit `.env` files or put secrets in Dockerfiles. Required values are `DB_HOST`, `DB_PORT=1521`, `DB_SERVICE=XEPDB1`, `DB_USERNAME=REELLAB`, the existing `DB_PASSWORD`, `JWT_SECRET_BASE64`, `JWT_ISSUER`, and the public `FRONTEND_URL`.

Set `DB_HOST` to the private Oracle hostname/IP reachable from the backend container. Verify the listener and `XEPDB1` service before starting the application.

## Deploy

1. Select Docker Compose deployment in Dokploy.
2. Use `docker-compose.yml` with the repository root as context.
3. Configure the environment variables above and deploy.
4. Confirm `/api/health` reports the existing schema and no missing LOB columns.
5. Configure HTTPS termination in Dokploy and set `FRONTEND_URL` to the HTTPS origin.
6. Keep the backend port private where possible; publish only the frontend through the reverse proxy.

## Verification and rollback

Run Maven tests, the frontend build, Compose build, health check, login/registration, upload/playback, comments, likes, follows, bookmarks, and admin journeys. Verify all nine tables and BLOB/CLOB columns. For rollback, redeploy the previous application image/commit; do not restore or recreate Oracle unless the DBA-approved recovery plan requires it.
