package com.converge.security;

import jakarta.servlet.http.HttpServletResponse;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.security.config.Customizer;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;
import org.springframework.security.web.header.writers.ReferrerPolicyHeaderWriter;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;

@Configuration
@EnableWebSecurity
public class SecurityConfig {

    private final JwtAuthFilter jwtAuthFilter;
    private final AuthRateLimitFilter authRateLimitFilter;
    private final String frontendUrl;
    private final String extraCorsOrigins;
    private final boolean allowLocalhostCors;
    private final boolean includeProductionOrigins;

    public SecurityConfig(
            JwtAuthFilter jwtAuthFilter,
            @Value("${app.frontend.url:https://converge-etp.pages.dev}") String frontendUrl) {
        this(jwtAuthFilter, new AuthRateLimitFilter(), frontendUrl, "", false, true);
    }

    public SecurityConfig(
            JwtAuthFilter jwtAuthFilter,
            @Value("${app.frontend.url:https://converge-etp.pages.dev}") String frontendUrl,
            @Value("${app.cors.extra-origins:}") String extraCorsOrigins) {
        this(jwtAuthFilter, new AuthRateLimitFilter(), frontendUrl, extraCorsOrigins, false, true);
    }

    SecurityConfig(
            JwtAuthFilter jwtAuthFilter,
            AuthRateLimitFilter authRateLimitFilter,
            String frontendUrl,
            String extraCorsOrigins) {
        this(jwtAuthFilter, authRateLimitFilter, frontendUrl, extraCorsOrigins, false, true);
    }

    @Autowired
    SecurityConfig(
            JwtAuthFilter jwtAuthFilter,
            SharedRateLimitService sharedRateLimitService,
            @Value("${app.frontend.url:https://converge-etp.pages.dev}") String frontendUrl,
            @Value("${app.cors.extra-origins:}") String extraCorsOrigins,
            @Value("${app.security.trusted-proxy-cidrs:}") String trustedProxyCidrs,
            @Value("${app.cors.allow-localhost:false}") boolean allowLocalhostCors,
            @Value("${app.cors.include-production-origins:true}") boolean includeProductionOrigins) {
        this(jwtAuthFilter, new AuthRateLimitFilter(sharedRateLimitService, trustedProxyCidrs), frontendUrl, extraCorsOrigins, allowLocalhostCors, includeProductionOrigins);
    }

    private SecurityConfig(
            JwtAuthFilter jwtAuthFilter,
            AuthRateLimitFilter authRateLimitFilter,
            String frontendUrl,
            String extraCorsOrigins,
            boolean allowLocalhostCors,
            boolean includeProductionOrigins) {
        this.jwtAuthFilter = jwtAuthFilter;
        this.authRateLimitFilter = authRateLimitFilter;
        this.frontendUrl = frontendUrl;
        this.extraCorsOrigins = extraCorsOrigins;
        this.allowLocalhostCors = allowLocalhostCors;
        this.includeProductionOrigins = includeProductionOrigins;
    }

