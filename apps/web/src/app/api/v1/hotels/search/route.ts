// Hotel search for the apps: GET with the same query as the website, for example
// /api/v1/hotels/search?destination=Penang&checkin=2027-01-10&checkout=2027-01-13&rooms=2&a1=2&c1=1&ages1=5&a2=1&c2=0
// Each hotel comes with `stay`: the cheapest rooms that fit each group and the full price, taxes included.
import { apiError, apiOk } from "@/lib/api/http";
import { getHotelProvider, toHotelSearch } from "@/lib/hotels";
import { cheapestStay, stayTotal } from "@/lib/hotels/pricing";
import { checkSearch, type Params } from "@/lib/search";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const raw: Params = Object.fromEntries(new URL(request.url).searchParams);
  const { values, errors } = checkSearch("hotels", raw);
  if (Object.keys(errors).length) return apiError(400, "invalid_search", "Check the search.", errors);
  const provider = getHotelProvider();
  if (!provider) return apiError(503, "hotels_unavailable", "Hotel search is not available yet.");
  try {
    const search = toHotelSearch(values);
    const results = await provider.search(search);
    const hotels = results.flatMap((r) => {
      const stay = cheapestStay(r, search.rooms);
      return stay ? [{ hotel: r.hotel, stay: { ...stayTotal(stay), rooms: stay.map((c) => ({ code: c.option.code, name: c.option.name, total: c.price.total })) } }] : [];
    });
    return apiOk({ search: values, testData: provider.testData, hotels });
  } catch (error) {
    console.error("Hotel search failed", error);
    return apiError(502, "supplier_error", "We could not load hotels just now. Try again in a minute.");
  }
}
