import { Image, View, type ImageSourcePropType } from "react-native";
import Svg, { Ellipse } from "react-native-svg";
import { colors } from "../lib/theme";

/** 3D буюмларнинг тайёр расмлари (apps/web/scripts/render-art.mjs чизган): тоифалар ва эълон турлари. */
const ART: Record<string, ImageSourcePropType> = {
  books: require("../../assets/art/books.webp"),
  camera: require("../../assets/art/camera.webp"),
  clothes: require("../../assets/art/clothes.webp"),
  electronics: require("../../assets/art/electronics.webp"),
  free: require("../../assets/art/free.webp"),
  furniture: require("../../assets/art/furniture.webp"),
  hobby: require("../../assets/art/hobby.webp"),
  home: require("../../assets/art/home.webp"),
  kids: require("../../assets/art/kids.webp"),
  other: require("../../assets/art/other.webp"),
  pets: require("../../assets/art/pets.webp"),
  phones: require("../../assets/art/phones.webp"),
  rent: require("../../assets/art/rent.webp"),
  sale: require("../../assets/art/sale.webp"),
  sport: require("../../assets/art/sport.webp"),
  swap: require("../../assets/art/swap.webp"),
  tools: require("../../assets/art/tools.webp"),
  transport: require("../../assets/art/transport.webp"),
};

/** 3D буюм расми: матн ёнида безак, шунинг учун экран ўқувчиларга айтилмайди. */
export function Art({ id, size }: { id: string; size: number }) {
  return <Image source={ART[id] ?? ART.other} fadeDuration={0} resizeMode="contain" accessible={false} importantForAccessibility="no" style={{ width: size, height: size }} />;
}

/** Буюм остидаги супа: саҳнадаги айланма супанинг кичиги. `sun` — сариқ (танланган). */
export function Podium({ width, sun = false, lift = 0.16, color, side, children }: { width: number; sun?: boolean; lift?: number; color?: string; side?: string; children: React.ReactNode }) {
  const rx = width * 0.46;
  const ry = width * 0.17;
  const h = ry * 2 + 5;
  return (
    <View style={{ width, alignItems: "center", paddingBottom: width * lift }}>
      <Svg width={width} height={h} style={{ position: "absolute", bottom: 0 }}>
        <Ellipse cx={width / 2} cy={ry + 4} rx={rx} ry={ry} fill={side ?? (sun ? colors.sunDeep : colors.padDeep)} />
        <Ellipse cx={width / 2} cy={ry} rx={rx} ry={ry} fill={color ?? (sun ? colors.sun : colors.pad)} />
      </Svg>
      {children}
    </View>
  );
}
