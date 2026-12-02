package com.converge.v2.config;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.stereotype.Component;

@Component
@ConfigurationProperties(prefix = "app.r2")
public class R2StorageProperties {
    private String endpoint = "";
    private String accessKey = "";
    private String secretKey = "";
    private String bucket = "";
    private String publicBaseUrl = "";

    public String getEndpoint() { return endpoint; }
    public void setEndpoint(String endpoint) { this.endpoint = endpoint != null ? endpoint.trim() : ""; }
    public String getAccessKey() { return accessKey; }
    public void setAccessKey(String accessKey) { this.accessKey = accessKey != null ? accessKey.trim() : ""; }
    public String getSecretKey() { return secretKey; }
    public void setSecretKey(String secretKey) { this.secretKey = secretKey != null ? secretKey.trim() : ""; }
    public String getBucket() { return bucket; }
    public void setBucket(String bucket) { this.bucket = bucket != null ? bucket.trim() : ""; }
    public String getPublicBaseUrl() { return publicBaseUrl; }
    public void setPublicBaseUrl(String publicBaseUrl) { this.publicBaseUrl = publicBaseUrl != null ? publicBaseUrl.trim().replaceAll("/+$", "") : ""; }

    public boolean isConfigured() {
        return !endpoint.isBlank() && !accessKey.isBlank() && !secretKey.isBlank() && !bucket.isBlank();
    }
}
