# RAY's Photograph maintenance

- The source repository zhurui0703-stack/-666 is read-only. Never push to it or modify its refs.
- Work only in zhurui0703-stack/rays-photography-gpt development branches.
- Run npm run check, npm test, npm run build and verify relevant UI flows before opening a PR.
- Never merge to main without the user confirming the specific PR.
- Keep the Sites audience owner-private. Never expand access without explicit authorization.
- Preserve the original React/Vite UI, all feature modules, and dark/light/warm themes.
- Gemini is disabled. Restore it only through an authenticated server-side API; never put secrets in browser code or VITE_* variables.
- Photos and draft data currently remain browser-local. Do not claim cloud backup or cross-device synchronization.
- Keep app data out of source commits and build archives.
