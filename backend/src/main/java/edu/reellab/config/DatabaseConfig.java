
package edu.reellab.config;

import org.springframework.boot.context.properties.bind.Binder;
import org.springframework.boot.context.properties.bind.Bindable;
import org.springframework.core.env.Environment;

import javax.sql.DataSource;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import com.zaxxer.hikari.HikariDataSource;

@Configuration
public class DatabaseConfig {

    @Bean
    DataSource dataSource(
            @Value("${spring.datasource.url}") String url,
            @Value("${spring.datasource.username}") String username,
            @Value("${spring.datasource.password:}") String password,
            @Value("${spring.datasource.driver-class-name:oracle.jdbc.OracleDriver}") String driver,
            Environment environment) throws java.sql.SQLException {
        if (password.isBlank()) {
            throw new IllegalStateException("DB_PASSWORD is required. Run setup.ps1 for local development.");
        }
        HikariDataSource pool=new HikariDataSource();
        pool.setJdbcUrl(url);
        pool.setUsername(username);
        pool.setPassword(password);
        pool.setDriverClassName(driver);
        Binder.get(environment).bind("spring.datasource.hikari",Bindable.ofInstance(pool));
        // Fail before Hibernate can continue and trigger more login attempts.
        try (var connection=pool.getConnection()) {
            if(!connection.isValid(5))throw new java.sql.SQLException("Oracle connection validation failed");
        } catch (java.sql.SQLException error) {pool.close();throw error;}
        return pool;
    }
}
