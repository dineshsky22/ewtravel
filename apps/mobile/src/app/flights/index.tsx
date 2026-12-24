import { router } from "expo-router";
import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import { AirportField } from "@/components/airport-field";
import { Button, Card, Counter, DateStrip, Header, Icon, T } from "@/components/ui";
import type { Airport } from "@/lib/api";
import { addDays, todayMY } from "@/lib/dates";
import { colors, font, radius } from "@/theme";

const CABINS = [["economy", "Economy"], ["premium", "Premium"], ["business", "Business"], ["first", "First"]] as const;

export default function FlightSearch() {
  const today = todayMY();
  const [trip, setTrip] = useState<"return" | "oneway">("return");
  const [from, setFrom] = useState<Airport | null>({ code: "KUL", city: "Kuala Lumpur", country: "Malaysia" });
  const [to, setTo] = useState<Airport | null>(null);
  const [depart, setDepart] = useState(addDays(today, 14));
  const [back, setBack] = useState(addDays(today, 19));
  const [adults, setAdults] = useState(1);
  const [children, setChildren] = useState(0);
  const [infants, setInfants] = useState(0);
  const [cabin, setCabin] = useState<(typeof CABINS)[number][0]>("economy");
  const [error, setError] = useState("");

  const search = () => {
    if (!from || !to) return setError("Choose where you are flying from and to.");
    if (from.code === to.code) return setError("Choose two different airports.");
    setError("");
    router.push({
      pathname: "/flights/results",
      params: { trip, from: from.code, to: to.code, depart, ...(trip === "return" ? { return: back < depart ? depart : back } : {}), adults: String(adults), children: String(children), infants: String(infants), cabin },
    });
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.sand }}>
      <Header title="Flights" subtitle="Compare fares from airlines around the world">
        <View style={s.toggle}>
          {(["return", "oneway"] as const).map((k) => (
            <Pressable key={k} onPress={() => setTrip(k)} accessibilityRole="button" accessibilityState={{ selected: trip === k }} style={[s.toggleItem, trip === k && s.toggleOn]}>
              <T v="label" color={trip === k ? colors.navy : colors.white}>{k === "return" ? "Return" : "One-way"}</T>
            </Pressable>
          ))}
        </View>
      </Header>
      <ScrollView contentContainerStyle={{ padding: 18, gap: 16, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
        <Card style={{ paddingVertical: 6 }}>
          <AirportField label="From" value={from} onChange={setFrom} icon="airplane-outline" />
          <View style={s.divider}>
            <View style={s.line} />
            <Pressable onPress={() => { setFrom(to); setTo(from); }} accessibilityLabel="Swap airports" style={s.swap}><Icon name="swap-vertical" size={18} color={colors.white} /></Pressable>
          </View>
          <AirportField label="To" value={to} onChange={setTo} icon="location-outline" />
        </Card>
        <Card style={{ gap: 18 }}>
          <DateStrip label="Depart" from={today} value={depart} onChange={(d) => { setDepart(d); if (back < d) setBack(addDays(d, 3)); }} />
          {trip === "return" ? <DateStrip label="Return" from={depart} value={back} onChange={setBack} /> : null}
        </Card>
        <Card style={{ paddingVertical: 8 }}>
          <Counter label="Adults" hint="12 years and over" value={adults} min={1} max={9} onChange={setAdults} />
          <Counter label="Children" hint="2 to 11 years" value={children} min={0} max={8} onChange={setChildren} />
          <Counter label="Infants" hint="Under 2, on a lap" value={infants} min={0} max={adults} onChange={setInfants} />
        </Card>
        <View style={s.cabins}>
          {CABINS.map(([k, label]) => (
            <Pressable key={k} onPress={() => setCabin(k)} accessibilityRole="button" accessibilityState={{ selected: cabin === k }} style={[s.cabin, cabin === k && s.cabinOn]}>
              <T v="label" color={cabin === k ? colors.white : colors.ink} style={{ fontSize: 13 }}>{label}</T>
            </Pressable>
          ))}
        </View>
        {error ? <T v="label" color={colors.danger}>{error}</T> : null}
        <Button title="Search flights" icon="search" onPress={search} />
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  toggle: { flexDirection: "row", backgroundColor: "rgba(255,255,255,0.12)", borderRadius: radius.pill, padding: 4, alignSelf: "flex-start" },
  toggleItem: { paddingHorizontal: 18, paddingVertical: 8, borderRadius: radius.pill },
  toggleOn: { backgroundColor: colors.white },
  divider: { height: 1, justifyContent: "center" },
  line: { height: 1, backgroundColor: colors.line, marginLeft: 52 },
  swap: { position: "absolute", right: 4, width: 38, height: 38, borderRadius: 19, backgroundColor: colors.navy, alignItems: "center", justifyContent: "center", top: -19 },
  cabins: { flexDirection: "row", gap: 8 },
  cabin: { flex: 1, height: 42, borderRadius: radius.pill, alignItems: "center", justifyContent: "center", backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line, fontFamily: font.bold },
  cabinOn: { backgroundColor: colors.navy, borderColor: colors.navy },
});
