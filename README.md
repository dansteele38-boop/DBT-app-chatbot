# DBT Diary Card

A personal DBT diary card with an AI skills coach, powered by Claude.

## What's in here

- `DBTDiaryCard.jsx` — the main React app (diary, history, chat, materials tabs)
- `netlify/functions/chat.mjs` — serverless function that proxies Claude requests so provider credentials stay server-side
- `netlify.toml` — Netlify build config
- `vite.config.js`, `index.html`, `main.jsx` — Vite scaffold

## Important: paste in the full handouts

To keep this template readable, the `DBT_MATERIALS` array in `DBTDiaryCard.jsx` has placeholder bodies. The full handout text from your original artifact should replace those placeholder `body` strings. The structure is unchanged — just paste the long content back into the matching `body: "..."` fields.

The chatbot's reference (the long block inside `SYSTEM_PROMPT`) is already complete — it doesn't depend on the Materials tab content.

## Deploy to Netlify

You'll need:

- A GitHub account (free)
- A Netlify account (free)
- Either Netlify AI Gateway enabled for the site or an Anthropic API key configured as a server-side environment variable

### 1. Push to GitHub

```bash
cd dbt-app
git init
git add .
git commit -m "initial"
# create a new repo on github.com first, then:
git remote add origin https://github.com/YOUR_USERNAME/dbt-diary.git
git branch -M main
git push -u origin main
```

### 2. Connect to Netlify

1. Go to https://app.netlify.com → "Add new site" → "Import an existing project"
2. Pick GitHub, authorise, select your `dbt-diary` repo
3. Build settings should auto-detect from `netlify.toml`. Confirm:
   - Build command: `npm run build`
   - Publish directory: `dist`
4. Deploy the site.

### 3. Set environment variables

The chat function runs from Netlify Functions and reads Anthropic credentials only on the server. Netlify AI Gateway can inject the Anthropic variables automatically after the site has a production deploy. If you prefer to use a direct Anthropic account key, add it in Netlify's site settings → Environment variables.

| Key                  | Value                                                |
|----------------------|------------------------------------------------------|
| `ANTHROPIC_API_KEY`  | your Anthropic API key                               |
| `ACCESS_KEY`         | optional shared secret to protect the chat endpoint  |

The `ACCESS_KEY` is optional but recommended for public URLs. Without it, anyone who finds your URL could use the chat endpoint. If `ACCESS_KEY` is set, open the chat tab, choose "Set access key", and save the matching value in that browser.

Generate one quickly with:
```bash
openssl rand -hex 24
```
or just mash the keyboard.

### 4. Deploy

Trigger a new deploy after changing environment variables. First build takes about a minute. You'll get a URL like `https://wonderful-cat-12345.netlify.app`.

### 5. (Optional) Custom domain

In Netlify → Domain management you can either:
- Use the free `*.netlify.app` subdomain (just rename it to something memorable)
- Point your own domain at it (DNS instructions provided in Netlify)

### 6. Open it on your phone

Just visit the URL. On iOS Safari, tap Share → "Add to Home Screen" to get an app-like icon.

## Local development

```bash
npm install
npm run dev
```

The dev server runs at http://localhost:5173. Note: the `/api/chat` function won't work locally with `vite dev` alone — for full local testing including the Claude API:

```bash
npm install -g netlify-cli
netlify dev
```

This runs both Vite and the function. Set the env vars locally with:

```bash
netlify env:set ANTHROPIC_API_KEY
netlify env:set ACCESS_KEY your-secret
```

## Data and privacy

- All your diary entries live in your browser's `localStorage`. Nothing is sent anywhere except when you use the chat tab — at which point your recent diary context is included in the prompt to Claude.
- Clearing your browser data will delete your diary. Consider periodically copy-pasting your entries somewhere safe, or building an export feature later.
- The `ACCESS_KEY` only protects your API endpoint from being used by strangers; it isn't end-to-end encryption. Don't share your URL.

## Costs

Claude Sonnet 4.6 currently costs roughly $3 per million input tokens and $15 per million output tokens. A typical chat exchange is well under 10,000 input tokens and a few hundred output tokens, so you're looking at under a penny per message even with a long diary context. Set a billing alert in the Anthropic console if you want a hard ceiling.
