package edu.reellab.repository;
import edu.reellab.entity.User; import java.util.*; import org.springframework.data.jpa.repository.JpaRepository;
public interface UserRepository extends JpaRepository<User,Long>{ Optional<User> findByUsername(String username); Optional<User> findByEmail(String email); }
