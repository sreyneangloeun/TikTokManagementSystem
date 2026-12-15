-- Add Google Identity Services account linking to an existing ReelLab schema.
-- Run as REELLAB in XEPDB1. This migration is additive and preserves users.
SET SERVEROUTPUT ON
WHENEVER SQLERROR EXIT FAILURE ROLLBACK

BEGIN
  EXECUTE IMMEDIATE 'ALTER TABLE users ADD (google_subject VARCHAR2(255 CHAR))';
EXCEPTION
  WHEN OTHERS THEN
    IF SQLCODE != -1430 THEN RAISE; END IF;
END;
/

BEGIN
  EXECUTE IMMEDIATE 'CREATE UNIQUE INDEX ux_users_google_subject ON users(google_subject)';
EXCEPTION
  WHEN OTHERS THEN
    IF SQLCODE != -955 THEN RAISE; END IF;
END;
/

COMMIT;
PROMPT Google auth migration complete.
EXIT SUCCESS
