# Prep Ledger build log

Read this at the start of every session. Newest phase at the bottom.

## Lessons learned (carried over from the prototype)

1. Elements that set their own `display` (like a flex overlay) override the `hidden` attribute; an invisible overlay once blocked every click. Add `[hidden]{display:none!important}` or use conditional rendering.
2. Render the UI right away with defaults, then load data; don't let a save made during loading get overwritten by the load.
3. Have the AI return per-ingredient batch totals and compute per-serving numbers in code; it prevents math errors.
4. Test every flow in a real browser before calling it done.
5. When saving part of a record, merge instead of replacing; the old "Save targets" would have erased body stats.
6. Hand-check calculator math against a known example (185 lb, 5'10", 32, male, moderate, cut → 2,230 kcal, 185 P / 233 C / 62 F).
7. Keyword rules need careful order: "Crushed tomatoes" landed in Produce and "chili powder" matched "garlic" until Canned and Spices were checked before Produce.
8. The week optimizer needs a "stay near 1 serving" penalty (0.03·Σ(s−1)²) or it picks odd portions like ½ lunch and 2½ dinner.
9. In UI tests, scope selectors to the visible screen/modal; hidden example cards can duplicate buttons.
10. Don't rely on files in a temporary workspace; the prototype's source had to be recovered from the published copy once. Commit early and often.

## Phase 0: plan (2026-12-19)

- Read the whole prototype and wrote `docs/PLAN.md`. Committed the prototype to `reference/prep-ledger.html`.
- Ronald's answers: deploy on Vercel + Supabase; open sign-up; grocery stores for Phase 3 are Walmart, ShopRite and Weis.

## Phase 1: port with feature parity (2026-12-19 to 2026-12-20)

### What was built
- Next.js 16 (App Router, TypeScript strict) app with every prototype screen: Today, Meal builder, Prep plan (with auto-fill, import, shopping list), Prep day, Recipes, Recipe detail (Nutrition Facts label, ingredient editing, cooked weight, rebalance, steps with timers, container labels), global timer dock.
- Postgres through Prisma 7 (`prisma/schema.prisma`), one table per idea in the brief. Row Level Security is on for every table with no policies, so Supabase's public API can't read data; the app's server (table owner) does every read and write, always filtered by the signed-in user.
- Sign-in with Supabase magic links. A dev sign-in (`AUTH_MODE=dev`) for local use and tests; it refuses to run on Vercel.
- All math lives in `lib/` as pure functions. AI prompts are copied word for word into `lib/prompts.ts`.
- Six AI routes (`app/api/ai/*`), server-only, with tolerant JSON parsing, zod validation, one retry, per-user limit (30 calls/hour), cancel support, and friendly errors. Totals are always computed in code.
- PWA: manifest, icons, service worker with an offline page. Self-hosted fonts.
- One-time import of the old page's data at `/settings/import` (paste JSON; safe to run twice).
- Tests: 101 unit tests (Vitest) and 16 browser flows run at 1280 px and 390 px (32 Playwright runs), with Claude mocked.

### Decisions and why
- **Fonts are self-hosted** (`@fontsource`) instead of loaded from Google: more private, works offline, and Google Fonts was blocked in the build container.
- **Recipe detail is its own page** on desktop and phone, not a modal. Simpler, and links to a recipe work.
- **Claude models:** `claude-opus-5-5` (standard) and `claude-haiku-5-5` (snacks), set by env vars. Server-side refusal fallbacks are switched on for the Opus/Sonnet/Fable models. Switching `ANTHROPIC_MODEL` to `claude-sonnet-5-5` halves the cost.
- **Offline logging (queue and sync) is skipped** for now; offline you get a clear "You're offline" page and the sync pill says changes won't save.
- **"to taste" items show "on hand"** in the shopping list. The prototype only checked the name; the brief's rule needs the amount too, so `buyHint` now takes it.
- **Auto-fill accuracy:** with the exact formula and the three examples, days land 2.0% from calorie targets at the calculator's example targets (2,230 / 185 / 233 / 62), but 3.5% at the default 2,200 / 180 / 220 / 70, because the examples are protein-heavy and the formula weighs protein too. The formula was kept as specified; the test uses the calculator targets (< 3%) and checks the default stays under 4%.
- **Old-app import** replaces targets, body stats, kitchen and plan; adds recipes (reused by name), weigh-ins and logged days (days already logged here are skipped).
- E2E tests build into `.next-e2e` so they can run while `next dev` is running.

### Lessons learned
11. zod 4: `z.unknown().transform(...)` fails on a missing key ("expected nonoptional"). Use `z.unknown().optional().transform(...)` for tolerant AI parsing.
12. After an AI route changes saved data (import, steps, rebalance), call `router.refresh()`; server actions revalidate on their own but plain API routes don't. The import test caught a plan grid that didn't update.
13. Next 16 renamed middleware to `proxy.ts`, and `next dev` writes `AGENTS.md`. Commit it so the tree stays clean.
14. React's lint rule forbids `setState` directly inside an effect; do the timer "done" check inside the interval callback instead.
15. Check what a helper prints before asserting on it: weights show as "185 lb", not "185.0 lb".

## After Phase 1: sign-in loop fix (2026-12-21)

- Ronald's shared users kept landing back on the sign-in page. Reproduced it with a real Supabase Auth server (GoTrue v2.180 in Docker, a local SMTP sink, and a small proxy for `/auth/v1`), testing a brand-new user and a returning user.
- Causes: (1) Supabase's default link uses PKCE, so it only works in the browser that asked for it; tapping it in a phone's mail app opens another browser and the code can't be exchanged. (2) When the Redirect URL doesn't match the allow list, Supabase sends the code to the Site URL root, which the app ignored. (3) The proxy refreshed session cookies on the response but not the request, so pages in the same request could still see an expired session.
- Fixes: the proxy forwards `?code`/`?token_hash` from any page to `/auth/callback` and updates request cookies on refresh. The callback accepts `token_hash` links (`verifyOtp`) as well as `code` links, and the login page explains failed links. The setup guide now has Ronald change the **Confirm signup** and **Magic Link** email templates to `{{ .SiteURL }}/auth/callback?token_hash={{ .TokenHash }}&type=email`. Verified: new and returning users sign in from a different browser with that template.

### Lessons learned
16. Test sign-in against a real auth server, with the email link opened in a second browser, before calling it done. Magic links are often opened on another device.
