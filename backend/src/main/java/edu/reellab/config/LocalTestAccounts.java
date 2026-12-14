package edu.reellab.config;

import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Profile;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/** Explicit local-only provisioning; never overwrites or promotes existing accounts. */
@Component
@Profile("local")
@ConditionalOnProperty(name="app.local.provision-test-accounts",havingValue="true")
public class LocalTestAccounts implements ApplicationRunner {
    private final JdbcTemplate jdbc;
    private final BCryptPasswordEncoder encoder;
    public LocalTestAccounts(JdbcTemplate jdbc, BCryptPasswordEncoder encoder) {this.jdbc=jdbc;this.encoder=encoder;}
    @Override @Transactional public void run(ApplicationArguments args) {
        String owner=jdbc.queryForObject("SELECT USER FROM dual",String.class);
        if(!"REELLAB".equals(owner))throw new IllegalStateException("Local test provisioning requires REELLAB");
        create("reellab_admin_test","admin.test@example.com","ADMIN","REELLAB_TEST_ADMIN_PASSWORD");
        create("reellab_user_test","user.test@example.com","USER","REELLAB_TEST_USER_PASSWORD");
    }
    private void create(String name,String email,String role,String variable) {
        var rows=jdbc.queryForList("SELECT email,role FROM users WHERE username=?",name);
        if(!rows.isEmpty()) {
            if(!email.equals(rows.getFirst().get("EMAIL"))||!role.equals(rows.getFirst().get("ROLE")))
                throw new IllegalStateException("Reserved test username already belongs to another account: "+name);
            return;
        }
        String password=System.getenv(variable);
        if(password==null||password.length()<8)throw new IllegalStateException("Missing local test credential: "+variable);
        jdbc.update("INSERT INTO users(username,email,password,role) VALUES (?,?,?,?)",name,email,encoder.encode(password),role);
    }
}
