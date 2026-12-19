-- ReelLab Stories. Run once as REELLAB after the existing schema migrations.
-- Stories are available for exactly 24 hours from creation.

WHENEVER SQLERROR EXIT FAILURE ROLLBACK

BEGIN
  EXECUTE IMMEDIATE '
    CREATE TABLE stories (
      story_id NUMBER(19) GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
      user_id NUMBER(19) NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
      story_data BLOB NOT NULL,
      content_type VARCHAR2(50 CHAR) NOT NULL,
      file_size NUMBER(12) NOT NULL CHECK (file_size BETWEEN 1 AND 52428800),
      caption VARCHAR2(280 CHAR),
      view_count NUMBER(19) DEFAULT 0 NOT NULL CHECK (view_count >= 0),
      created_at TIMESTAMP DEFAULT SYSTIMESTAMP NOT NULL,
      expires_at TIMESTAMP NOT NULL
    )';
EXCEPTION
  WHEN OTHERS THEN
    IF SQLCODE != -955 THEN RAISE; END IF;
END;
/

BEGIN
  EXECUTE IMMEDIATE 'ALTER TABLE stories ADD CONSTRAINT ck_stories_type CHECK (content_type IN (''image/jpeg'',''image/png'',''image/webp'',''video/mp4'',''video/webm''))';
EXCEPTION
  WHEN OTHERS THEN
    IF SQLCODE != -2261 AND SQLCODE != -2264 AND SQLCODE != -2275 THEN RAISE; END IF;
END;
/

BEGIN
  EXECUTE IMMEDIATE 'CREATE INDEX ix_stories_active ON stories(user_id, expires_at, created_at)';
EXCEPTION
  WHEN OTHERS THEN
    IF SQLCODE != -955 THEN RAISE; END IF;
END;
/

COMMIT;
