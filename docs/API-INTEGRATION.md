# API integration

[Back to Chatify](../README.md) · [Pinned backend source](https://github.com/MahmoudSamir97/chatify-api/tree/66605e8588e868a0e485f01a2e9c176830a1593a)

## Origins and session

Axios uses `VITE_API_URL` with credentials. Socket.IO uses `VITE_SOCKET_URL` with credentials. The API accepts explicit origins from `CLIENT_URL` and uses `BASE_URL` to construct browser links. In local testing both hosts are localhost. The HTTP-only `token` cookie uses SameSite Lax locally and SameSite None with Secure in production. Cross-site deployment remains subject to browser cookie policies.

The server validates membership on message reads and writes and when joining a typing room. A missing or expired session produces a protected 401. Login and validation failures stay on their forms. An invalid, expired or previously used password reset link offers a fresh request. The API consumes the latest link once within ten minutes, rejects previous sessions and disconnects the account’s open sockets. The client returns to sign-in after a server disconnect. See [recovery browser tests](../e2e/auth.spec.ts), [validation in light mode](auth-login.png) and [reset in dark mode](auth-reset.png). Errors can carry `message` or an `errors` array of field failures. The HTTP layer validates responses with Zod and propagates query cancellation. Only transient reads retry, at most once.

## Flow map

All routes below are relative to `/api`. The browser tests live in [chat.spec.ts](../e2e/chat.spec.ts). The server’s [auth, chat and socket suites](https://github.com/MahmoudSamir97/chatify-api/tree/66605e8588e868a0e485f01a2e9c176830a1593a/tests) exercise server rules separately.

| Original entry point               | Method, path and fields                                                                                                        | Expected result and local evidence                                                                                                                |
| ---------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| Signup and EmailVerify             | POST `/auth/signup` with fullname, username, email, password and confirmPassword. GET `/auth/:id/verify/:token`                | Confirmation and verified account. Browser test reads a captured email link                                                                       |
| ForgetPassword and ResetPassword   | POST `/auth/forget-password` with email. POST `/auth/reset-password/:id/:token` with newPassword and confirmNewPassword        | Generic response, then login with the new password                                                                                                |
| Login, AuthContext and Menu        | POST `/auth/login` with email and password. GET `/user/profile`. POST `/auth/logout`                                           | User envelope, HTTP-only cookie and cookie removal. Reload, failed login, expiry and cross-tab logout tested                                      |
| Setting                            | PATCH `/user/profile` with fullname, username, bio or phoneNumber. POST multipart profileImage or DELETE `/user/profile-image` | updatedUser for fields and user for photos. Browser edit, upload and removal tested                                                               |
| SearchUser                         | GET `/user/find?search=…`, POST `/chat` with userId                                                                            | Up to 20 matches and newChatWithPopulated for new or existing chats. Browser search and opening a conversation tested                             |
| Conversations and MessageContainer | GET `/chat`, GET `/message/:chatId`                                                                                            | populatedChats ordered by update and messages ordered chronologically. Rapid switches, reload and older history tested                            |
| MessageInput and Messages          | POST `/message` with chatId and content                                                                                        | Trimmed text of 1–5,000 characters. HTTP 201 newMessage. Two-way delivery and rejection tested                                                    |
| GroupChatModal                     | POST multipart `/chat/create-group` with groupName, comma-separated users and optional groupImage                              | Raw chat with creator as admin. At least two other users required. Creation and group delivery tested                                             |
| EditGroupModal                     | PATCH `/chat/rename-group` with chatName or `/chat/update-image` with chatImage. Both include chatId                           | Members receive updatedChat. Rename and image upload tested                                                                                       |
| Group membership                   | PATCH `/chat/add-user` or `/chat/remove-user` with chatId and userId. POST `/chat/delete-group` with chatId                    | Admin adds, removes and deletes. Other members can leave. Admin cannot leave. Browser roles and server restrictions tested                        |
| Notifications and SocketContext    | Personal room, online IDs, typing and saved-message events                                                                     | Live unread badge, notifications list and optional sound. Duplicate and background events tested. Audible playback depends on browser permissions |

## Realtime contract

| Direction     | Event                   | Payload                                          |
| ------------- | ----------------------- | ------------------------------------------------ |
| Client to API | `join chat`             | Chat ID checked against membership               |
| Both          | `typing`, `stop typing` | Chat ID. No sender ID is available               |
| API to client | `getOnlineUsers`        | User ID array across active tabs                 |
| API to client | `message received`      | Persisted message with populated sender and chat |

Socket authentication uses the cookie during the handshake. The server joins the personal room automatically. The old userId query, setup event and client-side newMessage relay are obsolete. The API excludes the sender’s entire user ID from delivery, so a second sender tab refreshes through HTTP. The API has no room-leave event. The client ignores typing outside the current chat and clears stale typing indicators locally.

## Transactional mail

Set the following values on the API host. The browser only needs the public API and socket URLs.

| Server variable                            | Purpose                                                                                                                                                                                                                             |
| ------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `BASE_URL`                                 | Public frontend origin used in verification and recovery links                                                                                                                                                                      |
| `GOOGLE_MAIL_URL`, `GOOGLE_MAIL_KEY`       | Optional HTTPS delivery from a dedicated project account via [Google Apps Script](https://github.com/MahmoudSamir97/chatify-api/tree/66605e8588e868a0e485f01a2e9c176830a1593a/integrations/google-mail). Leave both empty for SMTP. |
| `EMAIL_HOST`, `EMAIL_PORT`, `EMAIL_SECURE` | SMTP relay configuration when using an explicit host                                                                                                                                                                                |
| `EMAIL_USER`, `EMAIL_PASSWORD`             | SMTP login and SMTP key issued by the relay                                                                                                                                                                                         |
| `EMAIL_FROM`                               | Verified sender address. If omitted, the server uses the SMTP login.                                                                                                                                                                |

A successful signup means the API created an account. It sends the email asynchronously. If the message is missing, check the API send error and provider delivery log before requesting another signup. The current API has no resend endpoint. Resetting a password replaces existing tokens and does not verify an account.

## Verification boundary

The disposable server is pinned to `66605e8588e868a0e485f01a2e9c176830a1593a`. The harness starts MongoDB Memory Server with its own URI and discards the database at shutdown. It clears the Google relay settings and replaces Nodemailer delivery and Cloudinary upload and deletion in the test process. The browser still exercises request parsing, password hashing, verification links, authorization, image processing and socket delivery. Test-only mail capture is implemented by the local harness and is never called from application code.
