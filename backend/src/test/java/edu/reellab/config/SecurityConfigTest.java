package edu.reellab.config;

import java.time.Instant;
import java.util.Base64;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.oauth2.jwt.*;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class SecurityConfigTest {
    private final SecurityConfig config=new SecurityConfig();
    @Test void missingShortInvalidAndConflictingKeysFail() {
        assertThrows(IllegalStateException.class,()->config.jwtKey("",""));
        assertThrows(IllegalStateException.class,()->config.jwtKey("short",""));
        assertThrows(IllegalStateException.class,()->config.jwtKey("","not-base64!"));
        assertThrows(IllegalStateException.class,()->config.jwtKey("",Base64.getEncoder().encodeToString(new byte[31])));
        assertThrows(IllegalStateException.class,()->config.jwtKey("x".repeat(32),Base64.getEncoder().encodeToString(new byte[32])));
    }
    @Test void propertyEncodingIsExplicit() {
        byte[] bytes=new byte[32];new java.security.SecureRandom().nextBytes(bytes);
        assertArrayEquals(bytes,config.jwtKey("",Base64.getEncoder().encodeToString(bytes)).getEncoded());
        assertEquals(32,config.jwtKey("x".repeat(32),"").getEncoded().length);
    }
    @Test void tokensValidateExpireAndAreRevoked() {
        var key=config.jwtKey("x".repeat(32),"");
        JdbcTemplate jdbc=mock(JdbcTemplate.class);
        when(jdbc.queryForList(anyString(),any(Object[].class))).thenReturn(List.of(Map.of("ROLE","USER","TOKEN_VERSION",0)));
        var decoder=config.jwtDecoder(key,jdbc,"reellab");
        var encoder=config.jwtEncoder(key);
        java.util.function.Function<Instant,String> token=expires->encoder.encode(JwtEncoderParameters.from(
            JwsHeader.with(MacAlgorithm.HS256).build(),JwtClaimsSet.builder().issuer("reellab").subject("1")
                .issuedAt(Instant.now().minusSeconds(300)).expiresAt(expires).claim("role","USER").claim("version",0).build())).getTokenValue();
        String valid=token.apply(Instant.now().plusSeconds(300));
        assertEquals("1",decoder.decode(valid).getSubject());
        assertThrows(JwtValidationException.class,()->decoder.decode(token.apply(Instant.now().minusSeconds(120))));
        when(jdbc.queryForList(anyString(),any(Object[].class))).thenReturn(List.of(Map.of("ROLE","USER","TOKEN_VERSION",1)));
        assertThrows(JwtValidationException.class,()->decoder.decode(valid));
    }
}
