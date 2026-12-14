-- Additive, repeatable repair for REELLAB in XEPDB1 only.
-- Does not touch SYSTEM or ELIBRARY. No tables/rows/LOBs are dropped or replaced.
WHENEVER SQLERROR EXIT FAILURE ROLLBACK
SET SERVEROUTPUT ON
DECLARE
  n NUMBER;
  PROCEDURE add_column(p_column VARCHAR2,p_definition VARCHAR2) IS
    found NUMBER;
  BEGIN
    SELECT COUNT(*) INTO found FROM all_tab_columns
      WHERE owner='REELLAB' AND table_name='USERS' AND column_name=p_column;
    IF found=0 THEN EXECUTE IMMEDIATE 'ALTER TABLE REELLAB.users ADD ('||p_column||' '||p_definition||')'; END IF;
  END;
  PROCEDURE add_index(p_name VARCHAR2,p_table VARCHAR2,p_column VARCHAR2) IS
    found NUMBER;
  BEGIN
    SELECT COUNT(*) INTO found FROM all_ind_columns
      WHERE index_owner='REELLAB' AND table_name=p_table AND column_name=p_column AND column_position=1;
    IF found=0 THEN EXECUTE IMMEDIATE 'CREATE INDEX REELLAB.'||p_name||' ON REELLAB.'||p_table||'('||p_column||')'; END IF;
  END;
BEGIN
  IF SYS_CONTEXT('USERENV','CON_NAME')<>'XEPDB1' OR SYS_CONTEXT('USERENV','CURRENT_SCHEMA')<>'REELLAB' THEN
    RAISE_APPLICATION_ERROR(-20001,'Repair requires CURRENT_SCHEMA=REELLAB in XEPDB1');
  END IF;
  SELECT COUNT(*) INTO n FROM all_tables WHERE owner='REELLAB' AND table_name IN
    ('USERS','VIDEOS','COMMENTS','VIDEO_LIKES','FOLLOWS','HASHTAGS','VIDEO_HASHTAGS','BOOKMARKS','NOTIFICATIONS');
  IF n<>9 THEN RAISE_APPLICATION_ERROR(-20002,'Base tables are missing; inspect the schema before applying a repair.'); END IF;
  add_column('ROLE','VARCHAR2(10 CHAR) DEFAULT ''USER'' NOT NULL');
  add_column('TOKEN_VERSION','NUMBER DEFAULT 0 NOT NULL');
  add_column('UPDATED_AT','TIMESTAMP DEFAULT SYSTIMESTAMP NOT NULL');
  add_index('IX_BOOKMARKS_VIDEO','BOOKMARKS','VIDEO_ID');
  add_index('IX_COMMENTS_AUTHOR','COMMENTS','USER_ID');
  add_index('IX_COMMENTS_PARENT','COMMENTS','PARENT_COMMENT_ID');
  DBMS_OUTPUT.PUT_LINE('REELLAB additive repair complete. Existing data preserved.');
END;
/
EXIT SUCCESS
