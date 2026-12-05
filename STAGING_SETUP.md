# Converge environments

## Names and boundaries

| Environment | Frontend | API | Database |
| --- | --- | --- | --- |
| Production | Existing Cloudflare Pages project (`converge-etp`) | Existing Render service (`converge-lcl5`) | Existing production Neon database |
| Staging | Cloudflare Pages preview for `codex/converge-staging` (`codex-converge-staging.converge-etp.pages.dev`) | `converge-staging-api` on Render | Separate Neon project named `converge-staging` |

The Render Blueprint at the repository root creates only the staging API. It does not rename, redeploy, or otherwise manage the existing production services.

## One-time setup

1. In Neon, create a **new Free project** named `converge-staging`. Choose a region near the Render service. Do not branch from or copy production data into staging; use an empty schema and synthetic test records.
2. In Render, create a Blueprint from this repository and select the `render.yaml` file. Connect the `codex/converge-staging` branch. The Blueprint creates the free `converge-staging-api` service and asks for the staging database URL, username, password, and Google OAuth client ID.
3. For `DATABASE_URL`, use the JDBC form `jdbc:postgresql://<staging-host>/<database>?sslmode=require`. Enter the matching Neon username and password separately. Never use the production connection string.
4. In Google OAuth settings, add `https://codex-converge-staging.converge-etp.pages.dev` as an authorized JavaScript origin for the test client. Keep the production origin and client configuration intact.
5. In Cloudflare Pages, keep `main` as the production branch and allow the `codex/converge-staging` preview branch. Pages preview builds use the staging API automatically; the generated `_headers` CSP is updated to that API host. The production build keeps its current URLs.
6. Push staging code only to `codex/converge-staging`. Confirm the Cloudflare preview and Render service both identify the same commit before testing.
7. If email verification or YouTube import needs exercising, add separate staging provider credentials in Render after the basic deployment works. Do not copy production Meta, Brevo, or YouTube secrets into staging. Background provider sync is disabled by the staging profile.

## Release flow

Deploy and validate changes on `codex/converge-staging` first. Promote the same reviewed commit to the production branch only after staging checks pass. Keep database credentials, JWT signing secrets, and token-encryption keys different between environments. Render generates new staging signing/encryption secrets; Neon stores staging data separately.

The free Render API may sleep when idle and has limited memory. Neon Free has finite storage and compute allowances. These services are for functional/security checks, not uptime or load testing.
