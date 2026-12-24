// Small building blocks used on every screen.
import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View, type TextInputProps, type TextProps, type ViewStyle } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { parts } from "@/lib/dates";
import { colors, font, radius, shadow, softShadow } from "@/theme";

export type IconName = React.ComponentProps<typeof Ionicons>["name"];
export const Icon = Ionicons;

type Variant = "display" | "title" | "heading" | "body" | "label" | "caption" | "eyebrow";
const TYPE: Record<Variant, object> = {
  display: { fontFamily: font.heavy, fontSize: 30, lineHeight: 36, letterSpacing: -0.6 },
  title: { fontFamily: font.bold, fontSize: 22, lineHeight: 28, letterSpacing: -0.3 },
  heading: { fontFamily: font.bold, fontSize: 17, lineHeight: 22 },
  body: { fontFamily: font.regular, fontSize: 15, lineHeight: 22 },
  label: { fontFamily: font.semibold, fontSize: 14, lineHeight: 18 },
  caption: { fontFamily: font.medium, fontSize: 12.5, lineHeight: 17 },
  eyebrow: { fontFamily: font.bold, fontSize: 11, lineHeight: 14, letterSpacing: 1.4, textTransform: "uppercase" },
};

export function T({ v = "body", color = colors.ink, style, ...rest }: TextProps & { v?: Variant; color?: string }) {
  return <Text {...rest} style={[TYPE[v], { color }, style]} />;
}

export function Button({ title, onPress, icon, kind = "primary", loading, disabled, style }: {
  title: string; onPress?: () => void; icon?: IconName; kind?: "primary" | "dark" | "ghost"; loading?: boolean; disabled?: boolean; style?: ViewStyle;
}) {
  const inner = (
    <View style={s.btnInner}>
      {loading ? <ActivityIndicator color={kind === "ghost" ? colors.navy : colors.white} /> : (
        <>
          <T v="label" color={kind === "ghost" ? colors.navy : colors.white} style={{ fontSize: 15.5 }}>{title}</T>
          {icon ? <Icon name={icon} size={18} color={kind === "ghost" ? colors.navy : colors.white} /> : null}
        </>
      )}
    </View>
  );
  return (
    <Pressable accessibilityRole="button" onPress={onPress} disabled={disabled || loading}
      style={({ pressed }) => [s.btn, kind === "ghost" && s.btnGhost, { opacity: disabled ? 0.5 : pressed ? 0.88 : 1, transform: [{ scale: pressed ? 0.985 : 1 }] }, style]}>
      {kind === "primary" ? <LinearGradient colors={["#FF8A3D", colors.orange]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} /> : null}
      {kind === "dark" ? <LinearGradient colors={[colors.navySoft, colors.navy]} style={StyleSheet.absoluteFill} /> : null}
      {inner}
    </Pressable>
  );
}

export function Card({ children, style, flat }: { children: React.ReactNode; style?: ViewStyle | ViewStyle[]; flat?: boolean }) {
  return <View style={[s.card, flat ? softShadow : shadow, style]}>{children}</View>;
}

export function Field({ label, icon, error, ...input }: TextInputProps & { label: string; icon?: IconName; error?: string }) {
  return (
    <View style={{ gap: 6 }}>
      <T v="eyebrow" color={colors.muted}>{label}</T>
      <View style={[s.field, error ? { borderColor: colors.danger } : null]}>
        {icon ? <Icon name={icon} size={18} color={colors.ocean} /> : null}
        <TextInput placeholderTextColor={colors.faint} {...input} accessibilityLabel={label} style={s.input} />
      </View>
      {error ? <T v="caption" color={colors.danger}>{error}</T> : null}
    </View>
  );
}

