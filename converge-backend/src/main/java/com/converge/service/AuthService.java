package com.converge.service;

import com.converge.entity.Agency;
import com.converge.entity.AuthActionToken;
import com.converge.entity.Brand;
import com.converge.entity.BrandAgencyLink;
import com.converge.entity.User;
import com.converge.repository.AgencyRepository;
import com.converge.repository.AuthActionTokenRepository;
import com.converge.repository.BrandAgencyLinkRepository;
import com.converge.repository.BrandRepository;
import com.converge.repository.UserRepository;
import com.converge.security.JwtService;
import com.converge.v2.service.V2WorkspaceService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.client.RestClient;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.time.Duration;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;
import java.util.Base64;
import java.util.concurrent.ThreadLocalRandom;
import java.util.regex.Pattern;

@Service
public class AuthService {

    private static final Pattern EMAIL_PATTERN =
            Pattern.compile("^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\\.[A-Za-z]{2,}$");
    private static final SecureRandom SECURE_RANDOM = new SecureRandom();
    private static final String EMAIL_VERIFY = "EMAIL_VERIFY";
    private static final String PASSWORD_RESET = "PASSWORD_RESET";
    private static final String SESSION_REFRESH = "SESSION_REFRESH";
    private static final String ADMIN_MFA_SETUP = "ADMIN_MFA_SETUP";
    private static final String ADMIN_MFA_LOGIN = "ADMIN_MFA_LOGIN";

    private final UserRepository userRepository;
    private final BrandRepository brandRepository;
    private final AgencyRepository agencyRepository;
    private final BrandAgencyLinkRepository linkRepository;
    private final AuthActionTokenRepository actionTokenRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;
    private final EmailService emailService;
    private final String adminEmail;
    private final String googleClientId;
    private final RestClient googleClient;
    private final RestClient googleUserInfoClient;
    private V2WorkspaceService v2WorkspaceService;
    private AdminMfaService adminMfaService;

    public AuthService(
            UserRepository userRepository,
            BrandRepository brandRepository,
            PasswordEncoder passwordEncoder,
            JwtService jwtService,
            EmailService emailService,
            String adminEmail,
            String googleClientId) {
        this(
                userRepository,
                brandRepository,
                null,
                null,
                passwordEncoder,
                jwtService,
                emailService,
                adminEmail,
                googleClientId,
                buildGoogleRestClient("https://oauth2.googleapis.com"),
                buildGoogleRestClient("https://www.googleapis.com")
        );
    }

    public AuthService(
            UserRepository userRepository,
            BrandRepository brandRepository,
            AgencyRepository agencyRepository,
            PasswordEncoder passwordEncoder,
            JwtService jwtService,
            EmailService emailService,
            String adminEmail,
            String googleClientId) {
        this(
                userRepository,
                brandRepository,
                agencyRepository,
                null,
                passwordEncoder,
                jwtService,
                emailService,
                adminEmail,
                googleClientId,
                buildGoogleRestClient("https://oauth2.googleapis.com"),
                buildGoogleRestClient("https://www.googleapis.com")
        );
    }

    public AuthService(
            UserRepository userRepository,
            BrandRepository brandRepository,
            AgencyRepository agencyRepository,
            BrandAgencyLinkRepository linkRepository,
            PasswordEncoder passwordEncoder,
            JwtService jwtService,
            EmailService emailService,
            @Value("${app.admin.email}") String adminEmail,
            @Value("${app.google.client-id}") String googleClientId) {
        this(
                userRepository,
                brandRepository,
                agencyRepository,
                linkRepository,
                passwordEncoder,
                jwtService,
                emailService,
                adminEmail,
                googleClientId,
                buildGoogleRestClient("https://oauth2.googleapis.com"),
                buildGoogleRestClient("https://www.googleapis.com")
        );
    }

    @Autowired
    public AuthService(
            UserRepository userRepository,
            BrandRepository brandRepository,
            AgencyRepository agencyRepository,
            BrandAgencyLinkRepository linkRepository,
            AuthActionTokenRepository actionTokenRepository,
            PasswordEncoder passwordEncoder,
            JwtService jwtService,
            EmailService emailService,
            @Value("${app.admin.email}") String adminEmail,
            @Value("${app.google.client-id}") String googleClientId) {
        this(userRepository, brandRepository, agencyRepository, linkRepository, passwordEncoder, jwtService,
                emailService, adminEmail, googleClientId,
                buildGoogleRestClient("https://oauth2.googleapis.com"),
                buildGoogleRestClient("https://www.googleapis.com"), actionTokenRepository);
    }

    AuthService(
            UserRepository userRepository,
            BrandRepository brandRepository,
            PasswordEncoder passwordEncoder,
            JwtService jwtService,
            EmailService emailService,
            String adminEmail,
            String googleClientId,
            RestClient googleClient,
            RestClient googleUserInfoClient) {
        this(
                userRepository,
                brandRepository,
                null,
                null,
                passwordEncoder,
                jwtService,
                emailService,
                adminEmail,
                googleClientId,
                googleClient,
                googleUserInfoClient
        );
    }

    AuthService(
            UserRepository userRepository,
            BrandRepository brandRepository,
            AgencyRepository agencyRepository,
            BrandAgencyLinkRepository linkRepository,
            PasswordEncoder passwordEncoder,
            JwtService jwtService,
            EmailService emailService,
            String adminEmail,
            String googleClientId,
            RestClient googleClient,
            RestClient googleUserInfoClient) {
        this(userRepository, brandRepository, agencyRepository, linkRepository, passwordEncoder, jwtService,
                emailService, adminEmail, googleClientId, googleClient, googleUserInfoClient, null);
    }

    private AuthService(
            UserRepository userRepository,
            BrandRepository brandRepository,
            AgencyRepository agencyRepository,
            BrandAgencyLinkRepository linkRepository,
            PasswordEncoder passwordEncoder,
            JwtService jwtService,
            EmailService emailService,
            String adminEmail,
            String googleClientId,
            RestClient googleClient,
            RestClient googleUserInfoClient,
            AuthActionTokenRepository actionTokenRepository) {
        this.userRepository = userRepository;
        this.brandRepository = brandRepository;
        this.agencyRepository = agencyRepository;
        this.linkRepository = linkRepository;
        this.actionTokenRepository = actionTokenRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
        this.emailService = emailService;
        this.adminEmail = adminEmail != null ? adminEmail.trim().toLowerCase() : "";
        this.googleClientId = googleClientId != null ? googleClientId.trim() : "";
        this.googleClient = googleClient;
        this.googleUserInfoClient = googleUserInfoClient;
    }

