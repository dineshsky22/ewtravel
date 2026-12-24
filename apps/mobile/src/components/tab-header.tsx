import { LinearGradient } from "expo-linear-gradient";
import { View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { colors, radius } from "@/theme";
import { T } from "./ui";

export function TabHeader({ title, subtitle, children }: { title: string; subtitle?: string; children?: React.ReactNode }) {
  const top = useSafeAreaInsets().top;
  return (
    <LinearGradient colors={[colors.navy, colors.ocean]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
      style={{ paddingTop: top + 18, paddingHorizontal: 22, paddingBottom: 26, borderBottomLeftRadius: radius.xl, borderBottomRightRadius: radius.xl, gap: 6 }}>
      <T v="display" color={colors.white} style={{ fontSize: 28 }}>{title}</T>
      {subtitle ? <T color="#C9DDF0">{subtitle}</T> : null}
      {children ? <View style={{ marginTop: 10 }}>{children}</View> : null}
    </LinearGradient>
  );
}
