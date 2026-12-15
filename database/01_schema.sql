WHENEVER SQLERROR EXIT FAILURE ROLLBACK
CREATE TABLE users (
 user_id NUMBER(19) GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 username VARCHAR2(50 CHAR) NOT NULL UNIQUE,
 email VARCHAR2(254 CHAR) NOT NULL UNIQUE,
 password VARCHAR2(255 CHAR) NOT NULL,
 google_subject VARCHAR2(255 CHAR) UNIQUE,
 bio CLOB,
 profile_image BLOB,
 profile_type VARCHAR2(30 CHAR),
 created_at TIMESTAMP DEFAULT SYSTIMESTAMP NOT NULL,
 updated_at TIMESTAMP DEFAULT SYSTIMESTAMP NOT NULL,
 CHECK (username = LOWER(TRIM(username)) AND TRIM(username) IS NOT NULL),
 CHECK (email = LOWER(TRIM(email)) AND INSTR(email,'@') > 1),
 CHECK (profile_type IN ('image/png','image/jpeg','image/webp'))
);

CREATE TABLE videos (
 video_id NUMBER(19) GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 user_id NUMBER(19) NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
 title VARCHAR2(200 CHAR) NOT NULL CHECK (TRIM(title) IS NOT NULL),
 caption CLOB,
 video_data BLOB NOT NULL,
 thumbnail_data BLOB,
 thumbnail_type VARCHAR2(30 CHAR) CHECK (thumbnail_type IN ('image/png','image/jpeg','image/webp')),
 content_type VARCHAR2(50 CHAR) NOT NULL CHECK (content_type IN ('video/mp4','video/webm')),
 file_size NUMBER(12) NOT NULL CHECK (file_size BETWEEN 1 AND 52428800),
 duration NUMBER(9,3) CHECK (duration > 0),
 visibility VARCHAR2(20 CHAR) DEFAULT 'PUBLIC' NOT NULL CHECK (visibility IN ('PUBLIC','PRIVATE')),
 status VARCHAR2(20 CHAR) DEFAULT 'PUBLISHED' NOT NULL CHECK (status IN ('DRAFT','PUBLISHED')),
 view_count NUMBER(19) DEFAULT 0 NOT NULL CHECK (view_count >= 0),
 created_at TIMESTAMP DEFAULT SYSTIMESTAMP NOT NULL,
 updated_at TIMESTAMP DEFAULT SYSTIMESTAMP NOT NULL
);

CREATE TABLE video_likes (
 like_id NUMBER(19) GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 user_id NUMBER(19) NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
 video_id NUMBER(19) NOT NULL REFERENCES videos(video_id) ON DELETE CASCADE,
 created_at TIMESTAMP DEFAULT SYSTIMESTAMP NOT NULL,
 UNIQUE(user_id,video_id)
);

CREATE TABLE comments (
 comment_id NUMBER(19) GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 user_id NUMBER(19) NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
 video_id NUMBER(19) NOT NULL REFERENCES videos(video_id) ON DELETE CASCADE,
 parent_comment_id NUMBER(19),
 comment_text CLOB NOT NULL,
 created_at TIMESTAMP DEFAULT SYSTIMESTAMP NOT NULL,
 updated_at TIMESTAMP DEFAULT SYSTIMESTAMP NOT NULL,
 UNIQUE(comment_id,video_id),
 FOREIGN KEY(parent_comment_id,video_id) REFERENCES comments(comment_id,video_id) ON DELETE CASCADE,
 CHECK (parent_comment_id IS NULL OR parent_comment_id <> comment_id)
);

CREATE TABLE follows (
 follow_id NUMBER(19) GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 follower_id NUMBER(19) NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
 following_id NUMBER(19) NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
 created_at TIMESTAMP DEFAULT SYSTIMESTAMP NOT NULL,
 UNIQUE(follower_id,following_id),
 CHECK (follower_id <> following_id)
);

CREATE TABLE hashtags (
 hashtag_id NUMBER(19) GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 hashtag_name VARCHAR2(80 CHAR) NOT NULL UNIQUE,
 created_at TIMESTAMP DEFAULT SYSTIMESTAMP NOT NULL,
 CHECK (hashtag_name = LOWER(TRIM(hashtag_name)) AND TRIM(hashtag_name) IS NOT NULL
 AND INSTR(hashtag_name,'#') = 0)
);

CREATE TABLE video_hashtags (
 video_id NUMBER(19) NOT NULL REFERENCES videos(video_id) ON DELETE CASCADE,
 hashtag_id NUMBER(19) NOT NULL REFERENCES hashtags(hashtag_id) ON DELETE CASCADE,
 PRIMARY KEY(video_id,hashtag_id)
);

CREATE INDEX ix_video_owner ON videos(user_id,created_at DESC);
CREATE INDEX ix_feed ON videos(created_at DESC,video_id DESC);
CREATE INDEX ix_liked ON video_likes(video_id);
CREATE INDEX ix_author ON comments(user_id);
CREATE INDEX ix_thread ON comments(parent_comment_id,video_id);
CREATE INDEX ix_discussion ON comments(video_id,created_at);
CREATE INDEX ix_following ON follows(following_id);
CREATE INDEX ix_tag ON video_hashtags(hashtag_id,video_id);

CREATE OR REPLACE TRIGGER touch_users
BEFORE UPDATE ON users FOR EACH ROW
BEGIN
 :NEW.updated_at := SYSTIMESTAMP;
END;
/
CREATE OR REPLACE TRIGGER touch_videos
BEFORE UPDATE ON videos FOR EACH ROW
BEGIN
 :NEW.updated_at := SYSTIMESTAMP;
END;
/
CREATE OR REPLACE TRIGGER touch_comments
BEFORE UPDATE ON comments FOR EACH ROW
BEGIN
 :NEW.updated_at := SYSTIMESTAMP;
END;
/
