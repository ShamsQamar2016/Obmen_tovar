import {
  CONDITIONS,
  CURRENCIES,
  isFreeOnlyCategory,
  isPricedKind,
  ITEM_KINDS,
  MAX_PRICE,
  RENT_PERIODS,
  type ItemKind,
} from "@obmen/shared";
import { z } from "zod";
import { badRequest } from "../lib/errors";

/** Эълон тури ва нархи учун сўров майдонлари (POST ва PATCH /items). */
export const kindFields = {
  kind: z.enum(ITEM_KINDS).optional(),
  price: z.number().int().min(1).max(MAX_PRICE).nullable().optional(),
  currency: z.enum(CURRENCIES).optional(),
  negotiable: z.boolean().optional(),
  rentPeriod: z.enum(RENT_PERIODS).nullable().optional(),
  condition: z.enum(CONDITIONS).nullable().optional(),
};

export interface KindInput {
  kind?: ItemKind;
  /** Эски илова фақат шуни юборади. */
  free?: boolean;
  price?: number | null;
  currency?: (typeof CURRENCIES)[number];
  negotiable?: boolean;
  rentPeriod?: (typeof RENT_PERIODS)[number] | null;
  condition?: (typeof CONDITIONS)[number] | null;
  wants?: string | null;
}

interface Current {
  kind: string;
  price: bigint | null;
  currency: string | null;
  negotiable: boolean;
  rentPeriod: string | null;
  condition: string | null;
  wants: string | null;
}

export interface KindData {
  kind: ItemKind;
  free: boolean;
  price: bigint | null;
  currency: string | null;
  negotiable: boolean;
  rentPeriod: string | null;
  condition: string | null;
  wants: string | null;
}

/**
 * Эълон тури ва нарх майдонларини бир хил ҳолатга келтиради (янги эълон ёки ўзгартиришда):
 * - уй ҳайвонлари доим текин;
 * - сотув ва ижарада нарх ёки «келишилади» бўлиши шарт, ижарада муддат ҳам (бўлмаса — ойига);
 * - алмашув ва текинда нарх бўлмайди, «нимага алмашаман» фақат алмашувда.
 */
export function normalizeKind(input: KindInput, category: string, current?: Current): KindData {
  let kind: ItemKind;
  if (input.kind) kind = input.kind;
  else if (input.free !== undefined) {
    // Эски илова: free=true — текин; free=false — аввалги тури (текин бўлмаса), акс ҳолда алмашув.
    kind = input.free ? "free" : current && current.kind !== "free" ? (current.kind as ItemKind) : "swap";
  } else kind = (current?.kind as ItemKind | undefined) ?? "swap";
  if (isFreeOnlyCategory(category)) kind = "free";

  const condition = input.condition !== undefined ? input.condition : (current?.condition ?? null);
  const wantsIn = input.wants !== undefined ? input.wants : (current?.wants ?? null);
  const base = { kind, free: kind === "free", condition, wants: kind === "swap" ? wantsIn || null : null };

  if (!isPricedKind(kind)) return { ...base, price: null, currency: null, negotiable: false, rentPeriod: null };

  // Аввал ҳам нархли бўлса, юборилмаган майдонлар ўзгармайди.
  const prev = current && isPricedKind(current.kind) ? current : undefined;
  const price = input.price !== undefined ? (input.price === null ? null : BigInt(input.price)) : (prev?.price ?? null);
  const negotiable = input.negotiable ?? prev?.negotiable ?? false;
  const currency = input.currency ?? prev?.currency ?? "UZS";
  if (price === null && !negotiable) throw badRequest("err.priceRequired", "price_required", { field: "price" });
  const rentPeriod = kind === "rent" ? (input.rentPeriod ?? (prev?.kind === "rent" ? prev.rentPeriod : null) ?? "month") : null;
  return { ...base, price, currency, negotiable, rentPeriod };
}
