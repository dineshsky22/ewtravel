import type { Metadata } from "next";
import { ProductLanding } from "@/components/search/product-landing";

export const metadata: Metadata = { title: "Packages | EW Travel" };

export default function PackagesPage() {
  return <ProductLanding tab="packages" />;
}
