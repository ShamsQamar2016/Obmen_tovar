"""Туманлар рўйхатидан packages/shared/src/districts.ts ни ясайди. Қатор: c|d  ўзбекча(кирилл)|русча."""
import json, sys

DATA = {
"tashkent_city": """
d Бектемир|Бектемир
d Мирзо Улуғбек|Мирзо-Улугбек
d Миробод|Мирабад
d Олмазор|Алмазар
d Сергели|Сергели
d Учтепа|Учтепа
d Чилонзор|Чиланзар
d Шайхонтоҳур|Шайхантахур
d Юнусобод|Юнусабад
d Яккасарой|Яккасарай
d Яшнобод|Яшнабад
d Янгиҳаёт|Янгихаят
""",
"tashkent_district": "",
"tashkent": """
c Нурафшон|Нурафшан
c Олмалиқ|Алмалык
c Ангрен|Ангрен
c Бекобод|Бекабад
c Чирчиқ|Чирчик
c Оҳангарон|Ахангаран
c Янгийўл|Янгиюль
d Бекобод|Бекабадский р-н
d Бўка|Бука
d Бўстонлиқ|Бостанлык
d Зангиота|Зангиата
d Қибрай|Кибрай
d Қуйичирчиқ|Куйичирчик
d Оққўрғон|Аккурган
d Оҳангарон|Ахангаранский р-н
d Паркент|Паркент
d Пскент|Пскент
d Ўртачирчиқ|Уртачирчик
d Чиноз|Чиназ
d Юқоричирчиқ|Юкоричирчик
d Янгийўл|Янгиюльский р-н
""",
"andijan": """
c Андижон|Андижан
c Хонобод|Ханабад
d Андижон|Андижанский р-н
d Асака|Асака
d Балиқчи|Балыкчи
d Бўстон|Бустан
d Булоқбоши|Булакбаши
d Жалақудуқ|Джалакудук
d Избоскан|Избаскан
d Қўрғонтепа|Кургантепа
d Марҳамат|Мархамат
d Олтинкўл|Алтынкуль
d Пахтаобод|Пахтаабад
d Улуғнор|Улугнор
d Хўжаобод|Ходжаабад
d Шаҳрихон|Шахрихан
""",
"bukhara": """
c Бухоро|Бухара
c Когон|Каган
d Бухоро|Бухарский р-н
d Вобкент|Вабкент
d Жондор|Жондор
d Когон|Каганский р-н
d Олот|Алат
d Пешку|Пешку
d Ромитан|Ромитан
d Шофиркон|Шафиркан
d Қоракўл|Каракуль
d Қоровулбозор|Караулбазар
d Ғиждувон|Гиждуван
""",
"jizzakh": """
c Жиззах|Джизак
d Арнасой|Арнасай
d Бахмал|Бахмал
d Ғаллаорол|Галляарал
d Дўстлик|Дустлик
d Зафаробод|Зафарабад
d Зарбдор|Зарбдар
d Зомин|Заамин
d Мирзачўл|Мирзачуль
d Пахтакор|Пахтакор
d Фориш|Фариш
d Шароф Рашидов|Шараф Рашидов
d Янгиобод|Янгиабад
""",
"kashkadarya": """
c Қарши|Карши
c Шаҳрисабз|Шахрисабз
d Ғузор|Гузар
d Деҳқонобод|Дехканабад
d Қамаши|Камаши
d Қарши|Каршинский р-н
d Косон|Касан
d Касби|Касби
d Китоб|Китаб
d Кўкдала|Кукдала
d Миришкор|Миришкор
d Муборак|Мубарек
d Нишон|Нишан
d Чироқчи|Чиракчи
d Шаҳрисабз|Шахрисабзский р-н
d Яккабоғ|Яккабаг
""",
"navoi": """
c Навоий|Навои
c Зарафшон|Зарафшан
c Ғозғон|Газган
d Конимех|Канимех
d Кармана|Кармана
d Қизилтепа|Кызылтепа
d Навбаҳор|Навбахор
d Нурота|Нурата
d Томди|Тамды
d Учқудуқ|Учкудук
d Хатирчи|Хатырчи
""",
"namangan": """
c Наманган|Наманган
d Косонсой|Касансай
d Мингбулоқ|Мингбулак
d Наманган|Наманганский р-н
d Норин|Нарын
d Поп|Пап
d Тўрақўрғон|Туракурган
d Уйчи|Уйчи
d Учқўрғон|Учкурган
d Чортоқ|Чартак
d Чуст|Чуст
d Янгиқўрғон|Янгикурган
""",
"samarkand": """
c Самарқанд|Самарканд
c Каттақўрғон|Каттакурган
d Булунғур|Булунгур
d Жомбой|Джамбай
d Иштихон|Иштыхан
d Каттақўрғон|Каттакурганский р-н
d Қўшработ|Кошрабад
d Нарпай|Нарпай
d Нуробод|Нурабад
d Оқдарё|Акдарья
d Пайариқ|Пайарык
d Пастдарғом|Пастдаргом
d Пахтачи|Пахтачи
d Самарқанд|Самаркандский р-н
d Тойлоқ|Тайлак
d Ургут|Ургут
""",
"syrdarya": """
c Гулистон|Гулистан
c Ширин|Ширин
c Янгиер|Янгиер
d Боёвут|Баяут
d Гулистон|Гулистанский р-н
d Мирзаобод|Мирзаабад
d Оқолтин|Акалтын
d Сардоба|Сардоба
d Сайхунобод|Сайхунабад
d Сирдарё|Сырдарья
d Ховос|Хаваст
""",
"surkhandarya": """
c Термиз|Термез
d Ангор|Ангор
d Бандихон|Бандихан
d Бойсун|Байсун
d Денов|Денау
d Жарқўрғон|Джаркурган
d Қизириқ|Кизирик
d Қумқўрғон|Кумкурган
d Музработ|Музрабад
d Олтинсой|Алтынсай
d Сариосиё|Сариасия
d Термиз|Термезский р-н
d Узун|Узун
d Шеробод|Шерабад
d Шўрчи|Шурчи
""",
"fergana": """
c Фарғона|Фергана
c Марғилон|Маргилан
c Қўқон|Коканд
c Қувасой|Кувасай
d Бешариқ|Бешарык
d Боғдод|Багдад
d Бувайда|Бувайда
d Данғара|Дангара
d Ёзёвон|Язъяван
d Қува|Кува
d Қўштепа|Куштепа
d Олтиариқ|Алтыарык
d Риштон|Риштан
d Сўх|Сох
d Тошлоқ|Ташлак
d Учкўприк|Учкуприк
d Фарғона|Ферганский р-н
d Фурқат|Фуркат
d Ўзбекистон|Узбекистан
""",
"khorezm": """
c Урганч|Ургенч
c Хива|Хива
d Боғот|Багат
d Гурлан|Гурлен
d Қўшкўпир|Кошкупыр
d Тупроққалъа|Тупроккала
d Урганч|Ургенчский р-н
d Ҳазорасп|Хазарасп
d Хива|Хивинский р-н
d Хонқа|Ханка
d Шовот|Шават
d Янгиариқ|Янгиарык
d Янгибозор|Янгибазар
""",
"karakalpakstan": """
c Нукус|Нукус
d Амударё|Амударья
d Беруний|Беруни
d Бўзатов|Бозатау
d Кегейли|Кегейли
d Қанликўл|Канлыкуль
d Қораўзак|Караузяк
d Қўнғирот|Кунград
d Мўйноқ|Муйнак
d Нукус|Нукусский р-н
d Тахиатош|Тахиаташ
d Тахтакўпир|Тахтакупыр
d Тўрткўл|Турткуль
d Хўжайли|Ходжейли
d Чимбой|Чимбай
d Шуманай|Шуманай
d Элликқалъа|Элликкала
""",
}

