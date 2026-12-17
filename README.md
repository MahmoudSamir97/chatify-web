# Chatify Web

Chatify is a responsive messaging client for private conversations and groups. Find someone by username or email, see when they’re online, and exchange messages without refreshing the page.

![React 19](https://img.shields.io/badge/React-19-08798a)
![Strict TypeScript](https://img.shields.io/badge/TypeScript-strict-3178c6)
![Node 26](https://img.shields.io/badge/Node.js-26-417e38)
[![Backend](https://img.shields.io/badge/API-chatify--api-09695e)](https://github.com/MahmoudSamir97/chatify-api)

[Open the live demo](https://chatify-production-27f9daa2.up.railway.app/) · [API health](https://chatify-production-27f9daa2.up.railway.app/api/health)

![Chatify desktop showing a conversation with June Park and an inbox with group and private chats](docs/desktop.jpg)

[Mobile view](docs/mobile.jpg) · [Tablet view](docs/tablet.jpg) · [Architecture](docs/ARCHITECTURE.md) · [API contracts](docs/API-INTEGRATION.md)

The screenshots use local test accounts. On the live demo, create an account and follow the verification link in your inbox. The first page may take a few seconds to load after inactivity. Use sample messages and avoid sharing sensitive information.

## What works

- Create an account, verify an email address, recover a password and edit profile details or a photo.
- Search by username or email, start a private chat and filter the inbox by unread or group conversations.
- Exchange messages, use emoji and see presence and typing indicators. Background messages update session-local unread counts. Notification sounds can be muted.
- Create a group with at least two other people. Members can rename it and change its image. Administrators can add or remove people and delete the group. Other members can leave.
- Reconnect after network loss and restore history. A failed send leaves the draft available. Read earlier messages without being scrolled to the end.
- Navigate a single conversation on a phone or keep the inbox visible on a larger screen. The theme follows the system color preference.

## Run locally

Use Node.js 26 with npm. The verified runtime is in [.nvmrc](.nvmrc). From a checkout of this frontend, run the following commands.

```sh
nvm use
npm ci
cp .env.example .env.local
npm run dev -- --port 5173 --strictPort
```

Open [localhost:5173](http://localhost:5173). The client needs a separate running [chatify-api server](https://github.com/MahmoudSamir97/chatify-api/blob/a6a3cefea903930fb728738d96ff217019d9e589/README.md#-getting-started). Use a local development database. Set the server’s `CLIENT_URL` and `BASE_URL` to `http://localhost:5173`. The API requires `DATABASE_URL` and `JWT_SECRET` on the server. Configure its email service to register real accounts and Cloudinary to upload photos. For a test run with no external accounts, use the browser suite below.

| Client variable   | Local example               | Purpose                           |
| ----------------- | --------------------------- | --------------------------------- |
| `VITE_API_URL`    | `http://localhost:5000/api` | Axios base including the API path |
| `VITE_SOCKET_URL` | `http://localhost:5000`     | Socket.IO origin without a path   |

Use the same hostname for both services locally. Use HTTPS for remote origins. Both variables are visible to browsers. Keep credentials and signing keys on the server. Restart Vite after changing them.

## Engineering choices

The original ITI project paired a JavaScript Create React App client with an Express server. The annotated tag `v1.0.0-legacy` and branch `legacy/iti-version` preserve that application. The frontend now builds from the Git root. The migration kept the original routes, chat interactions, app icon and notification sound.

Vite bundles React and strict TypeScript. React Router owns navigation. Forms use React Hook Form and Zod to match the server’s rules. Axios sends credentialed requests. TanStack Query owns server records, while Zustand keeps the selected ID, unread counters and sound preference. React owns drafts and dialogs. Tailwind utilities, CSS theme variables and local Radix-based controls provide a single UI system.

```mermaid
flowchart TD
  App[App and router] --> Pages[Auth and chat pages]
  Pages --> Widgets[Sidebar and conversation panel]
  Widgets --> Features[Send, edit profile and manage groups]
  Features --> Entities[Session, user, conversation and message]
  Entities --> HTTP[Shared Axios transport]
  HTTP --> API[chatify-api]
  Pages --> Socket[Authenticated Socket.IO client]
  Socket <--> API
  API --> DB[(MongoDB)]
```

The app restores the session with `GET /api/user/profile`. The API sets an HTTP-only cookie on login. The browser sends it for both transports. A protected 401 or an unauthorized socket ends the workspace. Successful logout closes the socket, discards user-scoped caches and signals other tabs.

```mermaid
sequenceDiagram
  participant A as Sender
  participant API as chatify-api
  participant DB as MongoDB
  participant B as Recipient
  A->>API: POST /api/message with chatId and content
  API->>API: Check cookie and membership
  API->>DB: Persist message and update latestMessage
  DB-->>API: Saved message
  API-->>B: message received
  API-->>A: 201 newMessage
  Note over A,B: Merge by message ID within the correct chat
  B->>API: GET /api/message/:chatId after reconnect
  API-->>B: Chronological history
```

## Development and verification

| Command                                   | Result                                                     |
| ----------------------------------------- | ---------------------------------------------------------- |
| `npm run dev`                             | Start the development server                               |
| `npm run build` / `npm run preview`       | Typecheck and build into `dist/`, or serve the built files |
| `npm run typecheck`                       | Check application and test types                           |
| `npm run lint` / `npm run architecture`   | Check ESLint rules or focus on slice boundaries and cycles |
| `npm run format` / `npm run format:check` | Write or verify Prettier formatting                        |
| `npm test` / `npm run coverage`           | Run Vitest or collect V8 coverage                          |
| `npm run e2e`                             | Run Playwright against a disposable local API              |

### Reproduce browser tests

Run these commands from the frontend checkout after `npm ci`. Use a temporary directory outside the repository. The harness verifies the API commit and requires an unmodified checkout.

```sh
export CHATIFY_TEST_API="$(mktemp -d)/chatify-api"
git clone --no-checkout https://github.com/MahmoudSamir97/chatify-api.git "$CHATIFY_TEST_API"
git -C "$CHATIFY_TEST_API" checkout --detach a6a3cefea903930fb728738d96ff217019d9e589
npm ci --prefix "$CHATIFY_TEST_API"
npx playwright install --with-deps chromium
npm run e2e
```

The harness uses ports 4173 and 4174. MongoDB Memory Server downloads a local binary on first use. The suite creates its own database and identities. It exercises real cookies, Express, MongoDB and Socket.IO. Nodemailer and Cloudinary use test replacements at the external boundary. The rejected-send test changes one outgoing chat ID to exercise a real API rejection. Set `PLAYWRIGHT_CHANNEL=chrome` to exercise an installed Chrome browser. Set `CAPTURE_UI=1` to regenerate the screenshots.

Local validation covered **23 Vitest tests and 8 Playwright journeys**. The Vitest run measured 56.20% statements, 48.74% branches, 47.20% functions and 55.40% lines. These numbers exclude browser coverage. The [GitHub Actions workflow](.github/workflows/verify.yml) runs clean installation, type, lint, architecture, formatting, coverage, build and browser checks. A local run does not establish a remote CI result.

## Limitations and next steps

- Unread counts reset with the workspace. The API has no durable read markers, recipient acknowledgments or membership events. The list refreshes on focus, reconnect and periodically, and can be refreshed manually.
- History is fetched in full. The interface initially shows the most recent 60 messages and reveals earlier entries on demand. A server cursor would reduce transfer size for large conversations.
- The Railway demo serves the web client, API and Socket.IO from one HTTPS origin. MongoDB runs on the private network. The demo can pause when it reaches its free usage limit. A separate static host would need an `index.html` fallback for browser routes and a browser-compatible cookie configuration.
- Further work includes testing additional browser engines, reducing the initial JavaScript chunk and coordinating persistent unread state with the API.
