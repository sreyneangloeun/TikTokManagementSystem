package edu.reellab.service;

import java.time.Instant;
import java.util.*;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class SessionService {
    private final SqlStore db; private final BCryptPasswordEncoder encoder; private final JwtEncoder jwt;
    private final Map<String,Attempt> attempts=new java.util.concurrent.ConcurrentHashMap<>();
    @org.springframework.beans.factory.annotation.Value("${app.jwt.expiration-seconds:7200}") private long expirationSeconds;
    @org.springframework.beans.factory.annotation.Value("${app.jwt.issuer:reellab}") private String issuer;
    private record Attempt(int count,long until) { }
    public SessionService(SqlStore db,BCryptPasswordEncoder encoder,JwtEncoder jwt) {this.db=db;this.encoder=encoder;this.jwt=jwt;}
    public static long id(Authentication auth) { if(auth==null) throw new ResponseStatusException(HttpStatus.UNAUTHORIZED,"Sign in to continue"); return Long.parseLong(auth.getName()); }
    public static long viewer(Authentication auth) {return auth==null?0:id(auth);}
    public static boolean admin(Authentication auth) {return auth!=null && auth.getAuthorities().stream().anyMatch(a->a.getAuthority().equals("ROLE_ADMIN"));}
    public static void text(String value,int min,int max,String field) {
        if(value==null || value.strip().length()<min || value.length()>max) throw new ResponseStatusException(HttpStatus.BAD_REQUEST,field+" must contain "+min+" to "+max+" characters");
    }
    public static String username(String value) {
        text(value,3,50,"Username"); value=value.strip().toLowerCase(Locale.ROOT);
        if(!value.matches("[a-z0-9_]{3,50}")) throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Username accepts letters, digits and underscores"); return value;
    }
    public static String email(String value) {text(value,3,254,"Email"); if(!value.matches("[^\\s@]+@[^\\s@]+\\.[^\\s@]+")) throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Enter a valid email"); return value.strip().toLowerCase(Locale.ROOT);}
    @Transactional public Map<String,Object> register(String name,String email,String password) {
        name=username(name);email=email(email);text(password,8,72,"Password");
        passwordBytes(password);
        db.write("INSERT INTO users(username,email,password) VALUES (?,?,?)",name,email,encoder.encode(password));
        return issue(db.one("SELECT user_id,role,token_version FROM users WHERE username=?",name));
    }
    public Map<String,Object> login(String identity,String password,String address) {
        text(identity,1,254,"Username or email"); text(password,1,72,"Password");
        passwordBytes(password);
        long now=System.currentTimeMillis();
        attempts.entrySet().removeIf(e->e.getValue().until()<now);
        Attempt attempt=attempts.get(address);
        if(attempt!=null && attempt.count()>=8) throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS,"Too many login attempts. Try again in 15 minutes.");
        var rows=db.rows("SELECT user_id,password,role,token_version FROM users WHERE username=? OR email=?",identity.strip().toLowerCase(Locale.ROOT),identity.strip().toLowerCase(Locale.ROOT));
        if(rows.size()!=1 || !encoder.matches(password,String.valueOf(rows.getFirst().get("password")))) {
            attempts.compute(address,(k,v)->new Attempt(v==null?1:v.count()+1,now+900000));
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED,"Incorrect username or password");
        }
        attempts.remove(address); return issue(rows.getFirst());
    }
    private Map<String,Object> issue(Map<String,Object> user) {
        Instant now=Instant.now();
        var claims=JwtClaimsSet.builder().issuer(issuer).issuedAt(now).expiresAt(now.plusSeconds(expirationSeconds))
            .subject(user.get("userId").toString()).claim("role",user.get("role")).claim("version",user.get("tokenVersion")).build();
        String token=jwt.encode(JwtEncoderParameters.from(JwsHeader.with(MacAlgorithm.HS256).build(),claims)).getTokenValue();
        return Map.of("token",token,"expiresIn",expirationSeconds,"user",db.one("SELECT user_id AS id,username,email,role,bio,profile_type FROM users WHERE user_id=?",user.get("userId")));
    }
    @Transactional public void changePassword(long id,String old,String next) {
        text(old,1,72,"Current password");text(next,8,72,"New password");passwordBytes(old);passwordBytes(next);
        if(!encoder.matches(old,String.valueOf(db.one("SELECT password FROM users WHERE user_id=?",id).get("password")))) throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Current password is incorrect");
        db.write("UPDATE users SET password=?,token_version=token_version+1 WHERE user_id=?",encoder.encode(next),id);
    }
    public void logout(long id) {db.write("UPDATE users SET token_version=token_version+1 WHERE user_id=?",id);}
    private static void passwordBytes(String value) {
        if(value.getBytes(java.nio.charset.StandardCharsets.UTF_8).length>72) throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Password must be at most 72 UTF-8 bytes");
    }
}
