import type { Metadata } from "next";
import { ProductLanding } from "@/components/search/product-landing";

export const metadata: Metadata = { title: "Transport | EW Travel" };

export default function TransportPage() {
  return <ProductLanding tab="transport" />;
}
