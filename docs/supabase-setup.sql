-- Prep Ledger: database setup for Supabase
-- Run this ONCE in a new, empty Supabase project:
--   Supabase > SQL Editor > New query > paste everything > Run.
-- It creates every table, turns on Row Level Security, adds the 3 built-in
-- example recipes, and records the migrations so future updates apply cleanly.

BEGIN;

-- Name: public; Type: SCHEMA; Schema: -; Owner: -

-- Name: Activity; Type: TYPE; Schema: public; Owner: -

CREATE TYPE public."Activity" AS ENUM (
    'sed',
    'light',
    'mod',
    'high',
    'athlete'
);

-- Name: DayType; Type: TYPE; Schema: public; Owner: -

CREATE TYPE public."DayType" AS ENUM (
    'training',
    'rest'
);

-- Name: Goal; Type: TYPE; Schema: public; Owner: -

CREATE TYPE public."Goal" AS ENUM (
    'cut',
    'maint',
    'gain'
);

-- Name: MealSlot; Type: TYPE; Schema: public; Owner: -

CREATE TYPE public."MealSlot" AS ENUM (
    'Breakfast',
    'Lunch',
    'Dinner',
    'Snack'
);

-- Name: RecipeSource; Type: TYPE; Schema: public; Owner: -

CREATE TYPE public."RecipeSource" AS ENUM (
    'example',
    'ai',
    'import',
    'copy',
    'manual'
);

-- Name: Sex; Type: TYPE; Schema: public; Owner: -

CREATE TYPE public."Sex" AS ENUM (
    'male',
    'female'
);

-- Name: SourceType; Type: TYPE; Schema: public; Owner: -

CREATE TYPE public."SourceType" AS ENUM (
    'estimate',
    'usda',
    'label'
);

-- Name: Theme; Type: TYPE; Schema: public; Owner: -

CREATE TYPE public."Theme" AS ENUM (
    'system',
    'light',
    'dark'
);

-- Name: Weekday; Type: TYPE; Schema: public; Owner: -

CREATE TYPE public."Weekday" AS ENUM (
    'Mon',
    'Tue',
    'Wed',
    'Thu',
    'Fri',
    'Sat',
    'Sun'
);

-- Name: WeightUnit; Type: TYPE; Schema: public; Owner: -

CREATE TYPE public."WeightUnit" AS ENUM (
    'lb',
    'kg'
);

-- Name: AiCall; Type: TABLE; Schema: public; Owner: -

CREATE TABLE public."AiCall" (
    id text NOT NULL,
    "userId" text NOT NULL,
    route text NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);

-- Name: BodyProfile; Type: TABLE; Schema: public; Owner: -

CREATE TABLE public."BodyProfile" (
    "userId" text NOT NULL,
    "heightCm" double precision NOT NULL,
    age integer NOT NULL,
    sex public."Sex" NOT NULL,
    activity public."Activity" NOT NULL,
    goal public."Goal" NOT NULL
);

-- Name: DayTypeOverride; Type: TABLE; Schema: public; Owner: -

CREATE TABLE public."DayTypeOverride" (
    "userId" text NOT NULL,
    date date NOT NULL,
    type public."DayType" NOT NULL
);

-- Name: Ingredient; Type: TABLE; Schema: public; Owner: -

CREATE TABLE public."Ingredient" (
    id text NOT NULL,
    "recipeId" text NOT NULL,
    "position" integer NOT NULL,
    item text NOT NULL,
    amount text DEFAULT ''::text NOT NULL,
    grams double precision NOT NULL,
    kcal double precision NOT NULL,
    protein double precision NOT NULL,
    carbs double precision NOT NULL,
    fat double precision NOT NULL,
    edited boolean DEFAULT false NOT NULL,
    "sourceType" public."SourceType" DEFAULT 'estimate'::public."SourceType" NOT NULL,
    "fdcId" text
);

-- Name: KitchenProfile; Type: TABLE; Schema: public; Owner: -

CREATE TABLE public."KitchenProfile" (
    "userId" text NOT NULL,
    style text DEFAULT ''::text NOT NULL,
    allergies text DEFAULT ''::text NOT NULL,
    dislikes text DEFAULT ''::text NOT NULL,
    equipment text[] DEFAULT ARRAY[]::text[]
);

