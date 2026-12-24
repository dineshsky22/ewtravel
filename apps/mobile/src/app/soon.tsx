import { useLocalSearchParams } from "expo-router";
import { View } from "react-native";
import { Button, Empty, Header } from "@/components/ui";
import { router } from "expo-router";
import { colors } from "@/theme";

export default function Soon() {
  const { title } = useLocalSearchParams<{ title?: string }>();
  return (
    <View style={{ flex: 1, backgroundColor: colors.sand }}>
      <Header title={title ?? "Coming soon"} />
      <Empty icon="sparkles-outline" title="Coming soon to the app" text="We are adding this next. Flights and hotels are ready to search now."
        action={<Button title="Search flights" icon="airplane" onPress={() => router.replace("/flights")} style={{ alignSelf: "stretch", marginTop: 12 }} />} />
    </View>
  );
}
