package edu.reellab.service;

import java.io.IOException;
import java.util.*;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;
import static edu.reellab.service.SessionService.*;
import static edu.reellab.service.SqlStore.clob;

@Service
@Transactional(readOnly=true)
public class SocialService {
    private final SqlStore db;
    public SocialService(SqlStore db) {this.db=db;}
    private static void bad(String message) {throw new ResponseStatusException(HttpStatus.BAD_REQUEST,message);}
    private void exists(String table,String key,long id) {if(db.count("SELECT COUNT(*) FROM "+table+" WHERE "+key+"=?",id)==0) throw new ResponseStatusException(HttpStatus.NOT_FOUND,"Record not found");}
    private static String publicationValue(String value,String fallback,String field,List<String> allowed) {
        String normalized=value==null||value.isBlank()?fallback:value.strip().toUpperCase(Locale.ROOT);
        if(!allowed.contains(normalized)) bad("Invalid "+field);
        return normalized;
    }
    private void requireVisible(long video,long viewer,boolean privileged) {
        var row=db.one("SELECT user_id,visibility,status FROM videos WHERE video_id=?",video);
        long owner=((Number)row.get("userId")).longValue();
        boolean publicReel="PUBLIC".equals(String.valueOf(row.get("visibility"))) && "PUBLISHED".equals(String.valueOf(row.get("status")));
        if(!privileged && owner!=viewer && !publicReel) throw new ResponseStatusException(HttpStatus.NOT_FOUND,"Video not found");
    }
    public void owns(String table,String key,long record,Authentication auth) {
        long owner=((Number)db.one("SELECT user_id FROM "+table+" WHERE "+key+"=?",record).get("userId")).longValue();
        if(owner!=id(auth) && !admin(auth)) throw new ResponseStatusException(HttpStatus.FORBIDDEN,"You can only change your own content");
    }
    private static int size(int size) {return Math.max(1,Math.min(100,size));}
    private static final String VIDEO = """
        SELECT v.video_id AS id,v.user_id,v.title,v.caption,v.duration,v.file_size,v.content_type,v.thumbnail_type,v.visibility,v.status,v.view_count,v.created_at,
        u.username,u.profile_type,
        (SELECT COUNT(*) FROM video_likes l WHERE l.video_id=v.video_id) AS like_count,
        (SELECT COUNT(*) FROM comments c WHERE c.video_id=v.video_id) AS comment_count,
        (SELECT COUNT(*) FROM video_likes l WHERE l.video_id=v.video_id AND l.user_id=?) AS liked,
        (SELECT COUNT(*) FROM bookmarks b WHERE b.video_id=v.video_id AND b.user_id=?) AS bookmarked,
        (SELECT COUNT(*) FROM follows f WHERE f.following_id=v.user_id AND f.follower_id=?) AS "following"
        FROM videos v JOIN users u ON u.user_id=v.user_id
        """;
    private static final String STORY = """
        SELECT s.story_id AS id,s.user_id,s.caption,s.overlay_text,s.overlay_x,s.overlay_y,s.overlay_color,s.overlay_size,s.content_type,s.file_size,s.view_count,s.created_at,s.expires_at,
        u.username,u.profile_type
        FROM stories s JOIN users u ON u.user_id=s.user_id
        """;
    public Map<String,Object> videos(long viewer,String q,Long creator,String hashtag,boolean following,boolean saved,int page,int size,String sort) {
        size=size(size);page=Math.max(0,page);
        String where=" WHERE 1=1"; List<Object> args=new ArrayList<>();
        boolean ownerScope=creator!=null && creator==viewer;
        if(!ownerScope) where+=" AND v.status='PUBLISHED' AND v.visibility='PUBLIC'";
        if(q!=null&&!q.isBlank()) {where+=" AND (LOWER(v.title) LIKE ? OR LOWER(u.username) LIKE ? OR LOWER(v.caption) LIKE ? OR EXISTS (SELECT 1 FROM video_hashtags vh JOIN hashtags h ON h.hashtag_id=vh.hashtag_id WHERE vh.video_id=v.video_id AND LOWER(h.hashtag_name) LIKE ?))";String like="%"+q.toLowerCase(Locale.ROOT)+"%";args.addAll(List.of(like,like,like,like));}
        if(creator!=null) {where+=" AND v.user_id=?";args.add(creator);}
        if(hashtag!=null&&!hashtag.isBlank()) {where+=" AND EXISTS (SELECT 1 FROM video_hashtags vh JOIN hashtags h ON h.hashtag_id=vh.hashtag_id WHERE vh.video_id=v.video_id AND h.hashtag_name=?)";args.add(hashtag.toLowerCase(Locale.ROOT).replace("#",""));}
        if(following) {where+=" AND EXISTS (SELECT 1 FROM follows f WHERE f.following_id=v.user_id AND f.follower_id=?)";args.add(viewer);}
        if(saved) {where+=" AND EXISTS (SELECT 1 FROM bookmarks b WHERE b.video_id=v.video_id AND b.user_id=?)";args.add(viewer);}
        long total=db.count("SELECT COUNT(*) FROM videos v JOIN users u ON u.user_id=v.user_id"+where,args.toArray());
        String order=switch(sort==null?"":sort) {case "views" -> "v.view_count DESC,v.video_id DESC";case "likes" -> "like_count DESC,v.video_id DESC";case "oldest" -> "v.video_id ASC";default -> "v.video_id DESC";};
        List<Object> params=new ArrayList<>(List.of(viewer,viewer,viewer));params.addAll(args);params.add((long)page*size);params.add(size);
        var rows=db.rows(VIDEO+where+" ORDER BY "+order+" OFFSET ? ROWS FETCH NEXT ? ROWS ONLY",params.toArray());
        for(var row:rows) row.put("hashtags",db.rows("SELECT h.hashtag_name AS name FROM hashtags h JOIN video_hashtags vh ON vh.hashtag_id=h.hashtag_id WHERE vh.video_id=? ORDER BY h.hashtag_name",row.get("id")).stream().map(h->h.get("name")).toList());
        return Map.of("items",rows,"total",total,"page",page,"size",size);
    }
    public Map<String,Object> video(long video,long viewer) { return video(video,viewer,false); }
    public Map<String,Object> video(long video,long viewer,boolean privileged) {
        requireVisible(video,viewer,privileged);
        var row=db.one(VIDEO+" WHERE v.video_id=?",viewer,viewer,viewer,video);
        row.put("hashtags",db.rows("SELECT h.hashtag_name AS name FROM hashtags h JOIN video_hashtags vh ON vh.hashtag_id=h.hashtag_id WHERE vh.video_id=?",video).stream().map(h->h.get("name")).toList());return row;
    }
    public static void image(MultipartFile file) {
        if(file==null||file.isEmpty()) return;
        if(file.getSize()>2097152) bad("Image must be 2 MB or smaller");
        if(file.getContentType()==null||!List.of("image/jpeg","image/png","image/webp").contains(file.getContentType())) bad("Use a JPEG, PNG or WebP image");
        try(var input=file.getInputStream()) {
            byte[] header=input.readNBytes(12);
            boolean jpeg=header.length>=3&&(header[0]&255)==255&&(header[1]&255)==216&&(header[2]&255)==255;
            boolean png=header.length>=8&&(header[0]&255)==137&&header[1]==80&&header[2]==78&&header[3]==71;
            boolean webp=header.length>=12&&new String(header,0,4,java.nio.charset.StandardCharsets.US_ASCII).equals("RIFF")&&new String(header,8,4,java.nio.charset.StandardCharsets.US_ASCII).equals("WEBP");
            if(!(file.getContentType().equals("image/jpeg")&&jpeg || file.getContentType().equals("image/png")&&png || file.getContentType().equals("image/webp")&&webp)) bad("Image content does not match its format");
        } catch(IOException error) {bad("Cannot read image");}
    }
    private static void movie(MultipartFile file) throws IOException {
        if(file==null||file.isEmpty()) bad("Choose a video");
        if(file.getSize()>52428800) bad("Video must be 50 MB or smaller");
        String type=file.getContentType();
        if(type==null||!List.of("video/mp4","video/webm").contains(type)) bad("Use MP4 or WebM");
        byte[] head;
        try(var input=file.getInputStream()) {head=input.readNBytes(12);}
        boolean mp4=head.length>=8&&new String(head,4,4,java.nio.charset.StandardCharsets.US_ASCII).equals("ftyp");
        boolean webm=head.length>=4&&(head[0]&255)==26&&(head[1]&255)==69&&(head[2]&255)==223&&(head[3]&255)==163;
        if(!(type.equals("video/mp4")&&mp4 || type.equals("video/webm")&&webm)) bad("Video content does not match its format");
    }
    private static void storyMedia(MultipartFile file) throws IOException {
        if(file==null||file.isEmpty()) bad("Choose an image or video for your story");
        if(file.getContentType()!=null&&file.getContentType().startsWith("image/")) image(file); else movie(file);
    }
    @Transactional public Map<String,Object> saveVideo(Long videoId,Authentication auth,String title,String caption,String hashtags,Double duration,MultipartFile video,MultipartFile thumbnail,boolean removeThumbnail,String visibility,String status) throws IOException {
        text(title,1,200,"Title");text(caption==null?"":caption,0,100000,"Caption");
        if(duration!=null&&(!Double.isFinite(duration)||duration<=0||duration>86400)) bad("Invalid duration");
        visibility=publicationValue(visibility,"PUBLIC","visibility",List.of("PUBLIC","PRIVATE"));
        status=publicationValue(status,"PUBLISHED","status",List.of("DRAFT","PUBLISHED"));
        image(thumbnail);long user=id(auth);
        if(videoId==null) {
            movie(video);
            videoId=db.insert("INSERT INTO videos(user_id,title,caption,video_data,content_type,file_size,duration,visibility,status) VALUES (?,?,?,?,?,?,?,?,?)","VIDEO_ID",user,title.strip(),clob(caption),video.getBytes(),video.getContentType(),video.getSize(),duration,visibility,status);
        } else {
            owns("videos","video_id",videoId,auth);
            db.write("UPDATE videos SET title=?,caption=?,visibility=?,status=? WHERE video_id=?",title.strip(),clob(caption),visibility,status,videoId);
            if(video!=null&&!video.isEmpty()) {movie(video);db.write("UPDATE videos SET video_data=?,content_type=?,file_size=?,duration=? WHERE video_id=?",video.getBytes(),video.getContentType(),video.getSize(),duration,videoId);}
        }
        if(removeThumbnail) db.write("UPDATE videos SET thumbnail_data=NULL,thumbnail_type=NULL WHERE video_id=?",videoId);
        if(thumbnail!=null&&!thumbnail.isEmpty()) db.write("UPDATE videos SET thumbnail_data=?,thumbnail_type=? WHERE video_id=?",thumbnail.getBytes(),thumbnail.getContentType(),videoId);
        setHashtags(videoId,hashtags);
        return video(videoId,user,true);
    }
    private void setHashtags(long video,String input) {
        db.write("DELETE FROM video_hashtags WHERE video_id=?",video);
        if(input==null||input.isBlank()) return;
        var tags=new LinkedHashSet<String>();
        for(String part:input.split("[\\s,#]+")) {String tag=part.strip().toLowerCase(Locale.ROOT);if(tag.isBlank())continue;if(!tag.matches("[\\p{L}\\p{M}\\p{N}_]{1,80}")) bad("Hashtags use letters, numbers and underscores");tags.add(tag);}
        if(tags.size()>10) bad("Use at most 10 hashtags");
        for(String tag:tags) {
            // MERGE is idempotent; a concurrent unique-key conflict is safely reported as 409.
            db.write("MERGE INTO hashtags h USING (SELECT ? AS name FROM dual) s ON (h.hashtag_name=s.name) WHEN NOT MATCHED THEN INSERT(hashtag_name) VALUES(s.name)",tag);
            db.write("INSERT INTO video_hashtags(video_id,hashtag_id) SELECT ?,hashtag_id FROM hashtags WHERE hashtag_name=?",video,tag);
        }
    }
    @Transactional public void deleteVideo(long video,Authentication auth) {owns("videos","video_id",video,auth);db.write("DELETE FROM videos WHERE video_id=?",video);}
    public List<Map<String,Object>> stories(long user) {
        exists("users","user_id",user);
        return db.rows(STORY+" WHERE s.user_id=? AND s.expires_at>SYSTIMESTAMP ORDER BY s.created_at,s.story_id",user);
    }
    public List<Map<String,Object>> activeStories() {
        return db.rows(STORY+" WHERE s.expires_at>SYSTIMESTAMP ORDER BY s.created_at DESC,s.story_id DESC");
    }
    private static double overlayNumber(Double value,double fallback,String field) {
        double normalized=value==null?fallback:value;
        if(!Double.isFinite(normalized)||normalized<0||normalized>100) bad(field+" must be between 0 and 100");
        return normalized;
    }
    private static double overlaySize(Double value) {
        double normalized=value==null?24:value;
        if(!Double.isFinite(normalized)||normalized<12||normalized>72) bad("Overlay size must be between 12 and 72");
        return normalized;
    }
    private static String overlayColor(String value) {
        String normalized=value==null||value.isBlank()?"#FFFFFF":value.strip().toUpperCase(Locale.ROOT);
        if(!normalized.matches("#[0-9A-F]{6}")) bad("Overlay color must be a six-digit hex color");
        return normalized;
    }
    @Transactional public Map<String,Object> createStory(Authentication auth,MultipartFile media,String caption,String overlayText,Double overlayX,Double overlayY,String overlayColor,Double overlaySize) throws IOException {
        storyMedia(media); caption=caption==null?"":caption.strip(); overlayText=overlayText==null?"":overlayText.strip(); text(caption,0,280,"Story caption"); text(overlayText,0,500,"Overlay text");
        double x=overlayNumber(overlayX,50,"Overlay X position"), y=overlayNumber(overlayY,50,"Overlay Y position"), fontSize=overlaySize(overlaySize); String color=overlayColor(overlayColor);
        long user=id(auth);
        long story=db.insert("INSERT INTO stories(user_id,story_data,content_type,file_size,caption,overlay_text,overlay_x,overlay_y,overlay_color,overlay_size,created_at,expires_at) VALUES (?,?,?,?,?,?,?,?,?,?,SYSTIMESTAMP,SYSTIMESTAMP+INTERVAL '24' HOUR)","STORY_ID",user,media.getBytes(),media.getContentType(),media.getSize(),caption.isBlank()?null:caption,overlayText.isBlank()?null:overlayText,x,y,color,fontSize);
        return db.one(STORY+" WHERE s.story_id=?",story);
    }
    @Transactional public Map<String,Object> updateStory(long story,Authentication auth,MultipartFile media,String caption,String overlayText,Double overlayX,Double overlayY,String overlayColor,Double overlaySize) throws IOException {
        owns("stories","story_id",story,auth); caption=caption==null?"":caption.strip(); overlayText=overlayText==null?"":overlayText.strip(); text(caption,0,280,"Story caption"); text(overlayText,0,500,"Overlay text");
        double x=overlayNumber(overlayX,50,"Overlay X position"), y=overlayNumber(overlayY,50,"Overlay Y position"), fontSize=overlaySize(overlaySize); String color=overlayColor(overlayColor);
        if(media!=null&&!media.isEmpty()) { storyMedia(media); db.write("UPDATE stories SET story_data=?,content_type=?,file_size=? WHERE story_id=?",media.getBytes(),media.getContentType(),media.getSize(),story); }
        db.write("UPDATE stories SET caption=?,overlay_text=?,overlay_x=?,overlay_y=?,overlay_color=?,overlay_size=? WHERE story_id=?",caption.isBlank()?null:caption,overlayText.isBlank()?null:overlayText,x,y,color,fontSize,story);
        return db.one(STORY+" WHERE s.story_id=? AND s.expires_at>SYSTIMESTAMP",story);
    }
    public edu.reellab.dto.Media storyMedia(long story) {
        if(db.count("SELECT COUNT(*) FROM stories WHERE story_id=? AND expires_at>SYSTIMESTAMP",story)==0) throw new ResponseStatusException(HttpStatus.NOT_FOUND,"Story expired or not found");
        var results=db.jdbc.query("SELECT content_type,story_data FROM stories WHERE story_id=?",(rs,n)->new edu.reellab.dto.Media(rs.getString(1),rs.getBytes(2)),story);
        if(results.isEmpty()||results.getFirst().data()==null) throw new ResponseStatusException(HttpStatus.NOT_FOUND,"Story not found");
        return results.getFirst();
    }
    @Transactional public void viewStory(long story) {
        if(db.write("UPDATE stories SET view_count=view_count+1 WHERE story_id=? AND expires_at>SYSTIMESTAMP",story)==0) throw new ResponseStatusException(HttpStatus.NOT_FOUND,"Story expired or not found");
    }
    @Transactional public void deleteStory(long story,Authentication auth) {owns("stories","story_id",story,auth);db.write("DELETE FROM stories WHERE story_id=?",story);}
    public edu.reellab.dto.Media media(long id,boolean thumbnail,long viewer,boolean privileged) {
        requireVisible(id,viewer,privileged);
        String data=thumbnail?"thumbnail_data":"video_data",type=thumbnail?"thumbnail_type":"content_type";
        var results=db.jdbc.query("SELECT "+data+","+type+" FROM videos WHERE video_id=?",(rs,n)->new edu.reellab.dto.Media(rs.getString(2),rs.getBytes(1)),id);
        if(results.isEmpty()||results.getFirst().data()==null) throw new ResponseStatusException(HttpStatus.NOT_FOUND,"Media not found");return results.getFirst();
    }
    @Transactional public void view(long video,long viewer,boolean privileged) {requireVisible(video,viewer,privileged);if(db.write("UPDATE videos SET view_count=view_count+1 WHERE video_id=?",video)==0) throw new ResponseStatusException(HttpStatus.NOT_FOUND);}
    @Transactional public Map<String,Object> like(long video,long user,boolean liked) {
        requireVisible(video,user,false);
        if(liked) {
            int added=db.write("INSERT INTO video_likes(user_id,video_id) SELECT ?,? FROM dual WHERE NOT EXISTS (SELECT 1 FROM video_likes WHERE user_id=? AND video_id=?)",user,video,user,video);
            if(added>0) notifyOwner(video,user,"liked your video");
        } else db.write("DELETE FROM video_likes WHERE user_id=? AND video_id=?",user,video);
        return Map.of("liked",liked,"likeCount",db.count("SELECT COUNT(*) FROM video_likes WHERE video_id=?",video));
    }
    @Transactional public void bookmark(long video,long user,boolean saved) {
        requireVisible(video,user,false);
        if(saved) db.write("INSERT INTO bookmarks(user_id,video_id) SELECT ?,? FROM dual WHERE NOT EXISTS (SELECT 1 FROM bookmarks WHERE user_id=? AND video_id=?)",user,video,user,video);
        else db.write("DELETE FROM bookmarks WHERE user_id=? AND video_id=?",user,video);
    }
    public List<Map<String,Object>> comments(long video,long viewer) {
        requireVisible(video,viewer,false);
        return db.rows("SELECT c.comment_id AS id,c.user_id,c.video_id,c.parent_comment_id,c.comment_text AS text,c.created_at,u.username,u.profile_type FROM comments c JOIN users u ON u.user_id=c.user_id WHERE c.video_id=? ORDER BY c.created_at,c.comment_id",video);
    }
    @Transactional public Map<String,Object> addComment(long video,long user,String message,Long parent) {
        requireVisible(video,user,false);text(message,1,20000,"Comment");
        if(parent!=null&&db.count("SELECT COUNT(*) FROM comments WHERE comment_id=? AND video_id=?",parent,video)!=1) bad("Reply must belong to this video");
        long comment=db.insert("INSERT INTO comments(user_id,video_id,parent_comment_id,comment_text) VALUES (?,?,?,?)","COMMENT_ID",user,video,parent,clob(message));notifyOwner(video,user,parent==null?"commented on your video":"replied on your video");
        return db.one("SELECT comment_id AS id FROM comments WHERE comment_id=?",comment);
    }
    @Transactional public void editComment(long comment,Authentication auth,String message) {owns("comments","comment_id",comment,auth);text(message,1,20000,"Comment");db.write("UPDATE comments SET comment_text=? WHERE comment_id=?",clob(message),comment);}
    @Transactional public void deleteComment(long comment,Authentication auth) {owns("comments","comment_id",comment,auth);db.write("DELETE FROM comments WHERE comment_id=?",comment);}
    public Map<String,Object> profile(long user,long viewer,boolean privateDetails) {
        // FOLLOWING is an Oracle keyword in some SQL contexts. Quote the response
        // alias so Oracle accepts the query while SqlStore still exposes `following`.
        var row=db.one("SELECT u.user_id AS id,u.username,u.bio,u.profile_type,u.created_at"+(privateDetails?",u.email,u.role":"")+",(SELECT COUNT(*) FROM follows WHERE following_id=u.user_id) AS followers,(SELECT COUNT(*) FROM follows WHERE follower_id=u.user_id) AS following_count,(SELECT COUNT(*) FROM follows WHERE following_id=u.user_id AND follower_id=?) AS \"following\",(SELECT COUNT(*) FROM videos WHERE user_id=u.user_id) AS video_count,(SELECT COUNT(*) FROM video_likes l JOIN videos v ON v.video_id=l.video_id WHERE v.user_id=u.user_id) AS like_count FROM users u WHERE u.user_id=?",viewer,user);
        return row;
    }
    public List<Map<String,Object>> creators(String search,long viewer) {
        String q="%"+(search==null?"":search.toLowerCase(Locale.ROOT))+"%";
        return db.rows("SELECT u.user_id AS id,u.username,u.bio,u.profile_type,(SELECT COUNT(*) FROM follows f WHERE f.following_id=u.user_id) AS followers,(SELECT COUNT(*) FROM follows f WHERE f.following_id=u.user_id AND f.follower_id=?) AS following FROM users u WHERE u.user_id<>? AND LOWER(u.username) LIKE ? ORDER BY followers DESC,u.user_id FETCH FIRST 12 ROWS ONLY",viewer,viewer,q);
    }
    @Transactional public Map<String,Object> editProfile(long user,String name,String email,String bio,MultipartFile avatar,boolean removeAvatar) throws IOException {
        name=username(name);email=email(email);text(bio==null?"":bio,0,20000,"Biography");image(avatar);
        db.write("UPDATE users SET username=?,email=?,bio=? WHERE user_id=?",name,email,clob(bio),user);
        if(removeAvatar) db.write("UPDATE users SET profile_image=NULL,profile_type=NULL WHERE user_id=?",user);
        if(avatar!=null&&!avatar.isEmpty()) db.write("UPDATE users SET profile_image=?,profile_type=? WHERE user_id=?",avatar.getBytes(),avatar.getContentType(),user);
        return profile(user,user,true);
    }
    public edu.reellab.dto.Media avatar(long user) {
        var rows=db.jdbc.query("SELECT profile_type,profile_image FROM users WHERE user_id=?",(rs,n)->new edu.reellab.dto.Media(rs.getString(1),rs.getBytes(2)),user);
        if(rows.isEmpty()||rows.getFirst().data()==null) throw new ResponseStatusException(HttpStatus.NOT_FOUND,"Avatar not found");return rows.getFirst();
    }
    @Transactional public Map<String,Object> follow(long target,long user,boolean follow) {
        exists("users","user_id",target);if(target==user)bad("You cannot follow yourself");
        if(follow) {
            int added=db.write("INSERT INTO follows(follower_id,following_id) SELECT ?,? FROM dual WHERE NOT EXISTS (SELECT 1 FROM follows WHERE follower_id=? AND following_id=?)",user,target,user,target);
            if(added>0) notify(target,user,"started following you",null);
        } else db.write("DELETE FROM follows WHERE follower_id=? AND following_id=?",user,target);
        return profile(target,user,false);
    }
    public List<Map<String,Object>> hashtags(String q) {return db.rows("SELECT h.hashtag_id AS id,h.hashtag_name AS name,COUNT(vh.video_id) AS video_count FROM hashtags h LEFT JOIN video_hashtags vh ON vh.hashtag_id=h.hashtag_id WHERE LOWER(h.hashtag_name) LIKE ? GROUP BY h.hashtag_id,h.hashtag_name ORDER BY video_count DESC,h.hashtag_name FETCH FIRST 20 ROWS ONLY","%"+(q==null?"":q.toLowerCase(Locale.ROOT))+"%");}
    private void notifyOwner(long video,long actor,String message) {long owner=db.count("SELECT user_id FROM videos WHERE video_id=?",video);notify(owner,actor,message,video);}
    private void notify(long owner,long actor,String message,Long video) {if(owner!=actor)db.write("INSERT INTO notifications(user_id,actor_id,message,video_id) VALUES (?,?,?,?)",owner,actor,message,video);}
    public List<Map<String,Object>> notifications(long user) {return db.rows("SELECT n.notification_id AS id,n.message,n.video_id,n.is_read,n.created_at,u.username FROM notifications n LEFT JOIN users u ON u.user_id=n.actor_id WHERE n.user_id=? ORDER BY n.notification_id DESC FETCH FIRST 50 ROWS ONLY",user);}
    @Transactional public void readNotifications(long user) {db.write("UPDATE notifications SET is_read=1 WHERE user_id=?",user);}
    public Map<String,Object> stats() {
        Map<String,Object> result=new LinkedHashMap<>();
        for(String table:List.of("users","videos","comments","video_likes","follows","hashtags")) result.put(SqlStore.camel(table),db.count("SELECT COUNT(*) FROM "+table));
        result.put("storageBytes",db.count("SELECT NVL(SUM(NVL(DBMS_LOB.GETLENGTH(video_data),0)+NVL(DBMS_LOB.GETLENGTH(thumbnail_data),0)),0) FROM videos")+db.count("SELECT NVL(SUM(NVL(DBMS_LOB.GETLENGTH(profile_image),0)),0) FROM users"));
        result.put("uploads",db.rows("SELECT TO_CHAR(created_at,'YYYY-MM-DD') AS day,COUNT(*) AS count FROM videos GROUP BY TO_CHAR(created_at,'YYYY-MM-DD') ORDER BY day"));
        result.put("registrations",db.rows("SELECT TO_CHAR(created_at,'YYYY-MM-DD') AS day,COUNT(*) AS count FROM users GROUP BY TO_CHAR(created_at,'YYYY-MM-DD') ORDER BY day"));
        result.put("popular",videos(0,null,null,null,false,false,0,6,"likes").get("items"));
        result.put("mostViewed",videos(0,null,null,null,false,false,0,6,"views").get("items"));
        result.put("storage",db.rows("SELECT 'Videos' AS name,NVL(SUM(DBMS_LOB.GETLENGTH(video_data)),0) AS bytes FROM videos UNION ALL SELECT 'Thumbnails',NVL(SUM(NVL(DBMS_LOB.GETLENGTH(thumbnail_data),0)),0) FROM videos UNION ALL SELECT 'Avatars',NVL(SUM(NVL(DBMS_LOB.GETLENGTH(profile_image),0)),0) FROM users"));
        return result;
    }
    public Map<String,Object> creatorStats(long user) {
        Map<String,Object> result=new LinkedHashMap<>();
        result.put("videos",db.count("SELECT COUNT(*) FROM videos WHERE user_id=?",user));
        result.put("views",db.count("SELECT NVL(SUM(view_count),0) FROM videos WHERE user_id=?",user));
        result.put("videoLikes",db.count("SELECT COUNT(*) FROM video_likes l JOIN videos v ON v.video_id=l.video_id WHERE v.user_id=?",user));
        result.put("comments",db.count("SELECT COUNT(*) FROM comments c JOIN videos v ON v.video_id=c.video_id WHERE v.user_id=?",user));
        result.put("followers",db.count("SELECT COUNT(*) FROM follows WHERE following_id=?",user));
        result.put("following",db.count("SELECT COUNT(*) FROM follows WHERE follower_id=?",user));
        result.put("storageBytes",db.count("SELECT NVL(SUM(NVL(DBMS_LOB.GETLENGTH(video_data),0)+NVL(DBMS_LOB.GETLENGTH(thumbnail_data),0)),0) FROM videos WHERE user_id=?",user)+db.count("SELECT NVL(DBMS_LOB.GETLENGTH(profile_image),0) FROM users WHERE user_id=?",user));
        result.put("uploads",db.rows("SELECT TO_CHAR(created_at,'YYYY-MM-DD') AS day,COUNT(*) AS count FROM videos WHERE user_id=? GROUP BY TO_CHAR(created_at,'YYYY-MM-DD') ORDER BY day",user));
        result.put("engagement",db.rows("SELECT day,SUM(likes) AS likes,SUM(comments) AS comments FROM (SELECT TO_CHAR(l.created_at,'YYYY-MM-DD') AS day,COUNT(*) AS likes,0 AS comments FROM video_likes l JOIN videos v ON v.video_id=l.video_id WHERE v.user_id=? GROUP BY TO_CHAR(l.created_at,'YYYY-MM-DD') UNION ALL SELECT TO_CHAR(c.created_at,'YYYY-MM-DD') AS day,0 AS likes,COUNT(*) AS comments FROM comments c JOIN videos v ON v.video_id=c.video_id WHERE v.user_id=? GROUP BY TO_CHAR(c.created_at,'YYYY-MM-DD')) GROUP BY day ORDER BY day",user,user));
        result.put("popular",videos(0,null,user,null,false,false,0,6,"likes").get("items"));
        result.put("mostViewed",videos(0,null,user,null,false,false,0,6,"views").get("items"));
        result.put("storage",db.rows("SELECT 'Videos' AS name,NVL(SUM(DBMS_LOB.GETLENGTH(video_data)),0) AS bytes FROM videos WHERE user_id=? UNION ALL SELECT 'Thumbnails',NVL(SUM(NVL(DBMS_LOB.GETLENGTH(thumbnail_data),0)),0) FROM videos WHERE user_id=? UNION ALL SELECT 'Avatar',NVL(DBMS_LOB.GETLENGTH(profile_image),0) FROM users WHERE user_id=?",user,user,user));
        return result;
    }
    public Map<String,Object> adminRows(String module,int page,int size,String q) {
        size=size(size);page=Math.max(0,page); String select,table,key;
        switch(module) {
            case "users" -> {select="user_id AS id,username,email,role,created_at";table="users";key="user_id";}
            case "comments" -> {select="comment_id AS id,user_id,video_id,comment_text AS text,created_at";table="comments";key="comment_id";}
            case "hashtags" -> {select="hashtag_id AS id,hashtag_name AS name,created_at";table="hashtags";key="hashtag_id";}
            case "follows" -> {select="follow_id AS id,follower_id,following_id,created_at";table="follows";key="follow_id";}
            default -> throw new ResponseStatusException(HttpStatus.NOT_FOUND);
        }
        String where="";List<Object> args=new ArrayList<>();
        if(q!=null&&!q.isBlank()) {String column=switch(module){case "users" -> "username";case "comments" -> "comment_text";case "hashtags" -> "hashtag_name";default -> "TO_CHAR(follower_id)";};where=" WHERE LOWER("+column+") LIKE ?";args.add("%"+q.toLowerCase(Locale.ROOT)+"%");}
        long count=db.count("SELECT COUNT(*) FROM "+table+where,args.toArray());args.add((long)page*size);args.add(size);
        return Map.of("items",db.rows("SELECT "+select+" FROM "+table+where+" ORDER BY "+key+" DESC OFFSET ? ROWS FETCH NEXT ? ROWS ONLY",args.toArray()),"total",count,"page",page,"size",size);
    }
    @Transactional public void adminDelete(String module,long record,long actor) {
        switch(module) {
            case "users" -> {
                if(record==actor) bad("You cannot delete your own administrator account");
                if(db.count("SELECT COUNT(*) FROM users WHERE user_id=? AND role='ADMIN'",record)>0) bad("Demote an administrator before deleting the account");
                exists("users","user_id",record);db.write("DELETE FROM users WHERE user_id=?",record);
            }
            case "hashtags" -> {exists("hashtags","hashtag_id",record);db.write("DELETE FROM hashtags WHERE hashtag_id=?",record);}
            case "follows" -> {exists("follows","follow_id",record);db.write("DELETE FROM follows WHERE follow_id=?",record);}
            case "comments" -> {exists("comments","comment_id",record);db.write("DELETE FROM comments WHERE comment_id=?",record);}
            default -> throw new ResponseStatusException(HttpStatus.NOT_FOUND);
        }
    }
    @Transactional public void role(long user,long actor,String role) {
        if(role==null||!List.of("USER","ADMIN").contains(role))bad("Invalid role");
        if(user==actor)bad("You cannot change your own administrator role");
        exists("users","user_id",user);db.write("UPDATE users SET role=?,token_version=token_version+1 WHERE user_id=?",role,user);
    }
    @Transactional public void renameHashtag(long tag,String name) {
        text(name,1,80,"Hashtag");
        name=name.strip().toLowerCase(Locale.ROOT).replaceFirst("^#","");
        if(!name.matches("[\\p{L}\\p{M}\\p{N}_]{1,80}"))bad("Hashtags use letters, numbers and underscores");
        exists("hashtags","hashtag_id",tag);db.write("UPDATE hashtags SET hashtag_name=? WHERE hashtag_id=?",name,tag);
    }
}