    @Autowired
    public void setV2WorkspaceService(V2WorkspaceService v2WorkspaceService) {
        this.v2WorkspaceService = v2WorkspaceService;
    }

    @Autowired
    public void setAdminMfaService(AdminMfaService adminMfaService) {
        this.adminMfaService = adminMfaService;
    }

    private static RestClient buildGoogleRestClient(String baseUrl) {
        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(Duration.ofSeconds(5));
        factory.setReadTimeout(Duration.ofSeconds(10));
        return RestClient.builder()
                .baseUrl(baseUrl)
                .requestFactory(factory)
                .build();
    }

    public static String normalizeAccountType(String raw) {
        if (raw == null || raw.isBlank()) return null;
        String upper = raw.trim().toUpperCase(Locale.ROOT);
        if ("AGENCY".equals(upper) || "AGENCY_MANAGER".equals(upper)) return "AGENCY";
        if ("BRAND".equals(upper) || "BRAND_MANAGER".equals(upper)) return "BRAND";
        throw new IllegalArgumentException("Account type must be BRAND or AGENCY.");
    }

    public static String accountTypeForRole(String role) {
        if ("SYSTEM_ADMIN".equalsIgnoreCase(role)) return "ADMIN";
        if ("AGENCY_MANAGER".equalsIgnoreCase(role)) return "AGENCY";
        if ("PENDING_ONBOARDING".equalsIgnoreCase(role) || "CREATOR".equalsIgnoreCase(role)) return "UNASSIGNED";
        return "BRAND";
    }

    public Map<String, Object> signup(String name, String email, String password) {
        return signup(name, email, password, null, null, null);
    }

    public Map<String, Object> signup(String name, String email, String password, String activationToken) {
        return signup(name, email, password, activationToken, null, null);
    }

    @Transactional
    public Map<String, Object> signup(
            String name,
            String email,
            String password,
            String activationToken,
            String accountTypeRaw,
            String workspaceNameRaw) {
        String cleanName = name != null ? name.trim() : "";
        String normalizedEmail = email != null ? email.trim().toLowerCase(Locale.ROOT) : "";
        String cleanWorkspaceName = workspaceNameRaw != null ? workspaceNameRaw.trim() : "";
        if (cleanName.length() < 2 || cleanName.length() > 120) {
            throw new IllegalArgumentException("Name must be between 2 and 120 characters.");
        }
        if (normalizedEmail.isEmpty() || normalizedEmail.length() > 254 || !EMAIL_PATTERN.matcher(normalizedEmail).matches()) {
            throw new IllegalArgumentException("Please enter a valid email address.");
        }
        if (password == null || password.length() < 8) {
            throw new IllegalArgumentException("Password must be at least 8 characters.");
        }
        if (password.getBytes(StandardCharsets.UTF_8).length > 72) {
            throw new IllegalArgumentException("Password must not exceed 72 UTF-8 bytes.");
        }
        if (!adminEmail.isEmpty() && normalizedEmail.equalsIgnoreCase(adminEmail)) {
            throw new IllegalArgumentException("This email is reserved for System Admin.");
        }
        User existingUnverified = userRepository.findByEmailIgnoreCase(normalizedEmail)
                .filter(user -> !user.isVerified()).orElse(null);
        if (userRepository.existsByEmailIgnoreCase(normalizedEmail) && existingUnverified == null) {
            throw new IllegalArgumentException("An account with this email already exists.");
        }

        String requestedType = normalizeAccountType(accountTypeRaw);
        List<Brand> assignedBrands = brandRepository.findByManagerEmailIgnoreCase(normalizedEmail);
        List<Agency> assignedAgencies = agencyRepository != null
                ? agencyRepository.findByContactEmailIgnoreCase(normalizedEmail)
                : List.of();

        // Existing workspace assignments determine access; unassigned accounts choose after authentication.
        String resolvedType = requestedType;
        if (resolvedType == null) {
            if (!assignedAgencies.isEmpty() && assignedBrands.isEmpty()) {
                resolvedType = "AGENCY";
            } else if (!assignedBrands.isEmpty()) {
                resolvedType = "BRAND";
            }
        }

        String providedToken = activationToken != null ? activationToken.trim() : "";
        boolean verifiedByInviteToken = false;
        boolean verifiedByPartnerInvite = matchesAnyPendingPartnerInvite(normalizedEmail, providedToken);

        if ("BRAND".equals(resolvedType)) {
            if (!assignedBrands.isEmpty()) {
                verifiedByInviteToken = matchesAnyBrandActivationToken(assignedBrands, providedToken);
                if (!verifiedByInviteToken) {
                    throw new IllegalArgumentException("An invited brand workspace already exists for this email. Open the onboarding link from your welcome email or continue with Google Sign-In.");
                }
            } else if (!assignedAgencies.isEmpty()) {
                throw new AccountTypeMismatchException(
                        "An Agency workspace is already provisioned for this email. Switch to Agency signup to activate it.",
                        "AGENCY",
                        "BRAND"
                );
            }
        } else if ("AGENCY".equals(resolvedType)) {
            if (!assignedAgencies.isEmpty()) {
                boolean hasTokenGate = assignedAgencies.stream()
                        .anyMatch(a -> a.getActivationToken() != null && !a.getActivationToken().isBlank());
                if (hasTokenGate) {
                    verifiedByInviteToken = matchesAnyAgencyActivationToken(assignedAgencies, providedToken);
                    if (!verifiedByInviteToken) {
                        throw new IllegalArgumentException("An invited agency workspace already exists for this email. Open the onboarding link from your welcome email or continue with Google Sign-In.");
                    }
                }
            } else if (!assignedBrands.isEmpty()) {
                throw new AccountTypeMismatchException(
                        "A Brand workspace is already provisioned for this email. Switch to Brand signup to activate it.",
                        "BRAND",
                        "AGENCY"
                );
            }
        }

        boolean selfServeWorkspace = resolvedType != null && !cleanWorkspaceName.isEmpty()
                && (("BRAND".equals(resolvedType) && assignedBrands.isEmpty())
                || ("AGENCY".equals(resolvedType) && assignedAgencies.isEmpty()));
        if (selfServeWorkspace && (cleanWorkspaceName.length() < 2 || cleanWorkspaceName.length() > 120)) {
            throw new IllegalArgumentException("Workspace name must be between 2 and 120 characters.");
        }

        // Invitation secrets authorize a pending association; mailbox verification is still
        // mandatory before the account receives workspace privileges or an access token.
        boolean verifiedAtSignup = false;
        User user = existingUnverified != null ? existingUnverified : new User();
        user.setName(cleanName);
        user.setEmail(normalizedEmail);
        user.setPasswordHash(passwordEncoder.encode(password));
        user.setRole(!verifiedAtSignup || resolvedType == null ? "PENDING_ONBOARDING"
                : ("AGENCY".equals(resolvedType) ? "AGENCY_MANAGER" : "BRAND_MANAGER"));
        user.setVerified(verifiedAtSignup);
        user.setPendingPartnerInviteHash(verifiedByPartnerInvite ? sha256Hex(providedToken) : null);
        user.setPendingAccountType(!verifiedAtSignup && selfServeWorkspace ? resolvedType : null);
        user.setPendingWorkspaceName(!verifiedAtSignup && selfServeWorkspace ? cleanWorkspaceName : null);
        user.setPendingActivationType(verifiedByInviteToken ? resolvedType : null);
        user.setPendingActivationTokenHash(verifiedByInviteToken ? sha256Hex(providedToken) : null);
        user = userRepository.save(user);

        if (!verifiedAtSignup) {
            sendEmailVerification(user);
            return Map.of("verificationRequired", true,
                    "message", "Check your email for a verification link before signing in.");
        }

        if ("BRAND".equals(resolvedType)) {
            if (verifiedByInviteToken) {
                syncManagerBrands(user);
            } else if (selfServeWorkspace) {
                Brand created = provisionSelfServeBrand(user, cleanWorkspaceName);
                attachPendingPartnerLinksForBrand(user.getEmail(), created.getId(), user.getPendingPartnerInviteHash());
                user.setPendingPartnerInviteHash(null);
                userRepository.save(user);
            }
        } else if ("AGENCY".equals(resolvedType)) {
            if (!assignedAgencies.isEmpty()) {
                syncManagerAgencies(user);
                for (Agency ag : agencyRepository.findByContactEmailIgnoreCase(user.getEmail())) {
                    attachPendingPartnerLinksForAgency(user.getEmail(), ag.getId(), user.getPendingPartnerInviteHash());
                }
            } else if (selfServeWorkspace && agencyRepository != null) {
                Agency created = provisionSelfServeAgency(user, cleanWorkspaceName);
                attachPendingPartnerLinksForAgency(user.getEmail(), created.getId(), user.getPendingPartnerInviteHash());
                user.setPendingPartnerInviteHash(null);
                userRepository.save(user);
            }
        }

        String token = jwtService.generateToken(user);
        return authResponse(user, token);
    }

