import { View, type StyleProp, type ViewStyle } from "react-native";
import { KIND_COLORS } from "../lib/theme";
import { Text } from "./Text";

/** Нарх ёки эълон тури ёзилган ихчам оқ ёрлиқ (сайтдаги .tag). */
export function KindTag({ kind, label, size = 14, style }: { kind: string; label: string; size?: number; style?: StyleProp<ViewStyle> }) {
  const c = KIND_COLORS[kind] ?? KIND_COLORS.swap;
  return (
    <View style={[{ alignSelf: "flex-start", maxWidth: "100%", borderRadius: 999, backgroundColor: "#fff", paddingHorizontal: size * 0.85, paddingVertical: size * 0.32 }, style]}>
      <Text numberOfLines={1} maxFontSizeMultiplier={1.25} style={{ color: c.fg, fontSize: size, fontWeight: "600" }}>{label}</Text>
    </View>
  );
}
