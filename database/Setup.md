## Windows setup

1. Install Oracle Database 21c XE on Windows, set the administrator password and install Oracle SQL Developer with its bundled JDK. Start the database and listener. Use PowerShell to extract the project and check connectivity.

```powershell
Expand-Archive "$HOME\Downloads\ReelLab-Java.zip" -DestinationPath "$HOME\Documents"
Set-Location "$HOME\Documents\ReelLab-Java"
Test-NetConnection localhost -Port 1521
explorer.exe .
```

2. In SQL Developer choose New Connection, Basic, localhost, port 1521, **Service name XEPDB1**, username SYSTEM and the administrator password. Test and connect. Run database/00_owner.sql with F5 in that connection, supplying a fresh password when prompted. Skip this if you already have an empty dedicated schema with the required privileges. Never run the project tables under SYSTEM.
3. Make a second connection using REELLAB and the new password with the same service. Open database/ReelLab.sql, select that connection and press F5 once. This combines 01_schema, 02_sample and 03_verify. Do not run both versions. Oracle commits DDL automatically. On partial failure inspect existing tables before retrying.
4. Expect seven application tables, no trigger errors, two users, one video (7833 bytes), thumbnail and avatar (4180 bytes each), one like, one follow, one tag link and two comments. Run 03_verify.sql anytime. In the VIDEOS data grid open VIDEO_DATA with the BLOB editor and save to demo.mp4 to play the two-second test pattern.
5. Run 04_practice.sql in a fresh REELLAB worksheet with autocommit disabled. Expect 6000 characters, 4180 restored bytes, zero comments after deletion and one restored video after rollback. Only use this exercise in the sample schema.

6. For an existing deployed schema, run `database/10_video_publication.sql` as REELLAB after connecting to the same `XEPDB1` service. This adds the `VIDEOS.VISIBILITY` and `VIDEOS.STATUS` columns. Restart the backend after the migration. New uploads can then be saved as `DRAFT`, or published as `PUBLIC` or `PRIVATE`; private and draft media are protected by the API.
7. To enable 24-hour Stories, run `database/11_stories.sql` as REELLAB. Users can upload an image or MP4/WebM story from their profile. Active Stories are shown for 24 hours and then become unavailable automatically.
8. To enable editable Story overlays, run `database/12_story_overlays.sql` as REELLAB. This adds the movable text, position, color and size fields used by the Story editor.

ORA-12514 usually means the service name is wrong or the PDB is closed. For ORA-01017 check the account, service and password case. ORA-01950 means the schema needs tablespace quota. ORA-00955 indicates a name is already used. Inspect the schema before running any more DDL.

