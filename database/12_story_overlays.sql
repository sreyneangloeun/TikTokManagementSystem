-- Story captions and movable text overlays.

WHENEVER SQLERROR EXIT FAILURE ROLLBACK

BEGIN
  EXECUTE IMMEDIATE 'ALTER TABLE stories ADD (overlay_text VARCHAR2(500 CHAR), overlay_x NUMBER(5,2) DEFAULT 50 NOT NULL, overlay_y NUMBER(5,2) DEFAULT 50 NOT NULL, overlay_color VARCHAR2(20 CHAR) DEFAULT ''#FFFFFF'' NOT NULL, overlay_size NUMBER(5,2) DEFAULT 24 NOT NULL)';
EXCEPTION
  WHEN OTHERS THEN
    IF SQLCODE != -1430 THEN RAISE; END IF;
END;
/

UPDATE stories SET overlay_x=50,overlay_y=50,overlay_color='#FFFFFF',overlay_size=24
WHERE overlay_x IS NULL OR overlay_y IS NULL OR overlay_color IS NULL OR overlay_size IS NULL;

COMMIT;
