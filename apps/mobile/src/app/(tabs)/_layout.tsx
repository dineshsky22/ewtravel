import { Tabs } from "expo-router";
import { Platform } from "react-native";
import { Icon, type IconName } from "@/components/ui";
import { colors, font } from "@/theme";

const TABS: [name: string, title: string, icon: IconName, active: IconName][] = [
  ["index", "Explore", "compass-outline", "compass"],
  ["trips", "Trips", "airplane-outline", "airplane"],
  ["sos", "SOS", "alert-circle-outline", "alert-circle"],
  ["profile", "Profile", "person-circle-outline", "person-circle"],
];

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.orange,
        tabBarInactiveTintColor: colors.faint,
        tabBarLabelStyle: { fontFamily: font.semibold, fontSize: 11.5 },
        tabBarStyle: {
          backgroundColor: colors.white, borderTopWidth: 0, height: Platform.OS === "ios" ? 88 : 68, paddingTop: 8,
          ...(Platform.OS === "web" ? { boxShadow: "0 -6px 24px rgba(11,31,58,0.08)" } : { elevation: 16, shadowColor: colors.navy, shadowOpacity: 0.08, shadowRadius: 16 }),
        },
      }}
    >
      {TABS.map(([name, title, icon, active]) => (
        <Tabs.Screen key={name} name={name} options={{ title, ...(name === "sos" ? { tabBarActiveTintColor: "#DC2626", tabBarInactiveTintColor: "#DC2626" } : {}), tabBarIcon: ({ color, focused }) => <Icon name={focused ? active : icon} size={24} color={String(color)} /> }} />
      ))}
    </Tabs>
  );
}
