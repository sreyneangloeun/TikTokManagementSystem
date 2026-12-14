package edu.reellab.service;

import edu.reellab.dto.*;
import edu.reellab.repository.VideoRepository;
import java.util.List;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.web.multipart.MultipartFile;
import edu.reellab.entity.Video; import edu.reellab.service.UserService;

@Service
@Transactional(readOnly = true)
public class VideoService {
    private final VideoRepository videos;
    private final UserService users;

    public VideoService(VideoRepository videos, UserService users) {
        this.videos = videos; this.users=users;
    }

    public List<VideoSummary> latest() {
        return videos.latest(PageRequest.of(0, 20));
    }

    public Media media(long id, boolean thumbnail) {
        return (thumbnail ? videos.thumbnail(id) : videos.movie(id))
                .filter(m -> m.data() != null && m.type() != null)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
    }
    @Transactional public void delete(long id) { if(!videos.existsById(id)) throw new ResponseStatusException(HttpStatus.NOT_FOUND); videos.deleteById(id); }
    @Transactional public VideoSummary upload(long userId,String title,String caption,MultipartFile video,MultipartFile thumbnail) throws java.io.IOException {
        if(video==null||video.isEmpty()||!List.of("video/mp4","video/webm").contains(video.getContentType())) throw new IllegalArgumentException("MP4 or WebM video required");
        if(video.getSize()>52428800) throw new IllegalArgumentException("Video exceeds 50 MB");
        Video v=new Video(); v.setUser(users.get(userId));v.setTitle(title);v.setCaption(caption);v.setFileSize(video.getSize());v.setContentType(video.getContentType());v.setVideoData(video.getBytes());
        if(thumbnail!=null&&!thumbnail.isEmpty()){v.setThumbnailData(thumbnail.getBytes());v.setThumbnailType(thumbnail.getContentType());} v=videos.save(v); return new VideoSummary(v.getId(),v.getTitle(),v.getCaption(),v.getFileSize(),v.getContentType(),v.getThumbnailType(),v.getViewCount(),v.getUser().getUsername());
    }
}
