import * as Linking from "expo-linking";
import { useLocalSearchParams } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, TextInput, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Button, Card, Icon, T } from "@/components/ui";
import { countryFromLocation, dialString, readSaved, refreshSos, SERVICE_NAMES, type SosData } from "@/lib/sos";
import { colors, font, radius } from "@/theme";

const day = (iso: string) => new Date(iso.length === 10 ? `${iso}T00:00:00Z` : iso).toLocaleDateString("en-MY", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const call = (number: string) => Linking.openURL(`tel:${dialString(number)}`).catch(() => undefined);

export default function Sos() {
  const top = useSafeAreaInsets().top;
  const params = useLocalSearchParams<{ country?: string }>();
  const [data, setData] = useState<SosData | null>(null);
  const [offline, setOffline] = useState(false);
  const [loading, setLoading] = useState(true);
  const [code, setCode] = useState<string | null>(null);
  const [picking, setPicking] = useState(false);
  const [query, setQuery] = useState("");
  const [locating, setLocating] = useState(false);
  const [note, setNote] = useState("");

  useEffect(() => {
    let live = true;
    (async () => {
      const saved = await readSaved();
      if (live && saved) setData(saved);
      try {
        const fresh = await refreshSos();
        if (live) { setData(fresh); setOffline(false); }
      } catch {
        if (live) setOffline(true);
      }
      if (live) setLoading(false);
    })();
    return () => { live = false; };
  }, []);

  useEffect(() => { if (params.country) { setCode(params.country.toUpperCase()); setPicking(false); } }, [params.country]);

  const countries = data?.countries ?? [];
  const chosen = countries.find((c) => c.code === code) ?? countries.find((c) => c.code === "MY") ?? countries[0];
  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? countries.filter((c) => c.name.toLowerCase().includes(q) || c.nameMs.toLowerCase().includes(q) || c.code.toLowerCase() === q) : countries;
  }, [countries, query]);
  const missing = code && !countries.some((c) => c.code === code);

  async function locate() {
    setLocating(true);
    setNote("");
    try {
      const found = await countryFromLocation();
      if (!found) setNote("We could not tell where you are. Choose the country below.");
      else if (!countries.some((c) => c.code === found)) { setCode(found); setNote(""); }
      else { setCode(found); setPicking(false); }
    } catch {
      setNote("We could not tell where you are. Choose the country below.");
    }
    setLocating(false);
  }

  const support = data?.support;
  return (
    <View style={{ flex: 1, backgroundColor: colors.sand }}>
      <LinearGradient colors={["#B91C1C", "#DC2626"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[s.header, { paddingTop: top + 18 }]}>
        <T v="display" color={colors.white} style={{ fontSize: 28 }}>SOS</T>
        <T color="#FEE2E2">If you are in danger, call the local emergency number now.</T>
        <View style={s.status}>
          <Icon name={offline ? "cloud-offline" : "checkmark-circle"} size={16} color={colors.white} />
          <T v="caption" color={colors.white} style={{ flex: 1 }}>
            {loading && !data ? "Getting the latest numbers…"
              : data ? `${offline ? "Offline. Showing numbers saved on" : "Saved on this phone for offline use. Updated"} ${day(data.updatedAt)}`
              : "No numbers saved yet."}
          </T>
        </View>
      </LinearGradient>

      <ScrollView contentContainerStyle={{ padding: 18, gap: 14, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
        {loading && !data ? <ActivityIndicator color={colors.orange} size="large" style={{ marginTop: 30 }} /> : null}
        {!loading && !data ? (
          <Card flat style={{ gap: 8 }}>
            <T v="heading">Connect once to save the numbers</T>
            <T color={colors.muted}>Open this screen with signal or Wi-Fi and the checked numbers are saved on your phone. In an emergency now, use your phone's emergency call button on the lock screen.</T>
          </Card>
        ) : null}

        {chosen ? (
          <>
            <Card flat style={{ gap: 12 }}>
              <View style={s.row}>
                <Icon name="location" size={20} color={colors.ocean} />
                <View style={{ flex: 1 }}>
                  <T v="eyebrow" color={colors.muted}>Country</T>
                  <T v="heading">{missing ? `No checked numbers for ${code}` : chosen.name}</T>
                </View>
                <Pressable onPress={() => setPicking((p) => !p)} accessibilityRole="button" hitSlop={8}><T v="label" color={colors.ocean}>{picking ? "Close" : "Change"}</T></Pressable>
              </View>
              {missing ? <T v="caption" color={colors.danger}>We have no checked numbers for that country yet. Showing {chosen.name}. Use your phone's emergency call button if you need help now.</T> : null}
              {picking ? (
                <View style={{ gap: 10 }}>
                  <Button title={locating ? "Finding you…" : "Use my location"} icon="navigate" kind="dark" loading={locating} onPress={locate} />
                  {note ? <T v="caption" color={colors.danger}>{note}</T> : null}
                  <View style={s.search}>
                    <Icon name="search" size={18} color={colors.faint} />
                    <TextInput value={query} onChangeText={setQuery} placeholder="Search country" placeholderTextColor={colors.faint} style={s.input} accessibilityLabel="Search country" />
                  </View>
                  {matches.map((c) => (
                    <Pressable key={c.code} onPress={() => { setCode(c.code); setPicking(false); setQuery(""); }} accessibilityRole="button" style={s.option}>
                      <T v="label">{c.name}</T>
                      {c.code === chosen.code ? <Icon name="checkmark" size={18} color={colors.success} /> : null}
                    </Pressable>
                  ))}
                  {matches.length === 0 ? <T v="caption" color={colors.muted}>No checked numbers for that country yet.</T> : null}
                </View>
              ) : null}
            </Card>

            <T v="eyebrow" color={colors.muted}>Official emergency numbers</T>
            {chosen.contacts.map((n) => (
              <View key={`${n.service}-${n.number}`} style={{ gap: 6 }}>
                <Pressable onPress={() => call(n.number)} accessibilityRole="button" accessibilityLabel={`Call ${SERVICE_NAMES[n.service] ?? n.label}, ${n.number}`}
                  style={({ pressed }) => [s.callBtn, { opacity: pressed ? 0.9 : 1 }]}>
                  <View style={{ flex: 1 }}>
                    <T v="label" color="#FEE2E2">{SERVICE_NAMES[n.service] ?? n.label}{!(SERVICE_NAMES[n.service] ?? "").toLowerCase().includes(n.label.toLowerCase()) ? ` · ${n.label}` : ""}</T>
                    <T v="display" color={colors.white}>{n.number}</T>
                  </View>
                  <View style={s.callIcon}><Icon name="call" size={24} color="#DC2626" /></View>
                </Pressable>
                {n.note ? <T v="caption">{n.note}</T> : null}
                <T v="caption" color={colors.muted}>Source: {n.sourceName} · Checked {day(n.verifiedOn)}</T>
              </View>
            ))}

            {chosen.code !== "MY" ? (
              <>
                <T v="eyebrow" color={colors.muted}>Malaysian embassies and consulates</T>
                {chosen.embassies.length ? chosen.embassies.map((e) => (
                  <Card key={e.name + e.city} flat style={{ gap: 6 }}>
                    <T v="heading">{e.name}</T>
                    <T v="caption" color={colors.muted}>{e.city}{e.address ? ` · ${e.address}` : ""}</T>
                    {e.phone ? <Button title={`Call ${e.phone}`} icon="call" kind="ghost" onPress={() => call(e.phone!)} /> : null}
                    {e.emergencyPhone ? <Button title={`After hours ${e.emergencyPhone}`} icon="call" kind="ghost" onPress={() => call(e.emergencyPhone!)} /> : null}
                    <T v="caption" color={colors.muted}>Source: {e.sourceName} · Checked {day(e.verifiedOn)}</T>
                  </Card>
                )) : <T v="caption" color={colors.muted}>No embassy details have been checked for this country yet.</T>}
              </>
            ) : null}

            {chosen.safetyInfo ? (
              <Card flat style={{ gap: 6 }}>
                <T v="heading">Safety information</T>
                {chosen.safetyInfo.split("\n").filter((l) => l.trim()).map((l) => <T key={l} color={colors.ink}>• {l.trim()}</T>)}
              </Card>
            ) : null}
          </>
        ) : null}

        {data ? (
          <Card flat style={s.support}>
            <View style={s.row}>
              <Icon name="headset" size={22} color={colors.ocean} />
              <T v="heading" style={{ flex: 1 }}>EW Travel support</T>
            </View>
            <T v="caption" color={colors.muted}>For help with your booking. This is not an emergency service: in an emergency call the official number first.</T>
            {support?.hours ? <T v="label">{support.hours}</T> : null}
            {support?.phone ? <Button title={`Call ${support.phone}`} icon="call" kind="dark" onPress={() => call(support.phone)} /> : null}
            {support?.whatsapp ? <Button title="WhatsApp" icon="logo-whatsapp" kind="ghost" onPress={() => Linking.openURL(`https://wa.me/${dialString(support.whatsapp).replace("+", "")}`)} /> : null}
            {support?.email ? <T v="label" color={colors.ocean} onPress={() => Linking.openURL(`mailto:${support.email}`)}>{support.email}</T> : null}
            {!support?.phone && !support?.whatsapp && !support?.email ? <T v="caption">Contact us from your booking in My trips.</T> : null}
          </Card>
        ) : null}
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  header: { paddingHorizontal: 22, paddingBottom: 22, borderBottomLeftRadius: radius.xl, borderBottomRightRadius: radius.xl, gap: 6 },
  status: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 8, backgroundColor: "rgba(0,0,0,0.18)", borderRadius: radius.pill, paddingHorizontal: 12, paddingVertical: 7 },
  row: { flexDirection: "row", alignItems: "center", gap: 12 },
  search: { flexDirection: "row", alignItems: "center", gap: 8, borderWidth: 1, borderColor: colors.line, borderRadius: radius.md, paddingHorizontal: 12, backgroundColor: colors.white },
  input: { flex: 1, paddingVertical: 11, fontFamily: font.medium, fontSize: 15, color: colors.ink },
  option: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: colors.line },
  callBtn: { flexDirection: "row", alignItems: "center", gap: 12, backgroundColor: "#DC2626", borderRadius: radius.lg, paddingHorizontal: 20, paddingVertical: 14 },
  callIcon: { width: 52, height: 52, borderRadius: 26, backgroundColor: colors.white, alignItems: "center", justifyContent: "center" },
  support: { gap: 10, borderWidth: 1, borderColor: "#BFDBFE", backgroundColor: "#EFF6FF" },
});
