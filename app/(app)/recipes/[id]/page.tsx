import Link from "next/link";
import { notFound } from "next/navigation";
import { metaOf, recipeById } from "@/lib/derive";
import { requireUser } from "@/server/auth";
import { loadAppData } from "@/server/data";
import { RecipeDetail } from "@/components/RecipeDetail";

export const dynamic = "force-dynamic";

export default async function RecipePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ edit?: string }> }) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const d = await loadAppData(await requireUser());
  const r = recipeById(d, id);
  if (!r) notFound();
  return (
    <section className="view">
      <Link className="back" href="/recipes">← All recipes</Link>
      <div className="recipe-page">
        <RecipeDetail key={r.id} recipe={r} ctx={r.source === "example" ? "example" : "saved"} meta={metaOf(d, r.id)} goals={d.targets.training} today={d.today} startEditing={sp.edit === "1"} />
      </div>
    </section>
  );
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  return { title: `Recipe · Prep Ledger`, other: { id: (await params).id } };
}
