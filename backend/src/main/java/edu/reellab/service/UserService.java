package edu.reellab.service;
import edu.reellab.entity.User; import edu.reellab.dto.UserResponse; import edu.reellab.repository.UserRepository; import java.util.*; import org.springframework.stereotype.Service; import org.springframework.transaction.annotation.Transactional; import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
@Service @Transactional public class UserService { private final UserRepository repo; private final BCryptPasswordEncoder encoder=new BCryptPasswordEncoder(); public UserService(UserRepository r){repo=r;}
 public List<UserResponse> all(){return repo.findAll().stream().map(UserResponse::of).toList();}
 public UserResponse create(String username,String email,String password,String bio){ if(repo.findByUsername(username).isPresent()) throw new IllegalArgumentException("Username already exists"); User u=new User(); u.setUsername(username.trim().toLowerCase());u.setEmail(email.trim().toLowerCase());u.setPassword(encoder.encode(password));u.setBio(bio);return UserResponse.of(repo.save(u));}
 public User get(long id){return repo.findById(id).orElseThrow(()->new NoSuchElementException("User not found"));}
}