T = {"а":"a","б":"b","в":"v","г":"g","д":"d","ё":"yo","ж":"j","з":"z","и":"i","й":"y","к":"k","л":"l","м":"m","н":"n",
     "о":"o","п":"p","р":"r","с":"s","т":"t","у":"u","ф":"f","х":"x","ц":"s","ч":"ch","ш":"sh","ъ":"ʼ","ь":"","э":"e",
     "ю":"yu","я":"ya","ў":"oʻ","қ":"q","ғ":"gʻ","ҳ":"h"}
VOW = set("аеёиоуўэюяъ")

def lat(s):
    out = []
    for i, ch in enumerate(s):
        low = ch.lower()
        prev = s[i - 1].lower() if i else " "
        if low == "е":
            r = "ye" if (prev == " " or prev == "-" or prev in VOW) else "e"
        else:
            r = T.get(low, ch)
        if ch != low and r:
            r = r[0].upper() + r[1:]
        out.append(r)
    return "".join(out)

def slug(s):
    return "".join(c for c in lat(s).lower().replace(" ", "_").replace("-", "_") if (c.isascii() and c.isalnum()) or c == "_")

res = {}
for region, block in DATA.items():
    rows, seen = [], set()
    for line in block.strip().splitlines():
        kind, rest = line.split(" ", 1)
        uz, ru = rest.split("|")
        oz = lat(uz)
        id_ = slug(uz) + ("_sh" if kind == "c" else "")
        assert id_ not in seen, (region, id_)
        seen.add(id_)
        row = {"id": id_, "uz": uz, "oz": oz, "ru": ru}
        if kind == "c":
            row["c"] = 1
        rows.append(row)
    res[region] = rows

