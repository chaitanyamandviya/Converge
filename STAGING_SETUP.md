# Converge environments

## Names and boundaries

| Environment | Frontend | API | Database |
| --- | --- | --- | --- |
| Production | Existing Cloudflare Pages project (`converge-etp`) | Existing Render service (`converge-lcl5`) | Existing production Neon database |
| Staging | Cloudflare Pages preview for `codex/converge-staging` (`codex-converge-staging.converge-etp.pages.dev`) | `converge-staging-api-kag6` on Render | Separate Render Postgres database `converge-staging-db-kag6` |

The Render Blueprint at the repository root creates only the staging API and database. It does not rename, redeploy, or otherwise manage the existing production services.

## One-time setup

1. Render provisions the free staging database and API from `render.yaml` in Singapore. Use synthetic test records and never copy production data into it. Flyway now manages schema changes; Hibernate validates the schema at startup and will not mutate it.
2. The Render Blueprint uses separate generated JWT and token-encryption keys. The staging Google client ID is entered in Render as a separate environment value; do not put it in source control.
3. In Google OAuth settings, add `https://codex-converge-staging.converge-etp.pages.dev` as an authorized JavaScript origin for the test client. Keep the production origin and client configuration intact.
4. In Cloudflare Pages, keep `main` as the production branch and allow the `codex/converge-staging` preview branch. Preview builds use `https://converge-staging-api-kag6.onrender.com/api`; the generated `_headers` CSP is updated to that API host. The production build keeps its current URLs.
5. Push staging code only to `codex/converge-staging`. Before testing, confirm the Cloudflare preview commit contains the deployed Render API commit. Frontend-only commits can advance Pages without rebuilding the backend.
6. If email verification or YouTube import needs exercising, configure separate staging provider credentials in Render. Do not copy production Meta, Brevo, or YouTube secrets into staging. Background provider sync is disabled by the staging profile.
7. Add the staging Pages URL as an authorized JavaScript origin in the Google OAuth test client. This requires a Google Cloud Console change and cannot be performed from Render.
8. Set `ADMIN_EMAIL` on the staging API to the Google account authorized for staging administration. Staging does not seed a password account. A verified Google sign-in for this email opens administrator MFA setup or verification before access is granted.

## Release flow

Deploy and validate changes on `codex/converge-staging` first. Promote the same reviewed commit to the production branch only after staging checks pass. Keep database credentials, JWT signing secrets, and token-encryption keys different between environments. Render generates new staging signing/encryption secrets; Render Postgres stores staging data separately.

The free Render API may sleep when idle and has limited memory. The free Render Postgres database has a 1 GB limit, no backups, and expires 30 days after creation. These services are for functional/security checks, not uptime or load testing.
