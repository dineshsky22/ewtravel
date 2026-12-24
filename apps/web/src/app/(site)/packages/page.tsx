import type { Metadata } from "next";
import { ProductLanding } from "@/components/search/product-landing";

export const metadata: Metadata = { title: "Packages | EW Travel" };

export default async function PackagesPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const category = (await searchParams).category;
  return <ProductLanding tab="packages" category={typeof category === "string" ? category : undefined} />;
}
