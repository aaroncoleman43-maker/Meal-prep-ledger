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
