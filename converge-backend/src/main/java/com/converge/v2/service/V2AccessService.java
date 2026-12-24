package com.converge.v2.service;

import com.converge.entity.User;
import com.converge.repository.UserRepository;
import com.converge.v2.entity.*;
import com.converge.v2.repository.*;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;

import java.util.*;
import java.util.stream.Collectors;

/**
 * Central RBAC & Category Firewall for V2 symmetric Brand / Agency workspaces.
 * - ORG_MANAGER (Brand Manager / Agency Manager): manages categories, manager invites, and campaign setup; can register deliverables in its own workspace. Brand managers can also register creators in active workspace categories.
 * - CATEGORY_MANAGER: full execution inside own assigned categories + accepted collaborations; ZERO visibility into other categories.
 */
@Service
public class V2AccessService {

    public record CallerContext(
            User user,
            V2Workspace workspace,
            V2WorkspaceMember member,
            Set<UUID> assignedCategoryIds
    ) {
        public boolean isOrgManager() {
            return member != null && "ORG_MANAGER".equalsIgnoreCase(member.getRole());
        }

        public boolean isCategoryManager() {
            return member != null && "CATEGORY_MANAGER".equalsIgnoreCase(member.getRole());
        }

        public boolean hasWorkspace() {
            return workspace != null && member != null;
        }
    }

    private final UserRepository userRepo;
    private final V2WorkspaceRepository workspaceRepo;
    private final V2WorkspaceMemberRepository memberRepo;
    private final V2CategoryManagerRepository catManagerRepo;
    private final V2CollaborationRequestRepository collabRepo;

    public V2AccessService(
            UserRepository userRepo,
            V2WorkspaceRepository workspaceRepo,
            V2WorkspaceMemberRepository memberRepo,
            V2CategoryManagerRepository catManagerRepo,
            V2CollaborationRequestRepository collabRepo) {
        this.userRepo = userRepo;
        this.workspaceRepo = workspaceRepo;
        this.memberRepo = memberRepo;
        this.catManagerRepo = catManagerRepo;
        this.collabRepo = collabRepo;
    }

    public User requireUser(Authentication auth) {
        if (auth == null || !auth.isAuthenticated() || auth.getName() == null || auth.getName().isBlank()) {
            throw new AccessDeniedException("Authentication required.");
        }
        return userRepo.findByEmailIgnoreCase(auth.getName().trim())
                .orElseThrow(() -> new AccessDeniedException("User account not found."));
    }

    public CallerContext resolveOptionalContext(Authentication auth) {
        User user = requireUser(auth);
        Optional<V2WorkspaceMember> memberOpt = memberRepo.findByUserId(user.getId());
        if (memberOpt.isEmpty()) {
            return new CallerContext(user, null, null, Set.of());
        }
        V2WorkspaceMember member = memberOpt.get();
        V2Workspace ws = workspaceRepo.findById(member.getWorkspaceId()).orElse(null);
        if (!"ACTIVE".equalsIgnoreCase(member.getStatus()) || ws == null
                || !"ACTIVE".equalsIgnoreCase(ws.getStatus())) {
            return new CallerContext(user, null, null, Set.of());
        }
        Set<UUID> catIds = catManagerRepo.findByMemberId(member.getId()).stream()
                .map(V2CategoryManager::getCategoryId)
                .collect(Collectors.toCollection(LinkedHashSet::new));
        return new CallerContext(user, ws, member, catIds);
    }

    public CallerContext requireWorkspaceContext(UUID workspaceId, Authentication auth) {
        CallerContext ctx = resolveOptionalContext(auth);
        if (!ctx.hasWorkspace() || !ctx.workspace().getId().equals(workspaceId)) {
            throw new AccessDeniedException("You do not have access to this workspace.");
        }
        return ctx;
    }

    public void requireOrgManager(CallerContext ctx) {
        if (!ctx.isOrgManager()) {
            throw new AccessDeniedException("Only the Brand Manager or Agency Manager can perform this action.");
        }
    }

    public void requireCategoryManagerForOwnCategory(CallerContext ctx, UUID categoryId) {
        if (ctx.isOrgManager()) {
            throw new AccessDeniedException("Organization managers have read-only oversight on execution.");
        }
        if (!ctx.isCategoryManager() || categoryId == null || !ctx.assignedCategoryIds().contains(categoryId)) {
            throw new AccessDeniedException("You can only execute inside your assigned category.");
        }
    }

    public Set<UUID> getAcceptedCollabResourceIds(CallerContext ctx, String resourceType) {
        if (ctx.isOrgManager()) {
            return Set.of();
        }
        if (ctx.assignedCategoryIds().isEmpty()) {
            return Set.of();
        }
        return collabRepo.findByInvitedCategoryIdInAndStatus(ctx.assignedCategoryIds(), "ACCEPTED").stream()
                .filter(r -> resourceType.equalsIgnoreCase(r.getResourceType()))
                .map(V2CollaborationRequest::getResourceId)
                .collect(Collectors.toCollection(LinkedHashSet::new));
    }

