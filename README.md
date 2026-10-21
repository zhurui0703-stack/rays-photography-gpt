# RAY's Photograph — local recovery version

This branch restores the existing React/Vite photography site without publishing API secrets.

## Run locally

Requires Node.js 22 (or another Node version supported by Vite 6).

```sh
npm install
npm run check
npm run dev
```

Open the Vite localhost address shown by the terminal. To check the production bundle, run `npm run build`.

## Recovery behavior

- The React app is mounted using `/index.tsx` from `index.html`.
- Uploading and manually editing photographs works without a Gemini key. The AI analysis service returns its offline placeholder result; AI chat, stories, and style analysis remain unavailable until a private server-side API proxy is added.
- Photos, metadata, tags and edits persist in **IndexedDB in this browser on this device**. This is not a cloud backup or cross-device sync. Clearing website data/private browsing may erase them. Large libraries depend on available browser storage quota.
- The key is deliberately **not** injected into the frontend bundle. Never place a real API key into `vite.config.ts` or `VITE_*` browser environment variables.
- The existing styling still depends on the Tailwind CDN; production bundling and a service-side Gemini integration are follow-up work.

## Validation

A GitHub Actions workflow attempts `npm run check` and `npm run build` on this repair branch and on PRs. If Actions are unavailable for this repository, run those commands locally.
