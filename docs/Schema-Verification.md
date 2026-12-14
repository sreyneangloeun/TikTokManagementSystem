# REELLAB schema and LOB verification

Runtime identity queries returned USER=REELLAB, CURRENT_SCHEMA=REELLAB, CON_NAME=XEPDB1 and SELECT 1=1. All nine required tables, required columns and LOB types were checked against the actual Oracle metadata and services.

Original baseline preserved: 4 users; 2 videos; 65525630 video bytes. Existing logins were classified as BCrypt without exposing hashes or changing passwords.

| Table | Columns inspected | Identity |
| --- | --- | --- |
| BOOKMARKS | 3 | Composite key / no identity |
| COMMENTS | 7 | COMMENT_ID |
| FOLLOWS | 4 | FOLLOW_ID |
| HASHTAGS | 3 | HASHTAG_ID |
| NOTIFICATIONS | 7 | NOTIFICATION_ID |
| USERS | 11 | USER_ID |
| VIDEOS | 13 | VIDEO_ID |
| VIDEO_HASHTAGS | 2 | Composite key / no identity |
| VIDEO_LIKES | 4 | LIKE_ID |

15 enabled foreign keys reference REELLAB. Existing touch triggers for USERS, VIDEOS and COMMENTS are enabled. No invalid objects were found. Identity columns and unique relationship constraints were inspected; API tests verified comment-reply cascade deletion and duplicate-like prevention.

Database changes: only missing REELLAB indexes IX_BOOKMARKS_VIDEO, IX_COMMENTS_AUTHOR and IX_COMMENTS_PARENT were added. ROLE, TOKEN_VERSION and UPDATED_AT already existed; no columns were altered. The guarded repair succeeded twice. SYSTEM and ELIBRARY were not modified during this audit.

Retained QA video: 11. File size 13928; DBMS_LOB video bytes 13928; thumbnail bytes 2197; final caption length 25.

Database and retrieved replacement SHA-256: `f4eb481b924a2c8be12982a1da5aa6ee53573ddc224ee91d3b0526f58d9e81af`. Original fixture SHA-256: `7eb3af90845d422d86f7b0b352a707fcb79f21232bc8ab540614f578d09e0bf1`. Both original upload and replacement matched their own fixtures.

Long English and Khmer biographies/captions/comments round-tripped through CLOBs. Profile image and thumbnail checksums matched their PNG fixtures. Captions and images were changed only on dedicated QA accounts/records.