    @Transactional
    public Map<String, Object> completeOnboarding(String email, String accountTypeRaw, String workspaceNameRaw) {
        String accountType = normalizeAccountType(accountTypeRaw);
        String workspaceName = workspaceNameRaw != null ? workspaceNameRaw.trim() : "";
        if (accountType == null) {
            throw new IllegalArgumentException("Choose the manager access you need to continue.");
        }
        if (workspaceName.length() < 2 || workspaceName.length() > 120) {
            throw new IllegalArgumentException("Workspace name must be between 2 and 120 characters.");
        }

        User user = userRepository.findByEmailIgnoreCase(email != null ? email.trim() : "")
                .orElseThrow(() -> new IllegalArgumentException("User account could not be found."));
        if (!user.isVerified()) {
            throw new IllegalArgumentException("Verify your email address before setting up workspace access.");
        }
        if (!"PENDING_ONBOARDING".equalsIgnoreCase(user.getRole())) {
            throw new IllegalArgumentException("This account already has assigned workspace access.");
        }

        List<Brand> assignedBrands = brandRepository.findByManagerEmailIgnoreCase(user.getEmail());
        List<Agency> assignedAgencies = agencyRepository != null
                ? agencyRepository.findByContactEmailIgnoreCase(user.getEmail())
                : List.of();
        if ("BRAND".equals(accountType) && !assignedAgencies.isEmpty() && assignedBrands.isEmpty()) {
            throw new IllegalArgumentException("An agency workspace is already assigned to this account.");
        }
        if ("AGENCY".equals(accountType) && !assignedBrands.isEmpty() && assignedAgencies.isEmpty()) {
            throw new IllegalArgumentException("A brand workspace is already assigned to this account.");
        }
        if ("AGENCY".equals(accountType) && agencyRepository == null) {
            throw new IllegalArgumentException("Agency workspace setup is unavailable right now.");
        }

        user.setRole("AGENCY".equals(accountType) ? "AGENCY_MANAGER" : "BRAND_MANAGER");
        user.setVerified(true);
        user = userRepository.save(user);

        if ("AGENCY".equals(accountType)) {
            if (assignedAgencies.isEmpty()) {
                Agency created = provisionSelfServeAgency(user, workspaceName);
                attachPendingPartnerLinksForAgency(user.getEmail(), created.getId(), user.getPendingPartnerInviteHash());
            } else {
                syncManagerAgencies(user);
            }
        } else if (assignedBrands.isEmpty()) {
            Brand created = provisionSelfServeBrand(user, workspaceName);
            attachPendingPartnerLinksForBrand(user.getEmail(), created.getId(), user.getPendingPartnerInviteHash());
        } else {
            syncManagerBrands(user);
        }

        user.setPendingPartnerInviteHash(null);
        userRepository.save(user);

        syncUserWorkspacesAndLinks(user);
        if (v2WorkspaceService == null) {
            throw new IllegalStateException("Workspace onboarding is unavailable right now.");
        }
        v2WorkspaceService.createWorkspaceForOnboarding(user, accountType, workspaceName);
        return authResponse(user, jwtService.generateToken(user));
    }

    public Map<String, Object> login(String email, String password) {
        return login(email, password, null);
    }

    @Transactional
    public Map<String, Object> login(String email, String password, String accountTypeRaw) {
        return login(email, password, accountTypeRaw, null);
    }

    @Transactional
    public Map<String, Object> login(String email, String password, String accountTypeRaw, String mfaCode) {
        String normalizedEmail = email != null ? email.trim().toLowerCase(Locale.ROOT) : "";
        if (normalizedEmail.isEmpty() || password == null || password.isEmpty()) {
            throw new IllegalArgumentException("Invalid email or password.");
        }
        String requestedType = normalizeAccountType(accountTypeRaw);
        User user = userRepository.findByEmailIgnoreCase(normalizedEmail)
                .orElseThrow(() -> new IllegalArgumentException("Invalid email or password."));

        if (!matchesPassword(password, user.getPasswordHash())) {
            throw new IllegalArgumentException("Invalid email or password.");
        }
        if (!user.isVerified()) {
            throw new AccessDeniedException("Verify your email address before signing in.");
        }

        enforceStrictAccountType(user, requestedType);
        if (user.isVerified()) {
            syncUserWorkspacesAndLinks(user);
        }
        return authenticateOrRequireAdminMfa(user, mfaCode);
    }

