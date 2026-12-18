# ReelLab API

Base URL: `http://127.0.0.1:8082/api`. React uses relative `/api` through Vite on port 5173. JSON property names are camelCase; identifiers/counts are JSON numbers. Dates are ISO strings. Binary media is never included in list JSON.

## Authentication and configuration

Send `Authorization: Bearer <token>` to protected endpoints. Login and registration are public. Tokens use HS256, issuer `reellab`, and a default 2,592,000-second (30-day) expiry. The frontend persists the token across normal browser restarts and automatically clears it when it expires or the server rejects it. Logout/password changes increment the account token version and invalidate existing sessions immediately. Role changes also invalidate tokens. New accounts always receive USER; administrative promotion requires an administrator.

Production must supply `DB_PASSWORD` and either `JWT_SECRET_BASE64` (Base64 decoding to at least 32 bytes) or legacy `JWT_SECRET` (raw UTF-8, at least 32 bytes). Configure only one JWT property. Spring properties are `app.jwt.secret-base64` and `app.jwt.secret`; a missing/short key stops startup. Local scripts decrypt Windows DPAPI credentials created by setup.ps1; no public provisioning endpoint exists. Local-only test provisioning is disabled outside the local profile.

| Method | Path | Access | Request / response |
| --- | --- | --- | --- |
| POST | /auth/register | Public | JSON username, email, password, optional confirm; 201 `{token,expiresIn,user}` |
| POST | /auth/login | Public | JSON identity (username/email), password; `{token,expiresIn,user}` |
| POST | /auth/google | Public | JSON `credential` containing the Google Identity Services ID token; `{token,expiresIn,user}` |
| GET | /auth/me | Signed in | Private profile including email and role |
| POST | /auth/logout | Signed in | Revokes all current account sessions |
| PUT | /auth/password | Signed in | JSON currentPassword, newPassword; revokes sessions |

Usernames: 3–50 ASCII letters/digits/underscores, stored lowercase. Email: max 254 characters. New passwords: 8–72 characters and at most 72 UTF-8 bytes (BCrypt limit). Eight failed logins from an address trigger a temporary rate limit. Invalid requests return 400, bad credentials 401, duplicate records 409.

Google sign-in is optional. Set the same Google Web client ID in `VITE_GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_ID`, add the production and local frontend URLs to Google Cloud's Authorized JavaScript origins, and run `database/09_google_auth.sql` in the application schema. The server verifies the ID-token signature, issuer, audience, expiry, and verified email before linking by Google's immutable `sub` claim or creating a user.

## Profiles and social data

| Method | Path | Access | Request / response |
| --- | --- | --- | --- |
| GET | /users | Public | Optional `q`; array of up to 12 creators with id, username, bio, profileType, followers, following |
| GET | /users/{id} | Public | Profile counts; private fields only when requesting your own profile |
| PUT | /users/me | Signed in | Multipart username, email, bio, optional avatar, removeAvatar; updated private profile |
| GET | /users/{id}/avatar | Public | Image bytes or 404 |
| PUT / DELETE | /users/{id}/follow | Signed in | Follow/unfollow; updated target profile |
| GET | /hashtags | Public | Optional `q`; array `{id,name,videoCount}` |
| GET | /notifications | Signed in | Up to 50 `{id,message,videoId,isRead,createdAt,username}` entries |
| PUT | /notifications/read | Signed in | Mark account notifications read |

Biography is a CLOB, max 20,000 characters. Profile/thumbnail images must be JPEG, PNG or WebP, up to 2 MB, with matching content signatures.

## Videos and comments

| Method | Path | Access | Request / response |
| --- | --- | --- | --- |
| GET | /videos | Public | Filters below; `{items,total,page,size}` |
| GET | /videos/{id} | Public | One video metadata object |
| POST | /videos | Signed in | Multipart title, caption, hashtags, optional duration, required video, optional thumbnail; 201 metadata |
| PUT | /videos/{id} | Owner/admin | Same multipart fields; video optional, removeThumbnail boolean |
| DELETE | /videos/{id} | Owner/admin | 204; cascades application relationships |
| GET | /videos/{id}/content | Public | Video bytes, native HTTP Range support (206 / Content-Range; 416 for invalid range) |
| GET | /videos/{id}/thumbnail | Public | Thumbnail bytes or 404 |
| POST | /videos/{id}/view | Signed in | Increment view count |
| PUT / DELETE | /videos/{id}/like | Signed in | Idempotent like/unlike; `{liked,likeCount}` |
| PUT / DELETE | /videos/{id}/bookmark | Signed in | Idempotent save/unsave |
| GET | /videos/{id}/comments | Public | Flat array; parentCommentId links replies |
| POST | /videos/{id}/comments | Signed in | JSON text, optional parentId from the same video; 201 `{id}` |
| PUT | /comments/{id} | Owner/admin | JSON text |
| DELETE | /comments/{id} | Owner/admin | Deletes comment and its replies |

Video list filters: `q`, `creator` (user ID), `hashtag`, `following=true`, `saved=true`, `page` (zero based), `size` (1–100, default 12), `sort` (`latest`, `oldest`, `views`, `likes`). Following/saved are evaluated for the authenticated viewer. Items include id, userId, username, title, caption, duration, fileSize, contentType, optional thumbnailType/profileType, viewCount, createdAt, likeCount, commentCount, liked, bookmarked, following and hashtags (string array). Optional null fields may be omitted.

MP4/WebM video maximum: 50 MB; total multipart maximum: 55 MB. Binary signatures are checked. Title: 1–200 characters. Caption: CLOB, max 100,000 characters. Comments: CLOB, 1–20,000 characters. Khmer Unicode is supported. Hashtags: at most 10, each 1–80 Unicode letters/marks/numbers/underscores. Duration, when provided, must be finite, positive and no more than 86,400 seconds.

## Administration and health

| Method | Path | Access | Request / response |
| --- | --- | --- | --- |
| GET | /admin/stats | ADMIN | Actual table counts, Oracle BLOB byte totals, upload/registration series, popular/mostViewed metadata, storage breakdown and health |
| GET | /admin/{module} | ADMIN | module users/comments/hashtags/follows; `q,page,size`; `{items,total,page,size}` |
| DELETE | /admin/{module}/{id} | ADMIN | Delete selected record. Own account and existing admin accounts are protected |
| PUT | /admin/users/{id}/role | ADMIN | JSON role USER/ADMIN; cannot change your own role |
| PUT | /admin/hashtags/{id} | ADMIN | JSON name; preserves existing hashtag/video links |
| GET | /health | Public | 200 UP or 503; schema, currentSchema, container, connectionTest, requiredTables=9, existingTables, missingTables, missingColumns |

Admin video management uses the ordinary `/videos` list and owner/admin mutation endpoints; there is no separate `/admin/videos` API. Administrator authentication failures return 401; signed-in non-admin users receive 403.

## Errors

Errors contain `{message}`. Database failures use HTTP 503 with `{status:"DATABASE_ERROR",message}` and detailed ORA exceptions only in protected backend logs. Unexpected failures return 500 with a generic message. Method/media errors return 405/415, file-size violations 413, missing records 404, validation errors 400. Do not treat error objects as empty data arrays. Local logs are under `.local/` and are excluded from Git and the distribution ZIP.

Import `ReelLab.postman_collection.json`. Set loginUsername/loginPassword from your local credentials, log in, and use captured token/userId. Log in as the test administrator to capture adminToken before admin requests. Choose local files in multipart upload requests; no passwords or media are embedded in the collection.
