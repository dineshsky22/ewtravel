import * as Linking from "expo-linking";
import { router } from "expo-router";
import { useRef, useState } from "react";
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, TextInput, View, type ScrollViewInstance } from "react-native";
import { Header, Icon, T } from "@/components/ui";
import { API_URL, api, ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { colors, font, radius } from "@/theme";

type Listing = { title: string; type: string; url: string; price: string | null; destination: string | null };
type Sos = { code: string | null; url: string };
type Reply = { text: string; listings: Listing[]; sos: Sos | null };
type Message = { role: "user" | "assistant"; content: string; listings?: Listing[]; sos?: Sos | null };

const PROMPTS = ["Plan 3 days in Bali", "Ideas for a family holiday in Malaysia", "5 days in Japan on RM 6000"];

export default function Assistant() {
  const { token } = useAuth();
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const scroll = useRef<ScrollViewInstance>(null);

  async function send(text: string) {
    const question = text.trim();
    if (!question || busy) return;
    const next = [...messages, { role: "user" as const, content: question }];
    setMessages(next);
    setInput("");
    setBusy(true);
    setError("");
    try {
      const r = await api<Reply>("/api/v1/assistant", { method: "POST", token, body: { locale: "en", messages: next.map(({ role, content }) => ({ role, content })) } });
      setMessages([...next, { role: "assistant", content: r.text, listings: r.listings, sos: r.sos }]);
      // Emergencies go straight to the SOS screen, with the checked numbers saved on the phone.
      if (r.sos) router.navigate(r.sos.code ? { pathname: "/sos", params: { country: r.sos.code } } : "/sos");
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Something went wrong. Try again.");
    }
    setBusy(false);
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.sand }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <Header title="Trip planner" subtitle="Ideas, day-by-day plans and budgets" />
      <ScrollView ref={scroll} onContentSizeChange={() => scroll.current?.scrollToEnd({ animated: true })} contentContainerStyle={{ padding: 18, gap: 12 }}>
        <Pressable onPress={() => router.navigate("/sos")} accessibilityRole="button" style={s.sosNote}>
          <Icon name="alert-circle" size={18} color="#B91C1C" />
          <T v="caption" color="#7F1D1D" style={{ flex: 1 }}>In an emergency, do not wait for the assistant. Tap here for the SOS numbers.</T>
        </Pressable>
        {messages.length === 0 ? (
          <View style={{ gap: 8 }}>
            <T v="eyebrow" color={colors.muted}>Try one of these</T>
            {PROMPTS.map((p) => (
              <Pressable key={p} onPress={() => send(p)} accessibilityRole="button" style={s.prompt}><T v="label" color={colors.ocean}>{p}</T></Pressable>
            ))}
          </View>
        ) : null}
        {messages.map((m, i) => (
          <View key={i} style={{ alignItems: m.role === "user" ? "flex-end" : "flex-start", gap: 8 }}>
            <View style={m.role === "user" ? s.mine : s.theirs}>
              <T color={m.role === "user" ? colors.white : colors.ink}>{m.content}</T>
            </View>
            {m.listings?.map((l) => (
              <Pressable key={l.url} onPress={() => Linking.openURL(`${API_URL}${l.url}`)} accessibilityRole="link" style={s.listing}>
                <T v="eyebrow" color={colors.muted}>{l.type}{l.destination ? ` · ${l.destination}` : ""}</T>
                <T v="label">{l.title}</T>
                {l.price ? <T v="caption" color={colors.orange}>{l.price}</T> : null}
              </Pressable>
            ))}
          </View>
        ))}
        {busy ? <ActivityIndicator color={colors.orange} style={{ alignSelf: "flex-start" }} /> : null}
        {error ? <T v="caption" color={colors.danger}>{error}</T> : null}
      </ScrollView>
      <View style={s.bar}>
        <TextInput value={input} onChangeText={setInput} placeholder="Ask about your next trip" placeholderTextColor={colors.faint} maxLength={1500}
          onSubmitEditing={() => send(input)} returnKeyType="send" style={s.input} accessibilityLabel="Ask about your next trip" />
        <Pressable onPress={() => send(input)} disabled={busy} accessibilityRole="button" accessibilityLabel="Send" style={s.send}>
          <Icon name="send" size={18} color={colors.white} />
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  sosNote: { flexDirection: "row", gap: 8, alignItems: "center", backgroundColor: "#FEF2F2", borderColor: "#FECACA", borderWidth: 1, borderRadius: radius.md, padding: 12 },
  prompt: { backgroundColor: colors.sky, borderRadius: radius.pill, paddingHorizontal: 16, paddingVertical: 10, alignSelf: "flex-start" },
  mine: { backgroundColor: colors.ocean, borderRadius: radius.lg, borderBottomRightRadius: 6, paddingHorizontal: 14, paddingVertical: 10, maxWidth: "85%" },
  theirs: { backgroundColor: colors.white, borderRadius: radius.lg, borderBottomLeftRadius: 6, paddingHorizontal: 14, paddingVertical: 12, maxWidth: "95%" },
  listing: { backgroundColor: colors.white, borderRadius: radius.md, borderWidth: 1, borderColor: colors.line, padding: 12, gap: 2, width: "95%" },
  bar: { flexDirection: "row", gap: 8, padding: 12, backgroundColor: colors.white, borderTopWidth: 1, borderTopColor: colors.line },
  input: { flex: 1, borderWidth: 1, borderColor: colors.line, borderRadius: radius.pill, paddingHorizontal: 16, paddingVertical: 10, fontFamily: font.medium, fontSize: 15, color: colors.ink },
  send: { width: 46, height: 46, borderRadius: 23, backgroundColor: colors.orange, alignItems: "center", justifyContent: "center" },
});
