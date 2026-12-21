# Prep Ledger

A personal meal-prep app: plan meals, count calories and macros, get cooking steps, track daily macro goals and body weight.
Built with Next.js, Supabase (database and sign-in) and Claude (recipe breakdowns). See `docs/BUILD_LOG.md` for what was built and why.

## Run it on your computer

You need [Node.js 22 or newer](https://nodejs.org) and a Postgres database (your Supabase project's database works fine).

1. Copy `.env.example` to `.env` and fill in `DATABASE_URL` and `DIRECT_URL` (see "Set up Supabase" below).
2. For local use, also set `AUTH_MODE=dev` and `DEV_AUTH_SECRET` to any long random text. Any email then signs you in right away, with no email sent. This mode is refused on Vercel.
3. Set `AI_MOCK=1` to try it without an Anthropic key (Claude's answers are canned), or add your `ANTHROPIC_API_KEY`.
4. Run:

   ```
   npm install
   npm run local
   ```

   That one command sets up the database tables, adds the 3 example recipes, and starts the app at http://localhost:3000.

## Checks

```
npm run lint        # code style
npm run typecheck   # TypeScript
npm test            # math and logic (Vitest)
npm run test:e2e    # full flows in a real browser at 1280 px and 390 px (Playwright)
```

The end-to-end tests use a separate database (`E2E_DATABASE_URL`, default `postgresql://prep:prep@localhost:5432/prep_test`), dev sign-in, and a mocked Claude, so they never cost anything.

## Put it online (Vercel + Supabase)

### 1. Set up Supabase (database and sign-in)

1. Go to https://supabase.com and sign in. Click **New project**. Pick a name (e.g. "prep-ledger"), make up a database password and **save it somewhere**, pick the region closest to you, and click **Create new project**. Wait a minute or two.
2. Click **Connect** at the top of the project page.
   - Under **Transaction pooler**, copy the string. Replace `[YOUR-PASSWORD]` with your password. This is `DATABASE_URL`.
   - Under **Session pooler** (or **Direct connection**), copy that string and replace the password the same way. This is `DIRECT_URL`.
3. In the left menu click **Project Settings** (gear) → **API Keys** (or **Data API**). Copy the **Project URL** (this is `NEXT_PUBLIC_SUPABASE_URL`) and the **anon / publishable** key (this is `NEXT_PUBLIC_SUPABASE_ANON_KEY`).
4. Create the tables and example recipes from your computer: put the two database strings in your `.env`, then run `npm run db:deploy` and `npm run db:seed`.

### 2. Get an Anthropic API key

1. Go to https://console.anthropic.com and sign in (or sign up).
2. Click **Settings** → **Billing** and add a payment method or credits.
3. Click **API Keys** → **Create Key**, name it "Prep Ledger", and copy it. This is `ANTHROPIC_API_KEY`. You can only see it once.

### 3. Deploy on Vercel

1. Go to https://vercel.com and sign in with GitHub.
2. Click **Add New…** → **Project**, find `meal-prep-ledger`, and click **Import**.
3. Open **Environment Variables** and add each of these (name, then value):
   - `DATABASE_URL`, `DIRECT_URL`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `ANTHROPIC_API_KEY`
   - `ANTHROPIC_MODEL` = `claude-opus-5-5` and `ANTHROPIC_MODEL_FAST` = `claude-haiku-5-5`
   - `NEXT_PUBLIC_SITE_URL` = the address Vercel gives you (you can add it after the first deploy, then redeploy)
   - Do **not** add `AUTH_MODE`, `DEV_AUTH_SECRET` or `AI_MOCK`.
4. Click **Deploy** and wait for "Congratulations". Copy your site address (like `https://meal-prep-ledger.vercel.app`).
5. Back in Supabase: **Authentication** → **URL Configuration**. Set **Site URL** to your site address, and under **Redirect URLs** click **Add URL** and enter `https://YOUR-SITE/auth/callback`. Save.
6. Still in Supabase: **Authentication** → **Emails** → templates. In both **Confirm signup** and **Magic Link**, make the link `{{ .SiteURL }}/auth/callback?token_hash={{ .TokenHash }}&type=email` and save. This lets the link work on any device, not only the browser that asked for it.
7. Open your site, enter your email, and click the link in the email. You're in.

### 4. Add it to your phone's home screen

- iPhone: open the site in Safari → Share button → **Add to Home Screen**.
- Android: open it in Chrome → ⋮ menu → **Add to Home screen** (or **Install app**).

### Bring over your data from the old page

Open **Today → Daily targets → Import from the old app** and follow the steps on that page.

## Privacy

Every row belongs to one signed-in user and every query filters by that user. Row Level Security is switched on for every table, so Supabase's public API can't read anything; only the app's server can. API keys live only in server environment variables. There is no analytics, and request bodies are never logged.
