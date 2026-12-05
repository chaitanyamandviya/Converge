-- Version the tenant schema transition and legacy ownership backfill. This runs once
-- under Flyway instead of executing schema/data updates on every application startup.

ALTER TABLE v2_agencies ALTER COLUMN brand_id DROP NOT NULL;
ALTER TABLE v2_creators ALTER COLUMN brand_id DROP NOT NULL;
ALTER TABLE v2_campaigns ALTER COLUMN brand_id DROP NOT NULL;
ALTER TABLE v2_reel_deliverables ALTER COLUMN brand_id DROP NOT NULL;
ALTER TABLE v2_campaign_creators ALTER COLUMN brand_id DROP NOT NULL;
ALTER TABLE v2_shared_reports ALTER COLUMN brand_id DROP NOT NULL;
ALTER TABLE v2_audit_logs ALTER COLUMN brand_id DROP NOT NULL;
ALTER TABLE v2_reel_snapshots ALTER COLUMN brand_id DROP NOT NULL;

UPDATE v2_shared_reports
SET expires_at = COALESCE(expires_at, COALESCE(created_at, CURRENT_TIMESTAMP) + INTERVAL '30 days')
WHERE active IS DISTINCT FROM FALSE AND expires_at IS NULL;

UPDATE v3_shared_reports
SET expires_at = COALESCE(expires_at, COALESCE(created_at, CURRENT_TIMESTAMP) + INTERVAL '30 days')
WHERE revoked_at IS NULL AND expires_at IS NULL;

UPDATE v2_agencies
SET code = COALESCE(NULLIF(code, ''), 'AGY-MIG-' || UPPER(SUBSTRING(MD5(id::text), 1, 20))),
    slug = COALESCE(NULLIF(slug, ''), '@' || COALESCE(NULLIF(REGEXP_REPLACE(LOWER(COALESCE(name, '')), '[^a-z0-9]', '', 'g'), ''), 'agency')),
    created_at = COALESCE(created_at, connected_at, CURRENT_TIMESTAMP),
    updated_at = COALESCE(updated_at, connected_at, CURRENT_TIMESTAMP),
    status = CASE WHEN UPPER(COALESCE(status, '')) = 'CONNECTED' THEN 'ACTIVE' ELSE status END
WHERE code IS NULL OR code = '' OR slug IS NULL OR slug = ''
   OR created_at IS NULL OR updated_at IS NULL OR UPPER(COALESCE(status, '')) = 'CONNECTED';

INSERT INTO v2_brand_agency_links (
    id, brand_id, agency_id, invited_email, invited_name, initiated_by_type,
    status, role_badge, scope_description, invite_token, invite_expires_at,
    created_at, responded_at
)
SELECT gen_random_uuid(), a.brand_id, a.id, a.contact_email, a.name, 'BRAND',
       'ACCEPTED', COALESCE(a.role_badge, 'Partner Agency'), COALESCE(a.scope_description, ''),
       NULL, NULL, COALESCE(a.connected_at, CURRENT_TIMESTAMP), COALESCE(a.connected_at, CURRENT_TIMESTAMP)
FROM v2_agencies a
WHERE a.brand_id IS NOT NULL AND UPPER(COALESCE(a.status, '')) <> 'DRAFT'
  AND NOT EXISTS (
      SELECT 1 FROM v2_brand_agency_links l
      WHERE l.brand_id = a.brand_id AND l.agency_id = a.id
  );

UPDATE v2_creators
SET owner_type = CASE WHEN agency_id IS NOT NULL THEN 'AGENCY' ELSE 'BRAND' END,
    owner_id = CASE WHEN agency_id IS NOT NULL THEN agency_id ELSE brand_id END
WHERE (agency_id IS NOT NULL OR brand_id IS NOT NULL)
  AND (owner_type IS DISTINCT FROM CASE WHEN agency_id IS NOT NULL THEN 'AGENCY' ELSE 'BRAND' END
       OR owner_id IS DISTINCT FROM CASE WHEN agency_id IS NOT NULL THEN agency_id ELSE brand_id END);

