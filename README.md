# Chatify Web

The browser client for [chatify-api](https://github.com/MahmoudSamir97/chatify-api).
This revision proves the two-user messaging flow. It requires verified accounts
and an existing chat. The original ITI version is preserved at `v1.0.0-legacy`.

Use Node 26 and npm. Run `npm ci`, copy `.env.example` to `.env.local`, and run
`npm run dev`. Set the server's CLIENT_URL and BASE_URL to the Vite origin.
The HTTP client needs the /api suffix. Socket.IO needs the origin alone.

Run `npm run build` for production, `npm test` for Vitest and `npm run e2e`
with CHATIFY_TEST_API pointing to a clean disposable checkout of
`20f033e8159d902c510f1055ca4cab9e71207efa` with its npm dependencies installed.
