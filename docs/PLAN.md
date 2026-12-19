# Prep Ledger: build plan

Status: **draft, waiting for Ronald's OK.** No app code is written until then.

Source of truth: `reference/prep-ledger.html` (the prototype, read in full) plus the brief. Where they disagree, the brief wins.

## 1. Stack

| Part | Choice | Why |
|---|---|---|
| App | Next.js (App Router, current stable) + TypeScript strict | As briefed |
| Styling | One global stylesheet with the prototype's CSS variables, plus CSS Modules per screen | Lets me port the prototype's CSS almost line for line |
| Fonts | Bricolage Grotesque, Figtree, IBM Plex Mono, **self-hosted** via `@fontsource` packages | Same fonts, but no request to Google from your phone (privacy, and it works offline in the PWA) |
| Database | Postgres on Supabase, accessed with **Prisma** | As briefed; Prisma's schema file is the easiest to read |
| Auth | Supabase Auth, email magic link | As briefed |
| AI | Anthropic Messages API from server routes only. `ANTHROPIC_MODEL` (standard) and `ANTHROPIC_MODEL_FAST` (snacks). I'll confirm current model IDs in Anthropic's docs when wiring it up | As briefed |
| Validation | zod on every API input and every AI reply | As briefed |
| Tests | Vitest (all of `lib/`), Playwright at 1280 px and 390 px, Anthropic mocked | As briefed |
| Hosting | Vercel + Supabase | Default, see question 1 |

One security note: Prisma connects as the database owner, which skips Supabase's Row Level Security. So every query goes through one helper that always adds `where userId = <signed-in user>`, and I'll also turn RLS on with no public policies so Supabase's public API can't read the tables at all.

## 2. Folders

```
app/
  (auth)/login/page.tsx               magic-link sign in
  (app)/layout.tsx                    header tabs, bottom bar, sync pill, timer dock, toasts
  (app)/today/page.tsx
  (app)/build/page.tsx
  (app)/plan/page.tsx                 week grid, auto-fill, import, shopping list
  (app)/plan/prep/page.tsx            prep day
  (app)/recipes/page.tsx
  (app)/recipes/[id]/page.tsx         recipe detail (page on phone, modal over the list on desktop)
  (app)/settings/import/page.tsx      one-time import of prototype data
  api/ai/{recipe,steps,import,rebalance,timeline,snacks}/route.ts
  api/nutrition/search/route.ts       Phase 2
  api/grocery/...                     Phase 3
  manifest.ts, offline/page.tsx       PWA
lib/            pure functions only (no database, no React)
  nutrition.ts  targets.ts  adaptive.ts  optimizer.ts  shopping.ts
  scorecard.ts  leftovers.ts  dates.ts  prompts.ts  schemas.ts  ai-parse.ts
server/         database and AI access (imports lib/)
  db.ts  auth.ts  anthropic.ts  rate-limit.ts  actions/*.ts
components/     Ring, MacroBars, NutritionLabel, IngredientTable, StepList, TimerDock, Toast, ...
prisma/schema.prisma, prisma/seed.ts (the 3 examples, copied exactly)
tests/unit/*.test.ts, tests/e2e/*.spec.ts, tests/mocks/anthropic.ts
docs/BUILD_LOG.md, docs/PLAN.md, reference/prep-ledger.html
.env.example, README.md
```

## 3. Data model

The brief's model, kept as written, with these small additions or clarifications:

- **UserSettings** (one row per user): `timezone`, `weightUnit`, `restDaysOn`, `adaptSnoozeUntil`, `theme` (`system` | `light` | `dark`).
- **Targets**: two rows per user (`training`, `rest`).
- **BodyProfile, WeighIn, KitchenProfile**: as briefed. Height stored in cm; the form still offers ft/in.
- **Recipe, Ingredient, Step**: as briefed. Examples have `userId = null`, are seeded once, and are read-only (any edit makes a "(my version)" copy).
- **RecipeUserMeta**: favorite, cooked weight, leftovers, per user, works for examples too.
- **PlanSlot, WeekdayType, PantryItem, DayTypeOverride, LogEntry**: as briefed. Log entries copy the macros at log time.
- **AiCall** (new): `userId`, `route`, `createdAt`. Used for the 30-calls-per-hour limit.

All dates are stored as plain local dates (`2026-12-19`) computed in the user's timezone, never UTC timestamps. Nothing is pruned.

## 4. Phases

**Phase 1: port with feature parity** (the big one). Order inside the phase, committing at each step:
1. Project setup, lint, typecheck, test scripts, BUILD_LOG with the 10 lessons.
2. `lib/` math, ported from the prototype, with unit tests (first, because everything else depends on it).
3. Database schema, seed, auth, the per-user query helper.
4. Layout, design tokens, dark mode toggle, navigation, toasts, timers.
5. Today screen, then Recipes + recipe detail, then Meal builder, then Prep plan + prep day.
6. AI routes with tolerant JSON parsing, zod, one retry, cancel, rate limit.
7. PWA (manifest, icons, offline page), prototype import, README.
8. Playwright suite at both widths; then deploy (if chosen).

**Phase 2: verified nutrition (USDA).** **Phase 3: grocery ordering** (research first, then recommend). **Phase 4: polish** (you pick). As in the brief. I stop after each phase for your go.

## 5. Tests

Unit (Vitest), including every case the brief names:
- Calculator: 185 lb, 5'10", 32, male, moderate, cut → BMR 1,795, maintenance 2,783, 2,230 kcal, 185 P / 233 C / 62 F (I've hand-checked this against the prototype's formula). Floors, validation ranges, the >250 lb note.
- Adaptive: 3 weeks of flat weigh-ins + 14 on-target days on a cut → −150 kcal → 2,050 / 180 P / 194 C / 65 F from 2,200 / 180 / 220 / 70. Plus the not-enough-data and not-consistent-enough cases, and snoozes.
- Auto-fill with the 3 examples lands within about 3% of calorie targets; only chosen slots and days change; alternates go on every other day.
- Aisles: "Crushed tomatoes" → Canned, "Garlic, chili powder, cumin" → Spices, "Bell peppers" → Produce; every package-rounding rule.
- Leftovers: 6 → 4 after logging 2 servings, and back to 6 after removing the entry.
- Totals, per serving, cooked vs raw serving grams, the 12% 4/4/9 note, gram scaling on edit, rest-day suggest, `targetsFor`, on-target, streak, scorecard, finish-my-day ranking, 7-day average, local-date keys across midnight and DST, AI JSON parsing (fenced, wrapped, broken).

End to end (Playwright, desktop and phone, AI mocked): log a recipe; log by grams with a cooked weight; log my whole plan; copy yesterday; remove an entry (leftovers restored); auto-fill; shopping list + pantry ticks; edit ingredients; rest-day targets; weigh-in; no horizontal scroll at 390 px on every screen. Selectors scoped to the visible screen (lesson 9).

Tests run against a local Postgres, so they never touch your real data.

## 6. Things I noticed in the prototype

- Your published prototype holds only one small saved record (371 bytes, likely targets or kitchen settings), so there's almost nothing logged to lose. I can read it straight from the published app with your OK, so you won't need to copy and paste anything. I'll still build the small paste-JSON import page, since the brief asks for it.
- Google Fonts: the brief names them; I'll serve the same fonts from the app itself instead of from Google (see stack table).
- Offline logging (queue and sync) is a nice-to-have. I plan to skip it in Phase 1 and ship the offline page only; the app will say clearly when you're offline. Tell me if you want it.
- Browser notifications for timers are new (not in the prototype); I'll ask permission once, from your first timer tap.
