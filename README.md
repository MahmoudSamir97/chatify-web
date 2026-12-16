# Chatify Web

Chatify is the React client for private and group conversations. This revision
moves the original ITI frontend to the repository root. The maintained server is
[chatify-api](https://github.com/MahmoudSamir97/chatify-api).

Use Node 26 and run `npm ci` and `npm run dev` from the repository root. The current Vite build
uses the obsolete Render service. Local API integration is pending. To test
the build, run `npm run build`. A static host would use the repository root,
publish `dist/` and rewrite client-side routes to `index.html`.

The original full-stack version is preserved at `v1.0.0-legacy`.
