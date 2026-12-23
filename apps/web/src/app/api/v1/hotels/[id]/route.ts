// One hotel with its rooms for a search, for the apps. Same query as the search. Each room says whether it fits each group.
import { apiError, apiOk } from "@/lib/api/http";
import { getHotelProvider, toHotelSearch } from "@/lib/hotels";
import { fitProblem, priceRoom } from "@/lib/hotels/pricing";
import { checkSearch, type Params } from "@/lib/search";

export const dynamic = "force-dynamic";

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const raw: Params = Object.fromEntries(new URL(request.url).searchParams);
  const { values, errors } = checkSearch("hotels", raw);
  if (Object.keys(errors).length) return apiError(400, "invalid_search", "Check the search.", errors);
  const provider = getHotelProvider();
  if (!provider) return apiError(503, "hotels_unavailable", "Hotel search is not available yet.");
  const search = toHotelSearch(values);
  const result = await provider.getHotel(search, (await params).id);
  if (!result) return apiError(404, "not_found", "Hotel not found.");
  return apiOk({
    search: values,
    testData: provider.testData,
    hotel: result.hotel,
    rooms: result.rooms.map((o) => ({
      ...o,
      groups: search.rooms.map((g) => {
        const problem = fitProblem(o, g);
        return problem ? { fits: false, reason: problem } : { fits: true, price: priceRoom(o, g, result.hotel.taxes) };
      }),
    })),
  });
}
