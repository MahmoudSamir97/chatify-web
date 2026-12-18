# Architecture

[Back to Chatify](../README.md)

## Follow a message through the code

The [chat page](../src/pages/chat/chat.tsx) composes a sidebar and a conversation panel. The sidebar filters a query result and selects an ID. The panel renders the active history and a composer keyed by conversation. The composer posts the ID captured at submission. Its response updates only that account and thread, even if the reader has switched conversations.

| Feature-Sliced Design layer | Responsibility                                                                  |
| --------------------------- | ------------------------------------------------------------------------------- |
| `app`                       | Entry point, router, error recovery, session boundary and styles                |
| `pages`                     | Authentication forms, account recovery, inbox choices and chat socket lifecycle |
| `widgets`                   | Sidebar, history viewport and conversation controls                             |
| `features`                  | Sending, group creation and management, profile editing                         |
| `entities`                  | Validated data, query keys, domain operations and user search                   |
| `shared`                    | Generic HTTP client, environment parsing and reusable controls                  |

The project follows FSD 2.1 Pages First. The chat page owns subscriptions because it knows the active account and selection. User search is shared across private chats, group creation and membership editing. The [ESLint rule](../scripts/boundaries.mjs) enforces relative imports within slices and absolute `@/layer/slice` public imports between slices. A slice exposes `index.ts`. Peer dependencies between slices, upward imports, imports through a slice’s own barrel, deep imports and cycles fail CI.

## Three decisions and their costs

1. **Give each signed-in account its own query cache.** Session restoration lives above the workspace. A new identity mounts a fresh cache, so another user’s history cannot render from old entries. This costs a second provider and a fresh fetch after login.
2. **Wait for the persisted message.** The sender sees the server-confirmed record. A failure leaves the draft in place and never retries the write automatically. This trades optimistic display for reliable status. A manual retry of the same draft reuses its UUID. The API deduplicates that key within the sender and conversation. Closing the composer discards this in-memory retry key.
3. **Keep one receiving socket.** The page subscribes once per authenticated lifetime. It sends the active chat ID again on reconnect, refreshes reads, filters typing by room and merges history and events by ID. Incoming events update their own cache and refresh server unread counts. The API also echoes each sent message to the author’s other tabs. No API event reports membership changes, so the list also refreshes every minute.

## Delivery and read receipts

- The [chat page](../src/pages/chat/model/receipts.ts) batches acknowledgements per chat. Receiving the content confirms delivery even when the conversation is closed. A reconnect and a periodic check drain pending content. Each pass is capped at ten pages of 100. Multiple devices can acknowledge the same message safely.
- The [viewport observer](../src/widgets/conversation-panel/visible-reads.ts) waits for the timestamp at the end of an incoming bubble to remain visible for 350 ms in a focused, visible tab with no dialog open. A read records a UI observation, with no guarantee of human attention.
- The [message cache](../src/entities/message/messages.ts) merges receipt times by recipient and preserves the earliest confirmation when HTTP and socket events arrive out of order. The sidebar reads counts from the API. Acknowledgements are scoped to the authenticated account and cancelled at logout.
- The API stores the audience at send time. Each group message costs one receipt entry per recipient. This makes partial delivery and read states explicit and avoids counting older messages for new members. Very large groups would warrant evaluating a separate receipt collection.

## Rendering and accessibility

React renders messages as text. Avatars accept HTTPS sources and fall back to initials. Radix Dialog handles focus containment and Escape. Local components use the shadcn/ui composition pattern with Tailwind and custom CSS. Keeping these primitives local avoids a second component system. On narrow screens the inbox and conversation occupy separate views. Older messages are prepended while anchoring the first visible batch, and live arrivals keep the reader’s position unless already near the end.

## Toolchain

The original CRA bundle measured 330.08 kB gzip. The migration first moved React 18 to Vite. React 19 and Router 8 followed with typed contracts. The authenticated chat page loads on demand. The entry bundle still exceeds Vite’s 500 kB uncompressed warning threshold.

[package.json](../package.json) records the direct versions, [package-lock.json](../package-lock.json) fixes the full tree and [.nvmrc](../.nvmrc) selects Node 26.15.0. npm 11.21.3 was used locally. TypeScript 6.0.3 is intentional because typescript-eslint 8.76.0 declares a TypeScript peer range below 6.1. The remaining direct dependencies were selected from stable npm releases. Avoid bypassing peer checks when upgrading.
