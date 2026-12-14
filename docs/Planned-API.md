# Planned REST contract

Base URL http://localhost:8080/api. IDs in braces are path variables. Use the signed-in user for social actions. Restrict edits to the owner or administrator.

| Resource | Requests |
|---|---|
| Authentication | POST /auth/register, POST /auth/login |
| Accounts | POST /users, GET /users, GET PUT DELETE /users/{id} |
| Avatar | PUT GET DELETE /users/{id}/image |
| Feed | GET /videos?q=colors&hashtag=oracle&page=0&size=10, GET /videos?following=true |
| Video | POST /videos, GET PATCH DELETE /videos/{id} |
| Media | GET PUT /videos/{id}/content, GET PUT DELETE /videos/{id}/thumbnail |
| Views | POST /videos/{id}/views |
| Likes | GET POST DELETE /videos/{id}/likes, GET /videos/{id}/likes/count |
| Discussion | GET POST /videos/{id}/comments, PATCH DELETE /comments/{id} |
| Network | POST DELETE /users/{id}/follow, GET /users/{id}/followers, GET /users/{id}/following |
| Tags | GET POST /hashtags, PUT DELETE /hashtags/{id}, PUT DELETE /videos/{id}/hashtags/{tagId} |

Return 200 for reads and edits, 201 for creates, 204 for deletes. JSON uses a data field or an error object with code and message. Binary reads return raw bytes. Expect 400 for invalid input, 401 for missing authentication, 403 for denied access, 404 for missing records, 409 for duplicates and 413 for oversized uploads.

## Future Postman walkthrough

1. POST /videos with Body → form-data. Add title as text, caption as text, video as an MP4 file and thumbnail as JPEG. Save the returned ID as v.
2. GET /videos/{{v}}/content with Send and Download. Compare the size against Oracle. PUT the same URL with a new video file under video. Repeat GET.
3. PATCH /videos/{{v}} with JSON {"caption":"My second clip"}. POST /videos/{{v}}/comments with {"commentText":"Nice!"}. Repeat with parentCommentId set to the returned numeric comment ID for a reply.
4. POST /videos/{{v}}/likes twice. Expect a conflict on the duplicate. GET /videos/{{v}}/likes/count. DELETE /videos/{{v}} and verify GET returns 404.
