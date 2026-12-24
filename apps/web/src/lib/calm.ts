/**
 * Умумий матнлардаги (илова ҳам ишлатади) эмоджиларни сайтда олиб ташлайди: сайтнинг ўз расм ва белгилари бор.
 * Стрелкалар (→ ↔) ва © ® ™ қолади.
 */
const EMOJI = /(?![\u00a9\u00ae\u2122\u2190-\u21ff\u2934\u2935\u2b05-\u2b07])\p{Extended_Pictographic}[\p{Emoji_Modifier}\ufe0f\u200d\p{Extended_Pictographic}]*\s?/gu;

export const calm = (s: string): string => (/\p{Extended_Pictographic}/u.test(s) ? s.replace(EMOJI, "").trim() : s);
