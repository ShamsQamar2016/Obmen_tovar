import type { Lang } from "./i18n";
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

export const DISTRICTS: Record<Region, readonly District[]> = {
  tashkent_city: [
    { id: "bektemir", uz: "Бектемир", oz: "Bektemir", ru: "Бектемир" },
    { id: "mirzo_ulugbek", uz: "Мирзо Улуғбек", oz: "Mirzo Ulugʻbek", ru: "Мирзо-Улугбек" },
    { id: "mirobod", uz: "Миробод", oz: "Mirobod", ru: "Мирабад" },
    { id: "olmazor", uz: "Олмазор", oz: "Olmazor", ru: "Алмазар" },
    { id: "sergeli", uz: "Сергели", oz: "Sergeli", ru: "Сергели" },
    { id: "uchtepa", uz: "Учтепа", oz: "Uchtepa", ru: "Учтепа" },
    { id: "chilonzor", uz: "Чилонзор", oz: "Chilonzor", ru: "Чиланзар" },
    { id: "shayxontohur", uz: "Шайхонтоҳур", oz: "Shayxontohur", ru: "Шайхантахур" },
    { id: "yunusobod", uz: "Юнусобод", oz: "Yunusobod", ru: "Юнусабад" },
    { id: "yakkasaroy", uz: "Яккасарой", oz: "Yakkasaroy", ru: "Яккасарай" },
    { id: "yashnobod", uz: "Яшнобод", oz: "Yashnobod", ru: "Яшнабад" },
    { id: "yangihayot", uz: "Янгиҳаёт", oz: "Yangihayot", ru: "Янгихаят" },
  ],
  tashkent_district: [],
  tashkent: [
    { id: "nurafshon_sh", uz: "Нурафшон", oz: "Nurafshon", ru: "Нурафшан", c: 1 },
    { id: "olmaliq_sh", uz: "Олмалиқ", oz: "Olmaliq", ru: "Алмалык", c: 1 },
    { id: "angren_sh", uz: "Ангрен", oz: "Angren", ru: "Ангрен", c: 1 },
    { id: "bekobod_sh", uz: "Бекобод", oz: "Bekobod", ru: "Бекабад", c: 1 },
    { id: "chirchiq_sh", uz: "Чирчиқ", oz: "Chirchiq", ru: "Чирчик", c: 1 },
    { id: "ohangaron_sh", uz: "Оҳангарон", oz: "Ohangaron", ru: "Ахангаран", c: 1 },
    { id: "yangiyol_sh", uz: "Янгийўл", oz: "Yangiyoʻl", ru: "Янгиюль", c: 1 },
    { id: "bekobod", uz: "Бекобод", oz: "Bekobod", ru: "Бекабадский р-н" },
    { id: "boka", uz: "Бўка", oz: "Boʻka", ru: "Бука" },
    { id: "bostonliq", uz: "Бўстонлиқ", oz: "Boʻstonliq", ru: "Бостанлык" },
    { id: "zangiota", uz: "Зангиота", oz: "Zangiota", ru: "Зангиата" },
    { id: "qibray", uz: "Қибрай", oz: "Qibray", ru: "Кибрай" },
    { id: "quyichirchiq", uz: "Қуйичирчиқ", oz: "Quyichirchiq", ru: "Куйичирчик" },
    { id: "oqqorgon", uz: "Оққўрғон", oz: "Oqqoʻrgʻon", ru: "Аккурган" },
    { id: "ohangaron", uz: "Оҳангарон", oz: "Ohangaron", ru: "Ахангаранский р-н" },
    { id: "parkent", uz: "Паркент", oz: "Parkent", ru: "Паркент" },
    { id: "pskent", uz: "Пскент", oz: "Pskent", ru: "Пскент" },
    { id: "ortachirchiq", uz: "Ўртачирчиқ", oz: "Oʻrtachirchiq", ru: "Уртачирчик" },
    { id: "chinoz", uz: "Чиноз", oz: "Chinoz", ru: "Чиназ" },
    { id: "yuqorichirchiq", uz: "Юқоричирчиқ", oz: "Yuqorichirchiq", ru: "Юкоричирчик" },
    { id: "yangiyol", uz: "Янгийўл", oz: "Yangiyoʻl", ru: "Янгиюльский р-н" },
  ],
  andijan: [
    { id: "andijon_sh", uz: "Андижон", oz: "Andijon", ru: "Андижан", c: 1 },
    { id: "xonobod_sh", uz: "Хонобод", oz: "Xonobod", ru: "Ханабад", c: 1 },
    { id: "andijon", uz: "Андижон", oz: "Andijon", ru: "Андижанский р-н" },
    { id: "asaka", uz: "Асака", oz: "Asaka", ru: "Асака" },
    { id: "baliqchi", uz: "Балиқчи", oz: "Baliqchi", ru: "Балыкчи" },
    { id: "boston", uz: "Бўстон", oz: "Boʻston", ru: "Бустан" },
    { id: "buloqboshi", uz: "Булоқбоши", oz: "Buloqboshi", ru: "Булакбаши" },
    { id: "jalaquduq", uz: "Жалақудуқ", oz: "Jalaquduq", ru: "Джалакудук" },
    { id: "izboskan", uz: "Избоскан", oz: "Izboskan", ru: "Избаскан" },
    { id: "qorgontepa", uz: "Қўрғонтепа", oz: "Qoʻrgʻontepa", ru: "Кургантепа" },
    { id: "marhamat", uz: "Марҳамат", oz: "Marhamat", ru: "Мархамат" },
    { id: "oltinkol", uz: "Олтинкўл", oz: "Oltinkoʻl", ru: "Алтынкуль" },
    { id: "paxtaobod", uz: "Пахтаобод", oz: "Paxtaobod", ru: "Пахтаабад" },
    { id: "ulugnor", uz: "Улуғнор", oz: "Ulugʻnor", ru: "Улугнор" },
    { id: "xojaobod", uz: "Хўжаобод", oz: "Xoʻjaobod", ru: "Ходжаабад" },
    { id: "shahrixon", uz: "Шаҳрихон", oz: "Shahrixon", ru: "Шахрихан" },
  ],
  bukhara: [
    { id: "buxoro_sh", uz: "Бухоро", oz: "Buxoro", ru: "Бухара", c: 1 },
    { id: "kogon_sh", uz: "Когон", oz: "Kogon", ru: "Каган", c: 1 },
    { id: "buxoro", uz: "Бухоро", oz: "Buxoro", ru: "Бухарский р-н" },
    { id: "vobkent", uz: "Вобкент", oz: "Vobkent", ru: "Вабкент" },
    { id: "jondor", uz: "Жондор", oz: "Jondor", ru: "Жондор" },
    { id: "kogon", uz: "Когон", oz: "Kogon", ru: "Каганский р-н" },
    { id: "olot", uz: "Олот", oz: "Olot", ru: "Алат" },
    { id: "peshku", uz: "Пешку", oz: "Peshku", ru: "Пешку" },
    { id: "romitan", uz: "Ромитан", oz: "Romitan", ru: "Ромитан" },
    { id: "shofirkon", uz: "Шофиркон", oz: "Shofirkon", ru: "Шафиркан" },
    { id: "qorakol", uz: "Қоракўл", oz: "Qorakoʻl", ru: "Каракуль" },
    { id: "qorovulbozor", uz: "Қоровулбозор", oz: "Qorovulbozor", ru: "Караулбазар" },
    { id: "gijduvon", uz: "Ғиждувон", oz: "Gʻijduvon", ru: "Гиждуван" },
  ],
  jizzakh: [
    { id: "jizzax_sh", uz: "Жиззах", oz: "Jizzax", ru: "Джизак", c: 1 },
    { id: "arnasoy", uz: "Арнасой", oz: "Arnasoy", ru: "Арнасай" },
    { id: "baxmal", uz: "Бахмал", oz: "Baxmal", ru: "Бахмал" },
    { id: "gallaorol", uz: "Ғаллаорол", oz: "Gʻallaorol", ru: "Галляарал" },
    { id: "dostlik", uz: "Дўстлик", oz: "Doʻstlik", ru: "Дустлик" },
    { id: "zafarobod", uz: "Зафаробод", oz: "Zafarobod", ru: "Зафарабад" },
    { id: "zarbdor", uz: "Зарбдор", oz: "Zarbdor", ru: "Зарбдар" },
    { id: "zomin", uz: "Зомин", oz: "Zomin", ru: "Заамин" },
    { id: "mirzachol", uz: "Мирзачўл", oz: "Mirzachoʻl", ru: "Мирзачуль" },
    { id: "paxtakor", uz: "Пахтакор", oz: "Paxtakor", ru: "Пахтакор" },
    { id: "forish", uz: "Фориш", oz: "Forish", ru: "Фариш" },
    { id: "sharof_rashidov", uz: "Шароф Рашидов", oz: "Sharof Rashidov", ru: "Шараф Рашидов" },
    { id: "yangiobod", uz: "Янгиобод", oz: "Yangiobod", ru: "Янгиабад" },
  ],
  kashkadarya: [
    { id: "qarshi_sh", uz: "Қарши", oz: "Qarshi", ru: "Карши", c: 1 },
    { id: "shahrisabz_sh", uz: "Шаҳрисабз", oz: "Shahrisabz", ru: "Шахрисабз", c: 1 },
    { id: "guzor", uz: "Ғузор", oz: "Gʻuzor", ru: "Гузар" },
    { id: "dehqonobod", uz: "Деҳқонобод", oz: "Dehqonobod", ru: "Дехканабад" },
    { id: "qamashi", uz: "Қамаши", oz: "Qamashi", ru: "Камаши" },
    { id: "qarshi", uz: "Қарши", oz: "Qarshi", ru: "Каршинский р-н" },
    { id: "koson", uz: "Косон", oz: "Koson", ru: "Касан" },
    { id: "kasbi", uz: "Касби", oz: "Kasbi", ru: "Касби" },
    { id: "kitob", uz: "Китоб", oz: "Kitob", ru: "Китаб" },
    { id: "kokdala", uz: "Кўкдала", oz: "Koʻkdala", ru: "Кукдала" },
    { id: "mirishkor", uz: "Миришкор", oz: "Mirishkor", ru: "Миришкор" },
    { id: "muborak", uz: "Муборак", oz: "Muborak", ru: "Мубарек" },
    { id: "nishon", uz: "Нишон", oz: "Nishon", ru: "Нишан" },
    { id: "chiroqchi", uz: "Чироқчи", oz: "Chiroqchi", ru: "Чиракчи" },
    { id: "shahrisabz", uz: "Шаҳрисабз", oz: "Shahrisabz", ru: "Шахрисабзский р-н" },
    { id: "yakkabog", uz: "Яккабоғ", oz: "Yakkabogʻ", ru: "Яккабаг" },
  ],
  navoi: [
    { id: "navoiy_sh", uz: "Навоий", oz: "Navoiy", ru: "Навои", c: 1 },
    { id: "zarafshon_sh", uz: "Зарафшон", oz: "Zarafshon", ru: "Зарафшан", c: 1 },
    { id: "gozgon_sh", uz: "Ғозғон", oz: "Gʻozgʻon", ru: "Газган", c: 1 },
    { id: "konimex", uz: "Конимех", oz: "Konimex", ru: "Канимех" },
    { id: "karmana", uz: "Кармана", oz: "Karmana", ru: "Кармана" },
    { id: "qiziltepa", uz: "Қизилтепа", oz: "Qiziltepa", ru: "Кызылтепа" },
    { id: "navbahor", uz: "Навбаҳор", oz: "Navbahor", ru: "Навбахор" },
    { id: "nurota", uz: "Нурота", oz: "Nurota", ru: "Нурата" },
    { id: "tomdi", uz: "Томди", oz: "Tomdi", ru: "Тамды" },
    { id: "uchquduq", uz: "Учқудуқ", oz: "Uchquduq", ru: "Учкудук" },
    { id: "xatirchi", uz: "Хатирчи", oz: "Xatirchi", ru: "Хатырчи" },
  ],
  namangan: [
    { id: "namangan_sh", uz: "Наманган", oz: "Namangan", ru: "Наманган", c: 1 },
    { id: "kosonsoy", uz: "Косонсой", oz: "Kosonsoy", ru: "Касансай" },
    { id: "mingbuloq", uz: "Мингбулоқ", oz: "Mingbuloq", ru: "Мингбулак" },
    { id: "namangan", uz: "Наманган", oz: "Namangan", ru: "Наманганский р-н" },
    { id: "norin", uz: "Норин", oz: "Norin", ru: "Нарын" },
    { id: "pop", uz: "Поп", oz: "Pop", ru: "Пап" },
    { id: "toraqorgon", uz: "Тўрақўрғон", oz: "Toʻraqoʻrgʻon", ru: "Туракурган" },
    { id: "uychi", uz: "Уйчи", oz: "Uychi", ru: "Уйчи" },
    { id: "uchqorgon", uz: "Учқўрғон", oz: "Uchqoʻrgʻon", ru: "Учкурган" },
    { id: "chortoq", uz: "Чортоқ", oz: "Chortoq", ru: "Чартак" },
    { id: "chust", uz: "Чуст", oz: "Chust", ru: "Чуст" },
    { id: "yangiqorgon", uz: "Янгиқўрғон", oz: "Yangiqoʻrgʻon", ru: "Янгикурган" },
  ],
  samarkand: [
    { id: "samarqand_sh", uz: "Самарқанд", oz: "Samarqand", ru: "Самарканд", c: 1 },
    { id: "kattaqorgon_sh", uz: "Каттақўрғон", oz: "Kattaqoʻrgʻon", ru: "Каттакурган", c: 1 },
    { id: "bulungur", uz: "Булунғур", oz: "Bulungʻur", ru: "Булунгур" },
    { id: "jomboy", uz: "Жомбой", oz: "Jomboy", ru: "Джамбай" },
    { id: "ishtixon", uz: "Иштихон", oz: "Ishtixon", ru: "Иштыхан" },
    { id: "kattaqorgon", uz: "Каттақўрғон", oz: "Kattaqoʻrgʻon", ru: "Каттакурганский р-н" },
    { id: "qoshrabot", uz: "Қўшработ", oz: "Qoʻshrabot", ru: "Кошрабад" },
    { id: "narpay", uz: "Нарпай", oz: "Narpay", ru: "Нарпай" },
    { id: "nurobod", uz: "Нуробод", oz: "Nurobod", ru: "Нурабад" },
    { id: "oqdaryo", uz: "Оқдарё", oz: "Oqdaryo", ru: "Акдарья" },
    { id: "payariq", uz: "Пайариқ", oz: "Payariq", ru: "Пайарык" },
    { id: "pastdargom", uz: "Пастдарғом", oz: "Pastdargʻom", ru: "Пастдаргом" },
    { id: "paxtachi", uz: "Пахтачи", oz: "Paxtachi", ru: "Пахтачи" },
    { id: "samarqand", uz: "Самарқанд", oz: "Samarqand", ru: "Самаркандский р-н" },
    { id: "toyloq", uz: "Тойлоқ", oz: "Toyloq", ru: "Тайлак" },
    { id: "urgut", uz: "Ургут", oz: "Urgut", ru: "Ургут" },
  ],
  syrdarya: [
    { id: "guliston_sh", uz: "Гулистон", oz: "Guliston", ru: "Гулистан", c: 1 },
    { id: "shirin_sh", uz: "Ширин", oz: "Shirin", ru: "Ширин", c: 1 },
    { id: "yangiyer_sh", uz: "Янгиер", oz: "Yangiyer", ru: "Янгиер", c: 1 },
    { id: "boyovut", uz: "Боёвут", oz: "Boyovut", ru: "Баяут" },
    { id: "guliston", uz: "Гулистон", oz: "Guliston", ru: "Гулистанский р-н" },
    { id: "mirzaobod", uz: "Мирзаобод", oz: "Mirzaobod", ru: "Мирзаабад" },
    { id: "oqoltin", uz: "Оқолтин", oz: "Oqoltin", ru: "Акалтын" },
    { id: "sardoba", uz: "Сардоба", oz: "Sardoba", ru: "Сардоба" },
    { id: "sayxunobod", uz: "Сайхунобод", oz: "Sayxunobod", ru: "Сайхунабад" },
    { id: "sirdaryo", uz: "Сирдарё", oz: "Sirdaryo", ru: "Сырдарья" },
    { id: "xovos", uz: "Ховос", oz: "Xovos", ru: "Хаваст" },
  ],
  surkhandarya: [
    { id: "termiz_sh", uz: "Термиз", oz: "Termiz", ru: "Термез", c: 1 },
    { id: "angor", uz: "Ангор", oz: "Angor", ru: "Ангор" },
    { id: "bandixon", uz: "Бандихон", oz: "Bandixon", ru: "Бандихан" },
    { id: "boysun", uz: "Бойсун", oz: "Boysun", ru: "Байсун" },
    { id: "denov", uz: "Денов", oz: "Denov", ru: "Денау" },
    { id: "jarqorgon", uz: "Жарқўрғон", oz: "Jarqoʻrgʻon", ru: "Джаркурган" },
    { id: "qiziriq", uz: "Қизириқ", oz: "Qiziriq", ru: "Кизирик" },
    { id: "qumqorgon", uz: "Қумқўрғон", oz: "Qumqoʻrgʻon", ru: "Кумкурган" },
    { id: "muzrabot", uz: "Музработ", oz: "Muzrabot", ru: "Музрабад" },
    { id: "oltinsoy", uz: "Олтинсой", oz: "Oltinsoy", ru: "Алтынсай" },
    { id: "sariosiyo", uz: "Сариосиё", oz: "Sariosiyo", ru: "Сариасия" },
    { id: "termiz", uz: "Термиз", oz: "Termiz", ru: "Термезский р-н" },
    { id: "uzun", uz: "Узун", oz: "Uzun", ru: "Узун" },
    { id: "sherobod", uz: "Шеробод", oz: "Sherobod", ru: "Шерабад" },
    { id: "shorchi", uz: "Шўрчи", oz: "Shoʻrchi", ru: "Шурчи" },
  ],
  fergana: [
    { id: "fargona_sh", uz: "Фарғона", oz: "Fargʻona", ru: "Фергана", c: 1 },
    { id: "margilon_sh", uz: "Марғилон", oz: "Margʻilon", ru: "Маргилан", c: 1 },
    { id: "qoqon_sh", uz: "Қўқон", oz: "Qoʻqon", ru: "Коканд", c: 1 },
    { id: "quvasoy_sh", uz: "Қувасой", oz: "Quvasoy", ru: "Кувасай", c: 1 },
    { id: "beshariq", uz: "Бешариқ", oz: "Beshariq", ru: "Бешарык" },
    { id: "bogdod", uz: "Боғдод", oz: "Bogʻdod", ru: "Багдад" },
    { id: "buvayda", uz: "Бувайда", oz: "Buvayda", ru: "Бувайда" },
    { id: "dangara", uz: "Данғара", oz: "Dangʻara", ru: "Дангара" },
    { id: "yozyovon", uz: "Ёзёвон", oz: "Yozyovon", ru: "Язъяван" },
    { id: "quva", uz: "Қува", oz: "Quva", ru: "Кува" },
    { id: "qoshtepa", uz: "Қўштепа", oz: "Qoʻshtepa", ru: "Куштепа" },
    { id: "oltiariq", uz: "Олтиариқ", oz: "Oltiariq", ru: "Алтыарык" },
    { id: "rishton", uz: "Риштон", oz: "Rishton", ru: "Риштан" },
    { id: "sox", uz: "Сўх", oz: "Soʻx", ru: "Сох" },
    { id: "toshloq", uz: "Тошлоқ", oz: "Toshloq", ru: "Ташлак" },
    { id: "uchkoprik", uz: "Учкўприк", oz: "Uchkoʻprik", ru: "Учкуприк" },
    { id: "fargona", uz: "Фарғона", oz: "Fargʻona", ru: "Ферганский р-н" },
    { id: "furqat", uz: "Фурқат", oz: "Furqat", ru: "Фуркат" },
    { id: "ozbekiston", uz: "Ўзбекистон", oz: "Oʻzbekiston", ru: "Узбекистан" },
  ],
  khorezm: [
    { id: "urganch_sh", uz: "Урганч", oz: "Urganch", ru: "Ургенч", c: 1 },
    { id: "xiva_sh", uz: "Хива", oz: "Xiva", ru: "Хива", c: 1 },
    { id: "bogot", uz: "Боғот", oz: "Bogʻot", ru: "Багат" },
    { id: "gurlan", uz: "Гурлан", oz: "Gurlan", ru: "Гурлен" },
    { id: "qoshkopir", uz: "Қўшкўпир", oz: "Qoʻshkoʻpir", ru: "Кошкупыр" },
    { id: "tuproqqala", uz: "Тупроққалъа", oz: "Tuproqqalʼa", ru: "Тупроккала" },
    { id: "urganch", uz: "Урганч", oz: "Urganch", ru: "Ургенчский р-н" },
    { id: "hazorasp", uz: "Ҳазорасп", oz: "Hazorasp", ru: "Хазарасп" },
    { id: "xiva", uz: "Хива", oz: "Xiva", ru: "Хивинский р-н" },
    { id: "xonqa", uz: "Хонқа", oz: "Xonqa", ru: "Ханка" },
    { id: "shovot", uz: "Шовот", oz: "Shovot", ru: "Шават" },
    { id: "yangiariq", uz: "Янгиариқ", oz: "Yangiariq", ru: "Янгиарык" },
    { id: "yangibozor", uz: "Янгибозор", oz: "Yangibozor", ru: "Янгибазар" },
  ],
  karakalpakstan: [
    { id: "nukus_sh", uz: "Нукус", oz: "Nukus", ru: "Нукус", c: 1 },
    { id: "amudaryo", uz: "Амударё", oz: "Amudaryo", ru: "Амударья" },
    { id: "beruniy", uz: "Беруний", oz: "Beruniy", ru: "Беруни" },
    { id: "bozatov", uz: "Бўзатов", oz: "Boʻzatov", ru: "Бозатау" },
    { id: "kegeyli", uz: "Кегейли", oz: "Kegeyli", ru: "Кегейли" },
    { id: "qanlikol", uz: "Қанликўл", oz: "Qanlikoʻl", ru: "Канлыкуль" },
    { id: "qoraozak", uz: "Қораўзак", oz: "Qoraoʻzak", ru: "Караузяк" },
    { id: "qongirot", uz: "Қўнғирот", oz: "Qoʻngʻirot", ru: "Кунград" },
    { id: "moynoq", uz: "Мўйноқ", oz: "Moʻynoq", ru: "Муйнак" },
    { id: "nukus", uz: "Нукус", oz: "Nukus", ru: "Нукусский р-н" },
    { id: "taxiatosh", uz: "Тахиатош", oz: "Taxiatosh", ru: "Тахиаташ" },
    { id: "taxtakopir", uz: "Тахтакўпир", oz: "Taxtakoʻpir", ru: "Тахтакупыр" },
    { id: "tortkol", uz: "Тўрткўл", oz: "Toʻrtkoʻl", ru: "Турткуль" },
    { id: "xojayli", uz: "Хўжайли", oz: "Xoʻjayli", ru: "Ходжейли" },
    { id: "chimboy", uz: "Чимбой", oz: "Chimboy", ru: "Чимбай" },
    { id: "shumanay", uz: "Шуманай", oz: "Shumanay", ru: "Шуманай" },
    { id: "ellikqala", uz: "Элликқалъа", oz: "Ellikqalʼa", ru: "Элликкала" },
  ],
};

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
