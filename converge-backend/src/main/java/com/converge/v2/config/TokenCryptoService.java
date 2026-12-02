package com.converge.v2.config;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.core.env.Environment;
import com.converge.ConvergeApplication;
import org.springframework.stereotype.Service;

import javax.crypto.Cipher;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;

/**
 * AES-256-GCM encryption at rest for creator OAuth tokens stored in PostgreSQL.
 */
@Service
public class TokenCryptoService {

    private static final String ALGO = "AES/GCM/NoPadding";
    private static final int GCM_IV_LEN = 12;
    private static final int GCM_TAG_BITS = 128;

    private final SecretKeySpec keySpec;
    private final SecureRandom secureRandom = new SecureRandom();

    public TokenCryptoService(String explicitKey, String jwtSecret) {
        this(explicitKey, jwtSecret, null);
    }

    @Autowired
    public TokenCryptoService(
            @Value("${app.crypto.token-key:}") String explicitKey,
            @Value("${app.jwt.secret:}") String jwtSecret,
            Environment environment) {
        String material = (explicitKey != null && !explicitKey.isBlank())
                ? explicitKey.trim()
                : ((jwtSecret != null && !jwtSecret.isBlank()) ? jwtSecret.trim() : "converge-local-ephemeral-aes256-fallback-key");
        if ((explicitKey == null || explicitKey.isBlank()) && ConvergeApplication.isHostedProduction(environment)) {
            throw new IllegalStateException("TOKEN_ENCRYPTION_KEY must be configured in production and must be independent from JWT_SECRET.");
        }
        this.keySpec = new SecretKeySpec(sha256(material), "AES");
    }

    public record EncryptedToken(byte[] ciphertext, byte[] iv) {}

    public EncryptedToken encrypt(String plaintext) {
        if (plaintext == null || plaintext.isBlank()) return new EncryptedToken(null, null);
        try {
            byte[] iv = new byte[GCM_IV_LEN];
            secureRandom.nextBytes(iv);
            Cipher cipher = Cipher.getInstance(ALGO);
            cipher.init(Cipher.ENCRYPT_MODE, keySpec, new GCMParameterSpec(GCM_TAG_BITS, iv));
            byte[] cipherBytes = cipher.doFinal(plaintext.getBytes(StandardCharsets.UTF_8));
            return new EncryptedToken(cipherBytes, iv);
        } catch (Exception ex) {
            throw new IllegalStateException("Failed to encrypt OAuth token.", ex);
        }
    }

    public String decrypt(byte[] ciphertext, byte[] iv) {
        if (ciphertext == null || iv == null || ciphertext.length == 0 || iv.length != GCM_IV_LEN) {
            return null;
        }
        try {
            Cipher cipher = Cipher.getInstance(ALGO);
            cipher.init(Cipher.DECRYPT_MODE, keySpec, new GCMParameterSpec(GCM_TAG_BITS, iv));
            byte[] plain = cipher.doFinal(ciphertext);
            return new String(plain, StandardCharsets.UTF_8);
        } catch (Exception ex) {
            throw new IllegalStateException("Failed to decrypt OAuth token.", ex);
        }
    }

    private static byte[] sha256(String input) {
        try {
            return MessageDigest.getInstance("SHA-256").digest(input.getBytes(StandardCharsets.UTF_8));
        } catch (Exception ex) {
            throw new IllegalStateException("SHA-256 unavailable.", ex);
        }
    }
}