/** A row of the next days to tap, instead of a calendar. */
export function DateStrip({ label, from, value, onChange, count = 60 }: { label: string; from: string; value: string; onChange: (d: string) => void; count?: number }) {
  const days = Array.from({ length: count }, (_, i) => {
    const d = new Date(`${from}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + i);
    return d.toISOString().slice(0, 10);
  });
  return (
    <View style={{ gap: 8 }}>
      <T v="eyebrow" color={colors.muted}>{label}</T>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingRight: 8 }}>
        {days.map((d) => {
          const p = parts(d); const on = d === value;
          return (
            <Pressable key={d} onPress={() => onChange(d)} accessibilityRole="button" accessibilityState={{ selected: on }} accessibilityLabel={`${p.day} ${p.date} ${p.month}`}
              style={[s.day, on && s.dayOn]}>
              <T v="caption" color={on ? "#FFD9C2" : colors.muted}>{p.day}</T>
              <T v="title" color={on ? colors.white : colors.ink} style={{ fontSize: 20, lineHeight: 24 }}>{p.date}</T>
              <T v="caption" color={on ? "#FFD9C2" : colors.muted}>{p.month}</T>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

export function Counter({ label, hint, value, min, max, onChange }: { label: string; hint?: string; value: number; min: number; max: number; onChange: (n: number) => void }) {
  const step = (d: number) => onChange(Math.min(max, Math.max(min, value + d)));
  return (
    <View style={s.counter}>
      <View style={{ flex: 1 }}>
        <T v="label">{label}</T>
        {hint ? <T v="caption" color={colors.muted}>{hint}</T> : null}
      </View>
      <Pressable onPress={() => step(-1)} disabled={value <= min} accessibilityLabel={`Fewer ${label}`} style={[s.round, value <= min && { opacity: 0.35 }]}><Icon name="remove" size={18} color={colors.navy} /></Pressable>
      <T v="heading" style={{ width: 28, textAlign: "center" }}>{value}</T>
      <Pressable onPress={() => step(1)} disabled={value >= max} accessibilityLabel={`More ${label}`} style={[s.round, value >= max && { opacity: 0.35 }]}><Icon name="add" size={18} color={colors.navy} /></Pressable>
    </View>
  );
}

export function Pill({ text, icon, tone = "sky" }: { text: string; icon?: IconName; tone?: "sky" | "orange" | "green" | "dark" }) {
  const t = { sky: [colors.sky, colors.ocean], orange: [colors.orangeSoft, colors.orange], green: ["#E3F5EE", colors.success], dark: ["rgba(255,255,255,0.16)", colors.white] }[tone];
  return (
    <View style={[s.pill, { backgroundColor: t[0] }]}>
      {icon ? <Icon name={icon} size={12} color={t[1]} /> : null}
      <T v="caption" color={t[1]} style={{ fontFamily: font.semibold }}>{text}</T>
    </View>
  );
}

/** Gradient header with a back button, for screens opened from Home. */
export function Header({ title, subtitle, children }: { title: string; subtitle?: string; children?: React.ReactNode }) {
  const top = useSafeAreaInsets().top;
  return (
    <LinearGradient colors={[colors.navy, colors.ocean]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[s.header, { paddingTop: top + 10 }]}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
        <Pressable onPress={() => (router.canGoBack() ? router.back() : router.replace("/"))} accessibilityRole="button" accessibilityLabel="Back" style={s.back}>
          <Icon name="chevron-back" size={22} color={colors.white} />
        </Pressable>
        <View style={{ flex: 1 }}>
          <T v="title" color={colors.white}>{title}</T>
          {subtitle ? <T v="caption" color="#C9DDF0">{subtitle}</T> : null}
        </View>
      </View>
      {children}
    </LinearGradient>
  );
}

export function Empty({ icon, title, text, action }: { icon: IconName; title: string; text: string; action?: React.ReactNode }) {
  return (
    <View style={{ alignItems: "center", padding: 32, gap: 10 }}>
      <View style={s.emptyIcon}><Icon name={icon} size={30} color={colors.ocean} /></View>
      <T v="heading" style={{ textAlign: "center" }}>{title}</T>
      <T color={colors.muted} style={{ textAlign: "center" }}>{text}</T>
      {action}
    </View>
  );
}

export function TestDataNote() {
  return (
    <View style={s.note}>
      <Icon name="flask-outline" size={16} color="#8A5A00" />
      <T v="caption" color="#6B4700" style={{ flex: 1 }}>Test data until the supplier account is connected. Prices are examples.</T>
    </View>
  );
}

const s = StyleSheet.create({
  btn: { height: 54, borderRadius: radius.md, overflow: "hidden", justifyContent: "center", backgroundColor: colors.orange },
  btnGhost: { backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line },
  btnInner: { flexDirection: "row", gap: 8, alignItems: "center", justifyContent: "center", paddingHorizontal: 20 },
  card: { backgroundColor: colors.card, borderRadius: radius.lg, padding: 18 },
  field: { flexDirection: "row", alignItems: "center", gap: 10, height: 52, paddingHorizontal: 14, borderRadius: radius.md, backgroundColor: colors.sand, borderWidth: 1, borderColor: colors.line },
  input: { flex: 1, fontFamily: font.semibold, fontSize: 15.5, color: colors.ink, height: "100%" },
  day: { width: 58, paddingVertical: 10, borderRadius: radius.md, alignItems: "center", backgroundColor: colors.sand, borderWidth: 1, borderColor: colors.line },
  dayOn: { backgroundColor: colors.navy, borderColor: colors.navy },
  counter: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 10 },
  round: { width: 36, height: 36, borderRadius: 18, borderWidth: 1, borderColor: colors.line, alignItems: "center", justifyContent: "center", backgroundColor: colors.white },
  pill: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 9, paddingVertical: 4, borderRadius: radius.pill, alignSelf: "flex-start" },
  header: { paddingHorizontal: 20, paddingBottom: 22, gap: 16, borderBottomLeftRadius: radius.xl, borderBottomRightRadius: radius.xl },
  back: { width: 40, height: 40, borderRadius: 20, backgroundColor: "rgba(255,255,255,0.14)", alignItems: "center", justifyContent: "center" },
  emptyIcon: { width: 68, height: 68, borderRadius: 34, backgroundColor: colors.sky, alignItems: "center", justifyContent: "center" },
  note: { flexDirection: "row", gap: 8, alignItems: "center", backgroundColor: "#FFF4D6", borderRadius: radius.sm, padding: 10 },
});
