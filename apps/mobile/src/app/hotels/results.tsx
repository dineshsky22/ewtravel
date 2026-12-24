import * as Linking from "expo-linking";
import { LinearGradient } from "expo-linear-gradient";
import { useLocalSearchParams } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, FlatList, Pressable, StyleSheet, View } from "react-native";
import { Card, Empty, Header, Icon, Pill, T, TestDataNote } from "@/components/ui";
import { API_URL, api, ApiError, money, type HotelHit } from "@/lib/api";
import { nights, pretty } from "@/lib/dates";
import { colors, font, radius } from "@/theme";

const TINTS: [string, string][] = [["#0E5E8C", "#0B1F3A"], ["#7C3AED", "#312E81"], ["#0F8A5F", "#064E3B"], ["#C2410C", "#7C2D12"], ["#BE185D", "#500724"], ["#B45309", "#451A03"]];
const AMENITY: Record<string, string> = { pool: "Pool", wifi: "Free Wi-Fi", parking: "Parking", gym: "Gym", spa: "Spa", restaurant: "Restaurant", shuttle: "Airport shuttle", family: "Family rooms", beach: "Beach access" };
type Sort = "recommended" | "price" | "rating";

export default function HotelResults() {
  const params = useLocalSearchParams<Record<string, string>>();
  const query = useMemo(() => new URLSearchParams(Object.entries(params).filter(([, v]) => typeof v === "string") as [string, string][]).toString(), [params]);
  const [hits, setHits] = useState<HotelHit[] | null>(null);
  const [testData, setTestData] = useState(false);
  const [error, setError] = useState("");
  const [sort, setSort] = useState<Sort>("recommended");

  useEffect(() => {
    api<{ hotels: HotelHit[]; testData: boolean }>(`/api/v1/hotels/search?${query}`)
      .then((r) => { setHits(r.hotels); setTestData(r.testData); })
      .catch((e) => setError(e instanceof ApiError ? e.message : "Something went wrong."));
  }, [query]);

  const list = useMemo(() => {
    const l = [...(hits ?? [])];
    if (sort === "price") l.sort((a, b) => a.stay.total - b.stay.total);
    if (sort === "rating") l.sort((a, b) => b.hotel.rating - a.hotel.rating);
    return l;
  }, [hits, sort]);
  const n = nights(params.checkin ?? "", params.checkout ?? "");
  const guests = Number(params.a1 ?? 2) + Number(params.c1 ?? 0);

  return (
    <View style={{ flex: 1, backgroundColor: colors.sand }}>
      <Header title={params.destination ?? "Hotels"} subtitle={`${pretty(params.checkin ?? "")} – ${pretty(params.checkout ?? "")} · ${n} night${n > 1 ? "s" : ""} · ${guests} guest${guests > 1 ? "s" : ""}`}>
        <View style={{ flexDirection: "row", gap: 8 }}>
          {([["recommended", "Recommended"], ["price", "Lowest price"], ["rating", "Top rated"]] as const).map(([k, label]) => (
            <Pressable key={k} onPress={() => setSort(k)} accessibilityRole="button" accessibilityState={{ selected: sort === k }} style={[s.sort, sort === k && s.sortOn]}>
              <T v="label" color={sort === k ? colors.navy : colors.white} style={{ fontSize: 13 }}>{label}</T>
            </Pressable>
          ))}
        </View>
      </Header>
      {error ? <Empty icon="cloud-offline-outline" title="We could not load hotels" text={error} /> : !hits ? (
        <View style={{ padding: 40, alignItems: "center", gap: 12 }}><ActivityIndicator color={colors.orange} size="large" /><T color={colors.muted}>Finding great stays…</T></View>
      ) : (
        <FlatList
          data={list}
          keyExtractor={(h) => h.hotel.id}
          contentContainerStyle={{ padding: 18, gap: 16, paddingBottom: 40 }}
          ListHeaderComponent={<View style={{ gap: 10 }}>{testData ? <TestDataNote /> : null}<T v="caption" color={colors.muted}>{list.length} stays · price for the whole stay, taxes included</T></View>}
          ListEmptyComponent={<Empty icon="bed-outline" title="No hotels found" text="Try another city or different dates." />}
          renderItem={({ item, index }) => {
            const h = item.hotel; const tint = TINTS[index % TINTS.length]!;
            return (
              <Pressable onPress={() => Linking.openURL(`${API_URL}/hotels/${h.id}?${query}`)} accessibilityRole="button" accessibilityLabel={`${h.name}, ${money(item.stay.total, h.currency)}`}>
                <Card flat style={{ padding: 0, overflow: "hidden" }}>
                  <LinearGradient colors={tint} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={s.cover}>
                    <Icon name="business" size={90} color="rgba(255,255,255,0.12)" style={{ position: "absolute", right: 10, bottom: -10 }} />
                    <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
                      <Pill text={`${"★".repeat(h.stars)}`} tone="dark" />
                      <View style={s.score}><T v="label" color={colors.white}>{h.rating.toFixed(1)}</T></View>
                    </View>
                    <T v="title" color={colors.white} numberOfLines={2} style={{ marginTop: "auto" }}>{h.name}</T>
                  </LinearGradient>
                  <View style={{ padding: 16, gap: 10 }}>
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                      <Icon name="location" size={14} color={colors.orange} />
                      <T v="caption" color={colors.muted} style={{ flex: 1 }}>{h.area} · {h.distanceKm.toFixed(1)} km from centre · {h.reviews.toLocaleString()} reviews</T>
                    </View>
                    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                      {h.amenities.slice(0, 4).map((a) => <Pill key={a} text={AMENITY[a] ?? a} />)}
                    </View>
                    <View style={s.footer}>
                      <View style={{ flex: 1 }}>
                        <T v="caption" color={colors.muted} numberOfLines={1}>{item.stay.rooms.map((r) => r.name).join(", ")}</T>
                        <T v="title" color={colors.navy}>{money(item.stay.total, h.currency)}</T>
                        <T v="caption" color={colors.muted}>{n} night{n > 1 ? "s" : ""}, taxes included{item.stay.atHotel ? ` · + ${money(item.stay.atHotel, h.currency)} at the hotel` : ""}</T>
                      </View>
                      <View style={s.cta}><T v="label" color={colors.white}>Rooms</T><Icon name="arrow-forward" size={14} color={colors.white} /></View>
                    </View>
                  </View>
                </Card>
              </Pressable>
            );
          }}
        />
      )}
    </View>
  );
}

const s = StyleSheet.create({
  sort: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: radius.pill, backgroundColor: "rgba(255,255,255,0.12)" },
  sortOn: { backgroundColor: colors.white },
  cover: { height: 150, padding: 16 },
  score: { backgroundColor: colors.success, borderRadius: 10, paddingHorizontal: 9, paddingVertical: 4 },
  footer: { flexDirection: "row", alignItems: "flex-end", gap: 12, borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 12 },
  cta: { flexDirection: "row", alignItems: "center", gap: 6, backgroundColor: colors.orange, paddingHorizontal: 14, paddingVertical: 10, borderRadius: radius.md, fontFamily: font.bold },
});
