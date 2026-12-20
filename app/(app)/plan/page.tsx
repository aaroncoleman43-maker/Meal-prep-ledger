import { requireUser } from "@/server/auth";
import { loadAppData } from "@/server/data";
import { PlanView } from "./PlanView";

export const metadata = { title: "Prep plan · Prep Ledger" };
export const dynamic = "force-dynamic";

export default async function PlanPage() {
  return <PlanView d={await loadAppData(await requireUser())} />;
}
