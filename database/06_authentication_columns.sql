-- Additive, repeatable migration. Run as the application schema owner.
DECLARE
  PROCEDURE ddl(s VARCHAR2) IS BEGIN EXECUTE IMMEDIATE s;
  EXCEPTION WHEN OTHERS THEN IF SQLCODE NOT IN (-1430, -955) THEN RAISE; END IF; END;
BEGIN
  ddl('ALTER TABLE users ADD (role VARCHAR2(10 CHAR) DEFAULT ''USER'' NOT NULL)');
  ddl('ALTER TABLE users ADD (token_version NUMBER DEFAULT 0 NOT NULL)');
  ddl('ALTER TABLE users ADD (updated_at TIMESTAMP DEFAULT SYSTIMESTAMP NOT NULL)');
END;
/
UPDATE users SET role = 'USER' WHERE role IS NULL;
UPDATE users SET token_version = 0 WHERE token_version IS NULL;
UPDATE users SET updated_at = NVL(updated_at, created_at) WHERE updated_at IS NULL;
COMMIT;