INSERT INTO v2_deliverable_shares (
    id, share_scope, creator_id, deliverable_id, source_owner_type, source_owner_id,
    target_type, target_id, include_spend, status, shared_by, created_at
)
SELECT gen_random_uuid(), 'CREATOR', c.id, NULL, 'AGENCY', c.agency_id,
       'BRAND', c.brand_id, TRUE, 'ACTIVE', 'system-migration', CURRENT_TIMESTAMP
FROM v2_creators c
WHERE c.agency_id IS NOT NULL AND c.brand_id IS NOT NULL
  AND UPPER(COALESCE(c.owner_type, '')) = 'AGENCY'
  AND NOT EXISTS (
      SELECT 1 FROM v2_deliverable_shares s
      WHERE s.share_scope = 'CREATOR' AND s.creator_id = c.id AND s.deliverable_id IS NULL
        AND s.target_type = 'BRAND' AND s.target_id = c.brand_id AND s.status = 'ACTIVE'
  );

UPDATE v2_campaigns
SET owner_type = CASE WHEN agency_id IS NOT NULL AND brand_id IS NULL THEN 'AGENCY' ELSE 'BRAND' END,
    owner_id = CASE WHEN agency_id IS NOT NULL AND brand_id IS NULL THEN agency_id ELSE brand_id END
WHERE (agency_id IS NOT NULL OR brand_id IS NOT NULL)
  AND (owner_type IS DISTINCT FROM CASE WHEN agency_id IS NOT NULL AND brand_id IS NULL THEN 'AGENCY' ELSE 'BRAND' END
       OR owner_id IS DISTINCT FROM CASE WHEN agency_id IS NOT NULL AND brand_id IS NULL THEN agency_id ELSE brand_id END);

UPDATE v2_reel_deliverables r
SET agency_id = c.agency_id, owner_type = 'AGENCY', owner_id = c.agency_id
FROM v2_creators c
WHERE r.creator_id = c.id AND UPPER(COALESCE(c.owner_type, '')) = 'AGENCY'
  AND c.agency_id IS NOT NULL
  AND (r.agency_id IS DISTINCT FROM c.agency_id OR r.owner_type IS DISTINCT FROM 'AGENCY'
       OR r.owner_id IS DISTINCT FROM c.agency_id);

UPDATE v2_reel_deliverables
SET owner_type = 'BRAND', owner_id = brand_id
WHERE brand_id IS NOT NULL AND owner_type IS DISTINCT FROM 'BRAND'
  AND NOT EXISTS (
      SELECT 1 FROM v2_creators c
      WHERE c.id = v2_reel_deliverables.creator_id
        AND UPPER(COALESCE(c.owner_type, '')) = 'AGENCY' AND c.agency_id IS NOT NULL
  );

UPDATE v2_shared_reports
SET owner_type = CASE WHEN agency_id IS NOT NULL AND brand_id IS NULL THEN 'AGENCY' ELSE 'BRAND' END,
    owner_id = CASE WHEN agency_id IS NOT NULL AND brand_id IS NULL THEN agency_id ELSE brand_id END
WHERE (agency_id IS NOT NULL OR brand_id IS NOT NULL)
  AND (owner_type IS DISTINCT FROM CASE WHEN agency_id IS NOT NULL AND brand_id IS NULL THEN 'AGENCY' ELSE 'BRAND' END
       OR owner_id IS DISTINCT FROM CASE WHEN agency_id IS NOT NULL AND brand_id IS NULL THEN agency_id ELSE brand_id END);

UPDATE v2_audit_logs
SET owner_type = CASE WHEN agency_id IS NOT NULL AND brand_id IS NULL THEN 'AGENCY' ELSE 'BRAND' END,
    owner_id = CASE WHEN agency_id IS NOT NULL AND brand_id IS NULL THEN agency_id ELSE brand_id END
WHERE (agency_id IS NOT NULL OR brand_id IS NOT NULL)
  AND (owner_type IS DISTINCT FROM CASE WHEN agency_id IS NOT NULL AND brand_id IS NULL THEN 'AGENCY' ELSE 'BRAND' END
       OR owner_id IS DISTINCT FROM CASE WHEN agency_id IS NOT NULL AND brand_id IS NULL THEN agency_id ELSE brand_id END);
