import { Image, type ImageSourcePropType } from "react-native";

/** Фони йўқ буюм расмлари, сайтдаги билан бир хил (Blender'да чизилган): тоифалар ва эълон турлари. */
const CUTS: Record<string, ImageSourcePropType> = {
  all: require("../../assets/art/cut-all.webp"),
  books: require("../../assets/art/cut-books.webp"),
  camera: require("../../assets/art/cut-camera.webp"),
  clothes: require("../../assets/art/cut-clothes.webp"),
  electronics: require("../../assets/art/cut-electronics.webp"),
  free: require("../../assets/art/cut-free.webp"),
  furniture: require("../../assets/art/cut-furniture.webp"),
  hobby: require("../../assets/art/cut-hobby.webp"),
  home: require("../../assets/art/cut-home.webp"),
  kids: require("../../assets/art/cut-kids.webp"),
  other: require("../../assets/art/cut-other.webp"),
  pets: require("../../assets/art/cut-pets.webp"),
  phones: require("../../assets/art/cut-phones.webp"),
  rent: require("../../assets/art/cut-villa.webp"),
  sale: require("../../assets/art/cut-transport.webp"),
  sport: require("../../assets/art/cut-sport.webp"),
  swap: require("../../assets/art/cut-swap.webp"),
  tools: require("../../assets/art/cut-tools.webp"),
  transport: require("../../assets/art/cut-transport.webp"),
};

/** Пўлат устида чизилган буюмлар: тоифа тугмалари ва расмсиз эълонлар учун. */
export const TILES: Record<string, ImageSourcePropType> = {
  all: require("../../assets/art/tile-all.webp"),
  books: require("../../assets/art/tile-books.webp"),
  clothes: require("../../assets/art/tile-clothes.webp"),
  electronics: require("../../assets/art/tile-electronics.webp"),
  free: require("../../assets/art/tile-free.webp"),
  furniture: require("../../assets/art/tile-furniture.webp"),
  hobby: require("../../assets/art/tile-hobby.webp"),
  home: require("../../assets/art/tile-home.webp"),
  kids: require("../../assets/art/tile-kids.webp"),
  other: require("../../assets/art/tile-other.webp"),
  pets: require("../../assets/art/tile-pets.webp"),
  phones: require("../../assets/art/tile-phones.webp"),
  sport: require("../../assets/art/tile-sport.webp"),
  tools: require("../../assets/art/tile-tools.webp"),
  transport: require("../../assets/art/tile-transport.webp"),
};

/** Буюм расми: матн ёнида безак, шунинг учун экран ўқувчиларга айтилмайди. `size` — эни. */
export function Art({ id, size }: { id: string; size: number }) {
  return <Image source={CUTS[id] ?? CUTS.other} fadeDuration={0} resizeMode="contain" accessible={false} importantForAccessibility="no" style={{ width: size, height: size * 0.82 }} />;
}
