import { router } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import * as Linking from "expo-linking";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Card, Icon, Pill, T, type IconName } from "@/components/ui";
import { API_URL } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { addDays, greeting, todayMY } from "@/lib/dates";
import { PLACES } from "@/lib/destinations";
import { colors, font, radius, shadow } from "@/theme";

type Service = { key: string; label: string; icon: IconName; tint: string; go: () => void };

const soon = (title: string) => () => router.push({ pathname: "/soon", params: { title } });

const SERVICES: Service[] = [
  { key: "flights", label: "Flights", icon: "airplane", tint: "#0E5E8C", go: () => router.push("/flights") },
  { key: "hotels", label: "Hotels", icon: "bed", tint: "#7C3AED", go: () => router.push("/hotels") },
  { key: "packages", label: "Holidays", icon: "earth", tint: "#F26B1D", go: soon("Holiday packages") },
  { key: "activities", label: "Activities", icon: "ticket", tint: "#DB2777", go: soon("Activities") },
  { key: "transport", label: "Transfers", icon: "car-sport", tint: "#0F8A5F", go: soon("Transfers") },
  { key: "corporate", label: "Business", icon: "briefcase", tint: "#B45309", go: () => Linking.openURL(`${API_URL}/corporate`) },
];

export default function Explore() {
  const top = useSafeAreaInsets().top;
  const { user } = useAuth();
  const first = user?.fullName.split(" ")[0];
  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.sand }} contentContainerStyle={{ paddingBottom: 40 }} showsVerticalScrollIndicator={false}>
      <LinearGradient colors={[colors.navy, "#103B66", colors.ocean]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[s.hero, { paddingTop: top + 14 }]}>
        <View style={s.orb} />
        <View style={[s.orb, s.orb2]} />
        <View style={s.topRow}>
          <View style={s.brand}>
            <T v="heading" color={colors.white} style={{ fontFamily: font.heavy, fontSize: 19 }}>EW</T>
            <T v="heading" color={colors.orange} style={{ fontFamily: font.heavy, fontSize: 19 }}> Travel</T>
          </View>
          <Pressable onPress={() => router.push("/profile")} accessibilityLabel="Profile" style={s.avatar}>
            {first ? <T v="label" color={colors.white}>{first[0]!.toUpperCase()}</T> : <Icon name="person" size={18} color={colors.white} />}
          </Pressable>
        </View>
        <T v="label" color="#9CC3E6" style={{ marginTop: 26 }}>{greeting()}{first ? `, ${first}` : ""} 👋</T>
        <T v="display" color={colors.white} style={{ marginTop: 6, maxWidth: 300 }}>Where will your next journey take you?</T>
      </LinearGradient>

      <Card style={s.services}>
        <View style={s.grid}>
          {SERVICES.map((sv) => (
            <Pressable key={sv.key} onPress={sv.go} accessibilityRole="button" accessibilityLabel={sv.label} style={({ pressed }) => [s.service, pressed && { transform: [{ scale: 0.96 }] }]}>
              <View style={[s.serviceIcon, { backgroundColor: `${sv.tint}14` }]}>
                <Icon name={sv.icon} size={24} color={sv.tint} />
              </View>
              <T v="caption" style={{ fontFamily: font.semibold, color: colors.ink }}>{sv.label}</T>
            </Pressable>
          ))}
        </View>
        <Pressable onPress={() => router.push("/flights")} style={s.searchBar} accessibilityRole="search">
          <Icon name="search" size={18} color={colors.muted} />
          <T color={colors.muted} style={{ flex: 1 }}>Search flights to anywhere</T>
          <View style={s.searchGo}><Icon name="arrow-forward" size={16} color={colors.white} /></View>
        </Pressable>
      </Card>

      <Section title="Trending destinations" action="Hotels" onAction={() => router.push("/hotels")} />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 20, gap: 14 }} snapToInterval={234} decelerationRate="fast">
        {PLACES.map((p) => (
          <Pressable key={p.city} accessibilityRole="button" accessibilityLabel={`Hotels in ${p.city}`}
            onPress={() => router.push({ pathname: "/hotels/results", params: { destination: p.city, checkin: addDays(todayMY(), 21), checkout: addDays(todayMY(), 24), a1: "2", c1: "0" } })}
            style={({ pressed }) => [s.place, shadow, pressed && { transform: [{ scale: 0.98 }] }]}>
            <LinearGradient colors={p.colors} start={{ x: 0, y: 0 }} end={{ x: 0.6, y: 1 }} style={StyleSheet.absoluteFill} />
            <Icon name={p.icon as IconName} size={120} color="rgba(255,255,255,0.13)" style={s.placeIcon} />
            <Pill text={p.country} tone="dark" />
            <View style={{ marginTop: "auto" }}>
              <T v="title" color={colors.white} style={{ fontSize: 26, lineHeight: 30 }}>{p.city}</T>
              <T v="caption" color="rgba(255,255,255,0.85)" style={{ marginTop: 4 }}>{p.tagline}</T>
              <View style={s.placeCta}>
                <T v="caption" color={colors.white} style={{ fontFamily: font.bold }}>See hotels</T>
                <Icon name="arrow-forward" size={14} color={colors.white} />
              </View>
            </View>
          </Pressable>
        ))}
      </ScrollView>

      <Section title="Plan with EW Travel" />
      <View style={{ paddingHorizontal: 20, gap: 12 }}>
        <Promo icon="briefcase" tint="#B45309" title="Corporate and government travel" text="Send a quotation request with your documents and get a reference straight away." cta="Request a quote"
          onPress={() => Linking.openURL(`${API_URL}/corporate`)} />
        <Promo icon="sparkles" tint="#7C3AED" title="Trip planner" text="Ask for destination ideas, a day-by-day plan or a budget, with trips you can book." cta="Start planning"
          onPress={() => router.push("/assistant")} />
        <Promo icon="shield-checkmark" tint={colors.success} title="Travel safety" text="Emergency numbers and embassy contacts for your destination, in one place." cta="Open SOS"
          onPress={() => router.push("/sos")} />
      </View>

      <LinearGradient colors={["#1B2F4F", colors.navy]} style={s.trust}>
        {([["lock-closed", "Secure payments", "Card, FPX and e-wallets"], ["document-text", "Documents in the app", "E-tickets and vouchers"], ["people", "Malaysian team", "East West Travel Sdn. Bhd."]] as const).map(([icon, title, text]) => (
          <View key={title} style={s.trustRow}>
            <View style={s.trustIcon}><Icon name={icon} size={18} color={colors.gold} /></View>
            <View style={{ flex: 1 }}>
              <T v="label" color={colors.white}>{title}</T>
              <T v="caption" color="#9FB3CC">{text}</T>
            </View>
          </View>
        ))}
      </LinearGradient>
    </ScrollView>
  );
}

