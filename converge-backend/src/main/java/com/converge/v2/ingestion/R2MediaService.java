package com.converge.v2.ingestion;

import com.converge.v2.config.R2StorageProperties;
import com.github.benmanes.caffeine.cache.Cache;
import com.github.benmanes.caffeine.cache.Caffeine;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.net.URI;
import java.net.InetAddress;
import java.io.InputStream;
import javax.net.ssl.HttpsURLConnection;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneOffset;
import java.time.format.DateTimeFormatter;
import java.util.HexFormat;
import java.util.Locale;
import java.util.concurrent.TimeUnit;

/**
 * Lightweight Cloudflare R2 object persistence via AWS SigV4 (zero heavy AWS SDK dependency).
 * Downloads expiring Instagram/YouTube thumbnails safely (<= 2 MB, HTTPS image only) and caches them permanently in R2.
 */
@Service
public class R2MediaService {

    private static final Logger log = LoggerFactory.getLogger(R2MediaService.class);
    private static final int MAX_BYTES = 2 * 1024 * 1024;
    private static final DateTimeFormatter AMZ_DATE = DateTimeFormatter.ofPattern("yyyyMMdd'T'HHmmss'Z'").withZone(ZoneOffset.UTC);
    private static final DateTimeFormatter DATE_STAMP = DateTimeFormatter.ofPattern("yyyyMMdd").withZone(ZoneOffset.UTC);

    private final R2StorageProperties props;
    private final RestClient restClient;
    private final Cache<String, String> mirroredObjects = Caffeine.newBuilder()
            .maximumSize(10_000).expireAfterWrite(1, TimeUnit.DAYS).build();

    public R2MediaService(R2StorageProperties props) {
        this.props = props;
        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(Duration.ofSeconds(5));
        factory.setReadTimeout(Duration.ofSeconds(10));
        this.restClient = RestClient.builder().requestFactory(factory).build();
    }

    public boolean isConfigured() {
        return props.isConfigured();
    }

    /**
     * Mirrors a remote HTTPS image into R2 under objectKey and returns the permanent public URL,
     * or returns the original URL gracefully if R2 is not configured.
     */
    public String mirrorImageSafe(String sourceUrl, String objectKey) {
        if (sourceUrl == null || sourceUrl.isBlank()) return null;
        if (!props.isConfigured()) return sourceUrl;
        if (objectKey != null && !objectKey.isBlank()) {
            String cachedUrl = mirroredObjects.getIfPresent(objectKey);
            if (cachedUrl != null) return cachedUrl;
        }
        try {
            URI src = URI.create(sourceUrl.trim());
            validateSource(src);
            HttpsURLConnection connection = (HttpsURLConnection) src.toURL().openConnection();
            connection.setConnectTimeout(5_000);
            connection.setReadTimeout(10_000);
            connection.setInstanceFollowRedirects(false);
            connection.setRequestMethod("GET");
            connection.setRequestProperty("Accept", "image/avif,image/webp,image/png,image/jpeg,image/gif");
            int status = connection.getResponseCode();
            if (status < 200 || status >= 300) {
                connection.disconnect();
                return sourceUrl;
            }
            long contentLength = connection.getContentLengthLong();
            if (contentLength > MAX_BYTES) {
                connection.disconnect();
                return sourceUrl;
            }
            byte[] body;
            try (InputStream stream = connection.getInputStream()) {
                body = stream.readNBytes(MAX_BYTES + 1);
            } finally {
                connection.disconnect();
            }
            if (body.length == 0 || body.length > MAX_BYTES) return sourceUrl;
            String contentType = detectImageType(body);
            if (contentType == null) return sourceUrl;

            putObjectSigV4(objectKey, body, contentType);
            if (!props.getPublicBaseUrl().isBlank()) {
                String publicUrl = props.getPublicBaseUrl() + "/" + objectKey;
                if (objectKey != null && !objectKey.isBlank()) mirroredObjects.put(objectKey, publicUrl);
                return publicUrl;
            }
            if (objectKey != null && !objectKey.isBlank()) mirroredObjects.put(objectKey, sourceUrl);
            return sourceUrl;
        } catch (Exception ex) {
            // Provider URLs can contain signed query data. Never include them in exception logs.
            log.debug("R2 media mirror skipped for object {}", objectKey);
            return sourceUrl;
        }
    }

    static boolean isAllowedProviderHost(String host) {
        if (host == null || host.isBlank() || host.endsWith(".")) return false;
        String clean = host.toLowerCase(Locale.ROOT);
        return isDomainOrSubdomain(clean, "cdninstagram.com")
                || isDomainOrSubdomain(clean, "fbcdn.net")
                || isDomainOrSubdomain(clean, "instagram.com")
                || isDomainOrSubdomain(clean, "ytimg.com")
                || isDomainOrSubdomain(clean, "googleusercontent.com");
    }

    private static boolean isDomainOrSubdomain(String host, String domain) {
        return host.equals(domain) || host.endsWith("." + domain);
    }