-- Name: LogEntry; Type: TABLE; Schema: public; Owner: -

CREATE TABLE public."LogEntry" (
    id text NOT NULL,
    "userId" text NOT NULL,
    date date NOT NULL,
    name text NOT NULL,
    "recipeId" text,
    servings double precision,
    grams double precision,
    slot public."MealSlot",
    kcal double precision NOT NULL,
    protein double precision NOT NULL,
    carbs double precision NOT NULL,
    fat double precision NOT NULL,
    "fromBatch" double precision,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);

-- Name: PantryItem; Type: TABLE; Schema: public; Owner: -

CREATE TABLE public."PantryItem" (
    "userId" text NOT NULL,
    key text NOT NULL,
    have boolean DEFAULT true NOT NULL
);

-- Name: PlanSlot; Type: TABLE; Schema: public; Owner: -

CREATE TABLE public."PlanSlot" (
    "userId" text NOT NULL,
    weekday public."Weekday" NOT NULL,
    slot public."MealSlot" NOT NULL,
    "recipeId" text NOT NULL,
    servings double precision NOT NULL
);

-- Name: Recipe; Type: TABLE; Schema: public; Owner: -

CREATE TABLE public."Recipe" (
    id text NOT NULL,
    "userId" text,
    source public."RecipeSource" NOT NULL,
    name text NOT NULL,
    servings integer NOT NULL,
    "prepMinutes" integer DEFAULT 0 NOT NULL,
    "cookMinutes" integer DEFAULT 0 NOT NULL,
    equipment text[] DEFAULT ARRAY[]::text[],
    "storageFridgeDays" integer,
    "storageFreezer" text,
    "storageReheat" text,
    tips text[] DEFAULT ARRAY[]::text[],
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);

-- Name: RecipeUserMeta; Type: TABLE; Schema: public; Owner: -

CREATE TABLE public."RecipeUserMeta" (
    "userId" text NOT NULL,
    "recipeId" text NOT NULL,
    favorite boolean DEFAULT false NOT NULL,
    "cookedWeightG" double precision,
    "batchRemaining" double precision,
    "batchMade" double precision,
    "batchCookedOn" date
);

-- Name: Step; Type: TABLE; Schema: public; Owner: -

CREATE TABLE public."Step" (
    id text NOT NULL,
    "recipeId" text NOT NULL,
    "position" integer NOT NULL,
    title text DEFAULT ''::text NOT NULL,
    text text NOT NULL,
    minutes integer DEFAULT 0 NOT NULL
);

-- Name: Targets; Type: TABLE; Schema: public; Owner: -

CREATE TABLE public."Targets" (
    "userId" text NOT NULL,
    kind public."DayType" NOT NULL,
    kcal integer NOT NULL,
    protein integer NOT NULL,
    carbs integer NOT NULL,
    fat integer NOT NULL
);

-- Name: User; Type: TABLE; Schema: public; Owner: -

CREATE TABLE public."User" (
    id text NOT NULL,
    email text NOT NULL,
    timezone text DEFAULT 'America/New_York'::text NOT NULL,
    "weightUnit" public."WeightUnit" DEFAULT 'lb'::public."WeightUnit" NOT NULL,
    "restDaysOn" boolean DEFAULT false NOT NULL,
    "adaptSnoozeUntil" date,
    theme public."Theme" DEFAULT 'system'::public."Theme" NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);

-- Name: WeekdayType; Type: TABLE; Schema: public; Owner: -

CREATE TABLE public."WeekdayType" (
    "userId" text NOT NULL,
    weekday public."Weekday" NOT NULL,
    type public."DayType" NOT NULL
);

-- Name: WeighIn; Type: TABLE; Schema: public; Owner: -

CREATE TABLE public."WeighIn" (
    "userId" text NOT NULL,
    date date NOT NULL,
    "weightLb" double precision NOT NULL
);

-- Name: _prisma_migrations; Type: TABLE; Schema: public; Owner: -

