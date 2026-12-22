// Flight search for the apps: GET with the same query as the website, for example
// /api/v1/flights/search?trip=return&from=KUL&to=BKK&depart=2027-01-10&return=2027-01-15&adults=1&cabin=economy
// Multi-city: trip=multi&legs=3&from=..&to=..&depart=..&from2=..&to2=..&depart2=..&from3=..
// Sorting and filtering are done in the app on the returned offers, as the website does.
import { apiError, apiOk } from "@/lib/api/http";
import { getFlightProvider, toFlightSearch } from "@/lib/flights";
import { checkSearch, type Params } from "@/lib/search";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const raw: Params = Object.fromEntries(new URL(request.url).searchParams);
  const { values, errors } = checkSearch("flights", raw);
  if (Object.keys(errors).length) return apiError(400, "invalid_search", "Check the search.", errors);
  const provider = getFlightProvider();
  if (!provider) return apiError(503, "flights_unavailable", "Flight search is not available yet.");
  try {
    const offers = await provider.search(toFlightSearch(values));
    return apiOk({ search: values, testData: provider.testData, offers });
  } catch (error) {
    console.error("Flight search failed", error);
    return apiError(502, "supplier_error", "We could not load flights just now. Try again in a minute.");
  }
}