function Section({ title, action, onAction }: { title: string; action?: string; onAction?: () => void }) {
  return (
    <View style={s.section}>
      <T v="title" style={{ fontSize: 20 }}>{title}</T>
      {action ? <Pressable onPress={onAction} hitSlop={10}><T v="label" color={colors.orange}>{action}</T></Pressable> : null}
    </View>
  );
}

function Promo({ icon, tint, title, text, cta, onPress }: { icon: IconName; tint: string; title: string; text: string; cta: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={({ pressed }) => [pressed && { opacity: 0.9 }]}>
      <Card flat style={{ flexDirection: "row", gap: 14, alignItems: "center" }}>
        <View style={[s.promoIcon, { backgroundColor: `${tint}18` }]}><Icon name={icon} size={24} color={tint} /></View>
        <View style={{ flex: 1, gap: 3 }}>
          <T v="heading" style={{ fontSize: 15.5 }}>{title}</T>
          <T v="caption" color={colors.muted}>{text}</T>
          <T v="caption" color={tint} style={{ fontFamily: font.bold, marginTop: 4 }}>{cta} →</T>
        </View>
      </Card>
    </Pressable>
  );
}

const s = StyleSheet.create({
  hero: { paddingHorizontal: 22, paddingBottom: 86, overflow: "hidden", borderBottomLeftRadius: 34, borderBottomRightRadius: 34 },
  orb: { position: "absolute", width: 260, height: 260, borderRadius: 130, backgroundColor: "rgba(242,107,29,0.22)", top: -80, right: -90 },
  orb2: { width: 180, height: 180, backgroundColor: "rgba(255,255,255,0.06)", top: 120, right: 40 },
  topRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  brand: { flexDirection: "row" },
  avatar: { width: 40, height: 40, borderRadius: 20, backgroundColor: "rgba(255,255,255,0.16)", alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: "rgba(255,255,255,0.25)" },
  services: { marginHorizontal: 18, marginTop: -62, padding: 16, gap: 14, borderRadius: radius.xl },
  grid: { flexDirection: "row", flexWrap: "wrap", rowGap: 14 },
  service: { width: "33.33%", alignItems: "center", gap: 8 },
  serviceIcon: { width: 56, height: 56, borderRadius: 18, alignItems: "center", justifyContent: "center" },
  searchBar: { flexDirection: "row", alignItems: "center", gap: 10, height: 52, borderRadius: radius.md, backgroundColor: colors.sand, paddingLeft: 16, paddingRight: 6, borderWidth: 1, borderColor: colors.line },
  searchGo: { width: 40, height: 40, borderRadius: 12, backgroundColor: colors.orange, alignItems: "center", justifyContent: "center" },
  section: { flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", paddingHorizontal: 20, marginTop: 30, marginBottom: 14 },
  place: { width: 220, height: 280, borderRadius: radius.xl, overflow: "hidden", padding: 18 },
  placeIcon: { position: "absolute", right: -22, top: 40 },
  placeCta: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 14, alignSelf: "flex-start", backgroundColor: "rgba(255,255,255,0.18)", paddingHorizontal: 12, paddingVertical: 7, borderRadius: radius.pill },
  promoIcon: { width: 52, height: 52, borderRadius: 16, alignItems: "center", justifyContent: "center" },
  trust: { margin: 20, marginTop: 28, borderRadius: radius.xl, padding: 20, gap: 16 },
  trustRow: { flexDirection: "row", alignItems: "center", gap: 14 },
  trustIcon: { width: 40, height: 40, borderRadius: 12, backgroundColor: "rgba(217,165,74,0.14)", alignItems: "center", justifyContent: "center" },
});
