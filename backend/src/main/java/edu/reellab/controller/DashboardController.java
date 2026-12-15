package edu.reellab.controller;

import edu.reellab.service.SocialService;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import static edu.reellab.service.SessionService.id;

@RestController
@RequestMapping("/api/dashboard")
public class DashboardController {
    private final SocialService social;

    public DashboardController(SocialService social) { this.social = social; }

    @GetMapping("/stats")
    public java.util.Map<String, Object> stats(Authentication auth) {
        return social.creatorStats(id(auth));
    }
}
