-- Existing administrator sessions were issued before mandatory TOTP enrollment.
-- Invalidate them once so administrators must complete the new MFA sign-in flow.
UPDATE v2_users
SET token_version = token_version + 1
WHERE UPPER(role) = 'SYSTEM_ADMIN';