    private Map<String, Object> authenticateOrRequireAdminMfa(User user, String code) {
        if (!"SYSTEM_ADMIN".equalsIgnoreCase(user.getRole())) {
            return authResponse(user, jwtService.generateToken(user));
        }
        if (adminMfaService == null) {
            throw new IllegalStateException("Administrator MFA is unavailable. Contact support.");
        }
        if (!user.isAdminMfaEnabled() || user.getAdminMfaSecretEnc() == null || user.getAdminMfaSecretEnc().isBlank()) {
            String secret;
            if (user.getAdminMfaSecretEnc() == null || user.getAdminMfaSecretEnc().isBlank()) {
                secret = adminMfaService.newSecret();
                user.setAdminMfaSecretEnc(adminMfaService.encryptSecret(secret));
                userRepository.save(user);
            } else {
                secret = readAndUpgradeAdminMfaSecret(user);
            }
            String setupToken = issueActionToken(user.getEmail(), ADMIN_MFA_SETUP, Duration.ofMinutes(10));
            return Map.of(
                    "mfaSetupRequired", true,
                    "setupToken", setupToken,
                    "manualSecret", secret,
                    "otpauthUri", adminMfaService.otpauthUri(user.getEmail(), secret),
                    "message", "Set up an authenticator app and verify its six-digit code to secure the administrator account."
            );
        }
        if (code == null || code.isBlank()) {
            return Map.of(
                    "mfaRequired", true,
                    "challengeToken", issueActionToken(user.getEmail(), ADMIN_MFA_LOGIN, Duration.ofMinutes(10)),
                    "message", "Enter the current code from your authenticator app."
            );
        }
        if (!adminMfaService.verify(readAndUpgradeAdminMfaSecret(user), code.trim())) {
            throw new AccessDeniedException("The authenticator code is invalid or expired.");
        }
        return authResponse(user, jwtService.generateToken(user));
    }

    @Transactional
    public Map<String, Object> completeAdminMfaSetup(String rawToken, String code) {
        AuthActionToken action = consumeActionToken(rawToken, ADMIN_MFA_SETUP);
        User user = userRepository.findByEmailIgnoreCase(action.getEmail())
                .filter(candidate -> "SYSTEM_ADMIN".equalsIgnoreCase(candidate.getRole()))
                .orElseThrow(() -> new AccessDeniedException("Administrator MFA setup is not authorized."));
        if (adminMfaService == null || user.getAdminMfaSecretEnc() == null || user.isAdminMfaEnabled()
                || !adminMfaService.verify(readAndUpgradeAdminMfaSecret(user), code)) {
            throw new AccessDeniedException("The authenticator code is invalid or expired. Sign in again to restart setup.");
        }
        user.setAdminMfaEnabled(true);
        user.setTokenVersion(user.getTokenVersion() + 1);
        user = userRepository.save(user);
        revokeOutstandingRefreshTokens(user.getEmail());
        return authResponse(user, jwtService.generateToken(user));
    }

    @Transactional
    public Map<String, Object> completeAdminMfaLogin(String rawToken, String code) {
        AuthActionToken action = consumeActionToken(rawToken, ADMIN_MFA_LOGIN);
        User user = userRepository.findByEmailIgnoreCase(action.getEmail())
                .filter(candidate -> "SYSTEM_ADMIN".equalsIgnoreCase(candidate.getRole())
                        && candidate.isAdminMfaEnabled()
                        && candidate.getAdminMfaSecretEnc() != null)
                .orElseThrow(() -> new AccessDeniedException("Administrator sign-in challenge is invalid or expired."));
        if (adminMfaService == null
                || !adminMfaService.verify(readAndUpgradeAdminMfaSecret(user), code)) {
            throw new AccessDeniedException("The authenticator code is invalid or expired. Sign in again to retry.");
        }
        return authResponse(user, jwtService.generateToken(user));
    }

    private String readAndUpgradeAdminMfaSecret(User user) {
        String stored = user.getAdminMfaSecretEnc();
        String secret = adminMfaService.decryptSecret(stored);
        if (adminMfaService.needsReencryption(stored)) {
            user.setAdminMfaSecretEnc(adminMfaService.encryptSecret(secret));
            userRepository.save(user);
        }
        return secret;
    }

    private void enforceStrictAccountType(User user, String requestedType) {
        if (requestedType == null || "SYSTEM_ADMIN".equalsIgnoreCase(user.getRole())) {
            return;
        }
        String registered = accountTypeForRole(user.getRole());
        if (!registered.equalsIgnoreCase(requestedType)) {
            String regLabel = "AGENCY".equalsIgnoreCase(registered) ? "Agency" : "Brand";
            throw new AccountTypeMismatchException(
                    "This email is registered as a " + regLabel + " account. Switch to " + regLabel + " login to continue.",
                    registered,
                    requestedType
            );
        }
    }

    private boolean matchesAnyPendingPartnerInvite(String email, String rawToken) {
        if (linkRepository == null || email == null || email.isBlank()) return false;
        if (rawToken == null || rawToken.isBlank()) return false;
        List<BrandAgencyLink> pending = linkRepository.findByInvitedEmailIgnoreCaseAndStatus(email, "PENDING");
        if (pending == null || pending.isEmpty()) return false;
        String candidateHash = sha256Hex(rawToken.trim());
        for (BrandAgencyLink l : pending) {
            if (l.getInviteExpiresAt() != null && !l.getInviteExpiresAt().isAfter(Instant.now())) continue;
            if (l.getInviteToken() != null && !l.getInviteToken().isBlank()
                    && MessageDigest.isEqual(l.getInviteToken().getBytes(StandardCharsets.UTF_8), candidateHash.getBytes(StandardCharsets.UTF_8))) {
                return true;
            }
        }
        return false;
    }

    public Map<String, Object> googleSignIn(String idToken, String accessToken) {
        return googleSignIn(idToken, accessToken, null, null, null);
    }

