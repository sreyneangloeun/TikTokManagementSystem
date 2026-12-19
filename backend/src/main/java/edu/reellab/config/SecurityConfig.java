package edu.reellab.config;

import com.nimbusds.jose.jwk.source.ImmutableSecret;
import java.nio.charset.StandardCharsets;
import java.util.Base64;
import javax.crypto.SecretKey;
import javax.crypto.spec.SecretKeySpec;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.*;
import org.springframework.http.HttpMethod;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.oauth2.core.*;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.*;
import org.springframework.security.oauth2.server.resource.authentication.*;
import org.springframework.security.oauth2.server.resource.web.BearerTokenResolver;
import org.springframework.security.oauth2.server.resource.web.DefaultBearerTokenResolver;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;
import java.util.List;

@Configuration
public class SecurityConfig {
    @Bean BCryptPasswordEncoder passwordEncoder() { return new BCryptPasswordEncoder(12); }
    @Bean SecretKey jwtKey(@Value("${app.jwt.secret:}") String configured,
                          @Value("${app.jwt.secret-base64:}") String encoded) {
        byte[] bytes;
        if (!configured.isBlank() && !encoded.isBlank()) throw new IllegalStateException("Configure only JWT_SECRET_BASE64 or the legacy raw JWT_SECRET");
        if (!encoded.isBlank()) {
            try { bytes=Base64.getDecoder().decode(encoded); }
            catch (IllegalArgumentException error) { throw new IllegalStateException("JWT_SECRET_BASE64 must contain valid Base64"); }
        } else { bytes=configured.getBytes(StandardCharsets.UTF_8); }
        if(bytes.length < 32) throw new IllegalStateException("Configure at least 32 bytes of JWT key material. For local development run setup.ps1 then start-backend.ps1.");
        return new SecretKeySpec(bytes, "HmacSHA256");
    }
    @Bean JwtEncoder jwtEncoder(SecretKey key) { return new NimbusJwtEncoder(new ImmutableSecret<>(key)); }
    @Bean BearerTokenResolver bearerTokenResolver() {
        DefaultBearerTokenResolver header = new DefaultBearerTokenResolver();
        DefaultBearerTokenResolver media = new DefaultBearerTokenResolver();
        media.setAllowUriQueryParameter(true);
        return request -> {
            String path=request.getRequestURI();
            return path.matches(".*/api/videos/[^/]+/(content|thumbnail)$") ? media.resolve(request) : header.resolve(request);
        };
    }
    @Bean JwtDecoder jwtDecoder(SecretKey key, JdbcTemplate jdbc, @Value("${app.jwt.issuer:reellab}") String issuer) {
        var decoder = NimbusJwtDecoder.withSecretKey(key).macAlgorithm(MacAlgorithm.HS256).build();
        OAuth2TokenValidator<Jwt> account = jwt -> {
            try {
                var rows = jdbc.queryForList("SELECT role, token_version FROM users WHERE user_id=?", Long.parseLong(jwt.getSubject()));
                if(rows.size()==1 && rows.get(0).get("ROLE").equals(jwt.getClaimAsString("role"))
                   && ((Number)rows.get(0).get("TOKEN_VERSION")).longValue()==((Number)jwt.getClaim("version")).longValue())
                    return OAuth2TokenValidatorResult.success();
            } catch(Exception ignored) { }
            return OAuth2TokenValidatorResult.failure(new OAuth2Error("invalid_token", "Session expired; sign in again", null));
        };
        decoder.setJwtValidator(new DelegatingOAuth2TokenValidator<>(JwtValidators.createDefaultWithIssuer(issuer), account));
        return decoder;
    }
    @Bean CorsConfigurationSource corsConfigurationSource(@Value("${app.frontend-url:http://localhost:5173}") String frontendUrl) {
        var config = new CorsConfiguration();
        var origins = new java.util.ArrayList<>(List.of(frontendUrl, "https://sreyneangloeun.github.io"));
        if (frontendUrl.equals("http://localhost:5173")) origins.add("http://127.0.0.1:5173");
        config.setAllowedOrigins(origins);
        config.setAllowedMethods(List.of("GET", "POST", "PUT", "DELETE", "OPTIONS"));
        config.setAllowedHeaders(List.of("Authorization", "Content-Type", "Accept"));
        config.setExposedHeaders(List.of("WWW-Authenticate"));
        config.setAllowCredentials(false);
        var source = new UrlBasedCorsConfigurationSource(); source.registerCorsConfiguration("/**", config); return source;
    }
    @Bean SecurityFilterChain security(HttpSecurity http) throws Exception {
        var roles = new JwtGrantedAuthoritiesConverter(); roles.setAuthoritiesClaimName("role"); roles.setAuthorityPrefix("ROLE_");
        var converter = new JwtAuthenticationConverter(); converter.setJwtGrantedAuthoritiesConverter(roles);
        return http.cors(c -> {}).csrf(c -> c.disable()).sessionManagement(s -> s.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
            .authorizeHttpRequests(a -> a
                .requestMatchers("/api/auth/login", "/api/auth/register", "/api/auth/google", "/api/health", "/error").permitAll()
                .requestMatchers("/api/admin/**").hasRole("ADMIN")
                .requestMatchers("/api/dashboard/**").authenticated()
                .requestMatchers(HttpMethod.POST, "/api/stories/*/view").permitAll()
                .requestMatchers("/api/auth/**", "/api/users/me/**", "/api/notifications/**").authenticated()
                .requestMatchers(HttpMethod.GET, "/api/**").permitAll()
                .requestMatchers("/api/**").authenticated()
                .anyRequest().permitAll())
            .oauth2ResourceServer(o -> o.bearerTokenResolver(bearerTokenResolver()).jwt(j -> j.jwtAuthenticationConverter(converter)))
            .exceptionHandling(e -> e.authenticationEntryPoint((req,res,error) -> { res.setStatus(401); res.setContentType("application/json"); res.getWriter().print("{\"message\":\"Authentication required\"}"); })
                .accessDeniedHandler((req,res,error) -> { res.setStatus(403); res.setContentType("application/json"); res.getWriter().print("{\"message\":\"Administrator access required\"}"); }))
            .headers(h -> h.contentTypeOptions(c -> {}).frameOptions(f -> f.deny()))
            .build();
    }
}