    private static void validateSource(URI uri) throws Exception {
        if (!"https".equalsIgnoreCase(uri.getScheme()) || uri.getHost() == null || uri.getUserInfo() != null
                || uri.getFragment() != null || (uri.getPort() != -1 && uri.getPort() != 443)
                || !isAllowedProviderHost(uri.getHost())) {
            throw new IllegalArgumentException("Untrusted remote image URL.");
        }
        for (InetAddress address : InetAddress.getAllByName(uri.getHost())) {
            if (!isPublicAddress(address)) throw new IllegalArgumentException("Remote image host resolves to a private address.");
        }
    }

    static boolean isPublicAddress(InetAddress address) {
        if (address.isAnyLocalAddress() || address.isLoopbackAddress() || address.isLinkLocalAddress()
                || address.isSiteLocalAddress() || address.isMulticastAddress()) return false;
        byte[] b = address.getAddress();
        if (b.length == 16) {
            int first = b[0] & 0xff;
            int second = b[1] & 0xff;
            return !(first == 0xfc || first == 0xfd || (first == 0xfe && (second & 0xc0) == 0x80));
        }
        int a = b[0] & 0xff, second = b[1] & 0xff, third = b[2] & 0xff;
        return a != 0 && a != 100 && a < 224
                && !(a == 100 && second >= 64 && second <= 127)
                && !(a == 192 && (second == 0 || second == 168))
                && !(a == 198 && (second == 18 || second == 19 || second == 51))
                && !(a == 203 && second == 0 && third == 113);
    }

    private static String detectImageType(byte[] b) {
        if (b.length >= 8 && (b[0] & 0xff) == 0x89 && b[1] == 'P' && b[2] == 'N' && b[3] == 'G') return "image/png";
        if (b.length >= 3 && (b[0] & 0xff) == 0xff && (b[1] & 0xff) == 0xd8 && (b[2] & 0xff) == 0xff) return "image/jpeg";
        if (b.length >= 12 && b[0] == 'R' && b[1] == 'I' && b[2] == 'F' && b[3] == 'F'
                && b[8] == 'W' && b[9] == 'E' && b[10] == 'B' && b[11] == 'P') return "image/webp";
        if (b.length >= 6 && b[0] == 'G' && b[1] == 'I' && b[2] == 'F' && b[3] == '8') return "image/gif";
        return null;
    }

    private void putObjectSigV4(String objectKey, byte[] payload, String contentType) throws Exception {
        String cleanKey = objectKey.replaceFirst("^/+", "");
        String endpoint = props.getEndpoint().replaceAll("/+$", "");
        URI targetUri = URI.create(endpoint + "/" + props.getBucket() + "/" + cleanKey);
        String host = targetUri.getHost() + (targetUri.getPort() > 0 ? ":" + targetUri.getPort() : "");
        String canonicalUri = targetUri.getRawPath();

        Instant now = Instant.now();
        String amzDate = AMZ_DATE.format(now);
        String dateStamp = DATE_STAMP.format(now);
        String region = "auto";
        String service = "s3";

        String payloadHash = sha256Hex(payload);
        String canonicalHeaders = "host:" + host + "\nx-amz-content-sha256:" + payloadHash + "\nx-amz-date:" + amzDate + "\n";
        String signedHeaders = "host;x-amz-content-sha256;x-amz-date";
        String canonicalRequest = "PUT\n" + canonicalUri + "\n\n" + canonicalHeaders + "\n" + signedHeaders + "\n" + payloadHash;

        String credentialScope = dateStamp + "/" + region + "/" + service + "/aws4_request";
        String stringToSign = "AWS4-HMAC-SHA256\n" + amzDate + "\n" + credentialScope + "\n" + sha256Hex(canonicalRequest.getBytes(StandardCharsets.UTF_8));

        byte[] kDate = hmacSha256(("AWS4" + props.getSecretKey()).getBytes(StandardCharsets.UTF_8), dateStamp);
        byte[] kRegion = hmacSha256(kDate, region);
        byte[] kService = hmacSha256(kRegion, service);
        byte[] kSigning = hmacSha256(kService, "aws4_request");
        String signature = HexFormat.of().formatHex(hmacSha256(kSigning, stringToSign));

        String authorization = "AWS4-HMAC-SHA256 Credential=" + props.getAccessKey() + "/" + credentialScope
                + ", SignedHeaders=" + signedHeaders + ", Signature=" + signature;

        restClient.put()
                .uri(targetUri)
                .header("Host", host)
                .header("x-amz-date", amzDate)
                .header("x-amz-content-sha256", payloadHash)
                .header("Authorization", authorization)
                .header("Content-Type", contentType)
                .body(payload)
                .retrieve()
                .toBodilessEntity();
    }

    private static String sha256Hex(byte[] data) throws Exception {
        return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(data));
    }

    private static byte[] hmacSha256(byte[] key, String data) throws Exception {
        Mac mac = Mac.getInstance("HmacSHA256");
        mac.init(new SecretKeySpec(key, "HmacSHA256"));
        return mac.doFinal(data.getBytes(StandardCharsets.UTF_8));
    }
}
