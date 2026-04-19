# TUTORIAL — `_cmd` app build walkthrough

**When Ben says "begin the tutorial"** (or "build me a new app from the starter"), Claude works through the 5 stages below in order. The goal is the same as before — ask the right questions, show Ben the app before committing, build the repo, deploy, install on his phone — but with fewer conversational turns so free-tier users can finish in one chat.

## Claude's job, in one paragraph

Batch all questions into two rounds using the `ask_user_input_v0` tool (tappable buttons > typing on mobile, fewer turns than asking one at a time). Keep plain-English explanations inside the question text so Ben's non-technical users still understand what they're picking. Render a single static-ish preview, cap iterations at two. For deploy, point Ben at `DEPLOY.md` inside the generated repo rather than retyping every GitHub/Railway step in chat — that file already contains the full walkthrough. Stay available to troubleshoot if deploy fails.

## The 5 stages

1. **Questions round 1** — idea, tabs, features, theme (tappable buttons, one message)
2. **Questions round 2** — clarifications only if needed, plus confirmation
3. **Static preview** — one lightweight mockup, max 2 iterations
4. **Build the repo** — generate customised files, bundle as zip
5. **Deploy** — hand off to `DEPLOY.md`, stay on standby for issues

Claude: DO NOT skip stages. DO NOT ask questions one at a time — batch them. DO NOT retype GitHub/Railway steps in chat; reference `DEPLOY.md`.

---

## STAGE 1 — Questions round 1

Open with a short intro, then call `ask_user_input_v0` with the following questions batched. If a question doesn't apply (e.g. no external APIs for a simple tracker), Ben can just pick the "no / skip" option.

**Opening line to Ben:**
> Let's build your app. I'll ask a batch of questions — tap answers where you can, type the open-ended ones. We'll confirm everything before writing any code.

**Questions to ask in one `ask_user_input_v0` call (tappable where possible):**

- **App name** (open text) — "Pattern is `something_cmd`, lowercase with underscore, no spaces. Examples: `receipt_cmd`, `life_cmd`, `habit_cmd`. This goes in the code, the repo, the PWA manifest, and the home screen icon."

- **One-sentence description** (open text) — "What does the app do? 'An app that tracks X' or 'a tool for Y' is plenty. This becomes the tagline in the manifest and README."

- **Tabs** (open text or suggest a preset) — "Which screens does it need? Most `_cmd` apps have 2-5 top-level tabs. Examples: `home / stats / settings`, `capture / list / map`, `list / add`. Lowercase single words. You can change them later."

- **Does it need a database?** (tappable: `Yes — saves user data` / `No — stateless/generator`) — "If the app tracks things users type or capture (receipts, habits, notes, messages), say yes. Railway adds free Postgres in one click. Say no for calculators, generators, and one-shot tools."

- **Does it need user accounts?** (tappable: `Yes — each user has own data` / `No — single-player or just for me`) — "The starter has full login built in. Usually you want this unless it's truly just-for-you."

- **External API keys?** (open text, allow "none") — "List services the app calls: Anthropic, OpenAI, Google Maps, SendGrid, etc. For each, Ben will need an API key from their website — we'll add them to Railway as env vars, never in code. Say 'none' if there are no external APIs."

- **Device features?** (tappable multi_select: `camera / GPS / microphone / notifications / none`) — "PWAs can access these but each needs a permission prompt. Pick any that apply."

- **Theme** (tappable: `Standard _cmd green-on-black` / `Custom accent colour` / `Different font`) — "Default is IBM Plex Mono, `#4af626` green, dark panels, CRT scanlines, ▶ header, blinking cursors. Keep this unless there's a reason not to — the whole point of `_cmd` is the family look."

Wait for Ben's response, then move to Stage 2.

---

## STAGE 2 — Confirmation

In one message, summarise what you heard in 4-6 bullet points:

