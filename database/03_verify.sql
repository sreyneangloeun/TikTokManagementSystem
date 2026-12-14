SELECT table_name FROM user_tables ORDER BY table_name;
SELECT name,line,text FROM user_errors ORDER BY name,line;
SELECT u.username,DBMS_LOB.GETLENGTH(u.profile_image) avatar_bytes,
 v.title,v.file_size,DBMS_LOB.GETLENGTH(v.video_data) actual_bytes,
 DBMS_LOB.GETLENGTH(v.thumbnail_data) thumb_bytes,
 DBMS_LOB.SUBSTR(v.caption,200,1) caption_preview,h.hashtag_name
FROM users u JOIN videos v ON v.user_id=u.user_id
JOIN video_hashtags vh ON vh.video_id=v.video_id
JOIN hashtags h ON h.hashtag_id=vh.hashtag_id;
SELECT comment_id,parent_comment_id,DBMS_LOB.SUBSTR(comment_text,100,1) message FROM comments ORDER BY comment_id;
SELECT COUNT(*) likes FROM video_likes;
SELECT COUNT(*) follows_count FROM follows;
