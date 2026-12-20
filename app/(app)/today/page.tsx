import { requireUser } from "@/server/auth";
import { loadAppData } from "@/server/data";
import { TodayView } from "./TodayView";

export const metadata = { title: "Today · Prep Ledger" };
export const dynamic = "force-dynamic";

export default async function TodayPage() {
  const user = await requireUser();
  return <TodayView data={await loadAppData(user)} />;
}
