-- Run as REELLAB in XEPDB1 after ReelLab-Full-Fixed.sql. Additive and repeatable.
WHENEVER SQLERROR EXIT FAILURE ROLLBACK
DECLARE
  PROCEDURE ddl(s VARCHAR2) IS BEGIN EXECUTE IMMEDIATE s;
  EXCEPTION WHEN OTHERS THEN IF SQLCODE NOT IN (-1430,-955,-2275) THEN RAISE; END IF; END;
BEGIN
  ddl('ALTER TABLE users ADD (role VARCHAR2(10 CHAR) DEFAULT ''USER'' NOT NULL)');
  ddl('ALTER TABLE users ADD (token_version NUMBER DEFAULT 0 NOT NULL)');
  ddl('CREATE TABLE bookmarks (user_id NUMBER(19) REFERENCES users(user_id) ON DELETE CASCADE, video_id NUMBER(19) REFERENCES videos(video_id) ON DELETE CASCADE, created_at TIMESTAMP DEFAULT SYSTIMESTAMP NOT NULL, PRIMARY KEY(user_id,video_id))');
  ddl('CREATE TABLE notifications (notification_id NUMBER GENERATED ALWAYS AS IDENTITY PRIMARY KEY, user_id NUMBER(19) NOT NULL REFERENCES users(user_id) ON DELETE CASCADE, actor_id NUMBER(19) REFERENCES users(user_id) ON DELETE CASCADE, message VARCHAR2(500 CHAR) NOT NULL, video_id NUMBER(19) REFERENCES videos(video_id) ON DELETE CASCADE, is_read NUMBER(1) DEFAULT 0 NOT NULL, created_at TIMESTAMP DEFAULT SYSTIMESTAMP NOT NULL)');
  ddl('CREATE INDEX ix_notify_user ON notifications(user_id,created_at DESC)');
  ddl('ALTER TABLE comments ADD CONSTRAINT fk_comment_parent FOREIGN KEY(parent_comment_id) REFERENCES comments(comment_id) ON DELETE CASCADE');
END;
/
COMMIT;
-- Administrator access is never assigned by registration.
-- After registering, a DBA may promote a chosen user explicitly:
-- UPDATE reellab.users SET role = ''ADMIN'', token_version=token_version+1 WHERE username = ''your-admin-username'';
-- COMMIT;