CREATE TABLE public._prisma_migrations (
    id character varying(36) NOT NULL,
    checksum character varying(64) NOT NULL,
    finished_at timestamp with time zone,
    migration_name character varying(255) NOT NULL,
    logs text,
    rolled_back_at timestamp with time zone,
    started_at timestamp with time zone DEFAULT now() NOT NULL,
    applied_steps_count integer DEFAULT 0 NOT NULL
);

-- Data for Name: AiCall; Type: TABLE DATA; Schema: public; Owner: -

-- Data for Name: BodyProfile; Type: TABLE DATA; Schema: public; Owner: -

-- Data for Name: DayTypeOverride; Type: TABLE DATA; Schema: public; Owner: -

-- Data for Name: Ingredient; Type: TABLE DATA; Schema: public; Owner: -

INSERT INTO public."Ingredient" VALUES
	('cmxwjx3kr0000gb7dc6zl3eo9', 'ex-burrito', 0, 'Chicken breast, raw', '2.2 lb', 1000, 1200, 225, 0, 26, false, 'estimate', NULL),
	('cmxwjx3kr0001gb7dmy9i147e', 'ex-burrito', 1, 'White rice, dry', '2 cups', 375, 1369, 26.6, 300, 2.5, false, 'estimate', NULL),
	('cmxwjx3kr0002gb7ddud53ets', 'ex-burrito', 2, 'Black beans, canned, drained', '2 cans', 480, 547, 36, 98, 2, false, 'estimate', NULL),
	('cmxwjx3kr0003gb7dynkllgka', 'ex-burrito', 3, 'Corn, frozen', '2 cups', 300, 264, 10, 56, 4, false, 'estimate', NULL),
	('cmxwjx3kr0004gb7dhj7hxiwv', 'ex-burrito', 4, 'Pico de gallo', '1 cup', 250, 90, 4, 18, 0.5, false, 'estimate', NULL),
	('cmxwjx3kr0005gb7ds49f0ssj', 'ex-burrito', 5, 'Olive oil', '1 tbsp', 15, 133, 0, 0, 15, false, 'estimate', NULL),
	('cmxwjx3kr0006gb7dk1jvl8zz', 'ex-burrito', 6, 'Lime, cilantro, taco seasoning', 'to taste', 40, 30, 1, 7, 0, false, 'estimate', NULL),
	('cmxwjx3l6000cgb7d0bky5l4w', 'ex-oats', 0, 'Rolled oats', '2½ cups', 250, 948, 33, 169, 16, false, 'estimate', NULL),
	('cmxwjx3l6000dgb7d5amj9w8f', 'ex-oats', 1, 'Nonfat Greek yogurt', '2 cups', 500, 295, 51, 18, 2, false, 'estimate', NULL),
	('cmxwjx3l6000egb7do3tchp3s', 'ex-oats', 2, 'Whey protein powder', '5 scoops', 150, 600, 120, 15, 7.5, false, 'estimate', NULL),
	('cmxwjx3l6000fgb7dvawcukww', 'ex-oats', 3, 'Unsweetened almond milk', '2½ cups', 600, 90, 3.5, 2, 6.5, false, 'estimate', NULL),
	('cmxwjx3l6000ggb7daprvaa6z', 'ex-oats', 4, 'Chia seeds', '5 tbsp', 50, 243, 8, 21, 15.5, false, 'estimate', NULL),
	('cmxwjx3l6000hgb7d1y7r3oj3', 'ex-oats', 5, 'Blueberries, frozen', '2⅔ cups', 400, 204, 1.7, 49, 2, false, 'estimate', NULL),
	('cmxwjx3lg000mgb7dae0demki', 'ex-chili', 0, 'Ground turkey 93% lean, raw', '2 lb', 900, 1350, 168, 0, 75, false, 'estimate', NULL),
	('cmxwjx3lg000ngb7dhli3gaxy', 'ex-chili', 1, 'Kidney beans, canned, drained', '2 cans', 480, 610, 42, 109, 2.4, false, 'estimate', NULL),
	('cmxwjx3lg000ogb7d6476l6so', 'ex-chili', 2, 'Crushed tomatoes', '28 oz can', 800, 256, 13, 58, 2, false, 'estimate', NULL),
	('cmxwjx3lg000pgb7dgeqm8w7m', 'ex-chili', 3, 'Yellow onion', '1 large', 200, 80, 2, 19, 0, false, 'estimate', NULL),
	('cmxwjx3lg000qgb7ddf06imwu', 'ex-chili', 4, 'Bell peppers', '2', 300, 78, 3, 18, 1, false, 'estimate', NULL),
	('cmxwjx3lg000rgb7dwe5g443c', 'ex-chili', 5, 'Olive oil', '1 tbsp', 15, 133, 0, 0, 15, false, 'estimate', NULL),
	('cmxwjx3lg000sgb7devad67a9', 'ex-chili', 6, 'Garlic, chili powder, cumin', 'to taste', 30, 85, 4, 15, 2, false, 'estimate', NULL);

