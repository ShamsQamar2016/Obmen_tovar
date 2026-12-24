import { View } from "react-native";
import { Text } from "./Text";
import Svg, { Path } from "react-native-svg";
import { plain } from "../lib/plain";
import { colors } from "../lib/theme";
import { Pressable } from "./Pressable";

function Line({ d, size = 22, color = colors.text, stroke = 1.7 }: { d: string[]; size?: number; color?: string; stroke?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round">
      {d.map((p) => (
        <Path key={p} d={p} />
      ))}
    </Svg>
  );
}

const MENU = {
  chain: ["M8 7v9a4 4 0 0 0 8 0V6.5a2.5 2.5 0 0 0-5 0V15a1 1 0 0 0 2 0V8"],
  heart: ["M12 20.5s-7.5-4.6-9.3-9.4C1.5 7.8 3.6 4.5 7 4.5c2 0 3.4 1.1 5 3 1.6-1.9 3-3 5-3 3.4 0 5.5 3.3 4.3 6.6-1.8 4.8-9.3 9.4-9.3 9.4Z"],
  bell: ["M6 17V11a6 6 0 0 1 12 0v6l1.5 1.5h-15L6 17Z", "M10 21h4"],
  news: ["M4 10v4h3l9 5V5l-9 5H4Z", "M19.5 9.5a4 4 0 0 1 0 5"],
  chat: ["M4 5h16v11H10l-5 4v-4H4V5Z"],
};

export const PlusIcon = () => <Line d={["M12 5v14", "M5 12h14"]} size={34} color={colors.ink} stroke={1.5} />;
export const EyeIcon = () => <Line d={["M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z", "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z"]} size={17} color={colors.muted} />;
export const BellIcon = () => <Line d={MENU.bell} size={22} color={colors.ink} />;
export const Chevron = ({ color = colors.muted }: { color?: string }) => <Line d={["m9 5 7 7-7 7"]} size={18} color={color} stroke={2} />;
export const GalleryIcon = () => <Line d={["M4 5h16v14H4V5Z", "m5 17 5-6 4 4 2-2 4 4", "M15.5 9h.01"]} size={30} color={colors.ink} />;
export const CameraIcon = () => <Line d={["M4 8h3l2-3h6l2 3h3v11H4V8Z", "M12 16a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z"]} size={16} color="#fff" />;

/** Профилдаги меню қатори: белги, ном, стрелка. */
export function MenuRow({ icon, label, onPress, first }: { icon: keyof typeof MENU; label: string; onPress: () => void; first?: boolean }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 12, minHeight: 52, paddingHorizontal: 14, paddingVertical: 8, borderTopWidth: first ? 0 : 1, borderTopColor: colors.border, backgroundColor: pressed ? colors.bg : "#fff" })}
    >
      <View style={{ width: 34, height: 34, borderRadius: 17, backgroundColor: colors.bg, alignItems: "center", justifyContent: "center" }}>
        <Line d={MENU[icon]} size={20} color={colors.ink} />
      </View>
      <Text style={{ flex: 1, fontSize: 16, fontWeight: "500", color: colors.text }}>{plain(label)}</Text>
      <Chevron />
    </Pressable>
  );
}
