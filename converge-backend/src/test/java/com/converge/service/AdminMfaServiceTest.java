package com.converge.service;

import com.converge.v2.config.TokenCryptoService;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.*;

class AdminMfaServiceTest {
    @Test
    void followsTotpVectorAndEncryptsStoredSecrets() throws Exception {
        AdminMfaService mfa = new AdminMfaService(
                new TokenCryptoService("test-token-encryption-key-material-123456789", "independent-jwt-secret"));
        String rfcSecret = "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ";
        String code = mfa.codeAt(rfcSecret, 59L / 30L);
        assertEquals("287082", code);
        assertFalse(mfa.verify(rfcSecret, "000000"));

        String generated = mfa.newSecret();
        String encrypted = mfa.encryptSecret(generated);
        assertNotEquals(generated, encrypted);
        assertEquals(generated, mfa.decryptSecret(encrypted));
        assertFalse(mfa.needsReencryption(encrypted));
        assertTrue(mfa.otpauthUri("admin@example.com", generated).startsWith("otpauth://totp/Converge%3Aadmin%40example.com?"));
    }

    @Test
    void decryptsAndMarksPreviousPrefixForLazyKeyRotation() {
        String oldKey = "previous-token-encryption-key-material-123456789";
        String activeKey = "active-token-encryption-key-material-987654321";
        AdminMfaService oldMfa = new AdminMfaService(
                new TokenCryptoService(oldKey, "independent-jwt-secret"));
        String previous = oldMfa.encryptSecret("JBSWY3DPEHPK3PXP").replace("mfa:v2:", "mfa:v1:");

        AdminMfaService rotatingMfa = new AdminMfaService(
                new TokenCryptoService(activeKey, "independent-jwt-secret", oldKey,
                        new org.springframework.mock.env.MockEnvironment()));
        assertTrue(rotatingMfa.needsReencryption(previous));
        assertEquals("JBSWY3DPEHPK3PXP", rotatingMfa.decryptSecret(previous));
        assertFalse(rotatingMfa.needsReencryption(rotatingMfa.encryptSecret("JBSWY3DPEHPK3PXP")));
    }
}
