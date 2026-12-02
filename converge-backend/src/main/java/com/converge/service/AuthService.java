package com.converge.service;

import com.converge.entity.Agency;
import com.converge.entity.Brand;
import com.converge.entity.BrandAgencyLink;
import com.converge.entity.User;
import com.converge.repository.AgencyRepository;
import com.converge.repository.BrandAgencyLinkRepository;
import com.converge.repository.BrandRepository;
import com.converge.repository.UserRepository;
import com.converge.security.JwtService;
import com.converge.v2.service.V2WorkspaceService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.client.RestClient;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Duration;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ThreadLocalRandom;
import java.util.regex.Pattern;

@Service
public class AuthService {

    private static final Pattern EMAIL_PATTERN =
            Pattern.compile("^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\\.[A-Za-z]{2,}$");

    private final UserRepository userRepository;
    private final BrandRepository brandRepository;
    private final AgencyRepository agencyRepository;
    private final BrandAgencyLinkRepository linkRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;
    private final EmailService emailService;
    private final String adminEmail;
    private final String googleClientId;
    private final RestClient googleClient;
    private final RestClient googleUserInfoClient;
    private V2WorkspaceService v2WorkspaceService;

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

    @Autowired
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
        this.userRepository = userRepository;
        this.brandRepository = brandRepository;
        this.agencyRepository = agencyRepository;
        this.linkRepository = linkRepository;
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
        if (userRepository.existsByEmailIgnoreCase(normalizedEmail)) {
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
                } else {
                    verifiedByInviteToken = true;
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

        User user = new User();
        user.setName(cleanName);
        user.setEmail(normalizedEmail);
        user.setPasswordHash(passwordEncoder.encode(password));
        user.setRole(resolvedType == null ? "PENDING_ONBOARDING" : ("AGENCY".equals(resolvedType) ? "AGENCY_MANAGER" : "BRAND_MANAGER"));
        user.setVerified(verifiedByInviteToken || verifiedByPartnerInvite || selfServeWorkspace || resolvedType == null);
        user = userRepository.save(user);

        if ("BRAND".equals(resolvedType)) {
            if (verifiedByInviteToken) {
                syncManagerBrands(user);
            } else if (selfServeWorkspace) {
                Brand created = provisionSelfServeBrand(user, cleanWorkspaceName);
                attachPendingPartnerLinksForBrand(user.getEmail(), created.getId());
            }
        } else if ("AGENCY".equals(resolvedType)) {
            if (!assignedAgencies.isEmpty()) {
                syncManagerAgencies(user);
                for (Agency ag : agencyRepository.findByContactEmailIgnoreCase(user.getEmail())) {
                    attachPendingPartnerLinksForAgency(user.getEmail(), ag.getId());
                }
            } else if (selfServeWorkspace && agencyRepository != null) {
                Agency created = provisionSelfServeAgency(user, cleanWorkspaceName);
                attachPendingPartnerLinksForAgency(user.getEmail(), created.getId());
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
                attachPendingPartnerLinksForAgency(user.getEmail(), created.getId());
            } else {
                syncManagerAgencies(user);
            }
        } else if (assignedBrands.isEmpty()) {
            Brand created = provisionSelfServeBrand(user, workspaceName);
            attachPendingPartnerLinksForBrand(user.getEmail(), created.getId());
        } else {
            syncManagerBrands(user);
        }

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

        enforceStrictAccountType(user, requestedType);

        if (!user.isVerified() && hasActiveAgencyAssignment(normalizedEmail)) {
            user.setVerified(true);
            user = userRepository.save(user);
        }
        if (user.isVerified()) {
            syncUserWorkspacesAndLinks(user);
        }
        String token = jwtService.generateToken(user);
        return authResponse(user, token);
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

    private boolean hasActiveAgencyAssignment(String email) {
        if (agencyRepository == null || email == null || email.isBlank()) {
            return false;
        }
        List<Agency> agencies = agencyRepository.findByContactEmailIgnoreCase(email);
        return agencies != null && agencies.stream().anyMatch(a -> !"DRAFT".equalsIgnoreCase(a.getStatus()));
    }

    private boolean matchesAnyPendingPartnerInvite(String email, String rawToken) {
        if (linkRepository == null || email == null || email.isBlank()) return false;
        List<BrandAgencyLink> pending = linkRepository.findByInvitedEmailIgnoreCaseAndStatus(email, "PENDING");
        if (pending == null || pending.isEmpty()) return false;
        if (rawToken == null || rawToken.isBlank()) return true;
        String candidateHash = sha256Hex(rawToken.trim());
        for (BrandAgencyLink l : pending) {
            if (l.getInviteToken() == null || l.getInviteToken().isBlank() || l.getInviteToken().equals(candidateHash)) {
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
            enforceStrictAccountType(existing, requestedType);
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
                attachPendingPartnerLinksForBrand(user.getEmail(), b.getId());
            } else if ("AGENCY_MANAGER".equalsIgnoreCase(user.getRole()) && agencyRepository != null && !hasAnyAgencyWorkspace(user)) {
                Agency a = provisionSelfServeAgency(user, cleanWorkspaceName);
                attachPendingPartnerLinksForAgency(user.getEmail(), a.getId());
            }
        }

        String token = jwtService.generateToken(user);
        return authResponse(user, token);
    }

    private void syncUserWorkspacesAndLinks(User user) {
        if ("BRAND_MANAGER".equalsIgnoreCase(user.getRole())) {
            syncManagerBrands(user);
            for (Brand b : brandRepository.findByManagerEmailIgnoreCase(user.getEmail())) {
                if (!"DRAFT".equalsIgnoreCase(b.getStatus())) {
                    attachPendingPartnerLinksForBrand(user.getEmail(), b.getId());
                }
            }
        } else if ("AGENCY_MANAGER".equalsIgnoreCase(user.getRole()) && agencyRepository != null) {
            syncManagerAgencies(user);
            for (Agency a : agencyRepository.findByContactEmailIgnoreCase(user.getEmail())) {
                if (!"DRAFT".equalsIgnoreCase(a.getStatus())) {
                    attachPendingPartnerLinksForAgency(user.getEmail(), a.getId());
                }
            }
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

    private void attachPendingPartnerLinksForBrand(String email, UUID brandId) {
        if (linkRepository == null || email == null || brandId == null) return;
        for (BrandAgencyLink link : linkRepository.findByInvitedEmailIgnoreCaseAndStatus(email, "PENDING")) {
            if ("AGENCY".equalsIgnoreCase(link.getInitiatedByType()) && link.getBrandId() == null) {
                link.setBrandId(brandId);
                linkRepository.save(link);
            }
        }
    }

    private void attachPendingPartnerLinksForAgency(String email, UUID agencyId) {
        if (linkRepository == null || email == null || agencyId == null) return;
        for (BrandAgencyLink link : linkRepository.findByInvitedEmailIgnoreCaseAndStatus(email, "PENDING")) {
            if ("BRAND".equalsIgnoreCase(link.getInitiatedByType()) && link.getAgencyId() == null) {
                link.setAgencyId(agencyId);
                linkRepository.save(link);
            }
        }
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
        userRepository.findByEmailIgnoreCase(email.trim()).ifPresent(user ->
                emailService.sendPasswordResetEmail(user.getEmail(), user.getName())
        );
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
        return Map.of(
                "token", token,
                "user", userSummary(user)
        );
    }
}
