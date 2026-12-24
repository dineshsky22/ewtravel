// The assistant with Claude, when ANTHROPIC_API_KEY is set. Claude can only search EW Travel's listings;
// emergency questions never reach it (see service.ts).
import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import type { Locale } from "@/lib/i18n";
import { searchListings, type Listing } from "./listings";

export const MODEL = process.env.ASSISTANT_MODEL || "claude-opus-5-6";

const SYSTEM = `You are the travel assistant on the website and app of EW Travel (East West Travel Sdn. Bhd.), a travel agency in Malaysia.
You help people choose destinations, plan day-by-day itineraries, think about budgets and pick activities.

Rules:
- Use the search_listings tool to find EW Travel's own packages, hotels, activities and transport before suggesting anything bookable. Mention a listing only if the tool returned it, by its exact title. The page shows those listings as links, so do not write any web addresses.
- Prices of listings come only from the tool. Any other cost (meals, local transport, entry fees, total budget) must be a rough range in RM followed by "(estimate)".
- Never give phone numbers, emergency numbers, embassy contacts or other contact details, not even well-known ones. For any safety or emergency matter, tell the person to open the SOS page, which has checked official numbers.
- You cannot book, take payments or see bookings. For those, point to the booking pages or My bookings.
- Answer in the person's language (English or Bahasa Malaysia). Keep answers short: under 250 words, plain text, one line per day for itineraries.`;

const TOOLS: Anthropic.Beta.BetaTool[] = [{
  name: "search_listings",
  description: "Search EW Travel's published listings (holiday packages, hotels, activities, transport) by destination, theme or keywords. Returns titles, types, destinations, lengths and prices.",
  strict: true,
  input_schema: {
    type: "object",
    properties: {
      query: { type: "string", description: "Destination or keywords, for example \"Bali beach\" or \"Tokyo\"." },
      type: { type: "string", enum: ["any", "package", "hotel", "activity", "transport"] },
    },
    required: ["query", "type"],
    additionalProperties: false,
  },
}];

let client: Anthropic | null = null;
export const claudeEnabled = () => !!process.env.ANTHROPIC_API_KEY;

export async function claudeAnswer(history: { role: "user" | "assistant"; content: string }[], locale: Locale): Promise<{ text: string; listings: Listing[] }> {
  client ??= new Anthropic();
  const messages: Anthropic.Beta.BetaMessageParam[] = history.map((m) => ({ role: m.role, content: m.content }));
  const found = new Map<string, Listing>();
  for (let round = 0; round < 4; round++) {
    const response = await client.beta.messages.create({
      model: MODEL,
      max_tokens: 4000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: { effort: "low" },
      system: [
        { type: "text", text: SYSTEM, cache_control: { type: "ephemeral" } },
        { type: "text", text: `The person is using the site in ${locale === "ms" ? "Bahasa Malaysia" : "English"}.` },
      ],
      tools: TOOLS,
      messages,
    });
    if (response.stop_reason === "tool_use") {
      messages.push({ role: "assistant", content: response.content });
      const results: Anthropic.Beta.BetaToolResultBlockParam[] = [];
      for (const block of response.content) {
        if (block.type !== "tool_use") continue;
        const input = block.input as { query?: unknown; type?: unknown };
        const hits = typeof input.query === "string" ? await searchListings(input.query.slice(0, 200), typeof input.type === "string" ? input.type : "any") : [];
        for (const h of hits) found.set(h.url, h);
        results.push({ type: "tool_result", tool_use_id: block.id, content: JSON.stringify(hits.map(({ url: _url, ...h }) => h)) });
      }
      messages.push({ role: "user", content: results });
      continue;
    }
    if (response.stop_reason === "refusal") return { text: locale === "ms" ? "Maaf, saya tidak dapat membantu dengan itu." : "Sorry, I cannot help with that.", listings: [] };
    const text = response.content.filter((b): b is Anthropic.Beta.BetaTextBlock => b.type === "text").map((b) => b.text).join("\n").trim();
    // Show only the listings Claude actually named.
    const named = [...found.values()].filter((l) => text.toLowerCase().includes(l.title.toLowerCase()));
    return { text, listings: named.length ? named : [...found.values()].slice(0, 4) };
  }
  throw new Error("assistant: too many tool rounds");
}
