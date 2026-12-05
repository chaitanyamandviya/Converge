package com.converge.repository;

import com.converge.entity.AuthActionToken;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import jakarta.persistence.LockModeType;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface AuthActionTokenRepository extends JpaRepository<AuthActionToken, UUID> {
    Optional<AuthActionToken> findFirstByTokenHashAndPurposeAndConsumedAtIsNullAndExpiresAtAfter(
            String tokenHash, String purpose, Instant now);
    Optional<AuthActionToken> findFirstByTokenHashAndPurpose(String tokenHash, String purpose);
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select t from AuthActionToken t where t.tokenHash = :hash and t.purpose = :purpose")
    Optional<AuthActionToken> findForUpdateByTokenHashAndPurpose(@Param("hash") String hash, @Param("purpose") String purpose);
    List<AuthActionToken> findByEmailIgnoreCaseAndPurposeAndConsumedAtIsNull(String email, String purpose);
}
