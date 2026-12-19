package edu.reellab.controller;

import edu.reellab.service.*;
import java.util.*;
import org.springframework.core.io.Resource;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import static edu.reellab.service.SessionService.*;

@RestController @RequestMapping("/api/users")
public class UserController {
    private final SocialService social;
    public UserController(SocialService social) {this.social=social;}
    @GetMapping public List<Map<String,Object>> users(@RequestParam(required=false) String q,Authentication auth) {return social.creators(q,viewer(auth));}
    @GetMapping("/{id}") public Map<String,Object> profile(@PathVariable long id,Authentication auth) {return social.profile(id,viewer(auth),id==viewer(auth));}
    @GetMapping("/{id}/stories") public Map<String,Object> stories(@PathVariable long id) {return Map.of("items",social.stories(id));}
    @PutMapping(value="/me",consumes="multipart/form-data")
    public Map<String,Object> edit(Authentication auth,@RequestParam String username,@RequestParam String email,@RequestParam(defaultValue="") String bio,@RequestPart(required=false) MultipartFile avatar,@RequestParam(defaultValue="false") boolean removeAvatar) throws Exception {return social.editProfile(id(auth),username,email,bio,avatar,removeAvatar);}
    @GetMapping("/{id}/avatar") public ResponseEntity<Resource> avatar(@PathVariable long id) {return VideoController.media(social.avatar(id));}
    @PutMapping("/{id}/follow") public Map<String,Object> follow(@PathVariable long id,Authentication auth) {return social.follow(id,id(auth),true);}
    @DeleteMapping("/{id}/follow") public Map<String,Object> unfollow(@PathVariable long id,Authentication auth) {return social.follow(id,id(auth),false);}
}