    @Transactional
    public Map<String, Object> googleSignIn(
            String idToken,
            String accessToken,
            String accountTypeRaw,
            String workspaceNameRaw,
            String modeRaw) {
        if (googleClientId.isEmpty()) {
            throw new IllegalStateException("Google Sign-In is not configured on this server.");
        }
        if ((idToken == null || idToken.isBlank()) && (accessToken == null || accessToken.isBlank())) {
            throw new IllegalArgumentException("Google authentication token is required.");
        }
        String requestedType = normalizeAccountType(accountTypeRaw);
        String cleanWorkspaceName = workspaceNameRaw != null ? workspaceNameRaw.trim() : "";
        String email = null;
        String name = null;
        String googleId = null;

        try {
            if (idToken != null && !idToken.isBlank()) {
                @SuppressWarnings("unchecked")
                Map<String, Object> info = googleClient.get()
                        .uri("/tokeninfo?id_token={token}", idToken)
                        .retrieve()
                        .body(Map.class);
                if (info == null || info.get("email") == null) {
                    throw new IllegalArgumentException("Unable to verify Google Sign-In token.");
                }
                Object audObj = info.get("aud");
                if (audObj == null || !googleClientId.equals(String.valueOf(audObj))) {
                    throw new IllegalArgumentException("Google token audience mismatch.");
                }
                if (!isGoogleEmailVerified(info.get("email_verified"))) {
                    throw new IllegalArgumentException("Google account email must be verified before signing in.");
                }
                email = String.valueOf(info.get("email"));
                name = info.get("name") != null ? String.valueOf(info.get("name")) : email.split("@")[0];
                googleId = info.get("sub") != null ? String.valueOf(info.get("sub")) : null;
            } else {
                @SuppressWarnings("unchecked")
                Map<String, Object> tokenInfo = googleClient.get()
                        .uri("/tokeninfo?access_token={token}", accessToken)
                        .retrieve()
                        .body(Map.class);
                if (tokenInfo == null) {
                    throw new IllegalArgumentException("Unable to verify Google Sign-In token.");
                }
                Object audObj = tokenInfo.get("aud") != null ? tokenInfo.get("aud") : tokenInfo.get("issued_to");
                if (audObj == null || !googleClientId.equals(String.valueOf(audObj))) {
                    throw new IllegalArgumentException("Google token audience mismatch.");
                }
                @SuppressWarnings("unchecked")
                Map<String, Object> userInfo = googleUserInfoClient.get()
                        .uri("/oauth2/v3/userinfo")
                        .header("Authorization", "Bearer " + accessToken)
                        .retrieve()
                        .body(Map.class);
                if (userInfo == null || userInfo.get("email") == null) {
                    throw new IllegalArgumentException("Google account email could not be verified.");
                }
                boolean verified = isGoogleEmailVerified(userInfo.get("email_verified"))
                        || isGoogleEmailVerified(tokenInfo.get("email_verified"));
                if (!verified) {
                    throw new IllegalArgumentException("Google account email must be verified before signing in.");
                }
                email = String.valueOf(userInfo.get("email"));
                name = userInfo.get("name") != null ? String.valueOf(userInfo.get("name")) : email.split("@")[0];
                googleId = userInfo.get("sub") != null ? String.valueOf(userInfo.get("sub")) : null;
            }
        } catch (IllegalArgumentException e) {
            throw e;
        } catch (Exception e) {
            throw new IllegalArgumentException("Unable to verify Google Sign-In token.");
        }

        if (email == null || email.isBlank() || googleId == null || googleId.isBlank()) {
            throw new IllegalArgumentException("Google account identity could not be verified.");
        }

        final String finalEmail = email.trim().toLowerCase(Locale.ROOT);
        final String finalName = (name != null && !name.isBlank()) ? name.trim() : finalEmail.split("@")[0];
        final String finalGoogleId = googleId.trim();

        var existingOpt = userRepository.findByEmailIgnoreCase(finalEmail);
        User user;
        if (existingOpt.isPresent()) {
            User existing = existingOpt.get();
            if (existing.getGoogleId() != null && !existing.getGoogleId().isBlank()) {
                if (!existing.getGoogleId().equals(finalGoogleId)) {
                    throw new IllegalArgumentException("Google account mismatch for this email.");
                }
            } else {
                if (!existing.isVerified()) {
                    existing.setPasswordHash(null);
                    existing.setName(finalName);
                }
                existing.setGoogleId(finalGoogleId);
            }
            existing.setVerified(true);
            // Only the explicitly configured administrator email can be promoted,
            // after Google has verified the identity above. Discard old credentials
            // and sessions before granting the privileged role.
            if (!adminEmail.isEmpty() && finalEmail.equalsIgnoreCase(adminEmail)
                    && !"SYSTEM_ADMIN".equalsIgnoreCase(existing.getRole())) {
                existing.setRole("SYSTEM_ADMIN");
                existing.setPasswordHash(null);
                existing.setAdminMfaEnabled(false);
                existing.setAdminMfaSecretEnc(null);
                existing.setTokenVersion(existing.getTokenVersion() + 1);
                revokeOutstandingRefreshTokens(existing.getEmail());
            }
            enforceStrictAccountType(existing, requestedType);
            user = userRepository.save(existing);
        } else {
            String role;
            if (finalEmail.equalsIgnoreCase(adminEmail)) {
                role = "SYSTEM_ADMIN";
            } else {
                boolean hasAssignedBrands = !brandRepository.findByManagerEmailIgnoreCase(finalEmail).isEmpty();
                boolean hasAssignedAgencies = agencyRepository != null && !agencyRepository.findByContactEmailIgnoreCase(finalEmail).isEmpty();
                String resolvedType = requestedType;
                if (resolvedType == null) {
                    if (hasAssignedAgencies && !hasAssignedBrands) {
                        resolvedType = "AGENCY";
                    } else if (hasAssignedBrands) {
                        resolvedType = "BRAND";
                    }
                } else if ("BRAND".equals(resolvedType) && hasAssignedAgencies && !hasAssignedBrands) {
                    throw new AccountTypeMismatchException(
                            "An Agency workspace is already provisioned for this email. Switch to Agency login to continue.",
                            "AGENCY",
                            "BRAND"
                    );
                } else if ("AGENCY".equals(resolvedType) && hasAssignedBrands && !hasAssignedAgencies) {
                    throw new AccountTypeMismatchException(
                            "A Brand workspace is already provisioned for this email. Switch to Brand login to continue.",
                            "BRAND",
                            "AGENCY"
                    );
                }
                role = resolvedType == null
                        ? "PENDING_ONBOARDING"
                        : ("AGENCY".equals(resolvedType) ? "AGENCY_MANAGER" : "BRAND_MANAGER");
            }
            User created = new User();
            created.setEmail(finalEmail);
            created.setName(finalName);
            created.setGoogleId(finalGoogleId);
            created.setRole(role);
            created.setVerified(true);
            user = userRepository.save(created);
        }

        syncUserWorkspacesAndLinks(user);

        // Self-serve workspace creation if workspaceName was provided during Google signup and no workspace exists yet
        if (!cleanWorkspaceName.isEmpty() && cleanWorkspaceName.length() >= 2 && cleanWorkspaceName.length() <= 120) {
            if ("BRAND_MANAGER".equalsIgnoreCase(user.getRole()) && !hasAnyBrandWorkspace(user)) {
                Brand b = provisionSelfServeBrand(user, cleanWorkspaceName);
            } else if ("AGENCY_MANAGER".equalsIgnoreCase(user.getRole()) && agencyRepository != null && !hasAnyAgencyWorkspace(user)) {
                Agency a = provisionSelfServeAgency(user, cleanWorkspaceName);
            }
        }

        return authenticateOrRequireAdminMfa(user, null);
    }

