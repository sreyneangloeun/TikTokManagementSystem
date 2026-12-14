package edu.reellab.repository;

import edu.reellab.dto.*;
import edu.reellab.entity.Video;
import java.util.*;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.repository.query.Param;

public interface VideoRepository extends JpaRepository<Video, Long> {
    // Keep binary columns out of the feed response.
    @Query("select new edu.reellab.dto.VideoSummary(v.id,v.title,v.caption,v.fileSize,v.contentType,v.thumbnailType,v.viewCount,v.user.username) from Video v order by v.id desc")
    List<VideoSummary> latest(Pageable page);

    @Query("select new edu.reellab.dto.Media(v.contentType,v.videoData) from Video v where v.id=:id")
    Optional<Media> movie(@Param("id") long id);

    @Query("select new edu.reellab.dto.Media(v.thumbnailType,v.thumbnailData) from Video v where v.id=:id")
    Optional<Media> thumbnail(@Param("id") long id);
}
