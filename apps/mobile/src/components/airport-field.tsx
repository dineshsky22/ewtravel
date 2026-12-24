import { useEffect, useState } from "react";
import { Pressable, StyleSheet, TextInput, View } from "react-native";
import { api, type Airport } from "@/lib/api";
import { colors, font, radius } from "@/theme";
import { Icon, T } from "./ui";

/** Type a city or code; suggestions come from the server's airport list. */
export function AirportField({ label, value, onChange, icon }: { label: string; value: Airport | null; onChange: (a: Airport | null) => void; icon: "airplane-outline" | "location-outline" }) {
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [list, setList] = useState<Airport[]>([]);
  useEffect(() => {
    if (!open || q.trim().length < 2) { setList([]); return; }
    const id = setTimeout(() => {
      api<{ airports: Airport[] }>(`/api/v1/airports?q=${encodeURIComponent(q.trim())}`).then((r) => setList(r.airports.slice(0, 6))).catch(() => setList([]));
    }, 180);
    return () => clearTimeout(id);
  }, [q, open]);

  return (
    <View style={{ zIndex: open ? 10 : 1 }}>
      <View style={s.row}>
        <View style={s.icon}><Icon name={icon} size={18} color={colors.ocean} /></View>
        <View style={{ flex: 1 }}>
          <T v="eyebrow" color={colors.muted}>{label}</T>
          {open || !value ? (
            <TextInput
              value={q}
              onChangeText={(t) => { setQ(t); setOpen(true); }}
              onFocus={() => setOpen(true)}
              placeholder="City or airport"
              placeholderTextColor={colors.faint}
              accessibilityLabel={label}
              autoCorrect={false}
              style={s.input}
            />
          ) : (
            <Pressable onPress={() => { setQ(""); setOpen(true); }} accessibilityRole="button" accessibilityLabel={`${label}: ${value.city}. Change`}>
              <T v="heading" style={{ fontSize: 18 }}>{value.city} <T v="heading" color={colors.orange} style={{ fontSize: 18 }}>{value.code}</T></T>
              <T v="caption" color={colors.muted}>{value.country}</T>
            </Pressable>
          )}
        </View>
      </View>
      {open && list.length ? (
        <View style={s.menu}>
          {list.map((a) => (
            <Pressable key={a.code} onPress={() => { onChange(a); setOpen(false); setQ(""); }} style={({ pressed }) => [s.item, pressed && { backgroundColor: colors.sky }]}>
              <View style={s.code}><T v="label" color={colors.navy}>{a.code}</T></View>
              <View style={{ flex: 1 }}>
                <T v="label">{a.city}</T>
                <T v="caption" color={colors.muted}>{a.country}</T>
              </View>
            </Pressable>
          ))}
        </View>
      ) : null}
    </View>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 12 },
  icon: { width: 40, height: 40, borderRadius: 12, backgroundColor: colors.sky, alignItems: "center", justifyContent: "center" },
  input: { fontFamily: font.bold, fontSize: 18, color: colors.ink, paddingVertical: 2 },
  menu: { position: "absolute", top: 66, left: 0, right: 0, backgroundColor: colors.white, borderRadius: radius.md, borderWidth: 1, borderColor: colors.line, paddingVertical: 6, elevation: 12, shadowColor: colors.navy, shadowOpacity: 0.12, shadowRadius: 16 },
  item: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 12, paddingVertical: 10 },
  code: { width: 48, height: 32, borderRadius: 8, backgroundColor: colors.sky, alignItems: "center", justifyContent: "center" },
});