    private void syncUserWorkspacesAndLinks(User user) {
        if ("BRAND_MANAGER".equalsIgnoreCase(user.getRole())) {
            syncManagerBrands(user);
        } else if ("AGENCY_MANAGER".equalsIgnoreCase(user.getRole()) && agencyRepository != null) {
            syncManagerAgencies(user);
        }
    }

    private Brand provisionSelfServeBrand(User user, String brandName) {
        Brand b = new Brand();
        b.setCode(generateUniqueBrandCode());
        b.setName(brandName);
        String cleanSlug = brandName.toLowerCase(Locale.ROOT).replaceAll("[^a-z0-9]", "");
        b.setSlug("@" + (cleanSlug.isEmpty() ? "brand" : cleanSlug));
        b.setRegion("India");
        b.setTier("Growth Tier");
        b.setCurrency("INR");
        b.setLocale("en-IN");
        b.setStatus("ACTIVE");
        b.setManagerId(user.getId());
        b.setManagerName(user.getName());
        b.setManagerEmail(user.getEmail());
        b.setManagerRoleTitle("Brand Manager");
        b.setCreatedAt(Instant.now());
        b.setUpdatedAt(Instant.now());
        return brandRepository.save(b);
    }

    private Agency provisionSelfServeAgency(User user, String agencyName) {
        Agency a = new Agency();
        a.setBrandId(null);
        a.setCode(generateUniqueAgencyCode());
        a.setName(agencyName);
        String cleanSlug = agencyName.toLowerCase(Locale.ROOT).replaceAll("[^a-z0-9]", "");
        String safeHandle = cleanSlug.isEmpty() ? "agency" : cleanSlug;
        a.setSlug("@" + safeHandle);
        a.setHandle("@" + safeHandle);
        a.setMonogram(computeMonogram(agencyName));
        a.setRoleBadge("Talent & Creator Agency");
        a.setRegion("India");
        a.setCurrency("INR");
        a.setLocale("en-IN");
        a.setManagerId(user.getId());
        a.setContactName(user.getName());
        a.setContactEmail(user.getEmail());
        a.setStatus("ACTIVE");
        a.setConnectedAt(Instant.now());
        a.setCreatedAt(Instant.now());
        a.setUpdatedAt(Instant.now());
        return agencyRepository.save(a);
    }

    private void attachPendingPartnerLinksForBrand(String email, UUID brandId, String inviteHash) {
        if (linkRepository == null || email == null || brandId == null || inviteHash == null || inviteHash.isBlank()) return;
        for (BrandAgencyLink link : linkRepository.findByInvitedEmailIgnoreCaseAndStatus(email, "PENDING")) {
            if ("AGENCY".equalsIgnoreCase(link.getInitiatedByType()) && link.getBrandId() == null
                    && isPartnerInviteActive(link)
                    && link.getInviteToken() != null && MessageDigest.isEqual(link.getInviteToken().getBytes(StandardCharsets.UTF_8), inviteHash.getBytes(StandardCharsets.UTF_8))) {
                link.setBrandId(brandId);
                link.setInviteToken(null);
                linkRepository.save(link);
                break;
            }
        }
    }

    private void attachPendingPartnerLinksForAgency(String email, UUID agencyId, String inviteHash) {
        if (linkRepository == null || email == null || agencyId == null || inviteHash == null || inviteHash.isBlank()) return;
        for (BrandAgencyLink link : linkRepository.findByInvitedEmailIgnoreCaseAndStatus(email, "PENDING")) {
            if ("BRAND".equalsIgnoreCase(link.getInitiatedByType()) && link.getAgencyId() == null
                    && isPartnerInviteActive(link)
                    && link.getInviteToken() != null && MessageDigest.isEqual(link.getInviteToken().getBytes(StandardCharsets.UTF_8), inviteHash.getBytes(StandardCharsets.UTF_8))) {
                link.setAgencyId(agencyId);
                link.setInviteToken(null);
                linkRepository.save(link);
                break;
            }
        }
    }

    private static boolean isPartnerInviteActive(BrandAgencyLink link) {
        return link.getInviteExpiresAt() == null || link.getInviteExpiresAt().isAfter(Instant.now());
    }

    private boolean hasAnyBrandWorkspace(User user) {
        return brandRepository.findByManagerEmailIgnoreCase(user.getEmail()).stream()
                .anyMatch(b -> !"DRAFT".equalsIgnoreCase(b.getStatus()));
    }

    private boolean hasAnyAgencyWorkspace(User user) {
        if (agencyRepository == null) return false;
        return agencyRepository.findByContactEmailIgnoreCase(user.getEmail()).stream()
                .anyMatch(a -> !"DRAFT".equalsIgnoreCase(a.getStatus()));
    }

    private String generateUniqueBrandCode() {
        for (int i = 0; i < 20; i++) {
            String code = "BRD-" + (10000 + ThreadLocalRandom.current().nextInt(90000));
            if (brandRepository.findByCodeIgnoreCase(code).isEmpty()) return code;
        }
        return "BRD-" + UUID.randomUUID().toString().substring(0, 6).toUpperCase(Locale.ROOT);
    }

    private String generateUniqueAgencyCode() {
        for (int i = 0; i < 20; i++) {
            String code = "AGY-" + (10000 + ThreadLocalRandom.current().nextInt(90000));
            if (agencyRepository.findByCodeIgnoreCase(code).isEmpty()) return code;
        }
        return "AGY-" + UUID.randomUUID().toString().substring(0, 6).toUpperCase(Locale.ROOT);
    }