    public boolean canAccessCampaign(CallerContext ctx, V2Campaign camp, boolean writeRequired) {
        if (camp == null) return false;
        boolean sameWorkspace = ctx.workspace().getId().equals(camp.getWorkspaceId());

        if (ctx.isOrgManager()) {
            // ORG_MANAGER can read all campaigns in own workspace (and external collabs linked to their categories), NEVER write
            if (writeRequired) return false;
            if (sameWorkspace) return true;
            return isExternalCollabIntoWorkspace(ctx.workspace().getId(), "CAMPAIGN", camp.getId());
        }

        // CATEGORY_MANAGER: own category OR accepted collaboration (internal or external)
        if (sameWorkspace && ctx.assignedCategoryIds().contains(camp.getOwningCategoryId())) {
            return true;
        }
        Optional<V2CollaborationRequest> collab = findAcceptedCollabForCategories(ctx.assignedCategoryIds(), "CAMPAIGN", camp.getId());
        if (collab.isEmpty()) return false;
        if (!writeRequired) return true;
        return "COLLABORATE".equalsIgnoreCase(collab.get().getPermissionLevel());
    }

    public boolean canAccessCreator(CallerContext ctx, V2Creator creator, boolean writeRequired) {
        if (creator == null) return false;
        boolean sameWorkspace = ctx.workspace().getId().equals(creator.getWorkspaceId());

        if (ctx.isOrgManager()) {
            if (writeRequired) return false;
            if (sameWorkspace) return true;
            return isExternalCollabIntoWorkspace(ctx.workspace().getId(), "CREATOR", creator.getId());
        }

        if (sameWorkspace && ctx.assignedCategoryIds().contains(creator.getOwningCategoryId())) {
            return true;
        }
        Optional<V2CollaborationRequest> collab = findAcceptedCollabForCategories(ctx.assignedCategoryIds(), "CREATOR", creator.getId());
        if (collab.isEmpty()) return false;
        if (!writeRequired) return true;
        return "COLLABORATE".equalsIgnoreCase(collab.get().getPermissionLevel());
    }

    public boolean canAddDeliverables(CallerContext ctx, V2Creator creator) {
        if (creator == null) return false;
        if (ctx.isOrgManager()) {
            return ctx.workspace().getId().equals(creator.getWorkspaceId());
        }
        return canAccessCreator(ctx, creator, true);
    }

    public boolean canManageCreatorRecord(CallerContext ctx, V2Creator creator) {
        if (creator == null) return false;
        if (ctx.isOrgManager()) return ctx.workspace().getId().equals(creator.getWorkspaceId());
        return canAccessCreator(ctx, creator, true);
    }

    public boolean canAccessDeliverable(CallerContext ctx, V2Deliverable d, V2Campaign camp, V2Creator creator, boolean writeRequired) {
        if (d == null) return false;
        boolean sameWorkspace = ctx.workspace().getId().equals(d.getWorkspaceId());

        if (ctx.isOrgManager()) {
            if (writeRequired) return false;
            if (sameWorkspace) return true;
            if (camp != null && isExternalCollabIntoWorkspace(ctx.workspace().getId(), "CAMPAIGN", camp.getId())) return true;
            return creator != null && isExternalCollabIntoWorkspace(ctx.workspace().getId(), "CREATOR", creator.getId());
        }

        if (sameWorkspace && ctx.assignedCategoryIds().contains(d.getOwningCategoryId())) {
            return true;
        }
        if (camp != null && canAccessCampaign(ctx, camp, writeRequired)) return true;
        return creator != null && canAccessCreator(ctx, creator, writeRequired);
    }

    private Optional<V2CollaborationRequest> findAcceptedCollabForCategories(Set<UUID> catIds, String resourceType, UUID resourceId) {
        if (catIds == null || catIds.isEmpty()) return Optional.empty();
        return collabRepo.findByResourceTypeAndResourceIdAndStatus(resourceType, resourceId, "ACCEPTED").stream()
                .filter(r -> r.getInvitedCategoryId() != null && catIds.contains(r.getInvitedCategoryId()))
                .findFirst();
    }

    private boolean isExternalCollabIntoWorkspace(UUID workspaceId, String resourceType, UUID resourceId) {
        return collabRepo.findByResourceTypeAndResourceIdAndStatus(resourceType, resourceId, "ACCEPTED").stream()
                .anyMatch(r -> workspaceId.equals(r.getInvitedWorkspaceId()));
    }
}
