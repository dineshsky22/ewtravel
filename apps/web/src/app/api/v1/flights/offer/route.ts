// Checks one offer again before the app shows the chosen fare: the same query as the search plus offer=<id>.
// 404 when it is gone; the app should then search again.
import { apiError, apiOk } from "@/lib/api/http";
import { getFlightProvider, toFlightSearch } from "@/lib/flights";
import { checkSearch, type Params } from "@/lib/search";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const raw: Params = Object.fromEntries(new URL(request.url).searchParams);
  const { values, errors } = checkSearch("flights", raw);
  if (Object.keys(errors).length) return apiError(400, "invalid_search", "Check the search.", errors);
  if (!raw.offer) return apiError(400, "invalid_search", "Say which offer.", { offer: "Required." });
  const provider = getFlightProvider();
  if (!provider) return apiError(503, "flights_unavailable", "Flight search is not available yet.");
  try {
    const offer = await provider.getOffer(toFlightSearch(values), raw.offer);
    if (!offer) return apiError(404, "offer_gone", "This flight is no longer available. Search again.");
    return apiOk({ search: values, testData: provider.testData, offer });
  } catch (error) {
    console.error("Flight offer check failed", error);
    return apiError(502, "supplier_error", "We could not check this flight just now. Try again in a minute.");
  }
}
