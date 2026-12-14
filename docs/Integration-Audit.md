# Database, API and UI audit

## Upload response repair

A subsequent upload saved video 1 completely (32,762,815 bytes), but GET `/api/videos` returned 500. SYSTEM's timestamp columns use TIMESTAMP WITH TIME ZONE; SqlStore passed Oracle TIMESTAMPTZ objects to JSON serialization. SqlStore now reads these using JDBC OffsetDateTime and returns ISO strings, and explicitly handles normal and local-time-zone timestamps. Regression tests reproduced the raw Oracle timestamp leak before the change. All eight backend tests now pass, including six mapper tests for timezone conversion, null values and CLOB text. The running backend still needs a restart to load the fix; live verification is pending. The saved upload was preserved.

## Subsequent database repair

After the initial audit, `database/08_system_schema_repair.sql` was applied with approval to SYSTEM in XEPDB1. SYSTEM now has all nine tables and the missing USERS columns. Existing USERS and VIDEOS were empty before the repair; their tables, identities and constraints were preserved. Timestamp/view-count defaults and update triggers were added. Live GET requests to `/api/health`, `/api/videos`, `/api/users` and `/api/hashtags` now return HTTP 200. Health reports UP, schema SYSTEM, and no missing tables or columns. Videos/users/hashtags currently return empty results. The findings below describe the state before that repair; the separate CORS and application-code issues have not been changed by this migration.

Initially checked on 2026-12-13 (Asia/Bangkok) against Oracle XE XEPDB1, the API on port 8082, and Vite on port 5173. The initial audit made no application or database changes; the approved subsequent repair is recorded above.

## Confirmed blockers

### 1. SYSTEM is missing the application schema

The running API identifies its schema as SYSTEM. Direct Oracle dictionary queries confirm that SYSTEM and REELLAB are both OPEN in XEPDB1.

| Required table | SYSTEM | REELLAB |
| --- | --- | --- |
| USERS | Present | Present |
| VIDEOS | Present | Present |
| COMMENTS | Missing | Present |
| VIDEO_LIKES | Missing | Present |
| FOLLOWS | Missing | Present |
| HASHTAGS | Missing | Present |
| VIDEO_HASHTAGS | Missing | Present |
| BOOKMARKS | Missing | Present |
| NOTIFICATIONS | Missing | Present |

SYSTEM.USERS is also missing ROLE, TOKEN_VERSION and UPDATED_AT. Authentication queries require ROLE and TOKEN_VERSION. The social/feed queries require the missing tables even when there are no videos.

The earlier query showing no REELLAB account was run after `sqlplus / as sysdba`, which initially connects to CDB$ROOT on this installation. The application connects to XEPDB1, where REELLAB exists. Account and schema checks must use the application's container.

Keeping SYSTEM, as requested, requires completing the schema in SYSTEM within XEPDB1. Unlocking the account alone does not install tables. `05_social_features.sql` alone is insufficient because it assumes the seven base tables already exist. Review the existing `ReelLab-Full-Fixed.sql` base installer followed by `07_schema_alignment.sql`; their comments currently name REELLAB, but their unqualified SQL targets the connected schema. Review existing SYSTEM rows, ID generation, constraints and timestamp handling before applying migrations. No migration was executed in this audit.

### 2. Live API calls fail

| Request | Actual result |
| --- | --- |
| GET /api/health | 503, connected=true, schema=SYSTEM, MISSING_TABLES |
| GET /api/videos | 503, DATABASE_ERROR |
| GET /api/users | 503, DATABASE_ERROR |
| GET /api/hashtags | 503, DATABASE_ERROR |
| GET through Vite /api/health | Same 503 response; proxy reaches API |

The health endpoint reports seven required tables and checks BOOKMARKS and NOTIFICATIONS separately. Thus its reported 2/7 understates the full contract: only 2/9 application tables exist under SYSTEM. Its migration hint also omits the missing base installation.

### 3. Frontend origin mismatch

`frontend/.env` sends requests directly to `http://localhost:8082/api`. SecurityConfig permits only the configured frontend origin, currently `http://localhost:5173`.

Live preflight results for POST /api/auth/login:

- Origin http://localhost:5173: 200 with Access-Control-Allow-Origin.
- Origin http://127.0.0.1:5173: 403, Invalid CORS request.

Vite binds to 127.0.0.1, so this second address is a plausible way to open the UI. Use a consistent origin, or use the existing Vite `/api` proxy with a relative frontend API base URL. A production deployment will need its own routing configuration.

## Additional API/UI defects

1. **Admin hashtag editing has no API handler.** AdminPage.jsx calls PUT /api/admin/hashtags/{id}, but AdminController has no matching PUT route. A matching backend operation must validate the name and update HASHTAGS, or the UI action must be removed.
2. **Admin edit refresh calls the wrong object.** In AdminPage.jsx, `const result = await Swal.fire(...)` shadows the resource named result. After a successful comment/hashtag edit, `result.reload()` refers to the dialog result and throws. Rename the dialog result and reload the resource.
3. **Missing registration fields produce a 500.** POST /api/auth/register with only `{"confirm":"x"}` returned the same generic error message the user reported. AuthController dereferences a null password before SessionService validation. This test fails before any INSERT. Missing fields should return 400. This reproduces one route to that generic message; it does not prove the user's original request had this payload.
4. **Schema timestamps require compatibility review.** SYSTEM.USERS.CREATED_AT and SYSTEM.VIDEOS timestamps use TIMESTAMP WITH TIME ZONE. SqlStore explicitly normalizes only java.sql.Timestamp. Confirm actual JDBC values and JSON serialization after schema repair; this is a source-review concern, not a reproduced failure in this audit.
5. **Setup documentation is stale.** README.md documents DB_USER and port 8081; the current Spring configuration reads DB_USERNAME and listens on 8082. The old database/verification-report.md describes an earlier configuration and is not evidence of the current live state. `backend/.env.example` is an example, not an environment loader.

## Verification performed

- Oracle: read-only dictionary checks via local SYSDBA, explicitly switching to XEPDB1; no DDL or DML performed.
- Backend: `mvn test` passed, 2 tests. These mock JdbcTemplate and check only the seven base table names; they do not validate live Oracle, authentication, CRUD or UI integration.
- Frontend: `npm run build` passed, with a bundle-size warning.
- Browser: headless Edge opened `/`, `/explore` and `/login` at localhost:5173 without uncaught page errors. Explore displayed the backend database failure. Successful page rendering does not establish working data operations.
- Read-only public API requests and CORS preflights were checked live. One invalid registration payload was sent and rejected before database insertion.
- Successful login, registration, upload, comments, follow/bookmark operations and administrator actions remain unverified because the active SYSTEM schema is incomplete and no application account credentials were provided.

## Repair order

1. Complete and verify SYSTEM's schema in XEPDB1, preserving existing data and checking ID/default/constraint compatibility.
2. Require `/api/health` to report UP and verify users, videos and hashtags return successful JSON responses.
3. Align the UI API URL/origin; fix the missing admin hashtag route, edit refresh and null registration validation.
4. Run authenticated API and browser checks for registration/login, uploads, comments, likes, follows, bookmarks and administration using a disposable test account.
