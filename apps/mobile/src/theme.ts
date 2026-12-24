// Colours, type and spacing for the whole app. Navy and sunset orange match the website's EW Travel brand.
import { Platform } from "react-native";

export const colors = {
  navy: "#0B1F3A",
  navySoft: "#132C4F",
  ocean: "#0E5E8C",
  sky: "#E7F1F8",
  orange: "#F26B1D",
  orangeSoft: "#FDEBDF",
  gold: "#D9A54A",
  sand: "#F7F4EF",
  card: "#FFFFFF",
  ink: "#0F172A",
  muted: "#64748B",
  faint: "#94A3B8",
  line: "#E7E2DA",
  success: "#0F8A5F",
  danger: "#C2410C",
  white: "#FFFFFF",
};

export const font = {
  regular: "PlusJakartaSans_400Regular",
  medium: "PlusJakartaSans_500Medium",
  semibold: "PlusJakartaSans_600SemiBold",
  bold: "PlusJakartaSans_700Bold",
  heavy: "PlusJakartaSans_800ExtraBold",
};

export const radius = { sm: 10, md: 16, lg: 22, xl: 28, pill: 999 };

export const shadow = Platform.select({
  web: { boxShadow: "0 10px 30px rgba(11,31,58,0.10)" },
  default: { shadowColor: "#0B1F3A", shadowOpacity: 0.1, shadowRadius: 18, shadowOffset: { width: 0, height: 10 }, elevation: 6 },
}) as object;

export const softShadow = Platform.select({
  web: { boxShadow: "0 4px 14px rgba(11,31,58,0.06)" },
  default: { shadowColor: "#0B1F3A", shadowOpacity: 0.06, shadowRadius: 10, shadowOffset: { width: 0, height: 4 }, elevation: 2 },
}) as object;
