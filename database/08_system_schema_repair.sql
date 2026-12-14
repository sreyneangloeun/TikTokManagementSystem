-- Repair the SYSTEM application schema in XEPDB1.
-- Preserves existing tables, rows, identities and constraints.
-- Oracle DDL commits automatically; run only after reviewing this file.
SET ECHO ON
SET SERVEROUTPUT ON
WHENEVER SQLERROR EXIT FAILURE ROLLBACK

DECLARE
BEGIN
  IF SYS_CONTEXT('USERENV','CON_NAME') <> 'XEPDB1'
     OR SYS_CONTEXT('USERENV','CURRENT_SCHEMA') <> 'SYSTEM' THEN
    RAISE_APPLICATION_ERROR(-20001, 'Connect to XEPDB1 with CURRENT_SCHEMA=SYSTEM before running this repair.');
  END IF;
END;
/

DECLARE
  PROCEDURE add_column(p_name VARCHAR2, p_definition VARCHAR2) IS
    n NUMBER;
  BEGIN
    SELECT COUNT(*) INTO n FROM all_tab_columns
      WHERE owner='SYSTEM' AND table_name='USERS' AND column_name=p_name;
    IF n=0 THEN EXECUTE IMMEDIATE 'ALTER TABLE SYSTEM.users ADD ('||p_name||' '||p_definition||')'; END IF;
  END;
  PROCEDURE create_table(p_name VARCHAR2, p_sql VARCHAR2) IS
    n NUMBER;
  BEGIN
    SELECT COUNT(*) INTO n FROM all_tables WHERE owner='SYSTEM' AND table_name=p_name;
    IF n=0 THEN EXECUTE IMMEDIATE p_sql; END IF;
  END;
