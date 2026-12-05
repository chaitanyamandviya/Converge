# Converge authorization contract

This matrix records the authorization rules implemented by the legacy `/api` and current `/api/v2` APIs. Every API route requires authentication unless it is an explicitly public auth, health, or report-link route. Authorization is enforced in the service layer against the resource's current owner and membership; client-side navigation or hidden controls are not authorization.

## Identity and workspace roles

| Principal | Allowed scope | Management boundary |
| --- | --- | --- |
| `SYSTEM_ADMIN` | Administrative support across workspaces | Admin-only operations; MFA required. Admin access is not implied by a user-supplied role or email. |
| Legacy brand manager | Brands where the authenticated user is the current manager | Own brand setup and management. Partner agencies receive only the access explicitly granted by the relationship. |
| Legacy agency manager | Agencies where the authenticated user is the current manager | Own agency setup and management; no access to unrelated agencies or brands. |
| Legacy partner agency | Resources shared with its active agency relationship or accepted campaign/deliverable share | Read and permitted collaboration actions only; cannot change the owning brand's structure or manage another agency. |
| V2 `ORG_MANAGER` | Its one active workspace | Manages workspace structure, categories, invitations, campaign setup, and workspace-level settings; execution writes are limited by the service's append-only rules. |
| V2 `CATEGORY_MANAGER` | Categories assigned to its active membership | Executes within assigned categories and accepted collaborations; cannot manage workspace structure or read unrelated categories. |
| Public report visitor | One unguessable report token | Read-only selected active categories or campaign; link expiry and revocation apply; private financial rows are excluded. |

An authenticated user with no active membership has no workspace data access and must complete onboarding or accept a valid invitation. Email verification is required before workspace access is granted.

## Resource/action rules

| Resource/action | Legacy API guard | V2 API guard | Required negative case |
| --- | --- | --- | --- |
| Brand / agency list and detail | Caller-owned records; admin where explicitly supported | Membership-bound bootstrap and workspace ID | A user from another tenant cannot list or read the target record. |
| Workspace, category, and manager changes | Brand/agency owner or admin | `ORG_MANAGER`; category membership cannot mutate structure | Category manager or foreign workspace cannot create, edit, archive, assign, or delete structure. |
| Campaign read | Brand/agency access or explicit share | Workspace member, then category/collaboration scope | Foreign workspace and unaccepted share are denied. |
| Campaign create/update/delete | Owning brand/agency manager | Organization-manager setup; execution updates follow category and collaboration scope | A partner cannot mutate the owner's campaign; unrelated category is denied. |
| Creator and social account read | Owner, scoped partner, or active share | Workspace membership and assigned category/collaboration | Guessed creator ID from another tenant/category is denied. |
| Creator/account mutation | Owning workspace manager | Authorized workspace/category execution rules | Read-only partner or unrelated category cannot modify or remove the creator. |
| Deliverable read and metrics | Owner or active share | Workspace, category, campaign, or accepted collaboration scope | Cross-tenant detail, sync, financials, or metrics are denied. |
| Deliverable create/update/delete/sync | Owning workspace manager; integration scope checked | Assigned category/campaign and permission-level checks; organization manager follows append-only rule | A user cannot change, delete, or sync a deliverable outside the permitted scope. |
| Reports and CSV exports | Owner-scoped report service; public legacy report token | Category/campaign scope reused for list, public view, and export | No scope, inactive category, expired/revoked token, or foreign report cannot broaden results. |
| Collaboration request/share | Owning workspace and request participant checks | Sender/recipient workspace and accepted resource permissions | A guessed request/share ID cannot be accepted, changed, or revoked by a third party. |
| OAuth callback and provider sync | Creator/resource owner guard plus signed, actor-bound OAuth state | Workspace/category access plus shared provider budgets | Mismatched state, actor, creator, workspace, or exhausted quota is rejected. |
| Authentication/session actions | Public endpoints limited to verification, login, reset, refresh, and MFA lifecycle | Current user, verification, role, and token-version checks | Missing, expired, replayed, or revoked tokens do not grant access. |

## Enforcement locations and regression coverage

- Legacy ownership and sharing: `BrandService`, `AgencyService`, `CampaignService`, `CollaborationService`, and their controllers.
- V2 role and category firewall: `V2AccessService` and `V2WorkspaceService`.
- Request authentication: `SecurityConfig` and `JwtAuthFilter`.
- Existing regression suites: `WebSecurityIntegrationTest`, `TenantDecouplingAndCollaborationIntegrationTest`, `V2ArchitectureTest`, and `ServiceSecurityHardeningTest`.

When adding an endpoint, record its resource/action row, add a positive test for the authorized role, and add a cross-workspace or cross-category denial test. Include public links, exports, deletions, sync actions, and provider callbacks in that review. Do not treat a passing no-auth check as proof of tenant isolation.
