package com.converge.service;

import com.converge.entity.Creator;
import com.converge.repository.CreatorRepository;
import com.converge.v2.config.TokenCryptoService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.context.event.EventListener;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.util.Base64;
import java.util.List;

/** Keeps legacy Instagram OAuth credentials encrypted in the existing column for compatibility. */
@Service
public class CreatorTokenVault {
    private static final String PREFIX = "enc:v2:";
    private static final String PREVIOUS_PREFIX = "enc:v1:";
    private final TokenCryptoService crypto;
    private final CreatorRepository creatorRepository;

    public CreatorTokenVault(TokenCryptoService crypto, CreatorRepository creatorRepository) {
        this.crypto = crypto;
        this.creatorRepository = creatorRepository;
    }

    public String read(Creator creator) {
        if (creator == null) return null;
        String stored = creator.getIgAccessToken();
        if (stored == null || stored.isBlank()) return null;
        if (!stored.startsWith(PREFIX) && !stored.startsWith(PREVIOUS_PREFIX)) {
            write(creator, stored);
            creatorRepository.save(creator);
            return stored;
        }
        try {
            String[] parts = stored.split(":", 4);
            byte[] iv = Base64.getUrlDecoder().decode(parts[2]);
            byte[] ciphertext = Base64.getUrlDecoder().decode(parts[3]);
            String plaintext = crypto.decrypt(ciphertext, iv);
            if (stored.startsWith(PREVIOUS_PREFIX)) {
                write(creator, plaintext);
                creatorRepository.save(creator);
            }
            return plaintext;
        } catch (Exception ex) {
            throw new IllegalStateException("Stored Instagram credential could not be decrypted. Restore the prior encryption key.", ex);
        }
    }

    public void write(Creator creator, String plaintext) {
        if (creator == null) throw new IllegalArgumentException("Creator is required.");
        if (plaintext == null || plaintext.isBlank()) {
            creator.setIgAccessToken(null);
            return;
        }
        TokenCryptoService.EncryptedToken encrypted = crypto.encrypt(plaintext);
        creator.setIgAccessToken(PREFIX + Base64.getUrlEncoder().withoutPadding().encodeToString(encrypted.iv())
                + ":" + Base64.getUrlEncoder().withoutPadding().encodeToString(encrypted.ciphertext()));
    }

    @EventListener(ApplicationReadyEvent.class)
    @Transactional
    public void encryptLegacyCredentials() {
        List<Creator> legacy = creatorRepository.findByIgAccessTokenIsNotNullAndIgAccessTokenNotLike(PREFIX + "%");
        for (Creator creator : legacy) {
            String plaintext = creator.getIgAccessToken();
            if (plaintext == null || plaintext.isBlank()) continue;
            if (plaintext.startsWith(PREVIOUS_PREFIX)) {
                // v1 values are ciphertext. Decrypt them with the active/previous key and
                // re-encrypt as v2; wrapping the encoded ciphertext would corrupt it.
                read(creator);
            } else {
                write(creator, plaintext);
            }
        }
        if (!legacy.isEmpty()) creatorRepository.saveAll(legacy);
    }
}
