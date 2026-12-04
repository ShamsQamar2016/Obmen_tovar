export const APP_NAME = "Obmen Tovar";

export const CATEGORIES = [
  { id: "electronics", label: "Электроника", icon: "💻" },
  { id: "phones", label: "Телефонлар", icon: "📱" },
  { id: "clothes", label: "Кийим-кечак", icon: "👕" },
  { id: "home", label: "Уй-рўзғор", icon: "🏠" },
  { id: "furniture", label: "Мебель", icon: "🛋️" },
  { id: "transport", label: "Транспорт", icon: "🚗" },
  { id: "kids", label: "Болалар учун", icon: "🧸" },
  { id: "sport", label: "Спорт ва дам олиш", icon: "⚽" },
  { id: "books", label: "Китоблар", icon: "📚" },
  { id: "tools", label: "Қурилиш ва асбоблар", icon: "🛠️" },
  { id: "hobby", label: "Хобби ва санъат", icon: "🎨" },
  { id: "other", label: "Бошқа", icon: "📦" },
] as const;

export type CategoryId = (typeof CATEGORIES)[number]["id"];
export const CATEGORY_IDS = CATEGORIES.map((c) => c.id) as [CategoryId, ...CategoryId[]];

export const REGIONS = [
  "Тошкент шаҳри",
  "Тошкент вилояти",
  "Андижон",
  "Бухоро",
  "Жиззах",
  "Қашқадарё",
  "Навоий",
  "Наманган",
  "Самарқанд",
  "Сирдарё",
  "Сурхондарё",
  "Фарғона",
  "Хоразм",
  "Қорақалпоғистон",
] as const;

export type Region = (typeof REGIONS)[number];

export const MAX_PHOTOS = 6;
export const MAX_PHOTO_BYTES = 8 * 1024 * 1024;

export const ITEM_STATUS_LABELS = {
  ACTIVE: "Алмашувда",
  RESERVED: "Келишилган",
  HIDDEN: "Яширин",
  DELETED: "Ўчирилган",
} as const;

export const OFFER_STATUS_LABELS = {
  PENDING: "Жавоб кутилмоқда",
  ACCEPTED: "Қабул қилинган",
  REJECTED: "Рад этилган",
  CANCELLED: "Бекор қилинган",
  COMPLETED: "Алмашув якунланди",
} as const;
