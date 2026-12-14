# ReelLab repair and verification results

Verified on 2026-12-14 in Asia/Bangkok. The application is running at http://localhost:5173 with its API on http://127.0.0.1:8082 and **REELLAB / XEPDB1** as the database identity.

## Verified outcome

**78 tests passed, 0 failed, 0 blocked; 100% pass rate in the executed suite.** This comprises 54 browser/API cases, five startup/production-key cases, four live JWT-negative cases, three direct database checks and 12 backend unit cases. [The complete table](Testing-Report.md) records each case. Both requested website accounts log in with the intended roles. The full browser journey includes login, upload, playback/seeking, likes, bookmarks, comments/replies/edit/delete, follow/unfollow, profile/avatar edits, admin management and logout.

`mvn clean test`, `mvn package`, `npm install` and `npm run build` succeeded. npm reported zero vulnerabilities at installation. Admin dashboard code loads separately; the final frontend build has no oversized-chunk warning. Actual desktop/mobile screenshots are in screenshots/. Three rendered pie sectors were checked on the live dashboard after allowing chart animation to finish.

## Root causes and repairs

- JWT configuration read JWT_SECRET directly while application.properties declared app.jwt.secret; terminal-only environment values disappeared after restarting. The old startup script also used a placeholder. SecurityConfig now uses the application properties, explicitly decodes Base64 keys and checks decoded length. Setup creates one 32-byte random key, encrypts it with Windows DPAPI and reuses it. Missing/invalid production keys fail startup. A token issued before restarting remained valid across two independently restarted backend processes.
- Datasource defaults and documentation disagreed about SYSTEM, REELLAB, DB_USER, DB_USERNAME, service XE/XEPDB1 and ports. Canonical local scripts now load REELLAB / XEPDB1 and clear conflicting legacy datasource overrides. The real pool settings are bound; a pool validation failure aborts startup rather than letting Hibernate proceed into further login attempts. No guessed passwords or password resets were used.
- Earlier metadata checks occurred in the wrong schema/container. The current audit verified all nine REELLAB tables and existing ROLE/TOKEN_VERSION columns directly. Health now checks nine tables, required columns/LOB types, SELECT 1, actual user, current schema and container.
- Oracle-specific timestamp objects reached Jackson, causing a successful upload to return a generic 500. SqlStore reads timestamp types through JDBC and emits ISO strings. Regression tests cover standard/Oracle timestamps, time zones, nulls and CLOBs. Lists contain metadata only.
- Concurrent video/comment insertion used SELECT MAX(id). Inserts now return the generated identity for the specific statement.
- Multipart forms normalize line endings to CRLF. Stored CLOB input is now normalized to LF, while preserving Khmer and English characters. Long texts beyond VARCHAR2 limits round-trip correctly.
- Missing registration fields could dereference a null password; BCrypt limits were checked as characters rather than UTF-8 bytes. Validation now returns 400, validates the byte limit, and handles null file MIME types. Incorrect HTTP method/media requests receive their appropriate errors. Normal media client disconnects are handled without trying to write JSON onto a closed video stream.
- The admin UI called a nonexistent hashtag-edit endpoint, and its dialog result shadowed the reloadable resource. The endpoint and refresh are fixed. Table action menus now position within the viewport and escape the scrolling table's clipping region.
- Direct Axios URLs conflicted with Vite and localhost/127.0.0.1 CORS origins. The frontend now uses relative /api; allowed local origins are explicit. API response shapes are validated so error/wrong-shape responses are shown instead of silently treated as empty arrays. Public login/registration requests do not attach stale bearer tokens.
- The original stylesheet lacked responsive breakpoints and the HTML lacked viewport/charset metadata. Mobile navigation, forms, grids, tables, profile layouts and dashboard sizing were added without replacing the ReelLab design. Modal focus, readable Unicode punctuation, input focus, reduced motion and error states were improved.

## Database changes and preservation

