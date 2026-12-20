import { requireUser } from "@/server/auth";
import { loadAppData } from "@/server/data";
import { PrepView } from "./PrepView";

export const metadata = { title: "Prep day · Prep Ledger" };
export const dynamic = "force-dynamic";

export default async function PrepPage() {
  return <PrepView d={await loadAppData(await requireUser())} />;
}
