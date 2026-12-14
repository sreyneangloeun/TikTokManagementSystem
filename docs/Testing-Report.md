# Actual testing report

Verified 2026-12-14 (Asia/Bangkok). Oracle XE XEPDB1 / REELLAB; backend 8082; frontend 5173; headless Microsoft Edge desktop and 390×844 responsive viewport.

Total: **78**. Passed: **78**. Failed: **0**. Blocked: **0**. Pass percentage: **100%**.

66 live integration/security/database/startup cases plus 12 executed backend unit cases. Build checks are reported separately and are not counted twice.

| Test ID | Feature | Expected | Actual | Status |
| --- | --- | --- | --- | --- |
| AUTH-001 | Register through React form | Required behavior verified | HTTP 201; browser signed in | PASS |
| AUTH-002 | Valid website logins | Required behavior verified | Both dedicated accounts log in with correct roles | PASS |
| AUTH-003 | Invalid login and missing-field validation | Required behavior verified | Verified against running application | PASS |
| AUTH-004 | JWT generation | Required behavior verified | Verified against running application | PASS |
| AUTH-005 | JWT validation and tamper rejection | Required behavior verified | Verified against running application | PASS |
| AUTH-006 | Logout revokes token | Required behavior verified | Verified against running application | PASS |
| AUTH-007 | Protected API and UI routes | Required behavior verified | Verified against running application | PASS |
| AUTH-008 | Admin authorization | Required behavior verified | Verified against running application | PASS |
| DB-001 | Oracle connectivity | Required behavior verified | Verified against running application | PASS |
| DB-002 | REELLAB schema and XEPDB1 | Required behavior verified | Verified against running application | PASS |
| DB-003 | Nine required tables | Required behavior verified | Verified against running application | PASS |
| DB-004 | Column and LOB mappings | Required behavior verified | Verified against running application | PASS |
| DB-005 | Enabled application foreign keys | Required behavior verified | Verified against running application | PASS |
| DB-006 | Identity columns | Required behavior verified | Verified against running application | PASS |
| DB-007 | Triggers and valid database objects | Required behavior verified | Verified against running application | PASS |
| USER-001 | View authenticated profile | Required behavior verified | Verified against running application | PASS |
| USER-002 | Update profile | Required behavior verified | Verified against running application | PASS |
| USER-003 | Profile image BLOB insert and checksum | Required behavior verified | Verified against running application | PASS |
| USER-004 | Biography CLOB update | Required behavior verified | Verified against running application | PASS |
| USER-005 | Khmer CLOB beyond VARCHAR2 limit | Required behavior verified | 7250 Unicode characters round-tripped | PASS |
| VIDEO-001 | React FormData video and cover upload | Required behavior verified | Video 11 saved through UI with thumbnail and 6300-character caption | PASS |
| VIDEO-002 | Retrieve video BLOB and compare SHA-256 | Required behavior verified | 13124 bytes; SHA-256 matches original | PASS |
| VIDEO-003 | Browser playback and HTTP seeking | Required behavior verified | Verified against running application | PASS |
| VIDEO-004 | Thumbnail BLOB retrieval | Required behavior verified | Verified against running application | PASS |
| VIDEO-005 | Edit caption through React form | Required behavior verified | Verified against running application | PASS |
| VIDEO-006 | Replace video BLOB and verify checksum | Required behavior verified | 13928 replacement bytes match SHA-256 | PASS |
| VIDEO-007 | Delete only a newly created test video | Required behavior verified | Verified against running application | PASS |
| VIDEO-008 | Video search and pagination | Required behavior verified | Verified against running application | PASS |
| SOCIAL-001 | Like video idempotently | Required behavior verified | Verified against running application | PASS |
| SOCIAL-002 | Unlike video | Required behavior verified | Verified against running application | PASS |
| SOCIAL-003 | Khmer comment CLOB insertion | Required behavior verified | Verified against running application | PASS |
| SOCIAL-004 | Reply belongs to same video | Required behavior verified | Verified against running application | PASS |
| SOCIAL-005 | Edit comment | Required behavior verified | Verified against running application | PASS |
| SOCIAL-007 | Follow user | Required behavior verified | Verified against running application | PASS |
| SOCIAL-008 | Unfollow user | Required behavior verified | Verified against running application | PASS |
| SOCIAL-009 | Bookmark and saved profile tab | Required behavior verified | Verified against running application | PASS |
| SOCIAL-010 | Remove bookmark | Required behavior verified | Verified against running application | PASS |
| SOCIAL-011 | Search hashtag | Required behavior verified | Verified against running application | PASS |
| SOCIAL-012 | Notification creation and mark read | Required behavior verified | Verified against running application | PASS |
| ADMIN-001 | Real dashboard statistics | Required behavior verified | Verified against running application | PASS |
| ADMIN-002 | User management and safe role changes | Required behavior verified | Verified against running application | PASS |
| ADMIN-003 | Video management UI | Required behavior verified | Verified against running application | PASS |
| ADMIN-004 | Comment management | Required behavior verified | Verified against running application | PASS |
| ADMIN-005 | Rename only the QA hashtag through UI | Required behavior verified | Verified against running application | PASS |
| SOCIAL-006 | Delete QA parent and cascade its reply | Required behavior verified | Verified against running application | PASS |
| JOURNEY-001 | Actual browser social controls and profile form | Required behavior verified | Verified against running application | PASS |
| AUTH-009 | Password change invalidates old token | Required behavior verified | Verified against running application | PASS |
| UI-001 | Desktop layout | Required behavior verified | Verified against running application | PASS |
| UI-002 | Mobile layout and navigation | Required behavior verified | Verified against running application | PASS |
| UI-003 | Navigation, profile and settings | Required behavior verified | Verified against running application | PASS |
| UI-004 | Loading and actual empty states | Required behavior verified | Verified against running application | PASS |
| JOURNEY-002 | Actual browser logout | Required behavior verified | Verified against running application | PASS |
| UI-005 | No uncaught browser exceptions | Required behavior verified | Verified against running application | PASS |
| UI-006 | No unexpected browser API failures | Required behavior verified | Verified against running application | PASS |
| START-001 | Backend readiness | Required behavior verified | UP as REELLAB in XEPDB1 | PASS |
| START-002 | Frontend and proxy | Required behavior verified | Frontend 5173 proxies to REELLAB backend 8082 | PASS |
| START-003 | Two backend restarts | Required behavior verified | Same saved key and original JWT work across two new backend processes | PASS |
| START-004 | One-command startup | Required behavior verified | start-all.ps1 validates/reuses services, checks proxy, and invokes browser | PASS |
| SEC-001 | Production fails without JWT key | Required behavior verified | Separate production process exits nonzero with explicit key validation | PASS |
| SEC-002 | Expired JWT rejected | Required behavior verified | HTTP 401 using a correctly signed but invalid token | PASS |
| SEC-003 | Wrong issuer rejected | Required behavior verified | HTTP 401 using a correctly signed but invalid token | PASS |
| SEC-004 | Role must agree with database | Required behavior verified | HTTP 401 using a correctly signed but invalid token | PASS |
| SEC-005 | Stale token version rejected | Required behavior verified | HTTP 401 using a correctly signed but invalid token | PASS |
| BLOB-001 | Direct Oracle LOB verification | Required behavior verified | Video 11 database bytes and SHA-256 match API/fixture; thumbnail and caption stored | PASS |
| DB-008 | Original records preserved | Required behavior verified | 4 original users, 2 original videos and 65525630 original video bytes preserved | PASS |
| DB-009 | Repeatable additive repair | Required behavior verified | Second repair succeeds; three added indexes valid; zero invalid objects | PASS |
| UNIT-001 | SecurityConfigTest.missingShortInvalidAndConflictingKeysFail | Required behavior verified | Executed by Maven Surefire | PASS |
| UNIT-002 | SecurityConfigTest.propertyEncodingIsExplicit | Required behavior verified | Executed by Maven Surefire | PASS |
| UNIT-003 | SecurityConfigTest.tokensValidateExpireAndAreRevoked | Required behavior verified | Executed by Maven Surefire | PASS |
| UNIT-004 | OracleTest.schemaCheck | Required behavior verified | Executed by Maven Surefire | PASS |
| UNIT-005 | OracleTest.incompleteSchema | Required behavior verified | Executed by Maven Surefire | PASS |
| UNIT-006 | SqlStoreTest.timestampBecomesJsonString(int)[1] | Required behavior verified | Executed by Maven Surefire | PASS |
| UNIT-007 | SqlStoreTest.timestampBecomesJsonString(int)[2] | Required behavior verified | Executed by Maven Surefire | PASS |
| UNIT-008 | SqlStoreTest.nullTimestampRemainsNull | Required behavior verified | Executed by Maven Surefire | PASS |
| UNIT-009 | SqlStoreTest.timestampWithZoneBecomesJsonString(int)[1] | Required behavior verified | Executed by Maven Surefire | PASS |
| UNIT-010 | SqlStoreTest.timestampWithZoneBecomesJsonString(int)[2] | Required behavior verified | Executed by Maven Surefire | PASS |
| UNIT-011 | SqlStoreTest.multipartLineEndingsAreConsistent | Required behavior verified | Executed by Maven Surefire | PASS |
| UNIT-012 | SqlStoreTest.captionClobStillBecomesText | Required behavior verified | Executed by Maven Surefire | PASS |

Build validation: `mvn clean test`, `mvn package`, `npm install` and `npm run build` succeeded. npm reported zero vulnerabilities at installation. The production frontend build separates the admin dashboard and has no oversized-chunk warning.

Screenshots: [desktop playback](screenshots/video-playback-desktop.png), [desktop home](screenshots/home-desktop.png), [mobile Explore](screenshots/explore-mobile.png), [admin dashboard](screenshots/admin-dashboard.png), [user management](screenshots/admin-users.png), [profile](screenshots/profile-desktop.png), [login](screenshots/login.png), [registration](screenshots/register.png).

The browser suite uses generated playable WebM and PNG fixtures, compares uploaded/retrieved SHA-256 hashes, exercises actual React forms/social controls, and retains clearly labelled QA videos. Original records are not deleted. Dedicated local accounts remain for the user. Passwords, tokens, fixtures and private state are excluded from the distribution.

Limits: tested on installed Microsoft Edge and this Windows/Oracle environment. Responsive tests use a browser viewport, not a physical phone. No production deployment or other browser engine is claimed.