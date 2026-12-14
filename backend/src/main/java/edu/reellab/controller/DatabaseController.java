package edu.reellab.controller;

import edu.reellab.service.OracleService;
import java.util.Map;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
public class DatabaseController {
    private final OracleService oracle;

    public DatabaseController(OracleService oracle) {
        this.oracle = oracle;
    }

    @GetMapping("/api/health")
    public ResponseEntity<?> check() {
        var body = oracle.health();
        return ResponseEntity.status("UP".equals(body.get("status")) ? 200 : 503).body(body);
    }
}
