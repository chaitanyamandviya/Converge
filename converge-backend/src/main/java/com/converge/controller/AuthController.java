package com.converge.controller;

import com.converge.entity.User;
import com.converge.repository.UserRepository;
import com.converge.service.AuthService;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private final AuthService authService;
    private final UserRepository userRepository;
    private final String googleClientId;

    public AuthController(
            AuthService authService,
            UserRepository userRepository,
            @Value("${app.google.client-id:}") String googleClientId) {
        this.authService = authService;
        this.userRepository = userRepository;
        this.googleClientId = googleClientId;
    }

    @GetMapping("/config")
    public Map<String, String> config() {
        return Map.of("googleClientId", googleClientId != null ? googleClientId : "");
    }

    @PostMapping("/signup")
    public ResponseEntity<?> signup(@RequestBody(required = false) Map<String, String> body) {
        String name = optString(body, "name");
        String email = optString(body, "email");
        String password = optRaw(body, "password");
        String activationToken = optString(body, "token");
        if (activationToken.isEmpty()) {
            activationToken = optString(body, "activationToken");
        }
        String accountType = optString(body, "accountType");
        String workspaceName = optString(body, "workspaceName");
        if (name.length() < 2 || email.isEmpty() || password.length() < 8) {
            return ResponseEntity.badRequest().body(Map.of("error", "Name (min 2 chars), valid email, and password (min 8 chars) are required."));
        }
        Map<String, Object> result = authService.signup(name, email, password, activationToken, accountType, workspaceName);
        return Boolean.TRUE.equals(result.get("verificationRequired"))
                ? ResponseEntity.accepted().body(result)
                : ResponseEntity.ok(result);
    }

    @PostMapping("/login")
    public ResponseEntity<?> login(@RequestBody(required = false) Map<String, String> body) {
        String email = optString(body, "email");
        String password = optRaw(body, "password");
        String accountType = optString(body, "accountType");
        String mfaCode = optString(body, "mfaCode");
        if (email.isEmpty() || password.isEmpty()) {
            return ResponseEntity.badRequest().body(Map.of("error", "Email and password are required."));
        }
        return ResponseEntity.ok(authService.login(email, password, accountType, mfaCode));
    }

    @PostMapping("/google")
    public ResponseEntity<?> google(@RequestBody(required = false) Map<String, String> body) {
        String idToken = body != null ? body.get("idToken") : null;
        String accessToken = body != null ? body.get("accessToken") : null;
        String accountType = optString(body, "accountType");
        String workspaceName = optString(body, "workspaceName");
        String mode = optString(body, "mode");
        return ResponseEntity.ok(authService.googleSignIn(idToken, accessToken, accountType, workspaceName, mode));
    }

    @PostMapping("/onboard")
    public ResponseEntity<?> onboard(@RequestBody(required = false) Map<String, String> body, Authentication auth) {
        if (auth == null || auth.getName() == null) {
            return ResponseEntity.status(401).body(Map.of("error", "Authentication required."));
        }
        return ResponseEntity.ok(authService.completeOnboarding(
                auth.getName(),
                optString(body, "accountType"),
                optString(body, "workspaceName")
        ));
    }

    @PostMapping("/forgot-password")
    public ResponseEntity<?> forgotPassword(@RequestBody(required = false) Map<String, String> body) {
        String email = optString(body, "email");
        if (!email.isEmpty()) {
            authService.forgotPassword(email);
        }
        return ResponseEntity.ok(Map.of("message", "Password reset instructions have been dispatched if the account exists."));
    }

    @PostMapping("/verify-email")
    public ResponseEntity<?> verifyEmail(@RequestBody(required = false) Map<String, String> body) {
        return ResponseEntity.ok(authService.verifyEmail(optString(body, "token")));
    }

    @PostMapping("/reset-password")
    public ResponseEntity<?> resetPassword(@RequestBody(required = false) Map<String, String> body) {
        return ResponseEntity.ok(authService.resetPassword(optString(body, "token"), optRaw(body, "password")));
    }

    @PostMapping("/refresh")
    public ResponseEntity<?> refresh(@RequestBody(required = false) Map<String, String> body) {
        return ResponseEntity.ok(authService.refreshSession(optString(body, "refreshToken")));
    }

    @PostMapping("/mfa/setup/confirm")
    public ResponseEntity<?> confirmAdminMfaSetup(@RequestBody(required = false) Map<String, String> body) {
        return ResponseEntity.ok(authService.completeAdminMfaSetup(
                optString(body, "setupToken"), optString(body, "code")));
    }

    @PostMapping("/mfa/login/verify")
    public ResponseEntity<?> verifyAdminMfaLogin(@RequestBody(required = false) Map<String, String> body) {
        return ResponseEntity.ok(authService.completeAdminMfaLogin(
                optString(body, "challengeToken"), optString(body, "code")));
    }

    @PostMapping("/logout")
    public ResponseEntity<?> logout(Authentication auth) {
        if (auth == null || auth.getName() == null) {
            return ResponseEntity.status(401).body(Map.of("error", "Authentication required."));
        }
        authService.logout(auth.getName());
        return ResponseEntity.ok(Map.of("loggedOut", true));
    }

    private static String optString(Map<String, String> body, String key) {
        if (body == null) return "";
        String v = body.get(key);
        return v != null ? v.trim() : "";
    }

    private static String optRaw(Map<String, String> body, String key) {
        if (body == null) return "";
        String v = body.get(key);
        return v != null ? v : "";
    }

    @GetMapping("/me")
    public ResponseEntity<?> me(Authentication auth) {
        if (auth == null || auth.getName() == null) {
            return ResponseEntity.status(401).body(Map.of("error", "Not authenticated"));
        }
        User user = userRepository.findByEmailIgnoreCase(auth.getName())
                .orElseThrow(() -> new IllegalArgumentException("User not found"));
        return ResponseEntity.ok(authService.userSummary(user));
    }
}
