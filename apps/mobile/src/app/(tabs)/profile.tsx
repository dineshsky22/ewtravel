import * as Linking from "expo-linking";
import { useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { TabHeader } from "@/components/tab-header";
import { Button, Card, Field, Icon, T, type IconName } from "@/components/ui";
import { API_URL, ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { colors, radius } from "@/theme";

export default function Profile() {
  const { user, logIn, logOut } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const submit = async () => {
    if (!email.trim() || !password) return setError("Enter your email and password.");
    setBusy(true); setError("");
    try { await logIn(email.trim(), password); setPassword(""); }
    catch (e) { setError(e instanceof ApiError ? e.message : "Something went wrong."); }
    finally { setBusy(false); }
  };

  if (user) {
    const rows: [IconName, string, () => void][] = [
      ["person-outline", "Account details", () => Linking.openURL(`${API_URL}/account`)],
      ["receipt-outline", "Bookings on the website", () => Linking.openURL(`${API_URL}/account/bookings`)],
      ["briefcase-outline", "Corporate travel", () => Linking.openURL(`${API_URL}/corporate`)],
    ];
    return (
      <View style={{ flex: 1, backgroundColor: colors.sand }}>
        <TabHeader title="Profile">
          <View style={{ flexDirection: "row", alignItems: "center", gap: 14 }}>
            <View style={s.avatar}><T v="title" color={colors.white}>{user.fullName[0]?.toUpperCase()}</T></View>
            <View style={{ flex: 1 }}>
              <T v="heading" color={colors.white}>{user.fullName}</T>
              <T v="caption" color="#C9DDF0">{user.email}</T>
            </View>
          </View>
        </TabHeader>
        <ScrollView contentContainerStyle={{ padding: 18, gap: 14 }}>
          <Card flat style={{ paddingVertical: 4 }}>
            {rows.map(([icon, label, go], i) => (
              <Pressable key={label} onPress={go} style={[s.row, i > 0 && { borderTopWidth: 1, borderTopColor: colors.line }]} accessibilityRole="button">
                <Icon name={icon} size={20} color={colors.ocean} />
                <T v="label" style={{ flex: 1 }}>{label}</T>
                <Icon name="chevron-forward" size={18} color={colors.faint} />
              </Pressable>
            ))}
          </Card>
          <Button title="Log out" kind="ghost" icon="log-out-outline" onPress={logOut} />
        </ScrollView>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1, backgroundColor: colors.sand }}>
      <TabHeader title="Welcome back" subtitle="Log in to see your trips and book faster" />
      <ScrollView contentContainerStyle={{ padding: 18, gap: 16 }} keyboardShouldPersistTaps="handled">
        <Card style={{ gap: 16 }}>
          <Field label="Email" icon="mail-outline" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" autoComplete="email" placeholder="you@example.com" />
          <Field label="Password" icon="lock-closed-outline" value={password} onChangeText={setPassword} secureTextEntry autoComplete="password" placeholder="Your password" onSubmitEditing={submit} />
          {error ? <T v="label" color={colors.danger}>{error}</T> : null}
          <Button title="Log in" icon="arrow-forward" onPress={submit} loading={busy} />
        </Card>
        <Pressable onPress={() => Linking.openURL(`${API_URL}/signup`)} style={{ alignSelf: "center", padding: 8 }}>
          <T v="label" color={colors.muted}>New to EW Travel? <T v="label" color={colors.orange}>Create an account</T></T>
        </Pressable>
        <Pressable onPress={() => Linking.openURL(`${API_URL}/forgot-password`)} style={{ alignSelf: "center", padding: 4 }}>
          <T v="caption" color={colors.ocean}>Forgot your password?</T>
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  avatar: { width: 56, height: 56, borderRadius: 28, backgroundColor: colors.orange, alignItems: "center", justifyContent: "center", borderWidth: 2, borderColor: "rgba(255,255,255,0.4)" },
  row: { flexDirection: "row", alignItems: "center", gap: 14, paddingVertical: 16 },
});
