package edu.reellab.controller;

import edu.reellab.service.*;
import jakarta.servlet.http.HttpServletRequest;
import java.util.Map;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

@RestController @RequestMapping("/api/auth")
public class AuthController {
    private final SessionService sessions; private final SocialService social;
    public AuthController(SessionService sessions,SocialService social) {this.sessions=sessions;this.social=social;}
    public record Register(String username,String email,String password,String confirm) { }
    public record Login(String identity,String password) { }
    public record GoogleLogin(String credential) { }
    public record Password(String currentPassword,String newPassword) { }
    @PostMapping("/register") @ResponseStatus(org.springframework.http.HttpStatus.CREATED)
    public Map<String,Object> register(@RequestBody Register request) { SessionService.text(request.password(),8,72,"Password"); if(request.confirm()!=null&&!request.password().equals(request.confirm())) throw new org.springframework.web.server.ResponseStatusException(org.springframework.http.HttpStatus.BAD_REQUEST,"Passwords do not match"); return sessions.register(request.username(),request.email(),request.password());}
    @PostMapping("/login") public Map<String,Object> login(@RequestBody Login request,HttpServletRequest http) {return sessions.login(request.identity(),request.password(),http.getRemoteAddr());}
    @PostMapping("/google") public Map<String,Object> google(@RequestBody GoogleLogin request) {return sessions.googleLogin(request.credential());}
    @GetMapping("/me") public Map<String,Object> me(Authentication auth) {return social.profile(SessionService.id(auth),SessionService.id(auth),true);}
    @PostMapping("/logout") public void logout(Authentication auth) {sessions.logout(SessionService.id(auth));}
    @PutMapping("/password") public void password(Authentication auth,@RequestBody Password request) {sessions.changePassword(SessionService.id(auth),request.currentPassword(),request.newPassword());}
}