out = sys.argv[1]
with open(out, "w", encoding="utf-8") as f:
    f.write('''import type { Lang } from "./i18n";
import type { Region } from "./constants";
import { regionLabel } from "./format";

/**
 * Туманлар ва вилоятга бўйсунувчи шаҳарлар. Эълонда ихтиёрий (district), вилоятга тегишли бўлиши шарт.
 * uz — кирилл, oz — лотин, ru — русча қисқа номи; c — шаҳар (акс ҳолда туман).
 * Бу файл scripts/gen_districts.py орқали ясалган; ўзгартириш учун ўша рўйхатни таҳрирланг.
 */
export interface District {
  id: string;
  uz: string;
  oz: string;
  ru: string;
  c?: 1;
}

export const DISTRICTS: Record<Region, readonly District[]> = ''')
    f.write("{\n")
    for region, rows in res.items():
        f.write(f"  {region}: [")
        if rows:
            f.write("\n")
            for r in rows:
                c = ", c: 1" if r.get("c") else ""
                f.write(f'    {{ id: "{r["id"]}", uz: "{r["uz"]}", oz: "{r["oz"]}", ru: "{r["ru"]}"{c} }},\n')
            f.write("  ")
        f.write("],\n")
    f.write("}")
    f.write(''';

export function districtsOf(region: string | null | undefined): readonly District[] {
  return (region && DISTRICTS[region as Region]) || [];
}

export function isDistrictOf(region: string | null | undefined, id: string | null | undefined): boolean {
  return !!id && districtsOf(region).some((d) => d.id === id);
}

/** Қисқа номи («Юнусобод», «Чирчик»): эълон карточкаси учун. */
export function districtName(region: string | null | undefined, id: string | null | undefined, lang: Lang): string {
  const d = districtsOf(region).find((x) => x.id === id);
  if (!d) return "";
  return lang === "uz" ? d.uz : lang === "ru" ? d.ru.replace(/ р-н$/, "") : d.oz;
}

/** Туман номи танланган тилда: «Юнусобод тумани», «Чирчиқ шаҳри», «г. Чирчик», «Chirchiq city». */
export function districtLabel(region: string | null | undefined, id: string | null | undefined, lang: Lang): string {
  const d = districtsOf(region).find((x) => x.id === id);
  if (!d) return "";
  switch (lang) {
    case "uz":
      return d.c ? `${d.uz} шаҳри` : `${d.uz} тумани`;
    case "oz":
      return d.c ? `${d.oz} shahri` : `${d.oz} tumani`;
    case "ru":
      return d.c ? `г. ${d.ru}` : d.ru;
    default:
      return d.c ? `${d.oz.replace(/[ʻʼ]/g, "'")} city` : `${d.oz.replace(/[ʻʼ]/g, "'")} district`;
  }
}

/** Танлаш рўйхати учун: аввал шаҳарлар, кейин туманлар, ҳар бири алифбо бўйича. */
export function districtOptions(region: string | null | undefined, lang: Lang): { id: string; label: string }[] {
  const loc = lang === "uz" ? "uz-Cyrl" : lang === "ru" ? "ru" : "uz-Latn";
  const name = (d: District) => (lang === "uz" ? d.uz : lang === "ru" ? d.ru : d.oz);
  return [...districtsOf(region)]
    .sort((a, b) => (b.c ?? 0) - (a.c ?? 0) || name(a).localeCompare(name(b), loc))
    .map((d) => ({ id: d.id, label: districtLabel(region, d.id, lang) }));
}

/** «Тошкент шаҳри, Юнусобод тумани» — ҳудуд ва (бор бўлса) туман. */
export function placeLabel(region: string | null | undefined, district: string | null | undefined, lang: Lang): string {
  const r = regionLabel(region, lang);
  const d = districtLabel(region, district, lang);
  return d ? `${r}, ${d}` : r;
}
''')
total = sum(len(v) for v in res.values())
print("regions", len(res), "entries", total)
