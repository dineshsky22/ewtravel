import * as Linking from "expo-linking";
import { router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { ActivityIndicator, FlatList, Pressable, RefreshControl, StyleSheet, View } from "react-native";
import { TabHeader } from "@/components/tab-header";
import { Button, Card, Empty, Icon, Pill, T } from "@/components/ui";
import { API_URL, api, ApiError, money, type Booking } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { colors } from "@/theme";

const STATUS: Record<string, [string, "sky" | "orange" | "green" | "dark"]> = {
  pending: ["Awaiting payment", "orange"], confirmed: ["Confirmed", "green"], completed: ["Completed", "sky"], cancelled: ["Cancelled", "orange"],
};

export default function Trips() {
  const { user, token } = useAuth();
  const [list, setList] = useState<Booking[] | null>(null);
  const [error, setError] = useState("");
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    if (!token) return;
    try {
      setList((await api<{ bookings: Booking[] }>("/api/v1/bookings", { token })).bookings);
      setError("");
    } catch (e) { setError(e instanceof ApiError ? e.message : "Something went wrong."); }
  }, [token]);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  return (
    <View style={{ flex: 1, backgroundColor: "#F7F4EF" }}>
      <TabHeader title="My trips" subtitle="Bookings, e-tickets and vouchers">
        <Pressable onPress={() => router.navigate("/sos")} accessibilityRole="button" style={s.sos}>
          <Icon name="alert-circle" size={18} color={colors.white} />
          <T v="label" color={colors.white}>SOS emergency numbers</T>
        </Pressable>
      </TabHeader>
      {!user ? (
        <Empty icon="airplane-outline" title="Log in to see your trips" text="Your bookings from the app and the website appear here."
          action={<Button title="Log in" onPress={() => router.push("/profile")} style={{ alignSelf: "stretch", marginTop: 12 }} />} />
      ) : error ? <Empty icon="cloud-offline-outline" title="We could not load your trips" text={error} /> : !list ? (
        <ActivityIndicator style={{ marginTop: 40 }} color={colors.orange} size="large" />
      ) : (
        <FlatList
          data={list}
          keyExtractor={(b) => b.reference}
          contentContainerStyle={{ padding: 18, gap: 12, paddingBottom: 40 }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={async () => { setRefreshing(true); await load(); setRefreshing(false); }} />}
          ListEmptyComponent={<Empty icon="map-outline" title="No trips yet" text="When you book a flight, hotel or package, it shows up here."
            action={<Button title="Explore" onPress={() => router.push("/")} style={{ alignSelf: "stretch", marginTop: 12 }} />} />}
          renderItem={({ item }) => {
            const [label, tone] = STATUS[item.status] ?? [item.status, "sky"];
            return (
              <Card flat style={{ gap: 10 }}>
                <Pressable onPress={() => Linking.openURL(`${API_URL}/account/bookings/${item.reference}`)} accessibilityRole="button" style={{ gap: 10 }}>
                  <View style={s.row}>
                    <View style={s.icon}><Icon name="ticket" size={20} color={colors.ocean} /></View>
                    <View style={{ flex: 1 }}>
                      <T v="label" numberOfLines={2}>{item.title || "Booking"}</T>
                      <T v="caption" color={colors.muted}>{item.reference}{item.startsAt ? ` · ${new Date(item.startsAt).toLocaleDateString("en-MY", { day: "numeric", month: "short", year: "numeric" })}` : ""}</T>
                    </View>
                    <Icon name="chevron-forward" size={18} color={colors.faint} />
                  </View>
                  <View style={[s.row, { justifyContent: "space-between" }]}>
                    <Pill text={label} tone={tone} />
                    <T v="heading" color={colors.navy}>{money(item.totalAmount, item.currency)}</T>
                  </View>
                </Pressable>
                {item.countryCode ? (
                  <Pressable onPress={() => router.navigate({ pathname: "/sos", params: { country: item.countryCode! } })} accessibilityRole="button" style={s.tripSos} hitSlop={6}>
                    <Icon name="alert-circle" size={16} color="#DC2626" />
                    <T v="label" color="#DC2626">SOS numbers for this trip</T>
                  </Pressable>
                ) : null}
              </Card>
            );
          }}
        />
      )}
    </View>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 12 },
  sos: { flexDirection: "row", alignItems: "center", gap: 8, alignSelf: "flex-start", backgroundColor: "#DC2626", borderRadius: 999, paddingHorizontal: 14, paddingVertical: 8 },
  tripSos: { flexDirection: "row", alignItems: "center", gap: 6, alignSelf: "flex-start", paddingTop: 2 },
  icon: { width: 44, height: 44, borderRadius: 14, backgroundColor: colors.sky, alignItems: "center", justifyContent: "center" },
});
