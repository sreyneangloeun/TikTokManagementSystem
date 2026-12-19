package edu.reellab.controller;

import edu.reellab.dto.Media;
import edu.reellab.service.SocialService;
import java.util.Map;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.core.io.Resource;
import org.springframework.http.*;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

@RestController @RequestMapping("/api/stories")
public class StoryController {
    private final SocialService social;
    public StoryController(SocialService social) { this.social=social; }

    @PostMapping(consumes=MediaType.MULTIPART_FORM_DATA_VALUE)
    @ResponseStatus(HttpStatus.CREATED)
    public Map<String,Object> create(Authentication auth,
                                     @RequestPart MultipartFile media,
                                     @RequestParam(defaultValue="") String caption) throws Exception {
        return social.createStory(auth,media,caption);
    }

    @GetMapping("/{id}/content")
    public ResponseEntity<Resource> content(@PathVariable long id) {
        Media media=social.storyMedia(id);
        return ResponseEntity.ok().contentType(MediaType.parseMediaType(media.type()))
            .contentLength(media.data().length)
            .header(HttpHeaders.CACHE_CONTROL,"no-store")
            .body(new ByteArrayResource(media.data()));
    }

    @PostMapping("/{id}/view")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void view(@PathVariable long id) { social.viewStory(id); }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable long id,Authentication auth) { social.deleteStory(id,auth); }
}
