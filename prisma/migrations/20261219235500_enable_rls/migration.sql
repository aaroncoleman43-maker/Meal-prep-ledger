-- Row Level Security with no policies: Supabase's public REST/GraphQL API (anon and authenticated
-- roles) can read or write none of these tables. The app connects as the table owner through
-- Prisma, which RLS does not restrict, and scopes every query to the signed-in user in code.
ALTER TABLE "User" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Targets" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "BodyProfile" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "WeighIn" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "KitchenProfile" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Recipe" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Ingredient" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Step" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "RecipeUserMeta" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "PlanSlot" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "WeekdayType" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "PantryItem" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "LogEntry" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "DayTypeOverride" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "AiCall" ENABLE ROW LEVEL SECURITY;
