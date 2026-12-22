# EduMind AI

## Deploy
1. Create an API key at https://aistudio.google.com/
2. Put these files in a GitHub repo (keep the `api` folder) and import it in Vercel. Framework preset: Other. No build command.
3. Vercel > Settings > Environment Variables: add `GEMINI_API_KEY` (and optionally `GEMINI_MODEL`), then redeploy.
4. Settings > Deployment Protection: make sure the production URL is public.

Local run: `npx vercel dev` with the key in `.env.local`.

## Google sign-in (required)
1. https://console.cloud.google.com/ > Google Auth Platform: set up branding, audience "External", and publish the app.
2. Clients > Create client > Web application. Under Authorized JavaScript origins add your Vercel URL, e.g. `https://your-app.vercel.app` (no trailing slash). For local use also add `http://localhost` and `http://localhost:3000`.
3. In Vercel add `GOOGLE_CLIENT_ID` (the client ID) and `SESSION_SECRET` (a random string, 32+ characters), then redeploy.

## Notes
- Progress is stored in each visitor's browser (separate per Google account, no cross-device sync).
- PDF text is read in the browser and sent to `/api/ai` for summarising. Scanned PDFs are not supported.
- Voice input depends on browser support.
- The rate limit is per server instance. For heavy public traffic add a shared limiter.
- Free-tier Gemini prompts may be used by Google to improve its products.