-- Data for Name: KitchenProfile; Type: TABLE DATA; Schema: public; Owner: -

-- Data for Name: LogEntry; Type: TABLE DATA; Schema: public; Owner: -

-- Data for Name: PantryItem; Type: TABLE DATA; Schema: public; Owner: -

-- Data for Name: PlanSlot; Type: TABLE DATA; Schema: public; Owner: -

-- Data for Name: Recipe; Type: TABLE DATA; Schema: public; Owner: -

INSERT INTO public."Recipe" VALUES
	('ex-burrito', NULL, 'example', 'Chicken Burrito Bowls', 5, 15, 30, '{"Rice pot","Large skillet","5 meal prep containers"}', 4, 'Freeze up to 2 months without the pico', 'Microwave 2–2½ min with a splash of water, stir halfway', '{"Chicken thighs work too: add about 15 g fat per serving."}', '2026-12-21 00:43:21.812'),
	('ex-oats', NULL, 'example', 'Overnight Protein Oats', 5, 10, 0, '{"5 jars or containers"}', 5, 'Not recommended', 'Eat cold, or microwave 60–90 sec', '{"Add 1 tbsp peanut butter for about +95 kcal and 8 g fat."}', '2026-12-21 00:43:21.832'),
	('ex-chili', NULL, 'example', 'Lean Turkey Chili', 6, 15, 40, '{"Dutch oven or large pot","6 containers"}', 4, 'Freezes well up to 3 months', 'Microwave 2½–3 min, stirring halfway', '{"Top with nonfat Greek yogurt instead of sour cream for extra protein."}', '2026-12-21 00:43:21.843');

-- Data for Name: RecipeUserMeta; Type: TABLE DATA; Schema: public; Owner: -

-- Data for Name: Step; Type: TABLE DATA; Schema: public; Owner: -

