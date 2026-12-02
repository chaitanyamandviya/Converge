package com.converge.v2.repository;

import com.converge.v2.entity.V2CreatorSocialAccount;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface V2CreatorSocialAccountRepository extends JpaRepository<V2CreatorSocialAccount, UUID> {
    List<V2CreatorSocialAccount> findByCreatorId(UUID creatorId);
    List<V2CreatorSocialAccount> findByCreatorIdIn(Collection<UUID> creatorIds);
    Optional<V2CreatorSocialAccount> findByWorkspaceIdAndOwningCategoryIdAndPlatformAndHandleIgnoreCase(
            UUID workspaceId, UUID owningCategoryId, String platform, String handle);
}
