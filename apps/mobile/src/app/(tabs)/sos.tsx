import { ScrollView, StyleSheet, View } from "react-native";
import { TabHeader } from "@/components/tab-header";
import { Card, Icon, T, type IconName } from "@/components/ui";
import { colors } from "@/theme";

const COMING: [IconName, string, string][] = [
  ["call", "One-tap emergency calls", "Police, ambulance, fire and tourist police for the country you are in."],
  ["flag", "Malaysian embassies", "Addresses and phone numbers of Malaysian missions abroad."],
  ["checkmark-done-circle", "Checked numbers only", "Every number shows its official source and the date it was checked."],
];

export default function Sos() {
  return (
    <View style={{ flex: 1, backgroundColor: colors.sand }}>
      <TabHeader title="SOS" subtitle="Help when you need it, wherever you travel" />
      <ScrollView contentContainerStyle={{ padding: 18, gap: 12 }}>
        <Card style={s.banner}>
          <View style={s.badge}><Icon name="shield-checkmark" size={28} color={colors.white} /></View>
          <View style={{ flex: 1 }}>
            <T v="heading" color={colors.white}>Coming soon</T>
            <T v="caption" color="#FFE2D1">We are checking every number with official sources before it goes live.</T>
          </View>
        </Card>
        {COMING.map(([icon, title, text]) => (
          <Card key={title} flat style={{ flexDirection: "row", gap: 14, alignItems: "center" }}>
            <View style={s.icon}><Icon name={icon} size={22} color={colors.success} /></View>
            <View style={{ flex: 1, gap: 2 }}>
              <T v="label">{title}</T>
              <T v="caption" color={colors.muted}>{text}</T>
            </View>
          </Card>
        ))}
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  banner: { backgroundColor: colors.orange, flexDirection: "row", gap: 14, alignItems: "center" },
  badge: { width: 52, height: 52, borderRadius: 26, backgroundColor: "rgba(255,255,255,0.2)", alignItems: "center", justifyContent: "center" },
  icon: { width: 46, height: 46, borderRadius: 14, backgroundColor: "#E3F5EE", alignItems: "center", justifyContent: "center" },
});
