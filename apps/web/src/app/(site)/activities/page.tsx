import type { Metadata } from "next";
import { ProductLanding } from "@/components/search/product-landing";

export const metadata: Metadata = { title: "Activities | EW Travel" };

export default function ActivitiesPage() {
  return <ProductLanding tab="activities" />;
}
