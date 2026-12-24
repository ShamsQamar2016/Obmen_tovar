import { View, type StyleProp, type ViewStyle } from "react-native";
import Svg, { Circle, Polygon } from "react-native-svg";
import { KIND_COLORS } from "../lib/theme";
import { Display } from "./Display";

/** Нарх ёки эълон тури ёзилган ёрлиқ: чап учи ипга осиладиган, тешикчали (сайтдаги .tag). */
export function KindTag({ kind, label, size = 15, style }: { kind: string; label: string; size?: number; style?: StyleProp<ViewStyle> }) {
  const c = KIND_COLORS[kind] ?? KIND_COLORS.swap;
  const h = Math.round(size * 1.85);
  const w = Math.round(h * 0.7);
  return (
    <View style={[{ flexDirection: "row", alignSelf: "flex-start", maxWidth: "100%", height: h }, style]}>
      <Svg width={w} height={h} viewBox="0 0 70 100" preserveAspectRatio="none">
        <Polygon points="34,0 70,0 70,100 34,100 0,72 0,28" fill={c.bg} />
        <Circle cx={36} cy={50} r={11} fill="#fff" />
      </Svg>
      <View style={{ marginLeft: -1, flexShrink: 1, height: h, justifyContent: "center", backgroundColor: c.bg, paddingLeft: 2, paddingRight: Math.round(size * 0.7) }}>
        <Display numberOfLines={1} size={size} color={c.fg}>
          {label}
        </Display>
      </View>
    </View>
  );
}
