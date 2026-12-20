import { requireUser } from "@/server/auth";
import { loadAppData } from "@/server/data";
import { BuildView } from "./BuildView";

export const metadata = { title: "Meal builder · Prep Ledger" };
export const dynamic = "force-dynamic";

export default async function BuildPage() {
  const d = await loadAppData(await requireUser());
  return <BuildView d={d} />;
}
