package com.converge.v2.ingestion;

import org.junit.jupiter.api.Test;

import java.net.InetAddress;

import static org.junit.jupiter.api.Assertions.*;

class R2MediaSecurityTest {
    @Test
    void remoteImagesAreRestrictedToProviderOwnedDomains() {
        assertTrue(R2MediaService.isAllowedProviderHost("scontent.cdninstagram.com"));
        assertTrue(R2MediaService.isAllowedProviderHost("i.ytimg.com"));
        assertFalse(R2MediaService.isAllowedProviderHost("cdninstagram.com.attacker.example"));
        assertFalse(R2MediaService.isAllowedProviderHost("localhost"));
    }

    @Test
    void remoteImageDnsCannotResolveToPrivateOrReservedAddresses() throws Exception {
        assertFalse(R2MediaService.isPublicAddress(InetAddress.getByName("127.0.0.1")));
        assertFalse(R2MediaService.isPublicAddress(InetAddress.getByName("10.0.0.4")));
        assertFalse(R2MediaService.isPublicAddress(InetAddress.getByName("169.254.169.254")));
        assertFalse(R2MediaService.isPublicAddress(InetAddress.getByName("100.64.0.1")));
        assertTrue(R2MediaService.isPublicAddress(InetAddress.getByName("8.8.8.8")));
    }
}
