import { router } from "expo-router";
import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import { Button, Card, Counter, DateStrip, Field, Header, T } from "@/components/ui";
import { addDays, nights, todayMY } from "@/lib/dates";
import { PLACES } from "@/lib/destinations";
import { colors, radius } from "@/theme";

export default function HotelSearch() {
  const today = todayMY();
  const [destination, setDestination] = useState("");
  const [checkin, setCheckin] = useState(addDays(today, 14));
  const [checkout, setCheckout] = useState(addDays(today, 17));
  const [adults, setAdults] = useState(2);
  const [ages, setAges] = useState<number[]>([]);
  const [error, setError] = useState("");

  const setChildren = (n: number) => setAges((a) => (n > a.length ? [...a, ...Array(n - a.length).fill(-1)] : a.slice(0, n)));
  const search = () => {
    if (destination.trim().length < 2) return setError("Enter a city or area.");
    if (ages.some((a) => a < 0)) return setError("Choose the age of each child.");
    setError("");
    router.push({ pathname: "/hotels/results", params: { destination: destination.trim(), checkin, checkout, a1: String(adults), c1: String(ages.length), ...(ages.length ? { ages1: ages.join(",") } : {}) } });
  };
  const n = nights(checkin, checkout);

  return (
    <View style={{ flex: 1, backgroundColor: colors.sand }}>
      <Header title="Hotels" subtitle="Full stay prices with taxes included" />
      <ScrollView contentContainerStyle={{ padding: 18, gap: 16, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
        <Card style={{ gap: 14 }}>
          <Field label="Destination" icon="location-outline" value={destination} onChangeText={setDestination} placeholder="City, area or hotel" autoCorrect={false} />
          <View style={s.chips}>
            {PLACES.map((p) => (
              <Pressable key={p.city} onPress={() => setDestination(p.city)} style={[s.chip, destination === p.city && s.chipOn]}>
                <T v="caption" color={destination === p.city ? colors.white : colors.ink}>{p.city}</T>
              </Pressable>
            ))}
          </View>
        </Card>
        <Card style={{ gap: 18 }}>
          <DateStrip label="Check-in" from={today} value={checkin} onChange={(d) => { setCheckin(d); if (checkout <= d) setCheckout(addDays(d, 2)); }} />
          <DateStrip label="Check-out" from={addDays(checkin, 1)} value={checkout} onChange={setCheckout} count={30} />
          <T v="label" color={colors.ocean}>{n} night{n > 1 ? "s" : ""}</T>
        </Card>
        <Card style={{ paddingVertical: 8 }}>
          <T v="eyebrow" color={colors.muted} style={{ marginTop: 8 }}>1 room</T>
          <Counter label="Adults" value={adults} min={1} max={4} onChange={setAdults} />
          <Counter label="Children" hint="Under 18" value={ages.length} min={0} max={3} onChange={setChildren} />
          {ages.map((age, i) => (
            <View key={i} style={{ gap: 8, paddingBottom: 10 }}>
              <T v="caption" color={colors.muted}>Age of child {i + 1}</T>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
                {Array.from({ length: 18 }, (_, a) => (
                  <Pressable key={a} onPress={() => setAges((list) => list.map((x, j) => (j === i ? a : x)))} style={[s.age, age === a && s.chipOn]}>
                    <T v="label" color={age === a ? colors.white : colors.ink}>{a}</T>
                  </Pressable>
                ))}
              </ScrollView>
            </View>
          ))}
        </Card>
        {error ? <T v="label" color={colors.danger}>{error}</T> : null}
        <Button title="Search hotels" icon="search" onPress={search} />
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: radius.pill, backgroundColor: colors.sand, borderWidth: 1, borderColor: colors.line },
  chipOn: { backgroundColor: colors.navy, borderColor: colors.navy },
  age: { width: 40, height: 40, borderRadius: 12, alignItems: "center", justifyContent: "center", backgroundColor: colors.sand, borderWidth: 1, borderColor: colors.line },
});
