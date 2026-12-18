import type { Metadata } from "next";
import { ProductLanding } from "@/components/search/product-landing";

export const metadata: Metadata = { title: "Hotels | EW Travel" };

export default function HotelsPage() {
  return <ProductLanding tab="hotels" />;
}
