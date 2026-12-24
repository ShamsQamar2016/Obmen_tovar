import type { StaticImageData } from "next/image";
import all from "@/art/cut-all.webp";
import books from "@/art/cut-books.webp";
import clothes from "@/art/cut-clothes.webp";
import electronics from "@/art/cut-electronics.webp";
import free from "@/art/cut-free.webp";
import furniture from "@/art/cut-furniture.webp";
import hobby from "@/art/cut-hobby.webp";
import home from "@/art/cut-home.webp";
import kids from "@/art/cut-kids.webp";
import other from "@/art/cut-other.webp";
import pets from "@/art/cut-pets.webp";
import phones from "@/art/cut-phones.webp";
import sport from "@/art/cut-sport.webp";
import tools from "@/art/cut-tools.webp";
import transport from "@/art/cut-transport.webp";
import villa from "@/art/cut-villa.webp";

const IMAGES: Record<string, StaticImageData> = { all, books, clothes, electronics, free, furniture, hobby, home, kids, other, pets, phones, sport, tools, transport, sale: transport, rent: villa };

/** Фони йўқ буюм расмлари: тоифа, «Сотув», «Ижара» ва «Текинга» саҳифаларининг тепасида. */
export const CUTS: Record<string, string> = Object.fromEntries(Object.entries(IMAGES).map(([id, img]) => [id, img.src]));
