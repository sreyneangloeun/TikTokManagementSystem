package edu.reellab.controller;

import edu.reellab.service.*;
import java.util.*;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import static edu.reellab.service.SessionService.*;

@RestController @RequestMapping("/api/admin")
public class AdminController {
    private final SocialService social;private final OracleService oracle;
    public AdminController(SocialService social,OracleService oracle) {this.social=social;this.oracle=oracle;}
    @GetMapping("/stats") public Map<String,Object> stats() {var stats=social.stats();stats.put("health",oracle.health());return stats;}
    @GetMapping("/{module}") public Map<String,Object> rows(@PathVariable String module,@RequestParam(defaultValue="0") int page,@RequestParam(defaultValue="15") int size,@RequestParam(defaultValue="") String q) {return social.adminRows(module,page,size,q);}
    @DeleteMapping("/{module}/{record}") public void delete(@PathVariable String module,@PathVariable long record,Authentication auth) {social.adminDelete(module,record,id(auth));}
    public record Role(String role) { }
    public record Hashtag(String name) { }
    @PutMapping("/hashtags/{tag}") public void hashtag(@PathVariable long tag,@RequestBody Hashtag request) {social.renameHashtag(tag,request.name());}
    @PutMapping("/users/{user}/role") public void role(@PathVariable long user,Authentication auth,@RequestBody Role request) {social.role(user,id(auth),request.role());}
}
