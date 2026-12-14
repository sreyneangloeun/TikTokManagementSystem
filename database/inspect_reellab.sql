WHENEVER SQLERROR EXIT FAILURE
SET PAGESIZE 0 LINESIZE 32767 FEEDBACK OFF HEADING OFF TRIMSPOOL ON LONG 32767
SPOOL .local/schema-before.jsonl
SELECT JSON_OBJECT('kind' VALUE 'account', 'username' VALUE username, 'status' VALUE account_status) FROM dba_users WHERE username='REELLAB';
SELECT JSON_OBJECT('kind' VALUE 'table', 'table' VALUE table_name) FROM dba_tables WHERE owner='REELLAB' ORDER BY table_name;
SELECT JSON_OBJECT('kind' VALUE 'column', 'table' VALUE table_name, 'column' VALUE column_name, 'type' VALUE data_type, 'length' VALUE data_length, 'nullable' VALUE nullable, 'identity' VALUE identity_column) FROM dba_tab_columns WHERE owner='REELLAB' ORDER BY table_name,column_id;
SELECT JSON_OBJECT('kind' VALUE 'constraint', 'table' VALUE table_name, 'name' VALUE constraint_name, 'type' VALUE constraint_type, 'status' VALUE status, 'deleteRule' VALUE delete_rule, 'referenceOwner' VALUE r_owner, 'reference' VALUE r_constraint_name) FROM dba_constraints WHERE owner='REELLAB' ORDER BY table_name,constraint_name;
SELECT JSON_OBJECT('kind' VALUE 'constraintColumn', 'table' VALUE table_name, 'constraint' VALUE constraint_name, 'column' VALUE column_name, 'position' VALUE position) FROM dba_cons_columns WHERE owner='REELLAB' ORDER BY table_name,constraint_name,position;
SELECT JSON_OBJECT('kind' VALUE 'index', 'table' VALUE table_name, 'name' VALUE index_name, 'unique' VALUE uniqueness, 'status' VALUE status) FROM dba_indexes WHERE owner='REELLAB' ORDER BY table_name,index_name;
SELECT JSON_OBJECT('kind' VALUE 'trigger', 'table' VALUE table_name, 'name' VALUE trigger_name, 'status' VALUE status) FROM dba_triggers WHERE owner='REELLAB';
SELECT JSON_OBJECT('kind' VALUE 'invalid', 'name' VALUE object_name, 'type' VALUE object_type) FROM dba_objects WHERE owner='REELLAB' AND status='INVALID';
SELECT JSON_OBJECT('kind' VALUE 'login', 'username' VALUE username, 'passwordFormat' VALUE CASE WHEN REGEXP_LIKE(password, '^\$2[aby]\$[0-9]{2}\$[./A-Za-z0-9]{53}$') THEN 'BCRYPT' ELSE 'DISABLED_OR_INVALID' END) FROM reellab.users;
SELECT JSON_OBJECT('kind' VALUE 'baseline', 'users' VALUE (SELECT COUNT(*) FROM reellab.users), 'videos' VALUE (SELECT COUNT(*) FROM reellab.videos), 'videoBytes' VALUE (SELECT NVL(SUM(DBMS_LOB.GETLENGTH(video_data)),0) FROM reellab.videos)) FROM dual;
SPOOL OFF
EXIT SUCCESS
