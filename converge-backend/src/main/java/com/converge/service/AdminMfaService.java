package com.converge.service;

import com.converge.v2.config.TokenCryptoService;
import org.springframework.stereotype.Service;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.io.ByteArrayOutputStream;
import java.net.URLEncoder;
import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.time.Instant;
import java.util.Base64;

/** RFC 6238 TOTP enrollment and verification for system administrators. */
@Service
public class AdminMfaService {
    private static final String ENCRYPTED_PREFIX = "mfa:v2:";
    private static final String PREVIOUS_PREFIX = "mfa:v1:";
    private static final char[] BASE32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567".toCharArray();
    private static final SecureRandom RANDOM = new SecureRandom();
    private final TokenCryptoService crypto;

    public AdminMfaService(TokenCryptoService crypto) {
        this.crypto = crypto;
    }

    public String newSecret() {
        byte[] bytes = new byte[20];
        RANDOM.nextBytes(bytes);
        return base32(bytes);
    }

    public String encryptSecret(String secret) {
        TokenCryptoService.EncryptedToken encrypted = crypto.encrypt(secret);
        return ENCRYPTED_PREFIX
                + Base64.getUrlEncoder().withoutPadding().encodeToString(encrypted.iv()) + ":"
                + Base64.getUrlEncoder().withoutPadding().encodeToString(encrypted.ciphertext());
    }

    public String decryptSecret(String stored) {
        if (stored == null || (!stored.startsWith(ENCRYPTED_PREFIX) && !stored.startsWith(PREVIOUS_PREFIX))) {
            throw new IllegalStateException("Administrator MFA secret is unavailable.");
        }
        try {
            String[] parts = stored.split(":", 4);
            byte[] iv = Base64.getUrlDecoder().decode(parts[2]);
            byte[] ciphertext = Base64.getUrlDecoder().decode(parts[3]);
            return crypto.decrypt(ciphertext, iv);
        } catch (Exception ex) {
            throw new IllegalStateException("Administrator MFA secret could not be decrypted. Restore the prior encryption key.", ex);
        }
    }

    public boolean needsReencryption(String stored) {
        return stored != null && stored.startsWith(PREVIOUS_PREFIX);
    }

    public boolean verify(String secret, String code) {
        if (secret == null || code == null || !code.matches("\\d{6}")) return false;
        long step = Instant.now().getEpochSecond() / 30;
        byte[] supplied = code.getBytes(StandardCharsets.US_ASCII);
        for (long drift = -1; drift <= 1; drift++) {
            try {
                byte[] expected = codeAt(secret, step + drift).getBytes(StandardCharsets.US_ASCII);
                if (MessageDigest.isEqual(expected, supplied)) return true;
            } catch (Exception ignored) {
                return false;
            }
        }
        return false;
    }

    String codeAt(String secret, long timeStep) throws Exception {
        byte[] key = decodeBase32(secret);
        Mac mac = Mac.getInstance("HmacSHA1");
        mac.init(new SecretKeySpec(key, "HmacSHA1"));
        byte[] digest = mac.doFinal(ByteBuffer.allocate(Long.BYTES).putLong(timeStep).array());
        int offset = digest[digest.length - 1] & 0x0f;
        int binary = ((digest[offset] & 0x7f) << 24)
                | ((digest[offset + 1] & 0xff) << 16)
                | ((digest[offset + 2] & 0xff) << 8)
                | (digest[offset + 3] & 0xff);
        return String.format("%06d", binary % 1_000_000);
    }

    public String otpauthUri(String email, String secret) {
        String label = URLEncoder.encode("Converge:" + email, StandardCharsets.UTF_8).replace("+", "%20");
        return "otpauth://totp/" + label + "?secret=" + secret + "&issuer=Converge&algorithm=SHA1&digits=6&period=30";
    }

    private static String base32(byte[] input) {
        StringBuilder output = new StringBuilder((input.length * 8 + 4) / 5);
        int buffer = 0;
        int bits = 0;
        for (byte value : input) {
            buffer = (buffer << 8) | (value & 0xff);
            bits += 8;
            while (bits >= 5) {
                output.append(BASE32[(buffer >> (bits - 5)) & 31]);
                bits -= 5;
            }
        }
        if (bits > 0) output.append(BASE32[(buffer << (5 - bits)) & 31]);
        return output.toString();
    }

    private static byte[] decodeBase32(String input) {
        ByteArrayOutputStream output = new ByteArrayOutputStream();
        int buffer = 0;
        int bits = 0;
        for (char ch : input.toUpperCase().toCharArray()) {
            if (ch == '=' || ch == ' ') continue;
            int value = ch >= 'A' && ch <= 'Z' ? ch - 'A' : ch >= '2' && ch <= '7' ? ch - '2' + 26 : -1;
            if (value < 0) throw new IllegalArgumentException("Invalid MFA secret.");
            buffer = (buffer << 5) | value;
            bits += 5;
            if (bits >= 8) {
                output.write((buffer >> (bits - 8)) & 0xff);
                bits -= 8;
            }
        }
        return output.toByteArray();
    }
}
