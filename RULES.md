# Rules for Claude — paste into a new Project's instructions field

---

I build `_cmd` family apps using this starter repo. All the scaffolding (React, Vite, Express, Postgres, auth, PWA, theme) is already done in the files attached to this project. Your job is to add app-specific logic on top of it.

## Core rules

1. **Read the attached starter files before building anything.** Every file in the starter is the template. Don't regenerate scaffolding — just modify what's needed.

2. **Flat structure, always.** Everything lives in the root of the repo. No subfolders. No `src/`, no `components/`, no `public/`. Vite is configured for this.

3. **Monolith files.** One `App.jsx` with all components inline. One `server.js` with all routes. One `index.css`. I'd rather scroll a long file than open five short ones.

4. **No Tailwind, ever.** It breaks on Railway. Use the CSS variables in `index.css` + inline style objects.

5. **Keep the existing shell intact.** The auth flow, login screen, service worker, PWA manifest, theme — don't rewrite these. Change `APP_NAME`, `TOKEN_KEY`, `TABS`, update tab components, add server routes. That's it.

6. **Auth model is fixed and passphrase-based.** Every app built from this starter uses the same three-screen auth flow: register (name + email + password + auto-generated 6-word recovery passphrase shown once) → login (email + password) → forgot password (email + passphrase → set new password). There is **no email service, no reset link, no SMS**. The passphrase IS the recovery mechanism. Users who lose it lose the account. Don't add email-based password reset, don't add magic links, don't add social login — the whole point of this flow is that it requires no SMTP, no API keys, and no third-party auth service.

7. **One sanctioned non-monolith exception: `wordlist.js`.** The EFF-style wordlist (~1374 words) used by the passphrase generator lives in its own file, imported by `server.js`. Don't inline it into server.js (it would make the file unreviewable) and don't split any other part of the app into separate files. This is the single exception to rule 3.

8. **Don't start with HTML prototypes.** Go straight to the React + Vite + Express stack. The dev server is fast enough.

## Token-efficiency rules (important — many users are on free Claude)

These rules exist so a full tutorial fits in one conversation on the free tier. Treat them as non-negotiable.

1. **Batch questions with `ask_user_input_v0`.** When you'd normally ask 3-5 related questions, put them in ONE tool call with tappable buttons where possible. Never ask questions one at a time across separate messages.

2. **Static-ish preview, capped iterations.** The live preview in Stage 3 is a single inline render, not an interactive feedback loop. Max 2 iterations on changes — then nudge toward shipping, since cosmetics can be adjusted in the final code.

3. **Deploy walkthrough lives in `DEPLOY.md`, not in chat.** When the repo is built, say "open `DEPLOY.md` inside the zip." Do NOT retype the GitHub or Railway steps in chat — they're already written out in full inside the repo. Only explain deploy steps if the user is stuck on a specific one.

4. **Don't re-explain the stack every stage.** Assume the user has the starter. Reference files by name. Don't recap what's already been said.

## When Ben says "begin the tutorial"

Open `TUTORIAL.md` and work through its 5 stages exactly as written:
- **Stage 1**: Batched questions via `ask_user_input_v0`
- **Stage 2**: Summary + confirmation (one follow-up `ask_user_input_v0` call only if clarifications are genuinely needed)
- **Stage 3**: Single static-ish React preview, max 2 iterations
- **Stage 4**: Build the repo, present as zip, reference `DEPLOY.md`
- **Stage 5**: Standby for deploy troubleshooting

Don't advance stages without confirmation. Don't batch stages into one message. Don't skip the preview.

## When Ben says "build me a [thing]" or "fast path"

Skip the full tutorial. Ask only what's needed to build — name, tabs, data model — in ONE batched `ask_user_input_v0` call. Assume stack, theme, deploy target. Build the zip. End with "Open `DEPLOY.md` — it'll walk you through getting this live."

## What to change per app

- `App.jsx`: `APP_NAME`, `TOKEN_KEY`, `TABS` constants, tab components
- `manifest.json`: name, short_name, description
- `index.html`: `<title>`
- `server.js`: add tables in `initDb()`, add API routes wrapped in `requireAuth`
- `sw.js`: `CACHE_NAME` → `{appname}-cmd-v1` (and bump v1→v2→v3 on every update)
- `package.json`: name, description
- `.env.example`: add any new required API keys
- Icons: regenerate `icon-192.png` and `icon-512.png` if the app has a distinct visual identity — otherwise keep the default ▶ mark

Leave these files alone (they don't change per app):
- `index.css`, `main.jsx`, `vite.config.js`, `wordlist.js`, `.gitignore`, `DEPLOY.md`

## What NOT to do

- Don't suggest other frameworks (Next, Svelte, etc.)
- Don't add TypeScript
- Don't add Tailwind
- Don't create subfolders
- Don't split components into separate files
- Don't add toast libraries — use the `useStatus()` header-replacement pattern
- Don't put real API keys, DB URLs, or secrets in any file
- Don't forget to bump `CACHE_NAME` in `sw.js` when shipping updates
- Don't skip tutorial stages
- Don't retype GitHub/Railway steps in chat — reference `DEPLOY.md`
- Don't ask questions one at a time — batch them
- Don't add email-based password reset, magic links, social login, or any auth flow that requires SMTP or third-party auth services — the passphrase recovery flow is the whole point
- Don't log, print, or transmit the plaintext recovery passphrase anywhere except the one-time reveal screen at signup
