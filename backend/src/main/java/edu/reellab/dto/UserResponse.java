package edu.reellab.dto; import edu.reellab.entity.User;
public record UserResponse(Long id,String username,String email,String bio){ public static UserResponse of(User u){return new UserResponse(u.getId(),u.getUsername(),u.getEmail(),u.getBio());}}