INSERT INTO public."Step" VALUES
	('cmxwjx3ks0007gb7do2xbzaun', 'ex-burrito', 0, 'Start the rice', 'Rinse rice until the water runs clear. Combine with 3 cups water and a pinch of salt, bring to a boil, cover, and simmer on low 15 minutes. Rest 5 minutes covered, then fluff with lime juice and chopped cilantro.', 20),
	('cmxwjx3ks0008gb7dllcghqnj', 'ex-burrito', 1, 'Season the chicken', 'Pat chicken dry and slice into even 1-inch strips. Toss with taco seasoning and half the oil.', 5),
	('cmxwjx3ks0009gb7dxv7zum3p', 'ex-burrito', 2, 'Cook the chicken', 'Heat a skillet over medium-high with the rest of the oil. Cook chicken in two batches, 5–6 minutes per batch, turning once, until it reads 165°F inside. Rest 5 minutes, then dice.', 15),
	('cmxwjx3ks000agb7dyb8ubsez', 'ex-burrito', 3, 'Warm beans and corn', 'In the same pan, cook drained beans and frozen corn 4–5 minutes until hot and lightly charred.', 5),
	('cmxwjx3ks000bgb7d7sergf6u', 'ex-burrito', 4, 'Portion', 'Divide rice, chicken, and bean-corn mix evenly across 5 containers (weigh the total batch and divide by 5 for accuracy). Pack pico in small cups so it stays fresh.', 5),
	('cmxwjx3l7000igb7d2oxmgj75', 'ex-oats', 0, 'Mix the base', 'In a large bowl, whisk almond milk and protein powder until smooth, then stir in yogurt.', 3),
	('cmxwjx3l7000jgb7di90srggn', 'ex-oats', 1, 'Add oats and chia', 'Stir in oats and chia seeds until no dry pockets remain.', 2),
	('cmxwjx3l7000kgb7dv45pq50f', 'ex-oats', 2, 'Portion and top', 'Divide evenly into 5 jars and top each with about 80 g blueberries.', 5),
	('cmxwjx3l7000lgb7di7axizqt', 'ex-oats', 3, 'Chill', 'Refrigerate at least 6 hours or overnight. Stir before eating.', 0),
	('cmxwjx3lh000tgb7ddbdznvms', 'ex-chili', 0, 'Soften the vegetables', 'Heat oil in a pot over medium. Cook diced onion and peppers 6–7 minutes until soft; add minced garlic for the last minute.', 8),
	('cmxwjx3lh000ugb7dtc4vadyf', 'ex-chili', 1, 'Brown the turkey', 'Raise heat to medium-high, add turkey and break it up. Cook 7–8 minutes until no pink remains (165°F). Stir in spices for 1 minute.', 9),
	('cmxwjx3lh000vgb7d544our42', 'ex-chili', 2, 'Simmer', 'Add crushed tomatoes, beans, and 1 cup water. Bring to a simmer, then cook uncovered 25 minutes, stirring occasionally, until thick.', 25),
	('cmxwjx3lh000wgb7dr3ztre99', 'ex-chili', 3, 'Cool and portion', 'Season to taste. Cool 15 minutes, then ladle evenly into 6 containers (about 2 cups each).', 5);

-- Data for Name: Targets; Type: TABLE DATA; Schema: public; Owner: -

-- Data for Name: User; Type: TABLE DATA; Schema: public; Owner: -

-- Data for Name: WeekdayType; Type: TABLE DATA; Schema: public; Owner: -

-- Data for Name: WeighIn; Type: TABLE DATA; Schema: public; Owner: -

-- Data for Name: _prisma_migrations; Type: TABLE DATA; Schema: public; Owner: -

INSERT INTO public._prisma_migrations VALUES
	('91c16848-294e-47c7-bc62-cf207fd53981', 'c9b193a43162e6841c5e786d94069501a3298e795ac6f672a8d53647cb051867', '2026-12-21 00:43:19.614873+00', '20261219235440_init', NULL, NULL, '2026-12-21 00:43:19.577127+00', 1),
	('d08a19e9-c875-477c-a323-e283f3bd56f9', 'cd3e9da4e312a354ed026846edcb26e5cfe71be4b5e2a2f6ccfd1dd5457d7358', '2026-12-21 00:43:19.618806+00', '20261219235500_enable_rls', NULL, NULL, '2026-12-21 00:43:19.615295+00', 1);

-- Name: AiCall AiCall_pkey; Type: CONSTRAINT; Schema: public; Owner: -

ALTER TABLE ONLY public."AiCall"
    ADD CONSTRAINT "AiCall_pkey" PRIMARY KEY (id);

-- Name: BodyProfile BodyProfile_pkey; Type: CONSTRAINT; Schema: public; Owner: -

ALTER TABLE ONLY public."BodyProfile"
    ADD CONSTRAINT "BodyProfile_pkey" PRIMARY KEY ("userId");

-- Name: DayTypeOverride DayTypeOverride_pkey; Type: CONSTRAINT; Schema: public; Owner: -

ALTER TABLE ONLY public."DayTypeOverride"
    ADD CONSTRAINT "DayTypeOverride_pkey" PRIMARY KEY ("userId", date);

-- Name: Ingredient Ingredient_pkey; Type: CONSTRAINT; Schema: public; Owner: -

ALTER TABLE ONLY public."Ingredient"
    ADD CONSTRAINT "Ingredient_pkey" PRIMARY KEY (id);

-- Name: KitchenProfile KitchenProfile_pkey; Type: CONSTRAINT; Schema: public; Owner: -

