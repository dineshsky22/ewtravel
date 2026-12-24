import * as Linking from "expo-linking";
import { useLocalSearchParams } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, FlatList, Pressable, StyleSheet, View } from "react-native";
import { Button, Card, Empty, Header, Icon, Pill, T, TestDataNote } from "@/components/ui";
import { API_URL, api, ApiError, money, type Offer, type Slice } from "@/lib/api";
import { duration, pretty, time } from "@/lib/dates";
import { colors, font, radius } from "@/theme";

type Sort = "price" | "fastest" | "earliest";
const total = (o: Offer) => o.fares[0]?.total ?? 0;
const mins = (o: Offer) => o.slices.reduce((a, sl) => a + sl.durationMin, 0);

export default function FlightResults() {
  const params = useLocalSearchParams<Record<string, string>>();
  const query = useMemo(() => new URLSearchParams(Object.entries(params).filter(([, v]) => typeof v === "string") as [string, string][]).toString(), [params]);
  const [offers, setOffers] = useState<Offer[] | null>(null);
  const [testData, setTestData] = useState(false);
  const [error, setError] = useState("");
  const [sort, setSort] = useState<Sort>("price");
  const [open, setOpen] = useState<string | null>(null);

  useEffect(() => {
    api<{ offers: Offer[]; testData: boolean }>(`/api/v1/flights/search?${query}`)
      .then((r) => { setOffers(r.offers); setTestData(r.testData); })
      .catch((e) => setError(e instanceof ApiError ? e.message : "Something went wrong."));
  }, [query]);

  const sorted = useMemo(() => [...(offers ?? [])].sort((a, b) =>
    sort === "price" ? total(a) - total(b) : sort === "fastest" ? mins(a) - mins(b) : (a.slices[0]?.segments[0]?.departLocal ?? "").localeCompare(b.slices[0]?.segments[0]?.departLocal ?? "")), [offers, sort]);
  const travellers = Number(params.adults ?? 1) + Number(params.children ?? 0) + Number(params.infants ?? 0);

  return (
    <View style={{ flex: 1, backgroundColor: colors.sand }}>
      <Header title={`${params.from} → ${params.to}`} subtitle={`${pretty(params.depart ?? "")}${params.return ? ` – ${pretty(params.return)}` : ""} · ${travellers} traveller${travellers > 1 ? "s" : ""}`}>
        <View style={{ flexDirection: "row", gap: 8 }}>
          {([["price", "Cheapest"], ["fastest", "Fastest"], ["earliest", "Earliest"]] as const).map(([k, label]) => (
            <Pressable key={k} onPress={() => setSort(k)} accessibilityRole="button" accessibilityState={{ selected: sort === k }} style={[s.sort, sort === k && s.sortOn]}>
              <T v="label" color={sort === k ? colors.navy : colors.white} style={{ fontSize: 13 }}>{label}</T>
            </Pressable>
          ))}
        </View>
      </Header>
      {error ? <Empty icon="cloud-offline-outline" title="We could not load flights" text={error} /> : !offers ? (
        <View style={{ padding: 40, alignItems: "center", gap: 12 }}><ActivityIndicator color={colors.orange} size="large" /><T color={colors.muted}>Finding the best fares…</T></View>
      ) : (
        <FlatList
          data={sorted}
          keyExtractor={(o) => o.id}
          contentContainerStyle={{ padding: 18, gap: 14, paddingBottom: 40 }}
          ListHeaderComponent={<View style={{ gap: 10 }}>{testData ? <TestDataNote /> : null}<T v="caption" color={colors.muted}>{sorted.length} options · prices for all travellers, taxes included</T></View>}
          ListEmptyComponent={<Empty icon="airplane-outline" title="No flights found" text="Try other dates or a nearby airport." />}
          renderItem={({ item, index }) => (
            <Card flat style={{ gap: 14 }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                <View style={s.carrier}><T v="label" color={colors.white} style={{ fontSize: 12 }}>{item.owner.code}</T></View>
                <T v="label" style={{ flex: 1 }}>{item.owner.name}</T>
                {index === 0 && sort === "price" ? <Pill text="Best price" icon="pricetag" tone="orange" /> : null}
                {index === 0 && sort === "fastest" ? <Pill text="Fastest" icon="flash" tone="green" /> : null}
              </View>
              {item.slices.map((sl, i) => <SliceRow key={i} slice={sl} />)}
              <View style={s.footer}>
                <View>
                  <T v="caption" color={colors.muted}>{item.fares[0]?.name} · from</T>
                  <T v="title" color={colors.navy}>{money(total(item), item.fares[0]?.currency)}</T>
                </View>
                <Pressable onPress={() => setOpen(open === item.id ? null : item.id)} style={s.details} accessibilityRole="button">
                  <T v="label" color={colors.orange}>{open === item.id ? "Hide fares" : `${item.fares.length} fares`}</T>
                  <Icon name={open === item.id ? "chevron-up" : "chevron-down"} size={16} color={colors.orange} />
                </Pressable>
              </View>
              {open === item.id ? (
                <View style={{ gap: 10 }}>
                  {item.fares.map((f) => (
                    <View key={f.code} style={s.fare}>
                      <View style={{ flex: 1, gap: 2 }}>
                        <T v="label">{f.name}</T>
                        <T v="caption" color={colors.muted}>Cabin bag {f.cabinBagKg} kg · {f.checkedBagKg ? `Checked bag ${f.checkedBagKg} kg` : "No checked bag"}</T>
                        <T v="caption" color={f.refunds === "not_allowed" ? colors.danger : colors.success}>{f.refunds === "not_allowed" ? "Non-refundable" : f.refunds === "free" ? "Free refund" : "Refundable with a fee"}</T>
                      </View>
                      <T v="heading" color={colors.navy}>{money(f.total, f.currency)}</T>
                    </View>
                  ))}
                  <Button title="Continue to book" icon="open-outline" kind="dark"
                    onPress={() => Linking.openURL(`${API_URL}/flights/fare?${query}&offer=${encodeURIComponent(item.id)}&fare=${encodeURIComponent(item.fares[0]?.code ?? "")}`)} />
                </View>
              ) : null}
            </Card>
          )}
        />
      )}
    </View>
  );
}

function SliceRow({ slice }: { slice: Slice }) {
  const first = slice.segments[0]!; const last = slice.segments[slice.segments.length - 1]!;
  const stops = slice.segments.length - 1;
  return (
    <View style={s.slice}>
      <View style={{ alignItems: "flex-start" }}>
        <T v="title" style={{ fontSize: 20 }}>{time(first.departLocal)}</T>
        <T v="caption" color={colors.muted}>{slice.from}</T>
      </View>
      <View style={s.path}>
        <T v="caption" color={colors.muted}>{duration(slice.durationMin)}</T>
        <View style={s.track}><View style={s.dot} /><View style={s.dash} /><Icon name="airplane" size={14} color={colors.orange} /></View>
        <T v="caption" color={stops ? colors.danger : colors.success} style={{ fontFamily: font.semibold }}>{stops ? `${stops} stop${stops > 1 ? "s" : ""} · ${slice.segments.slice(0, -1).map((x) => x.to).join(", ")}` : "Direct"}</T>
      </View>
      <View style={{ alignItems: "flex-end" }}>
        <T v="title" style={{ fontSize: 20 }}>{time(last.arriveLocal)}</T>
        <T v="caption" color={colors.muted}>{slice.to}</T>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  sort: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: radius.pill, backgroundColor: "rgba(255,255,255,0.12)" },
  sortOn: { backgroundColor: colors.white },
  carrier: { width: 36, height: 36, borderRadius: 10, backgroundColor: colors.navy, alignItems: "center", justifyContent: "center" },
  slice: { flexDirection: "row", alignItems: "center", gap: 10 },
  path: { flex: 1, alignItems: "center", gap: 4 },
  track: { flexDirection: "row", alignItems: "center", width: "100%", gap: 4 },
  dot: { width: 7, height: 7, borderRadius: 4, borderWidth: 1.5, borderColor: colors.faint },
  dash: { flex: 1, height: 1.5, backgroundColor: colors.line },
  footer: { flexDirection: "row", alignItems: "flex-end", justifyContent: "space-between", borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 12 },
  details: { flexDirection: "row", alignItems: "center", gap: 4, paddingVertical: 6 },
  fare: { flexDirection: "row", alignItems: "center", gap: 12, padding: 12, borderRadius: radius.md, backgroundColor: colors.sand },
});
