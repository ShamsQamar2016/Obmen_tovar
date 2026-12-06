import type { PrismaClient } from "@prisma/client";
import { forbidden } from "./errors";

/** Платформа 16 ёшдан катталар учун: тасдиқламаган фойдаланувчи эълон қўя олмайди ва таклиф юбора олмайди. */
export async function requireAgeConfirmed(db: PrismaClient, userId: string) {
  const u = await db.user.findUnique({ where: { id: userId }, select: { ageConfirmedAt: true } });
  if (!u?.ageConfirmedAt) throw forbidden("err.ageRequired");
}