    private static String computeMonogram(String name) {
        if (name == null || name.isBlank()) return "AG";
        String[] parts = name.trim().split("\\s+");
        if (parts.length >= 2) {
            return ("" + parts[0].charAt(0) + parts[1].charAt(0)).toUpperCase(Locale.ROOT);
        }
        String clean = name.trim().replaceAll("[^A-Za-z0-9]", "");
        return clean.length() >= 2 ? clean.substring(0, 2).toUpperCase(Locale.ROOT) : clean.toUpperCase(Locale.ROOT);
    }

    private static boolean isGoogleEmailVerified(Object val) {
        if (val instanceof Boolean b) {
            return b;
        }
        return val != null && "true".equalsIgnoreCase(String.valueOf(val).trim());
    }

    private static boolean matchesAnyBrandActivationToken(List<Brand> brands, String rawToken) {
        if (rawToken == null || rawToken.isBlank()) {
            return false;
        }
        String candidateHash = sha256Hex(rawToken.trim());
        byte[] candidateBytes = candidateHash.getBytes(StandardCharsets.UTF_8);
        for (Brand b : brands) {
            String storedHash = b.getActivationToken();
            if (storedHash != null && !storedHash.isBlank()
                    && MessageDigest.isEqual(storedHash.getBytes(StandardCharsets.UTF_8), candidateBytes)) {
                return true;
            }
        }
        return false;
    }

    private static boolean matchesAnyAgencyActivationToken(List<Agency> agencies, String rawToken) {
        if (rawToken == null || rawToken.isBlank()) {
            return false;
        }
        String candidateHash = sha256Hex(rawToken.trim());
        byte[] candidateBytes = candidateHash.getBytes(StandardCharsets.UTF_8);
        for (Agency a : agencies) {
            String storedHash = a.getActivationToken();
            if (storedHash != null && !storedHash.isBlank()
                    && MessageDigest.isEqual(storedHash.getBytes(StandardCharsets.UTF_8), candidateBytes)) {
                return true;
            }
        }
        return false;
    }

    public static String sha256Hex(String input) {
        try {
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            byte[] digest = md.digest(input.getBytes(StandardCharsets.UTF_8));
            StringBuilder hex = new StringBuilder(digest.length * 2);
            for (byte b : digest) {
                hex.append(String.format("%02x", b));
            }
            return hex.toString();
        } catch (Exception ex) {
            throw new IllegalStateException("SHA-256 unavailable", ex);
        }
    }

    private void syncManagerBrands(User user) {
        brandRepository.findByManagerEmailIgnoreCase(user.getEmail()).forEach(brand -> {
            boolean dirty = false;
            if (!user.getId().equals(brand.getManagerId())) {
                brand.setManagerId(user.getId());
                dirty = true;
            }
            if (brand.getActivationToken() != null) {
                brand.setActivationToken(null);
                dirty = true;
            }
            if ("PENDING".equalsIgnoreCase(brand.getStatus())) {
                brand.setStatus("ACTIVE");
                dirty = true;
            }
            if (dirty) {
                brand.setUpdatedAt(Instant.now());
                brandRepository.save(brand);
            }
        });
    }

    private void syncManagerAgencies(User user) {
        if (agencyRepository == null) return;
        agencyRepository.findByContactEmailIgnoreCase(user.getEmail()).forEach(agency -> {
            boolean dirty = false;
            if (!user.getId().equals(agency.getManagerId())) {
                agency.setManagerId(user.getId());
                dirty = true;
            }
            if (agency.getActivationToken() != null) {
                agency.setActivationToken(null);
                dirty = true;
            }
            if ("PENDING".equalsIgnoreCase(agency.getStatus()) || "CONNECTED".equalsIgnoreCase(agency.getStatus())) {
                agency.setStatus("ACTIVE");
                dirty = true;
            }
            if (dirty) {
                agency.setUpdatedAt(Instant.now());
                agencyRepository.save(agency);
            }
        });
    }

    public void forgotPassword(String email) {
        if (email == null || email.isBlank()) {
            return;
        }
        userRepository.findByEmailIgnoreCase(email.trim()).filter(User::isVerified).ifPresent(user -> {
            String raw = issueActionToken(user.getEmail(), PASSWORD_RESET, Duration.ofMinutes(15));
            emailService.sendPasswordResetEmail(user.getEmail(), user.getName(), raw);
        });
    }

    @Transactional
    public Map<String, Object> verifyEmail(String rawToken) {
        AuthActionToken token = consumeActionToken(rawToken, EMAIL_VERIFY);
        User user = userRepository.findByEmailIgnoreCase(token.getEmail())
                .orElseThrow(() -> new IllegalArgumentException("Verification link is invalid or expired."));
        user.setVerified(true);
        user = userRepository.save(user);
        if (user.getPendingAccountType() != null && user.getPendingWorkspaceName() != null) {
            String accountType = user.getPendingAccountType();
            String workspaceName = user.getPendingWorkspaceName();
            user.setPendingAccountType(null);
            user.setPendingWorkspaceName(null);
            userRepository.save(user);
            return completeOnboarding(user.getEmail(), accountType, workspaceName);
        }
        if (user.getPendingActivationType() != null) {
            activatePendingWorkspaceInvitation(user);
        }
        syncUserWorkspacesAndLinks(user);
        return authResponse(user, jwtService.generateToken(user));
    }

    private void activatePendingWorkspaceInvitation(User user) {
        String type = user.getPendingActivationType();
        String inviteHash = user.getPendingActivationTokenHash();
        boolean activated = false;
        if ("BRAND".equalsIgnoreCase(type) && inviteHash != null) {
            for (Brand brand : brandRepository.findByManagerEmailIgnoreCase(user.getEmail())) {
                String stored = brand.getActivationToken();
                if (stored != null && MessageDigest.isEqual(stored.getBytes(StandardCharsets.UTF_8), inviteHash.getBytes(StandardCharsets.UTF_8))) {
                    brand.setActivationToken(null);
                    brandRepository.save(brand);
                    activated = true;
                }
            }
        } else if ("AGENCY".equalsIgnoreCase(type) && inviteHash != null && agencyRepository != null) {
            for (Agency agency : agencyRepository.findByContactEmailIgnoreCase(user.getEmail())) {
                String stored = agency.getActivationToken();
                if (stored != null && MessageDigest.isEqual(stored.getBytes(StandardCharsets.UTF_8), inviteHash.getBytes(StandardCharsets.UTF_8))) {
                    agency.setActivationToken(null);
                    agencyRepository.save(agency);
                    activated = true;
                }
            }
        }
        user.setRole(activated ? ("AGENCY".equalsIgnoreCase(type) ? "AGENCY_MANAGER" : "BRAND_MANAGER") : "PENDING_ONBOARDING");
        user.setPendingActivationType(null);
        user.setPendingActivationTokenHash(null);
        userRepository.save(user);
    }