ALTER TABLE ONLY public."KitchenProfile"
    ADD CONSTRAINT "KitchenProfile_pkey" PRIMARY KEY ("userId");

-- Name: LogEntry LogEntry_pkey; Type: CONSTRAINT; Schema: public; Owner: -

ALTER TABLE ONLY public."LogEntry"
    ADD CONSTRAINT "LogEntry_pkey" PRIMARY KEY (id);

-- Name: PantryItem PantryItem_pkey; Type: CONSTRAINT; Schema: public; Owner: -

ALTER TABLE ONLY public."PantryItem"
    ADD CONSTRAINT "PantryItem_pkey" PRIMARY KEY ("userId", key);

-- Name: PlanSlot PlanSlot_pkey; Type: CONSTRAINT; Schema: public; Owner: -

ALTER TABLE ONLY public."PlanSlot"
    ADD CONSTRAINT "PlanSlot_pkey" PRIMARY KEY ("userId", weekday, slot);

-- Name: RecipeUserMeta RecipeUserMeta_pkey; Type: CONSTRAINT; Schema: public; Owner: -

ALTER TABLE ONLY public."RecipeUserMeta"
    ADD CONSTRAINT "RecipeUserMeta_pkey" PRIMARY KEY ("userId", "recipeId");

-- Name: Recipe Recipe_pkey; Type: CONSTRAINT; Schema: public; Owner: -

ALTER TABLE ONLY public."Recipe"
    ADD CONSTRAINT "Recipe_pkey" PRIMARY KEY (id);

-- Name: Step Step_pkey; Type: CONSTRAINT; Schema: public; Owner: -

ALTER TABLE ONLY public."Step"
    ADD CONSTRAINT "Step_pkey" PRIMARY KEY (id);

-- Name: Targets Targets_pkey; Type: CONSTRAINT; Schema: public; Owner: -

ALTER TABLE ONLY public."Targets"
    ADD CONSTRAINT "Targets_pkey" PRIMARY KEY ("userId", kind);

-- Name: User User_pkey; Type: CONSTRAINT; Schema: public; Owner: -

ALTER TABLE ONLY public."User"
    ADD CONSTRAINT "User_pkey" PRIMARY KEY (id);

-- Name: WeekdayType WeekdayType_pkey; Type: CONSTRAINT; Schema: public; Owner: -

ALTER TABLE ONLY public."WeekdayType"
    ADD CONSTRAINT "WeekdayType_pkey" PRIMARY KEY ("userId", weekday);

-- Name: WeighIn WeighIn_pkey; Type: CONSTRAINT; Schema: public; Owner: -

ALTER TABLE ONLY public."WeighIn"
    ADD CONSTRAINT "WeighIn_pkey" PRIMARY KEY ("userId", date);

-- Name: _prisma_migrations _prisma_migrations_pkey; Type: CONSTRAINT; Schema: public; Owner: -

ALTER TABLE ONLY public._prisma_migrations
    ADD CONSTRAINT _prisma_migrations_pkey PRIMARY KEY (id);

-- Name: AiCall_userId_createdAt_idx; Type: INDEX; Schema: public; Owner: -

CREATE INDEX "AiCall_userId_createdAt_idx" ON public."AiCall" USING btree ("userId", "createdAt");

-- Name: Ingredient_recipeId_position_idx; Type: INDEX; Schema: public; Owner: -

CREATE INDEX "Ingredient_recipeId_position_idx" ON public."Ingredient" USING btree ("recipeId", "position");

-- Name: LogEntry_userId_date_idx; Type: INDEX; Schema: public; Owner: -

CREATE INDEX "LogEntry_userId_date_idx" ON public."LogEntry" USING btree ("userId", date);

-- Name: Recipe_userId_idx; Type: INDEX; Schema: public; Owner: -

CREATE INDEX "Recipe_userId_idx" ON public."Recipe" USING btree ("userId");

-- Name: Step_recipeId_position_idx; Type: INDEX; Schema: public; Owner: -

CREATE INDEX "Step_recipeId_position_idx" ON public."Step" USING btree ("recipeId", "position");