    @Bean
    public SecurityFilterChain securityFilterChain(HttpSecurity http) throws Exception {
        http
            .csrf(csrf -> csrf.disable())
            .cors(cors -> cors.configurationSource(corsConfigurationSource()))
            .sessionManagement(sm -> sm.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
            .headers(headers -> headers
                .contentTypeOptions(Customizer.withDefaults())
                .frameOptions(frame -> frame.deny())
                .referrerPolicy(ref -> ref.policy(ReferrerPolicyHeaderWriter.ReferrerPolicy.STRICT_ORIGIN_WHEN_CROSS_ORIGIN))
                .contentSecurityPolicy(csp -> csp.policyDirectives("default-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"))
                .addHeaderWriter((request, response) -> response.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=()"))
                .cacheControl(Customizer.withDefaults())
            )
            .exceptionHandling(ex -> ex
                .authenticationEntryPoint((req, res, authEx) -> writeJsonError(res, HttpServletResponse.SC_UNAUTHORIZED, "Authentication required."))
                .accessDeniedHandler((req, res, deniedEx) -> writeJsonError(res, HttpServletResponse.SC_FORBIDDEN, "Access denied."))
            )
            .authorizeHttpRequests(auth -> auth
                .requestMatchers(HttpMethod.OPTIONS, "/**").permitAll()
                .requestMatchers(HttpMethod.GET, "/", "/api/health", "/api/health/live", "/api/health/ready", "/api/auth/config", "/api/public/reports/*", "/api/v2/public/reports/*").permitAll()
                .requestMatchers(HttpMethod.POST, "/api/auth/signup", "/api/auth/login", "/api/auth/google", "/api/auth/forgot-password", "/api/auth/verify-email", "/api/auth/reset-password", "/api/auth/refresh", "/api/auth/mfa/**").permitAll()
                .requestMatchers("/api/auth/me", "/api/auth/onboard").authenticated()
                .requestMatchers("/api/**").authenticated()
                .anyRequest().denyAll()
            )
            .addFilterBefore(jwtAuthFilter, UsernamePasswordAuthenticationFilter.class)
            .addFilterAfter(authRateLimitFilter, JwtAuthFilter.class);

        return http.build();
    }

    private static void writeJsonError(HttpServletResponse res, int status, String message) throws java.io.IOException {
        res.setStatus(status);
        res.setCharacterEncoding(StandardCharsets.UTF_8.name());
        res.setContentType(MediaType.APPLICATION_JSON_VALUE);
        res.getWriter().write("{\"error\":\"" + message + "\"}");
    }

    @Bean
    public PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }

    @Bean
    public UserDetailsService disabledDefaultUserDetailsService() {
        // Authentication is handled by AuthService + JWT. Do not create Spring's
        // generated in-memory password user or advertise it in production logs.
        return username -> { throw new UsernameNotFoundException("Password authentication is not available here."); };
    }

    @Bean
    public CorsConfigurationSource corsConfigurationSource() {
        CorsConfiguration config = new CorsConfiguration();
        Set<String> patterns = new LinkedHashSet<>();
        if (frontendUrl != null && !frontendUrl.isBlank() && (allowLocalhostCors || !isLocalOrigin(frontendUrl))) {
            patterns.add(frontendUrl.trim().replaceAll("/+$", ""));
        }
        if (extraCorsOrigins != null && !extraCorsOrigins.isBlank()) {
            for (String origin : extraCorsOrigins.split(",")) {
                String trimmed = origin.trim().replaceAll("/+$", "");
                if (!trimmed.isEmpty() && !trimmed.contains("*") && (allowLocalhostCors || !isLocalOrigin(trimmed))) {
                    patterns.add(trimmed);
                }
            }
        }
        if (includeProductionOrigins) {
            patterns.addAll(List.of("https://converge-etp.pages.dev", "https://converge.run.place"));
        }
        if (allowLocalhostCors) patterns.addAll(List.of(
                "http://localhost:*", "https://localhost:*", "http://127.0.0.1:*", "https://127.0.0.1:*"));
        config.setAllowedOriginPatterns(new ArrayList<>(patterns));
        config.setAllowedMethods(List.of("GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"));
        config.setAllowedHeaders(List.of("Authorization", "Content-Type", "Accept", "Origin", "X-Requested-With"));
        config.setExposedHeaders(List.of("Authorization", "Content-Disposition"));
        config.setAllowCredentials(true);
        UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration("/**", config);
        return source;
    }

    private static boolean isLocalOrigin(String origin) {
        try {
            String host = java.net.URI.create(origin).getHost();
            if (host == null) return true;
            return host.equalsIgnoreCase("localhost") || host.equalsIgnoreCase("127.0.0.1")
                    || host.equalsIgnoreCase("::1") || host.equalsIgnoreCase("0.0.0.0");
        } catch (Exception ignored) {
            return true;
        }
    }
}
