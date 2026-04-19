# DEPLOY — from zip to phone

You're ~10 minutes from having this app live on your phone. Three stages: **GitHub → Railway → install on phone**.

If you get stuck at any step, message Claude with the specific error or what you're seeing. Troubleshooting checklist at the bottom.

---

## Stage A — GitHub (stores your code)

GitHub is where your code lives. Think of it as a cloud folder for code. Railway reads it to know what to deploy. You never actually need to touch the terminal or use `git` — GitHub's website takes drag-and-drop uploads.

1. Go to **https://github.com** and sign up if you don't already have an account (free, no card needed).
2. Click the **`+` icon top-right** → **New repository**.
3. Fill in:
   - **Repository name**: same as your app (e.g. `habit_cmd`)
   - **Visibility**: **Private** (this is your code, no need to share it publicly)
   - **Do NOT** check "Add a README" — we already have one
4. Click **Create repository**.
5. On the page that loads, click the blue link that says **"uploading an existing file"** (it's in the middle of the page, in the quick setup area).
6. **Unzip** the file Claude gave you, then **drag every file inside the folder** into the upload box.
   - Must include: `App.jsx`, `main.jsx`, `index.html`, `index.css`, `server.js`, `wordlist.js`, `package.json`, `package-lock.json`, `vite.config.js`, `manifest.json`, `sw.js`, `icon-192.png`, `icon-512.png`, `env.example`, `gitignore`, `README.md`, and this `DEPLOY.md`
   - If you see `node_modules/` or `dist/` inside the folder, do NOT upload those. They're huge and not needed.
   - If you see a real `.env` file (not `env.example`), do NOT upload that either — it contains secrets.

7. **Rename two files to add leading dots.** Some file upload tools hide filenames that start with a dot, so Claude's zip uses `env.example` and `gitignore` (no dots). GitHub needs them with dots to work properly. After dragging them in, **before clicking commit**:
   - Click **`env.example`** in the staged file list → rename to **`.env.example`**
   - Click **`gitignore`** in the staged file list → rename to **`.gitignore`**
   - (On GitHub's web uploader, you click the filename text in the file preview area to edit it.)

8. Scroll down, click **Commit changes**. GitHub now has your code.

✅ **Done with GitHub.** Move on.

---

## Stage B — Railway (runs your code)

Railway is where your app actually runs. It reads your code from GitHub, installs everything it needs, and hosts your app at a public URL you can open on any device.

1. Go to **https://railway.app** → **Login with GitHub** (easiest — one click).
2. Click **+ New Project** → **Deploy from GitHub repo**.
3. If this is your first time, Railway asks to connect to GitHub. Click **Configure GitHub App**, pick the repos you want Railway to access (or "All repositories" if you don't mind), click Save.
4. Back on Railway, pick your app's repo from the list.
5. Railway starts building immediately. The first build takes ~2 minutes. You can watch the logs if you like — most lines are just npm installing things.

### While it builds, add Postgres (if your app uses a database)

If Claude told you this app needs a database, add it now:

6. In your Railway project, click **+ New** (top right inside the project view) → **Database** → **Add PostgreSQL**.
7. Wait ~30 seconds. Railway automatically wires `DATABASE_URL` into your app — you don't need to copy anything by hand.

### Add environment variables

Every app needs at least `JWT_SECRET`. Some apps also need API keys (Claude will have told you which ones at the end of the build).

8. Click on your **app service** (the one named after your repo — NOT the Postgres one).
9. Go to the **Variables** tab.
10. Click **+ New Variable** and add:

    **`JWT_SECRET`** — any long random string. Don't know how to make one? Use this website: **https://it-tools.tech/token-generator** → set length to 64 → click generate → copy the result. Or if you have a terminal handy, this command works too:
    ```
    node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"
    ```

    **Any API keys Claude mentioned** — for example `ANTHROPIC_API_KEY`, `OPENAI_API_KEY`. Get these from the respective service's website. Never put them in code; always put them here.

11. Railway will redeploy automatically after you save each variable. That's fine, let it.

### Generate a public URL

12. Still in your app service, go to **Settings** → scroll down to **Networking** → click **Generate Domain**.
13. Railway gives you a URL like `your-app-production-xxxx.up.railway.app`. Copy it.
14. Wait for the green checkmark next to the service — that means the latest deploy succeeded.

✅ **Done with Railway.** Visit the URL in any browser — you should see the login screen.

---

## Stage C — Install on your phone

1. Open the Railway URL in your **phone's browser**:
   - **iPhone**: use **Safari** (other browsers on iOS can't install PWAs properly)
   - **Android**: **Chrome** is best
2. You'll see the login screen. Tap **create account**. Enter a name, any email, and a password of 6+ characters.
3. **On the next screen, you'll see a 6-word recovery passphrase.** This is the ONLY way to reset your password if you forget it — there's no email-based reset, no "forgot password" email link. **Write it down or save it in a password manager.** Tap the "copy to clipboard" button, paste it into your notes app. Tick the "I've saved my passphrase" box to continue.
4. You're now logged in and the app opens to its main screen.
5. Install to home screen:
   - **iPhone**: tap the **Share button** (square with up-arrow) → scroll down → **Add to Home Screen** → Add
   - **Android**: tap the **⋮ menu** (top right) → **Install app** (or **Add to Home Screen**)
6. Close your browser. Tap the new icon on your home screen.
7. App should open fullscreen, no browser chrome visible.

✅ **Done.** The app is live and installed.

---

## Troubleshooting

If something doesn't work, check these in order. If nothing here fixes it, go back to Claude and paste the exact error message or the relevant lines from your Railway deploy logs.

| Symptom | Most likely cause | Fix |
|---|---|---|
| Railway shows "Application failed to respond" | `JWT_SECRET` wasn't set, or Postgres wasn't added | Check Variables tab has `JWT_SECRET`; check Postgres service exists in the project |
| Login says "database not configured" | Postgres service exists but isn't linked, or `DATABASE_URL` isn't injected | Click Postgres → Variables → confirm `DATABASE_URL` appears; if not, delete Postgres and re-add it |
| Build fails with `Cannot find module` | A dependency is missing — rare, usually means `package-lock.json` didn't upload | Re-upload `package-lock.json` to GitHub |
| Build fails with native binding or PostCSS errors | Tailwind snuck in somewhere | Search the repo for "tailwind" and remove any trace of it — this starter doesn't support Tailwind |
| Blank white screen after login | Service worker cached a broken version | On phone: hold the app icon → remove from home screen → clear Safari/Chrome data for the domain → revisit the URL → reinstall |
| App shows old code after a redeploy | `CACHE_NAME` in `sw.js` wasn't bumped | Edit `sw.js`: change `v1` to `v2` (or whatever the next number is), commit to GitHub — Railway auto-redeploys |
| Icons look wrong on home screen | iOS icon caching | Remove from home screen, revisit URL, re-add |
| "Add to Home Screen" option missing on iOS | Not using Safari, or URL isn't HTTPS | Use Safari; Railway's generated URL is HTTPS by default |
| Works in browser but not installed icon | Service worker didn't register | Open the Railway URL in Safari, check the browser console for SW errors; usually fixes itself on second visit |

---

## Updating later

When you want to change something in the app:

1. Make your code edits
2. **Bump `CACHE_NAME` in `sw.js`** — change `v1` to `v2`, `v2` to `v3`, etc. Forgetting this step is the #1 reason people see stale code.
3. Upload changed files to GitHub (same repo, `Add file` → `Upload files` on the repo page — this overwrites the old versions)
4. Railway auto-redeploys in ~2 minutes
5. Close and reopen the app on your phone — it should pick up the new version