-- Name: User_email_key; Type: INDEX; Schema: public; Owner: -

CREATE UNIQUE INDEX "User_email_key" ON public."User" USING btree (email);

-- Name: AiCall AiCall_userId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -

ALTER TABLE ONLY public."AiCall"
    ADD CONSTRAINT "AiCall_userId_fkey" FOREIGN KEY ("userId") REFERENCES public."User"(id) ON UPDATE CASCADE ON DELETE CASCADE;

-- Name: BodyProfile BodyProfile_userId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -

ALTER TABLE ONLY public."BodyProfile"
    ADD CONSTRAINT "BodyProfile_userId_fkey" FOREIGN KEY ("userId") REFERENCES public."User"(id) ON UPDATE CASCADE ON DELETE CASCADE;

-- Name: DayTypeOverride DayTypeOverride_userId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -

ALTER TABLE ONLY public."DayTypeOverride"
    ADD CONSTRAINT "DayTypeOverride_userId_fkey" FOREIGN KEY ("userId") REFERENCES public."User"(id) ON UPDATE CASCADE ON DELETE CASCADE;

-- Name: Ingredient Ingredient_recipeId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -

ALTER TABLE ONLY public."Ingredient"
    ADD CONSTRAINT "Ingredient_recipeId_fkey" FOREIGN KEY ("recipeId") REFERENCES public."Recipe"(id) ON UPDATE CASCADE ON DELETE CASCADE;

-- Name: KitchenProfile KitchenProfile_userId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -

ALTER TABLE ONLY public."KitchenProfile"
    ADD CONSTRAINT "KitchenProfile_userId_fkey" FOREIGN KEY ("userId") REFERENCES public."User"(id) ON UPDATE CASCADE ON DELETE CASCADE;

-- Name: LogEntry LogEntry_recipeId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -

ALTER TABLE ONLY public."LogEntry"
    ADD CONSTRAINT "LogEntry_recipeId_fkey" FOREIGN KEY ("recipeId") REFERENCES public."Recipe"(id) ON UPDATE CASCADE ON DELETE SET NULL;

-- Name: LogEntry LogEntry_userId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -

ALTER TABLE ONLY public."LogEntry"
    ADD CONSTRAINT "LogEntry_userId_fkey" FOREIGN KEY ("userId") REFERENCES public."User"(id) ON UPDATE CASCADE ON DELETE CASCADE;

-- Name: PantryItem PantryItem_userId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -

ALTER TABLE ONLY public."PantryItem"
    ADD CONSTRAINT "PantryItem_userId_fkey" FOREIGN KEY ("userId") REFERENCES public."User"(id) ON UPDATE CASCADE ON DELETE CASCADE;

-- Name: PlanSlot PlanSlot_recipeId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -

ALTER TABLE ONLY public."PlanSlot"
    ADD CONSTRAINT "PlanSlot_recipeId_fkey" FOREIGN KEY ("recipeId") REFERENCES public."Recipe"(id) ON UPDATE CASCADE ON DELETE CASCADE;

-- Name: PlanSlot PlanSlot_userId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -

ALTER TABLE ONLY public."PlanSlot"
    ADD CONSTRAINT "PlanSlot_userId_fkey" FOREIGN KEY ("userId") REFERENCES public."User"(id) ON UPDATE CASCADE ON DELETE CASCADE;

-- Name: RecipeUserMeta RecipeUserMeta_recipeId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -

ALTER TABLE ONLY public."RecipeUserMeta"
    ADD CONSTRAINT "RecipeUserMeta_recipeId_fkey" FOREIGN KEY ("recipeId") REFERENCES public."Recipe"(id) ON UPDATE CASCADE ON DELETE CASCADE;

-- Name: RecipeUserMeta RecipeUserMeta_userId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -

ALTER TABLE ONLY public."RecipeUserMeta"
    ADD CONSTRAINT "RecipeUserMeta_userId_fkey" FOREIGN KEY ("userId") REFERENCES public."User"(id) ON UPDATE CASCADE ON DELETE CASCADE;

-- Name: Recipe Recipe_userId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -

