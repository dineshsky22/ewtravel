import type { Metadata } from "next";
import { ProductLanding } from "@/components/search/product-landing";

export const metadata: Metadata = { title: "Flights | EW Travel" };

export default function FlightsPage() {
  return <ProductLanding tab="flights" />;
}
