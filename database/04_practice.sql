-- Run after sample in a fresh connection. Changes are rolled back.
WHENEVER SQLERROR EXIT FAILURE ROLLBACK
SAVEPOINT practice;
INSERT INTO hashtags(hashtag_name) VALUES('lob_practice');
UPDATE videos SET caption=TO_CLOB(RPAD('A',3000,'A')) || TO_CLOB(RPAD('B',3000,'B')),
 thumbnail_data=NULL, thumbnail_type=NULL WHERE title='Moving colors';
SELECT title, DBMS_LOB.GETLENGTH(caption) characters FROM videos;
UPDATE videos SET thumbnail_data=(SELECT profile_image FROM users WHERE username='dara'),
 thumbnail_type='image/jpeg' WHERE title='Moving colors';
SELECT DBMS_LOB.GETLENGTH(thumbnail_data) restored_bytes FROM videos WHERE title='Moving colors';
DELETE FROM videos WHERE title='Moving colors';
SELECT COUNT(*) remaining_comments FROM comments;
ROLLBACK TO practice;
SELECT COUNT(*) restored_videos FROM videos;
