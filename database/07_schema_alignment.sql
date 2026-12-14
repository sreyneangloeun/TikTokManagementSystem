-- ReelLab schema alignment for the existing REELLAB schema.
-- Non-destructive and repeatable: never drops, truncates, or recreates tables.
-- Run as REELLAB in the XEPDB1 service.
WHENEVER SQLERROR EXIT FAILURE ROLLBACK

DECLARE
  PROCEDURE ddl(p_sql VARCHAR2) IS
  BEGIN
    EXECUTE IMMEDIATE p_sql;
  EXCEPTION
    -- ORA-01430: column already exists; ORA-00955: object already exists;
    -- ORA-02275/02261/02264: equivalent constraint already exists.
    WHEN OTHERS THEN
      IF SQLCODE NOT IN (-1430, -955, -2275, -2261, -2264) THEN RAISE; END IF;
  END;
  PROCEDURE column_if_missing(p_table VARCHAR2, p_column VARCHAR2, p_definition VARCHAR2) IS
    n NUMBER;
  BEGIN
    SELECT COUNT(*) INTO n FROM user_tab_columns
      WHERE table_name = UPPER(p_table) AND column_name = UPPER(p_column);
    IF n = 0 THEN ddl('ALTER TABLE '||p_table||' ADD ('||p_column||' '||p_definition||')'); END IF;
  END;
BEGIN
  -- Authentication fields consumed by SessionService and SecurityConfig.
  column_if_missing('USERS','ROLE','VARCHAR2(10 CHAR) DEFAULT ''USER'' NOT NULL');
  column_if_missing('USERS','TOKEN_VERSION','NUMBER DEFAULT 0 NOT NULL');
  column_if_missing('USERS','UPDATED_AT','TIMESTAMP DEFAULT SYSTIMESTAMP NOT NULL');

  -- Social objects consumed by SocialService, notifications, profile bookmarks,
  -- and the existing React pages.
  ddl('CREATE TABLE bookmarks (user_id NUMBER(19) NOT NULL REFERENCES users(user_id) ON DELETE CASCADE, video_id NUMBER(19) NOT NULL REFERENCES videos(video_id) ON DELETE CASCADE, created_at TIMESTAMP DEFAULT SYSTIMESTAMP NOT NULL, CONSTRAINT pk_bookmarks PRIMARY KEY(user_id,video_id))');
  ddl('CREATE TABLE notifications (notification_id NUMBER(19) GENERATED ALWAYS AS IDENTITY PRIMARY KEY, user_id NUMBER(19) NOT NULL REFERENCES users(user_id) ON DELETE CASCADE, actor_id NUMBER(19) REFERENCES users(user_id) ON DELETE CASCADE, message VARCHAR2(500 CHAR) NOT NULL, video_id NUMBER(19) REFERENCES videos(video_id) ON DELETE CASCADE, is_read NUMBER(1) DEFAULT 0 NOT NULL, created_at TIMESTAMP DEFAULT SYSTIMESTAMP NOT NULL)');
  ddl('CREATE INDEX ix_bookmarks_video ON bookmarks(video_id)');
  ddl('CREATE INDEX ix_notify_user ON notifications(user_id,created_at DESC)');

  -- Required relationship constraints for installations created from the older
  -- compatibility installer. Existing equivalent constraints are ignored.
  ddl('ALTER TABLE video_likes ADD CONSTRAINT fk_likes_user FOREIGN KEY(user_id) REFERENCES users(user_id) ON DELETE CASCADE');
  ddl('ALTER TABLE video_likes ADD CONSTRAINT fk_likes_video FOREIGN KEY(video_id) REFERENCES videos(video_id) ON DELETE CASCADE');
  ddl('ALTER TABLE comments ADD CONSTRAINT fk_comments_user FOREIGN KEY(user_id) REFERENCES users(user_id) ON DELETE CASCADE');
  ddl('ALTER TABLE comments ADD CONSTRAINT fk_comments_video FOREIGN KEY(video_id) REFERENCES videos(video_id) ON DELETE CASCADE');
  ddl('ALTER TABLE follows ADD CONSTRAINT fk_follows_follower FOREIGN KEY(follower_id) REFERENCES users(user_id) ON DELETE CASCADE');
  ddl('ALTER TABLE follows ADD CONSTRAINT fk_follows_following FOREIGN KEY(following_id) REFERENCES users(user_id) ON DELETE CASCADE');
  ddl('ALTER TABLE video_hashtags ADD CONSTRAINT fk_vh_video FOREIGN KEY(video_id) REFERENCES videos(video_id) ON DELETE CASCADE');
  ddl('ALTER TABLE video_hashtags ADD CONSTRAINT fk_vh_tag FOREIGN KEY(hashtag_id) REFERENCES hashtags(hashtag_id) ON DELETE CASCADE');
  ddl('ALTER TABLE comments ADD CONSTRAINT fk_comment_parent FOREIGN KEY(parent_comment_id) REFERENCES comments(comment_id) ON DELETE CASCADE');
END;
/

-- Backfill only missing authentication defaults; existing values are preserved.
UPDATE users SET role = 'USER' WHERE role IS NULL;
UPDATE users SET token_version = 0 WHERE token_version IS NULL;
UPDATE users SET updated_at = NVL(updated_at, created_at) WHERE updated_at IS NULL;
COMMIT;

-- Read-only contract verification.
SELECT USER AS connected_user, SYS_CONTEXT('USERENV','CURRENT_SCHEMA') AS schema_name FROM dual;
SELECT table_name FROM user_tables
 WHERE table_name IN ('USERS','VIDEOS','COMMENTS','VIDEO_LIKES','FOLLOWS','HASHTAGS','VIDEO_HASHTAGS','BOOKMARKS','NOTIFICATIONS')
 ORDER BY table_name;
SELECT table_name, column_name, data_type FROM user_tab_columns
 WHERE table_name = 'USERS' AND column_name IN ('USER_ID','USERNAME','EMAIL','PASSWORD','ROLE','TOKEN_VERSION','CREATED_AT','UPDATED_AT')
 ORDER BY column_id;
