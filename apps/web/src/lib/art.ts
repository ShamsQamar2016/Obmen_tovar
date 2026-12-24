import type { StaticImageData } from "next/image";
import books from "@/art/books.webp";
import camera from "@/art/camera.webp";
import clothes from "@/art/clothes.webp";
import electronics from "@/art/electronics.webp";
import free from "@/art/free.webp";
import furniture from "@/art/furniture.webp";
import hobby from "@/art/hobby.webp";
import home from "@/art/home.webp";
import kids from "@/art/kids.webp";
import other from "@/art/other.webp";
import pets from "@/art/pets.webp";
import phones from "@/art/phones.webp";
import rent from "@/art/rent.webp";
import sale from "@/art/sale.webp";
import sport from "@/art/sport.webp";
import swap from "@/art/swap.webp";
import tools from "@/art/tools.webp";
import transport from "@/art/transport.webp";

/** 3D буюмларнинг тайёр расмлари (scripts/render-art.mjs чизган): тоифалар ва эълон турлари учун. */
const ART: Record<string, StaticImageData> = { books, camera, clothes, electronics, free, furniture, hobby, home, kids, other, pets, phones, rent, sale, sport, swap, tools, transport };

export const artSrc = (id: string): string => (ART[id] ?? ART.other).src;

/** «🔄 Алмашув» → «Алмашув»: ёнида 3D белги турган жойда матндаги белги такрорланмасин. */
export const plain = (s: string): string => s.replace(/^[^\p{L}\p{N}«“"]+/u, "").replace(/[^\p{L}\p{N}»”".!?)…]+$/u, "");
