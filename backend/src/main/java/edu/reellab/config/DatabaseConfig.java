
package edu.reellab.config;

import org.springframework.boot.context.properties.bind.Binder;
import org.springframework.boot.context.properties.bind.Bindable;
import org.springframework.core.env.Environment;

import javax.sql.DataSource;

import org.springframework.boot.autoconfigure.jdbc.DataSourceProperties;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import com.zaxxer.hikari.HikariDataSource;

@Configuration
public class DatabaseConfig {

    @Bean
    DataSource dataSource(DataSourceProperties properties, Environment environment) throws java.sql.SQLException {
        if (properties.getPassword()==null || properties.getPassword().isBlank()) {
            throw new IllegalStateException("DB_PASSWORD is required. Run setup.ps1 for local development.");
        }
        HikariDataSource pool=properties
                .initializeDataSourceBuilder()
                .type(HikariDataSource.class)
                .build();
        Binder.get(environment).bind("spring.datasource.hikari",Bindable.ofInstance(pool));
        // Fail before Hibernate can continue and trigger more login attempts.
        try (var connection=pool.getConnection()) {
            if(!connection.isValid(5))throw new java.sql.SQLException("Oracle connection validation failed");
        } catch (java.sql.SQLException error) {pool.close();throw error;}
        return pool;
    }
}
