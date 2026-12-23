import type { Item as DbItem, Offer as DbOffer, User as DbUser, Message as DbMessage, Review as DbReview } from "@prisma/client";
import { pickTranslation } from "../services/translator";
import { requestLang } from "./request-lang";
import { AUTO_COMPLETE_DAYS, DEFAULT_LANG, isLang, type Item, type Me, type Message, type Offer, type Review, type UserPublic } from "@obmen/shared";

/** Расм манзилларини тўлиқ URL қилиб беради (/uploads/x.jpg -> https://api.../uploads/x.jpg). */
export function absUrl(base: string, url: string | null): string | null {
  if (!url) return null;
  return /^https?:\/\//.test(url) ? url : `${base}${url.startsWith("/") ? "" : "/"}${url}`;
}

export class Serializer {
  constructor(
    private baseUrl: string,
    /** Админликни аниқлаш (config'га боғлиқ). */
    private adminCheck: (u: DbUser) => boolean = () => false,
  ) {}

  user(u: DbUser): UserPublic {
    return {
      id: u.id,
      name: u.name,
      city: u.city,
      avatarUrl: absUrl(this.baseUrl, u.avatarUrl),
      telegramUsername: u.telegramUsername,
      // Рақам фақат эгаси рухсат берса кўринади.
      phone: u.showPhone && u.phone ? u.phone : null,
      createdAt: u.createdAt.toISOString(),
    };
  }

  me(u: DbUser): Me {
    return {
      ...this.user(u),
      phone: u.phone,
      showPhone: u.showPhone,
      bio: u.bio,
      notifyTelegram: u.notifyTelegram,
      lang: isLang(u.lang) ? u.lang : DEFAULT_LANG,
      telegramLinked: u.telegramId !== null,
      googleEmail: u.googleId ? u.email : null,
      googleLinked: u.googleId !== null,
      email: u.email,
      emailVerified: u.emailVerified,
      hasPassword: u.passwordHash !== null,
      isAdmin: this.adminCheck(u),
      ageConfirmed: u.ageConfirmedAt !== null,
    };
  }

  item(i: DbItem & { owner: DbUser }): Item {
    const tr = pickTranslation(i, requestLang.current());
    return {
      id: i.id,
      title: i.title,
      description: i.description,
      category: i.category as Item["category"],
      city: i.city,
      district: i.district ?? null,
      wants: i.wants,
      free: i.free,
      kind: (i.kind as Item["kind"]) ?? "swap",
      price: i.price === null ? null : Number(i.price),
      currency: (i.currency as Item["currency"]) ?? null,
      negotiable: i.negotiable,
      rentPeriod: (i.rentPeriod as Item["rentPeriod"]) ?? null,
      condition: (i.condition as Item["condition"]) ?? null,
      photos: i.photos.map((p) => absUrl(this.baseUrl, p)!),
      status: i.status,
      views: i.views,
      createdAt: i.createdAt.toISOString(),
      updatedAt: i.updatedAt.toISOString(),
      owner: this.user(i.owner),
      ...(tr ? { tr } : {}),
    };
  }

  review(r: DbReview & { author: DbUser }): Review {
    return {
      id: r.id,
      rating: r.rating,
      text: r.text,
      createdAt: r.createdAt.toISOString(),
      updatedAt: r.updatedAt.toISOString(),
      author: this.user(r.author),
    };
  }

  offer(
    o: DbOffer & {
      fromUser: DbUser;
      toUser: DbUser;
      offeredItem: (DbItem & { owner: DbUser }) | null;
      targetItem: DbItem & { owner: DbUser };
    },
  ): Offer {
    return {
      id: o.id,
      status: o.status,
      closeReason: (o.closeReason as Offer["closeReason"]) ?? null,
      cashTopUp: o.cashTopUp,
      message: o.message,
      fromConfirmed: o.fromConfirmed,
      toConfirmed: o.toConfirmed,
      autoCompleteAt:
        o.status === "ACCEPTED" && o.firstConfirmedAt && o.fromConfirmed !== o.toConfirmed
          ? new Date(o.firstConfirmedAt.getTime() + AUTO_COMPLETE_DAYS * 86_400_000).toISOString()
          : null,
      createdAt: o.createdAt.toISOString(),
      updatedAt: o.updatedAt.toISOString(),
      fromUser: this.user(o.fromUser),
      toUser: this.user(o.toUser),
      offeredItem: o.offeredItem ? this.item(o.offeredItem) : null,
      targetItem: this.item(o.targetItem),
    };
  }

  message(m: DbMessage): Message {
    return {
      id: m.id,
      offerId: m.offerId,
      senderId: m.senderId,
      text: m.text,
      createdAt: m.createdAt.toISOString(),
    };
  }
}

export const offerInclude = {
  fromUser: true,
  toUser: true,
  offeredItem: { include: { owner: true } },
  targetItem: { include: { owner: true } },
} as const;
