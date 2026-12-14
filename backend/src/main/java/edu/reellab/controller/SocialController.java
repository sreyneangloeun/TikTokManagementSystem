package edu.reellab.controller;

import edu.reellab.service.*;
import java.util.*;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import static edu.reellab.service.SessionService.*;

@RestController @RequestMapping("/api")
public class SocialController {
    private final SocialService social;
    public SocialController(SocialService social) {this.social=social;}
    @GetMapping("/hashtags") public List<Map<String,Object>> hashtags(@RequestParam(required=false) String q) {return social.hashtags(q);}
    public record Text(String text) { }
    @PutMapping("/comments/{comment}") public void edit(@PathVariable long comment,Authentication auth,@RequestBody Text request) {social.editComment(comment,auth,request.text());}
    @DeleteMapping("/comments/{comment}") public void delete(@PathVariable long comment,Authentication auth) {social.deleteComment(comment,auth);}
    @GetMapping("/notifications") public List<Map<String,Object>> notifications(Authentication auth) {return social.notifications(id(auth));}
    @PutMapping("/notifications/read") public void read(Authentication auth) {social.readNotifications(id(auth));}
}
