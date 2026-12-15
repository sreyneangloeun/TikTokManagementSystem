package edu.reellab.controller;

import edu.reellab.dto.Media;
import edu.reellab.service.*;
import java.util.*;
import org.springframework.core.io.*;
import org.springframework.http.*;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import static edu.reellab.service.SessionService.*;

@RestController @RequestMapping("/api/videos")
public class VideoController {
    private final SocialService social;
    public VideoController(SocialService social) {this.social=social;}
    @GetMapping public Map<String,Object> list(Authentication auth,@RequestParam(required=false) String q,@RequestParam(required=false) Long creator,@RequestParam(required=false) String hashtag,@RequestParam(defaultValue="false") boolean following,@RequestParam(defaultValue="false") boolean saved,@RequestParam(defaultValue="0") int page,@RequestParam(defaultValue="12") int size,@RequestParam(defaultValue="latest") String sort) {return social.videos(viewer(auth),q,creator,hashtag,following,saved,page,size,sort);}
    @GetMapping("/{video}") public Map<String,Object> detail(@PathVariable long video,Authentication auth) {return social.video(video,viewer(auth),admin(auth));}
    @PostMapping(consumes=MediaType.MULTIPART_FORM_DATA_VALUE) @ResponseStatus(HttpStatus.CREATED)
    public Map<String,Object> upload(Authentication auth,@RequestParam String title,@RequestParam(defaultValue="") String caption,@RequestParam(defaultValue="") String hashtags,@RequestParam(required=false) Double duration,@RequestParam(defaultValue="PUBLIC") String visibility,@RequestParam(defaultValue="PUBLISHED") String status,@RequestPart MultipartFile video,@RequestPart(required=false) MultipartFile thumbnail) throws Exception {return social.saveVideo(null,auth,title,caption,hashtags,duration,video,thumbnail,false,visibility,status);}
    @PutMapping(value="/{id}",consumes=MediaType.MULTIPART_FORM_DATA_VALUE)
    public Map<String,Object> edit(@PathVariable long id,Authentication auth,@RequestParam String title,@RequestParam(defaultValue="") String caption,@RequestParam(defaultValue="") String hashtags,@RequestParam(required=false) Double duration,@RequestParam(defaultValue="PUBLIC") String visibility,@RequestParam(defaultValue="PUBLISHED") String status,@RequestPart(required=false) MultipartFile video,@RequestPart(required=false) MultipartFile thumbnail,@RequestParam(defaultValue="false") boolean removeThumbnail) throws Exception {return social.saveVideo(id,auth,title,caption,hashtags,duration,video,thumbnail,removeThumbnail,visibility,status);}
    @DeleteMapping("/{id}") @ResponseStatus(HttpStatus.NO_CONTENT) public void delete(@PathVariable long id,Authentication auth) {social.deleteVideo(id,auth);}
    @GetMapping("/{id}/content") public ResponseEntity<Resource> content(@PathVariable long id,Authentication auth) {return media(social.media(id,false,viewer(auth),admin(auth)));}
    @GetMapping("/{id}/thumbnail") public ResponseEntity<Resource> thumbnail(@PathVariable long id,Authentication auth) {return media(social.media(id,true,viewer(auth),admin(auth)));}
    public static ResponseEntity<Resource> media(Media media) {
        return ResponseEntity.ok().contentType(MediaType.parseMediaType(media.type())).contentLength(media.data().length)
            .header(HttpHeaders.ACCEPT_RANGES,"bytes").header(HttpHeaders.CACHE_CONTROL,"no-cache")
            .body(new ByteArrayResource(media.data()));
    }
    @PostMapping("/{id}/view") public void view(@PathVariable long id,Authentication auth) {social.view(id,viewer(auth),admin(auth));}
    @PutMapping("/{id}/like") public Map<String,Object> like(@PathVariable long id,Authentication auth) {return social.like(id,id(auth),true);}
    @DeleteMapping("/{id}/like") public Map<String,Object> unlike(@PathVariable long id,Authentication auth) {return social.like(id,id(auth),false);}
    @PutMapping("/{id}/bookmark") public void bookmark(@PathVariable long id,Authentication auth) {social.bookmark(id,id(auth),true);}
    @DeleteMapping("/{id}/bookmark") public void unbookmark(@PathVariable long id,Authentication auth) {social.bookmark(id,id(auth),false);}
    @GetMapping("/{id}/comments") public List<Map<String,Object>> comments(@PathVariable long id,Authentication auth) {return social.comments(id,viewer(auth));}
    public record Comment(String text,Long parentId) { }
    @PostMapping("/{id}/comments") @ResponseStatus(HttpStatus.CREATED) public Map<String,Object> comment(@PathVariable long id,Authentication auth,@RequestBody Comment request) {return social.addComment(id,id(auth),request.text(),request.parentId());}
}
