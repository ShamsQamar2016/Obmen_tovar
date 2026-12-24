import type { StaticImageData } from "next/image";
import all from "@/art/tile-all.webp";
import books from "@/art/tile-books.webp";
import clothes from "@/art/tile-clothes.webp";
import electronics from "@/art/tile-electronics.webp";
import free from "@/art/tile-free.webp";
import furniture from "@/art/tile-furniture.webp";
import hobby from "@/art/tile-hobby.webp";
import home from "@/art/tile-home.webp";
import kids from "@/art/tile-kids.webp";
import other from "@/art/tile-other.webp";
import pets from "@/art/tile-pets.webp";
import phones from "@/art/tile-phones.webp";
import sport from "@/art/tile-sport.webp";
import tools from "@/art/tile-tools.webp";
import transport from "@/art/tile-transport.webp";

/** Тоифа буюмларининг пўлат устидаги расмлари (scripts/blender/tiles.py чизган). */
const IMAGES: Record<string, StaticImageData> = { all, books, clothes, electronics, free, furniture, hobby, home, kids, other, pets, phones, sport, tools, transport };

export const TILES: Record<string, string> = Object.fromEntries(Object.entries(IMAGES).map(([id, img]) => [id, img.src]));

/** «🔄 Алмашув» → «Алмашув»: матн олдидаги белгини олиб ташлайди. */
export const plain = (s: string): string => s.replace(/^[^\p{L}\p{N}«“"]+/u, "").replace(/[^\p{L}\p{N}»”".!?)…]+$/u, "");