Only three missing REELLAB indexes were added: IX_BOOKMARKS_VIDEO, IX_COMMENTS_AUTHOR and IX_COMMENTS_PARENT. Authentication columns already existed and were not altered. The guarded additive repair succeeded repeatedly. **SYSTEM and ELIBRARY were not changed in this audit.** No tables were dropped/truncated, no Oracle passwords were changed, and no original user/video records were deleted.

The four original users, two original videos and 65,525,630 original video bytes remain present. All original login records inspected had BCrypt-format hashes; their credentials and roles were preserved. Only the requested dedicated test accounts and clearly labelled QA records were created. Obsolete records from failed/repeated QA runs were removed using strict ownership/name guards; the final QA video remains for inspection. These cleanup operations never selected original records.

[Direct database verification](Schema-Verification.md) records the retained QA video's DBMS_LOB lengths and SHA-256. Original upload, replacement, thumbnail and avatar bytes matched retrieved data. The API supports HTTP Range seeking; the browser played the generated WebM successfully. Caption, biography and comment CLOB tests included Khmer Unicode and texts beyond 4,000 characters.

## Files changed

Backend: config/SecurityConfig.java, DatabaseConfig.java and new LocalTestAccounts.java; controller/AuthController.java, AdminController.java and GlobalExceptionHandler.java; service/SqlStore.java, SessionService.java, SocialService.java and OracleService.java; application.properties; OracleTest.java and new timestamp/JWT regression tests.

Frontend: Axios client and environment example/local configuration; App.jsx; main.jsx; index.html; new accessibility/responsive CSS and ActionMenu.jsx; modal/common UI, layout, authentication/upload/profile/settings/home/admin/video/comment components; package lock/dependency verification; actual Playwright/API suites in frontend/tests/.

Startup/tooling: setup.ps1, start-backend.ps1, start-frontend.ps1, start-all.ps1, stop-all.ps1, check-health.ps1, compatibility start.ps1, test-e2e.ps1, test-startup.ps1, show-test-credentials.ps1, package-project.ps1, scripts/ helpers, .gitignore and VS Code tasks. Production sources contain no generated credentials.

Database/documentation/artifacts: database/07_reellab_repair.sql and metadata inspection script; updated README, frontend README, environment example and superseded-report pointer; API.md, 47-request Postman collection, Testing-Report.md, Schema-Verification.md, screenshots, executable bin/reellab.jar, frontend/dist and artifacts/ReelLab-Java-repaired.zip.

## Use the repaired project

From this directory, run `./start-all.ps1`. Setup has already saved this Windows user's encrypted credentials. On a fresh checkout/computer, run setup.ps1 and enter the existing REELLAB password once. Use check-health.ps1 to verify both API and proxy. Use stop-all.ps1 to stop only verified ReelLab processes. Startup detects verified outdated healthy backends and reloads current code; it refuses to kill unrelated applications or repeatedly retry an unhealthy credential configuration.

Log in at http://localhost:5173/login as reellab_admin_test or reellab_user_test. Run show-test-credentials.ps1 **locally** to view the generated passwords; do not redirect them to a log. The saved test credentials are encrypted, ignored by Git and excluded from the ZIP. Local test provisioning never overwrites existing accounts and is disabled outside the local profile.

To verify BLOB/CLOB data, use the SQL and checksum commands in README.md and Schema-Verification.md. Import ReelLab.postman_collection.json for all API requests. To reproduce testing, run test-e2e.ps1 and test-startup.ps1 after starting the app.

## Remaining scope limits

There are no failed or blocked cases in the executed suite. Testing covered this Windows/Oracle installation and installed Microsoft Edge, including a responsive mobile viewport; it does not claim physical-phone, Safari/Firefox, production deployment or production load testing. DPAPI configuration is intentionally specific to this Windows user/computer. A new installation must run setup and use its own Oracle credentials. The distribution contains no database export of personal records or media; it connects to the user's existing REELLAB schema.
