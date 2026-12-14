package edu.reellab.entity;

import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "VIDEOS")
public class Video {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "VIDEO_ID")
    private Long id;
    @ManyToOne(fetch = FetchType.LAZY) @JoinColumn(name = "USER_ID", nullable = false)
    private User user;
    private String title;
    @Lob @Column(name = "CAPTION") private String caption;
    @Column(name = "FILE_SIZE") private long fileSize;
    @Column(name = "CONTENT_TYPE") private String contentType;
    @Lob @Column(name = "VIDEO_DATA") private byte[] videoData;
    @Column(name = "THUMBNAIL_TYPE") private String thumbnailType;
    @Lob @Column(name = "THUMBNAIL_DATA") private byte[] thumbnailData;
    private Double duration;
    @Column(name = "VIEW_COUNT") private long viewCount;
    @Column(name = "CREATED_AT") private Instant createdAt;
    @Column(name = "UPDATED_AT") private Instant updatedAt;

    public Video() {}
    public Long getId(){return id;} public User getUser(){return user;} public String getTitle(){return title;}
    public String getCaption(){return caption;} public long getFileSize(){return fileSize;} public String getContentType(){return contentType;}
    public byte[] getVideoData(){return videoData;} public String getThumbnailType(){return thumbnailType;} public byte[] getThumbnailData(){return thumbnailData;}
    public Double getDuration(){return duration;} public long getViewCount(){return viewCount;} public Instant getCreatedAt(){return createdAt;}
    public void setUser(User u){user=u;} public void setTitle(String v){title=v;} public void setCaption(String v){caption=v;}
    public void setFileSize(long v){fileSize=v;} public void setContentType(String v){contentType=v;} public void setVideoData(byte[] v){videoData=v;}
    public void setThumbnailType(String v){thumbnailType=v;} public void setThumbnailData(byte[] v){thumbnailData=v;}
    public void setViewCount(long v){viewCount=v;}
}