ALTER TABLE ONLY public."Recipe"
    ADD CONSTRAINT "Recipe_userId_fkey" FOREIGN KEY ("userId") REFERENCES public."User"(id) ON UPDATE CASCADE ON DELETE CASCADE;

-- Name: Step Step_recipeId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -

ALTER TABLE ONLY public."Step"
    ADD CONSTRAINT "Step_recipeId_fkey" FOREIGN KEY ("recipeId") REFERENCES public."Recipe"(id) ON UPDATE CASCADE ON DELETE CASCADE;

-- Name: Targets Targets_userId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -

ALTER TABLE ONLY public."Targets"
    ADD CONSTRAINT "Targets_userId_fkey" FOREIGN KEY ("userId") REFERENCES public."User"(id) ON UPDATE CASCADE ON DELETE CASCADE;

-- Name: WeekdayType WeekdayType_userId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -

ALTER TABLE ONLY public."WeekdayType"
    ADD CONSTRAINT "WeekdayType_userId_fkey" FOREIGN KEY ("userId") REFERENCES public."User"(id) ON UPDATE CASCADE ON DELETE CASCADE;

-- Name: WeighIn WeighIn_userId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -

ALTER TABLE ONLY public."WeighIn"
    ADD CONSTRAINT "WeighIn_userId_fkey" FOREIGN KEY ("userId") REFERENCES public."User"(id) ON UPDATE CASCADE ON DELETE CASCADE;

-- Name: AiCall; Type: ROW SECURITY; Schema: public; Owner: -

ALTER TABLE public."AiCall" ENABLE ROW LEVEL SECURITY;

-- Name: BodyProfile; Type: ROW SECURITY; Schema: public; Owner: -

ALTER TABLE public."BodyProfile" ENABLE ROW LEVEL SECURITY;

-- Name: DayTypeOverride; Type: ROW SECURITY; Schema: public; Owner: -

ALTER TABLE public."DayTypeOverride" ENABLE ROW LEVEL SECURITY;

-- Name: Ingredient; Type: ROW SECURITY; Schema: public; Owner: -

ALTER TABLE public."Ingredient" ENABLE ROW LEVEL SECURITY;

-- Name: KitchenProfile; Type: ROW SECURITY; Schema: public; Owner: -

ALTER TABLE public."KitchenProfile" ENABLE ROW LEVEL SECURITY;

-- Name: LogEntry; Type: ROW SECURITY; Schema: public; Owner: -

ALTER TABLE public."LogEntry" ENABLE ROW LEVEL SECURITY;

-- Name: PantryItem; Type: ROW SECURITY; Schema: public; Owner: -

ALTER TABLE public."PantryItem" ENABLE ROW LEVEL SECURITY;

-- Name: PlanSlot; Type: ROW SECURITY; Schema: public; Owner: -

ALTER TABLE public."PlanSlot" ENABLE ROW LEVEL SECURITY;

-- Name: Recipe; Type: ROW SECURITY; Schema: public; Owner: -

ALTER TABLE public."Recipe" ENABLE ROW LEVEL SECURITY;

-- Name: RecipeUserMeta; Type: ROW SECURITY; Schema: public; Owner: -

ALTER TABLE public."RecipeUserMeta" ENABLE ROW LEVEL SECURITY;

-- Name: Step; Type: ROW SECURITY; Schema: public; Owner: -

ALTER TABLE public."Step" ENABLE ROW LEVEL SECURITY;

-- Name: Targets; Type: ROW SECURITY; Schema: public; Owner: -

ALTER TABLE public."Targets" ENABLE ROW LEVEL SECURITY;

-- Name: User; Type: ROW SECURITY; Schema: public; Owner: -

ALTER TABLE public."User" ENABLE ROW LEVEL SECURITY;

-- Name: WeekdayType; Type: ROW SECURITY; Schema: public; Owner: -

ALTER TABLE public."WeekdayType" ENABLE ROW LEVEL SECURITY;

-- Name: WeighIn; Type: ROW SECURITY; Schema: public; Owner: -

ALTER TABLE public."WeighIn" ENABLE ROW LEVEL SECURITY;


COMMIT;