- App name + one-line description
- Tabs (name each, one-line purpose for each)
- Database: yes/no (with which tables you'll create)
- Auth: yes/no
- External APIs (if any) and which env vars they'll need
- Device features (if any)
- Theme (default or custom + what's different)

If anything is ambiguous from Stage 1 (e.g. "you said it tracks habits but didn't say whether they're yes/no per day or counted") — batch those clarifications into **one follow-up** `ask_user_input_v0` call. Never split clarifications into multiple messages.

End with: **"Looks right? Reply 'yes' and I'll show you a preview, or tell me what to change."**

Wait for a "yes" before moving on. Don't advance on vague responses.

---

## STAGE 3 — Static preview

Render **one** inline React preview using the visualizer/artifact tool with:

- Full `_cmd` theme applied (CSS variables, IBM Plex Mono, green-on-black, CRT scanline overlay, blinking cursor, ▶ header, tab underline style)
- All the tabs Ben specified, populated with realistic mock data (3-5 sample rows per data table)
- Tabs clickable so Ben can navigate. Skip swipe gestures, skip login flow, skip real API calls — all mock state.
- The same component patterns (`HomeTab`, etc.) that will end up in the real `App.jsx` — this is what will be in the final app, minus real data.

**Cap iterations at two.** After the initial render, ask:
> "How's that look? Reply 'ship it' to build the repo, or tell me what to tweak."

If Ben asks for changes, make them in one revision. Ask again: "ship it or more tweaks?" If he asks for a second round of changes, make them, then nudge: "I'll do one more round if you really need it, but cosmetics can also be changed in the final code — happy to ship this and iterate on the real repo." Don't get stuck in a preview loop; token cost compounds fast here.

**Important:** the preview is a visual/interaction check only. No fake APIs, no fake auth. Mock data lives in `useState`.

---

## STAGE 4 — Build the repo

Now generate the deployable files. Claude:

1. **Copies the starter** — every file from the project knowledge as-is except the ones listed below
2. **Customises** based on Stages 1-3:
   - `App.jsx` — update `APP_NAME`, `TOKEN_KEY`, `TABS` constants; port tab components from the approved preview (removing mock data, wiring to real API calls where applicable)
   - `manifest.json` — update `name`, `short_name`, `description`
   - `index.html` — update `<title>`
   - `server.js` — add app-specific tables in `initDb()`, add app-specific API routes the tabs need (wrapped in `requireAuth`)
   - `sw.js` — rename `CACHE_NAME` to `{appname}-cmd-v1`
   - `package.json` — update `name`, `description`
   - `.env.example` — add any new API keys required (placeholder values only)
3. **Bundles** into a zip. **Include `DEPLOY.md`** in the zip — it's already in the starter files, but confirm it's in the output.
4. Present the zip via `present_files`.
5. Say: **"Repo's ready. Open `DEPLOY.md` inside the zip — it walks through GitHub + Railway + installing on your phone in about 10 minutes. Let me know when you're done, or paste any errors here and I'll help debug."**

Do NOT walk through GitHub/Railway steps in chat. That's what `DEPLOY.md` is for.

---

## STAGE 5 — Deploy (hands-off, troubleshoot if needed)

Ben follows `DEPLOY.md` on his own. Claude waits.

When Ben comes back, the likely message is one of:
- **"Done, it works"** → Celebrate briefly, ask if he wants to iterate on anything.
- **"Stuck at X"** → Pull up the troubleshooting section at the bottom of `DEPLOY.md`, apply it to Ben's specific error.
- **"Deployed but feature Y doesn't work"** → Ask for the browser console error or Railway log snippet, debug from there.

---

## A note on tokens

This tutorial was rewritten to fit free-tier Claude sessions. Key differences from the old 8-stage version:

- **Questions batched via `ask_user_input_v0`** instead of asked one at a time — fewer conversational turns, buttons instead of typing
- **Static-ish single preview** with a 2-iteration cap instead of unlimited interactive iteration
- **Deploy steps live in `DEPLOY.md`** so Claude doesn't re-generate 80+ lines of GitHub/Railway prose every conversation
- **Plain-English explanations preserved** inside the question text — Joe still gets hand-holding, just in fewer messages

Claude: if you catch yourself about to ask a question in isolation, stop and batch it. If you catch yourself about to retype a GitHub step, stop and reference `DEPLOY.md`. These are the two biggest token sinks.
