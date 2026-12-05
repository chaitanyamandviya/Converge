# Security release and operations guide

This guide describes the repository changes for the security remediation. Apply them to an authorized staging environment first. No production migration or deployment has been performed.

## Required service configuration

Configure secrets in the backend host's secret manager, never in source control or frontend variables:

- `JWT_SECRET`: a high-entropy signing secret, independent from the encryption key.
- `TOKEN_ENCRYPTION_KEY`: at least 32 UTF-8 bytes in hosted production. Generate it with a cryptographically secure random generator.
- `ADMIN_PASSWORD_HASH`: a BCrypt hash for first-time system-admin provisioning.
- `BREVO_API_KEY` and a verified sender identity so password signup and recovery emails can be delivered.
- `GOOGLE_CLIENT_ID` when Google sign-in is enabled.
- `YOUTUBE_API_KEY` when YouTube lookup and metrics are enabled.
- `CORS_ALLOWED_ORIGINS`: comma-separated exact production frontend origins. Do not include localhost or wildcard origins.
- `TRUSTED_PROXY_CIDRS`: exact CIDR ranges for the reverse proxies directly in front of the backend. Configure this only with ranges confirmed from the hosting provider; forwarded client-IP headers are ignored unless the connecting peer is in this list.

The application now rejects a missing or weak production encryption key. Do not reuse `JWT_SECRET` as `TOKEN_ENCRYPTION_KEY`.

## Database migration

The Flyway migrations target an existing Converge PostgreSQL schema. `baseline-on-migrate` records an existing non-empty schema at version `0`, then applies the versioned security and tenant migrations. The migrations include one-time session revocation for existing system administrators, invite expiry, report expiry, tenant ownership backfill, the shared rate-limit table, and indexes for security-record cleanup.

Before a staging rollout:

1. Restore a recent database backup into an isolated staging database.
2. Confirm the restored schema contains the current `v2_*` application tables. These migrations are not a bootstrap for an empty database.
3. Set `FLYWAY_ENABLED=true` and `JPA_DDL_AUTO=validate`; review Flyway's planned/applied version output.
4. Confirm auth, workspace ownership, invitation, reports, and sync queue behavior before any production release.

Flyway migrations are forward-only. If one fails, stop the release and restore the staging snapshot or prepare a forward fix. Do not downgrade application code against a schema that has already advanced.

## Encryption-key rotation

To rotate the at-rest key without losing existing provider credentials:

1. Set the new key as `TOKEN_ENCRYPTION_KEY` and the old key as `TOKEN_ENCRYPTION_KEY_PREVIOUS` for the rollout.
2. Keep both values configured while old creator tokens and administrator MFA secrets are read and re-encrypted.
3. On staging, verify the legacy-prefix counts are zero before removing the previous key:

   ```sql
   SELECT COUNT(*) FROM v2_creators WHERE ig_access_token LIKE 'enc:v1:%';
   SELECT COUNT(*) FROM v2_users WHERE admin_mfa_secret_enc LIKE 'mfa:v1:%';
   ```

4. Remove `TOKEN_ENCRYPTION_KEY_PREVIOUS` only after all old values are migrated and the rollback window has closed.

Keep a secured backup of the previous key until that process is complete. Losing both the active and previous key makes affected stored credentials unrecoverable.

## Provider quota and edge controls

The backend applies shared PostgreSQL request limits and daily global/workspace provider budgets. Defaults are configurable with:

- `YOUTUBE_DAILY_BUDGET_UNITS` and `YOUTUBE_WORKSPACE_DAILY_BUDGET_UNITS`.
- `INSTAGRAM_DAILY_REQUEST_BUDGET` and `INSTAGRAM_WORKSPACE_DAILY_REQUEST_BUDGET`.

The YouTube key must also be restricted in Google Cloud to YouTube Data API v3 and the appropriate server usage. Configure quota alerts in Google Cloud; application-side budgets do not replace provider-side restrictions. Rotate the key if it has ever been committed or exposed.

Verify HSTS, TLS mode, security headers, proxy CIDRs, and CSP at Cloudflare and the hosting edge using staging. The application cannot verify those external settings from this repository.

## Staging acceptance checks

Use [SECURITY_AUTHORIZATION_MATRIX.md](SECURITY_AUTHORIZATION_MATRIX.md) as the role/scope contract during endpoint review. The existing regression suites cover representative legacy and V2 paths; keep them aligned as endpoints are added.

- Signup does not issue a workspace session before one-time email verification.
- Partner invites fail when missing, mismatched, expired, replayed, or used by a different email.
- Password reset tokens are single-use and old sessions stop working after reset or logout.
- System administrators must enroll in and pass TOTP MFA; old admin access tokens are rejected.
- Public report links contain only selected active scope, expire, and stop working after revocation.
- Cross-workspace and cross-category reads, writes, deletes, exports, and OAuth callbacks are denied.
- Oversized/invalid Reel imports and repeated auth/provider requests are rejected without exposing provider credentials.
- Expired authentication tokens and stale rate-limit buckets are pruned by the daily retention job.
- Backup restoration and rollback steps are rehearsed before release.

The repository CI workflow runs backend verification, a frontend production build, secret scanning, security static analysis, and filesystem/container scans. Review and resolve findings before merging; scanners can surface existing issues that require triage.
