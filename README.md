# Chatify Web

[**Try Chatify**](https://chatify-production-27f9daa2.up.railway.app/) · [**Download the 24-second demo**](https://github.com/MahmoudSamir97/chatify-web/raw/refs/heads/main/docs/chatify-demo.mp4) · [Backend](https://github.com/MahmoudSamir97/chatify-api) · [API health](https://chatify-production-27f9daa2.up.railway.app/api/health)

Chatify is a real-time messenger built with React and TypeScript. Start a private conversation, invite teammates to a group and pick up where you left off after a connection drop.

[![Verify web client](https://github.com/MahmoudSamir97/chatify-web/actions/workflows/verify.yml/badge.svg?branch=main)](https://github.com/MahmoudSamir97/chatify-web/actions/workflows/verify.yml)
![React 19](https://img.shields.io/badge/React-19-08798a)
![Strict TypeScript](https://img.shields.io/badge/TypeScript-strict-3178c6)
![Node 26](https://img.shields.io/badge/Node.js-26-417e38)

## Demo

<picture>
  <source media="(prefers-reduced-motion: reduce)" srcset="docs/desktop.jpg">
  <img src="docs/conversation.webp" alt="Maya and Leo exchange messages in real time. Maya opens the Design circle group and checks its members." width="1088">
</picture>

[Desktop](docs/desktop.jpg) · [Tablet](docs/tablet.jpg) · [Mobile](docs/mobile.jpg) · [Architecture](docs/ARCHITECTURE.md) · [API contracts](docs/API-INTEGRATION.md)

The [demo recording](docs/chatify-demo.mp4) uses two browser sessions and synthetic accounts on a local database. GitHub hosts the MP4, so you can watch the walkthrough even when the live service is asleep.

To try it yourself, [create an account](https://chatify-production-27f9daa2.up.railway.app/signup) and open the verification link in your email. Sign in with a second account in a private window to see a reply arrive without reloading. Use sample messages on the public demo.

### Delivery and form feedback

| [Group message details](docs/message-status.png)                                                                            | [Sign-in validation](docs/form-feedback.png)                                                                                      |
| --------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| <img src="docs/message-status.png" alt="Group message details with one read receipt and one pending recipient" width="640"> | <img src="docs/form-feedback.png" alt="Mobile sign-in form with two inline errors and a password visibility tooltip" width="166"> |

**Sent** means the server saved the message. **Delivered** means a recipient’s device acknowledged the content. **Read** means the end of the message stayed visible for 350 ms in a focused tab with no dialog open. Open the status for per-person timestamps. Unread totals survive sign-out and synchronize across tabs. A manual retry of the same draft reuses its ID to prevent duplicate messages after a lost response.

Submitting an empty form displays all missing required fields. Account forms also validate when you leave a field and update the message as you correct it. Invalid borders, focus rings and error text share the same color in both themes. Hover over an icon or focus it with the keyboard to see its label. Press Escape to dismiss the tooltip.

## Engineering highlights

| Challenge                            | Implementation                                                                                      | Evidence                                        |
| ------------------------------------ | --------------------------------------------------------------------------------------------------- | ----------------------------------------------- |
| Reconnect without duplicate messages | Rejoin the active room, fetch history and reconcile saved messages by ID within each conversation   | [Two-user browser tests](e2e/chat.spec.ts)      |
| Keep accounts separate across tabs   | Restore sessions from an HTTP-only cookie, clear user-scoped caches on logout and notify other tabs | [Session tests](src/app/router.test.tsx)        |
| Keep the client and API compatible   | Validate response shapes at the HTTP boundary and run Chromium against a pinned API checkout        | [Integration harness](scripts/test-api.mjs)     |
| Make imports predictable             | Organize features with Feature-Sliced Design 2.1 and check slice boundaries and cycles in CI        | [Architecture checks](scripts/architecture.mjs) |

## What works

- Create an account, verify an email address, recover a password and edit profile details or a photo.
- Follow each outgoing message from **Sent** to **Delivered** to **Read**. Select its status to see [individual delivery and read times](docs/message-status.png), including partial progress in a group.
- Search by username or email, start a private chat and filter the inbox by unread or group conversations.
- Exchange messages, use emoji and see presence and typing indicators. Unread counts follow your account across tabs, devices and sign-ins. Notification sounds can be muted.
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

Open [localhost:5173](http://localhost:5173). The client needs a separate running [chatify-api server](https://github.com/MahmoudSamir97/chatify-api/blob/d02e85316edeb89c51ccea1a749403091518052a/README.md#-getting-started). Use a local development database. Set the server’s `CLIENT_URL` and `BASE_URL` to `http://localhost:5173`. The API requires `DATABASE_URL` and `JWT_SECRET` on the server. Configure its email service to register real accounts and Cloudinary to upload photos. For a test run with no external accounts, use the browser suite below.

| Client variable   | Local example               | Purpose                           |
| ----------------- | --------------------------- | --------------------------------- |
| `VITE_API_URL`    | `http://localhost:5000/api` | Axios base including the API path |
| `VITE_SOCKET_URL` | `http://localhost:5000`     | Socket.IO origin without a path   |

Use the same hostname for both services locally. Use HTTPS for remote origins. Both variables are visible to browsers. Keep credentials and signing keys on the server. Restart Vite after changing them.

## Engineering choices

The original ITI project paired a JavaScript Create React App client with an Express server. The annotated tag `v1.0.0-legacy` and branch `legacy/iti-version` preserve that application. The frontend now builds from the Git root. The migration kept the original routes, chat interactions, app icon and notification sound.

Vite bundles React and strict TypeScript. React Router owns navigation. Forms use React Hook Form and Zod to match the server’s rules. Axios sends credentialed requests. TanStack Query owns server records, while Zustand keeps the selected ID and sound preference. React owns drafts and dialogs. Tailwind utilities, CSS theme variables and local Radix-based controls provide a single UI system.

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
  A->>API: POST /api/message with chatId, content and clientId
  API->>API: Check cookie and membership
  API->>DB: Persist message and update latestMessage
  DB-->>API: Saved message
  API-->>B: message received
  API-->>A: 201 newMessage
  B->>API: Acknowledge delivery after receiving the message
  API-->>A: message receipts
  B->>API: Acknowledge read after the message is visible
  API->>DB: Save first receipt timestamps per recipient
  API-->>A: message receipts
  API-->>B: Sync other tabs and refresh unread counts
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
git -C "$CHATIFY_TEST_API" checkout --detach d02e85316edeb89c51ccea1a749403091518052a
npm ci --prefix "$CHATIFY_TEST_API"
npx playwright install --with-deps chromium
npm run e2e
```

The harness uses ports 4173 and 4174. MongoDB Memory Server downloads a local binary on first use. The suite creates its own database and identities. It exercises real cookies, Express, MongoDB and Socket.IO. Nodemailer and Cloudinary use test replacements at the external boundary. The rejected-send test changes one outgoing chat ID to exercise a real API rejection. Set `PLAYWRIGHT_CHANNEL=chrome` to exercise an installed Chrome browser. Set `CAPTURE_UI=1` for layout screenshots, `CAPTURE_RECEIPTS=1` for group receipts or `CAPTURE_FEEDBACK=1` for the sign-in form.

Local validation covered **32 Vitest tests and 14 Playwright journeys**. The Vitest run measured 62.03% statements, 49.28% branches, 51.30% functions and 62.55% lines. These numbers exclude browser coverage. The [GitHub Actions workflow](.github/workflows/verify.yml) runs clean installation, type, lint, architecture, formatting, coverage, build and browser checks. The badge above tracks the latest run on `main`.

## Limitations and next steps

- Tracking starts with new messages. Earlier history stays available without guessed delivery or read times. The API has no membership events. The list refreshes on focus, reconnect and periodically, and can be refreshed manually.
- History is fetched in full. The interface initially shows the most recent 60 messages and reveals earlier entries on demand. A server cursor would reduce transfer size for large conversations.
- The Railway demo serves the web client, API and Socket.IO from one HTTPS origin. MongoDB runs on the private network. The demo can pause when it reaches its free usage limit. A separate static host would need an `index.html` fallback for browser routes and a browser-compatible cookie configuration.
- Further work includes testing additional browser engines, reducing the initial JavaScript chunk and adding cursor-based history.