    @Transactional
    public Map<String, Object> resetPassword(String rawToken, String newPassword) {
        if (newPassword == null || newPassword.length() < 8
                || newPassword.getBytes(StandardCharsets.UTF_8).length > 72) {
            throw new IllegalArgumentException("Password must be between 8 and 72 UTF-8 bytes.");
        }
        AuthActionToken token = consumeActionToken(rawToken, PASSWORD_RESET);
        User user = userRepository.findByEmailIgnoreCase(token.getEmail())
                .orElseThrow(() -> new IllegalArgumentException("Password reset link is invalid or expired."));
        user.setPasswordHash(passwordEncoder.encode(newPassword));
        user.setVerified(true);
        user.setTokenVersion(user.getTokenVersion() + 1);
        revokeOutstandingRefreshTokens(user.getEmail());
        userRepository.save(user);
        return Map.of("passwordReset", true, "message", "Password updated. Sign in with your new password.");
    }

    @Transactional(noRollbackFor = IllegalArgumentException.class)
    public Map<String, Object> refreshSession(String rawToken) {
        if (actionTokenRepository == null || rawToken == null || rawToken.isBlank()) {
            throw new IllegalArgumentException("Your session has expired. Please sign in again.");
        }
        String hash = sha256Hex(rawToken.trim());
        AuthActionToken stored = actionTokenRepository.findForUpdateByTokenHashAndPurpose(hash, SESSION_REFRESH)
                .orElseThrow(() -> new IllegalArgumentException("Your session has expired. Please sign in again."));
        User user = userRepository.findByEmailIgnoreCase(stored.getEmail())
                .orElseThrow(() -> new IllegalArgumentException("Your session has expired. Please sign in again."));
        if (stored.getConsumedAt() != null || !stored.getExpiresAt().isAfter(Instant.now()) || !user.isVerified()
                || ("SYSTEM_ADMIN".equalsIgnoreCase(user.getRole()) && !user.isAdminMfaEnabled())) {
            user.setTokenVersion(user.getTokenVersion() + 1);
            userRepository.save(user);
            revokeOutstandingRefreshTokens(user.getEmail());
            throw new IllegalArgumentException("This session could not be renewed. Please sign in again.");
        }
        stored.setConsumedAt(Instant.now());
        actionTokenRepository.save(stored);
        return authResponse(user, jwtService.generateToken(user));
    }

    @Transactional
    public void logout(String email) {
        if (email == null || email.isBlank()) return;
        userRepository.findByEmailIgnoreCase(email.trim()).ifPresent(user -> {
            user.setTokenVersion(user.getTokenVersion() + 1);
            userRepository.save(user);
            revokeOutstandingRefreshTokens(user.getEmail());
        });
    }

    private void revokeOutstandingRefreshTokens(String email) {
        if (actionTokenRepository == null || email == null || email.isBlank()) return;
        List<AuthActionToken> tokens = actionTokenRepository
                .findByEmailIgnoreCaseAndPurposeAndConsumedAtIsNull(email, SESSION_REFRESH);
        Instant now = Instant.now();
        tokens.forEach(token -> token.setConsumedAt(now));
        if (!tokens.isEmpty()) actionTokenRepository.saveAll(tokens);
    }

    private void sendEmailVerification(User user) {
        if (actionTokenRepository == null) {
            throw new IllegalStateException("Email verification is not configured. Contact support.");
        }
        String raw = issueActionToken(user.getEmail(), EMAIL_VERIFY, Duration.ofHours(24));
        emailService.sendEmailVerification(user.getEmail(), user.getName(), raw);
    }

    private String issueActionToken(String email, String purpose, Duration ttl) {
        if (actionTokenRepository == null) throw new IllegalStateException("Account recovery is unavailable right now.");
        List<AuthActionToken> outstanding = actionTokenRepository.findByEmailIgnoreCaseAndPurposeAndConsumedAtIsNull(email, purpose);
        Instant now = Instant.now();
        outstanding.forEach(token -> token.setConsumedAt(now));
        if (!outstanding.isEmpty()) actionTokenRepository.saveAll(outstanding);
        byte[] bytes = new byte[32];
        SECURE_RANDOM.nextBytes(bytes);
        String raw = Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
        AuthActionToken token = new AuthActionToken();
        token.setTokenHash(sha256Hex(raw));
        token.setEmail(email.trim().toLowerCase(Locale.ROOT));
        token.setPurpose(purpose);
        token.setExpiresAt(now.plus(ttl));
        actionTokenRepository.save(token);
        return raw;
    }

    private AuthActionToken consumeActionToken(String raw, String purpose) {
        if (actionTokenRepository == null || raw == null || raw.isBlank()) {
            throw new IllegalArgumentException("This link is invalid or has expired.");
        }
        AuthActionToken token = actionTokenRepository.findForUpdateByTokenHashAndPurpose(sha256Hex(raw.trim()), purpose)
                .filter(candidate -> candidate.getConsumedAt() == null && candidate.getExpiresAt().isAfter(Instant.now()))
                .orElseThrow(() -> new IllegalArgumentException("This link is invalid or has expired."));
        token.setConsumedAt(Instant.now());
        return actionTokenRepository.save(token);
    }

    private boolean matchesPassword(String raw, String stored) {
        if (stored == null || raw == null || raw.isEmpty()) return false;
        if (raw.getBytes(StandardCharsets.UTF_8).length > 72) return false;
        if (stored.startsWith("$2a$") || stored.startsWith("$2b$") || stored.startsWith("$2y$")) {
            return passwordEncoder.matches(raw, stored);
        }
        return false;
    }

    public Map<String, Object> userSummary(User user) {
        Map<String, Object> map = new LinkedHashMap<>();
        map.put("id", user.getId().toString());
        map.put("name", user.getName());
        map.put("email", user.getEmail());
        map.put("role", user.getRole());
        map.put("accountType", accountTypeForRole(user.getRole()));
        map.put("verified", user.isVerified());
        return map;
    }

    public Map<String, Object> authResponse(User user, String token) {
        Map<String, Object> response = new LinkedHashMap<>();
        response.put("token", token);
        response.put("user", userSummary(user));
        if (actionTokenRepository != null && user.isVerified()) {
            response.put("refreshToken", issueActionToken(user.getEmail(), SESSION_REFRESH, Duration.ofDays(30)));
        }
        return response;
    }
}