BEGIN
  add_column('ROLE', 'VARCHAR2(10 CHAR) DEFAULT ''USER'' NOT NULL');
  add_column('TOKEN_VERSION', 'NUMBER DEFAULT 0 NOT NULL');
  add_column('UPDATED_AT', 'TIMESTAMP WITH TIME ZONE DEFAULT SYSTIMESTAMP');

  create_table('VIDEO_LIKES', 'CREATE TABLE SYSTEM.video_likes (
    like_id NUMBER(19) GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id NUMBER(19) NOT NULL REFERENCES SYSTEM.users(user_id) ON DELETE CASCADE,
    video_id NUMBER(19) NOT NULL REFERENCES SYSTEM.videos(video_id) ON DELETE CASCADE,
    created_at TIMESTAMP DEFAULT SYSTIMESTAMP NOT NULL,
    UNIQUE(user_id,video_id))');
  create_table('COMMENTS', 'CREATE TABLE SYSTEM.comments (
    comment_id NUMBER(19) GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id NUMBER(19) NOT NULL REFERENCES SYSTEM.users(user_id) ON DELETE CASCADE,
    video_id NUMBER(19) NOT NULL REFERENCES SYSTEM.videos(video_id) ON DELETE CASCADE,
    parent_comment_id NUMBER(19), comment_text CLOB NOT NULL,
    created_at TIMESTAMP DEFAULT SYSTIMESTAMP NOT NULL,
    updated_at TIMESTAMP DEFAULT SYSTIMESTAMP NOT NULL,
    UNIQUE(comment_id,video_id),
    FOREIGN KEY(parent_comment_id,video_id) REFERENCES SYSTEM.comments(comment_id,video_id) ON DELETE CASCADE,
    CHECK(parent_comment_id IS NULL OR parent_comment_id <> comment_id))');
  create_table('FOLLOWS', 'CREATE TABLE SYSTEM.follows (
    follow_id NUMBER(19) GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    follower_id NUMBER(19) NOT NULL REFERENCES SYSTEM.users(user_id) ON DELETE CASCADE,
    following_id NUMBER(19) NOT NULL REFERENCES SYSTEM.users(user_id) ON DELETE CASCADE,
    created_at TIMESTAMP DEFAULT SYSTIMESTAMP NOT NULL,
    UNIQUE(follower_id,following_id), CHECK(follower_id <> following_id))');
  create_table('HASHTAGS', 'CREATE TABLE SYSTEM.hashtags (
    hashtag_id NUMBER(19) GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    hashtag_name VARCHAR2(80 CHAR) NOT NULL UNIQUE,
    created_at TIMESTAMP DEFAULT SYSTIMESTAMP NOT NULL)');
  create_table('VIDEO_HASHTAGS', 'CREATE TABLE SYSTEM.video_hashtags (
    video_id NUMBER(19) NOT NULL REFERENCES SYSTEM.videos(video_id) ON DELETE CASCADE,
    hashtag_id NUMBER(19) NOT NULL REFERENCES SYSTEM.hashtags(hashtag_id) ON DELETE CASCADE,
    PRIMARY KEY(video_id,hashtag_id))');
  create_table('BOOKMARKS', 'CREATE TABLE SYSTEM.bookmarks (
    user_id NUMBER(19) NOT NULL REFERENCES SYSTEM.users(user_id) ON DELETE CASCADE,
    video_id NUMBER(19) NOT NULL REFERENCES SYSTEM.videos(video_id) ON DELETE CASCADE,
    created_at TIMESTAMP DEFAULT SYSTIMESTAMP NOT NULL,
    PRIMARY KEY(user_id,video_id))');
  create_table('NOTIFICATIONS', 'CREATE TABLE SYSTEM.notifications (
    notification_id NUMBER(19) GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id NUMBER(19) NOT NULL REFERENCES SYSTEM.users(user_id) ON DELETE CASCADE,
    actor_id NUMBER(19) REFERENCES SYSTEM.users(user_id) ON DELETE CASCADE,
    message VARCHAR2(500 CHAR) NOT NULL,
    video_id NUMBER(19) REFERENCES SYSTEM.videos(video_id) ON DELETE CASCADE,
    is_read NUMBER(1) DEFAULT 0 NOT NULL,
    created_at TIMESTAMP DEFAULT SYSTIMESTAMP NOT NULL)');
END;
/

-- The existing Hibernate-created tables have no timestamp/view defaults.
ALTER TABLE SYSTEM.users MODIFY (created_at DEFAULT SYSTIMESTAMP);
ALTER TABLE SYSTEM.videos MODIFY (
  created_at DEFAULT SYSTIMESTAMP,
  updated_at DEFAULT SYSTIMESTAMP,
  view_count DEFAULT 0);

CREATE OR REPLACE TRIGGER SYSTEM.touch_users
BEFORE UPDATE ON SYSTEM.users FOR EACH ROW
BEGIN :NEW.updated_at := SYSTIMESTAMP; END;
/
CREATE OR REPLACE TRIGGER SYSTEM.touch_videos
BEFORE UPDATE ON SYSTEM.videos FOR EACH ROW
BEGIN :NEW.updated_at := SYSTIMESTAMP; END;
/
CREATE OR REPLACE TRIGGER SYSTEM.touch_comments
BEFORE UPDATE ON SYSTEM.comments FOR EACH ROW
BEGIN :NEW.updated_at := SYSTIMESTAMP; END;
/

SELECT table_name FROM all_tables WHERE owner='SYSTEM'
  AND table_name IN ('USERS','VIDEOS','COMMENTS','VIDEO_LIKES','FOLLOWS','HASHTAGS','VIDEO_HASHTAGS','BOOKMARKS','NOTIFICATIONS')
  ORDER BY table_name;
SELECT column_name FROM all_tab_columns WHERE owner='SYSTEM' AND table_name='USERS'
  AND column_name IN ('ROLE','TOKEN_VERSION','UPDATED_AT') ORDER BY column_name;
EXIT SUCCESS
