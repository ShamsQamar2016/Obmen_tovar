import type { Lang } from "@obmen/shared";

/* Махфийлик сиёсати ва фойдаланиш шартлари (5 тилда). Сана ўзгарса, UPDATED ни янгиланг. */

export const LEGAL_UPDATED = "2026-12-25";
const BOT = "@obmen_tovar_bot";

export interface LegalDoc {
  title: string;
  updated: string;
  intro: string;
  sections: { h: string; items: string[] }[];
}

export const PRIVACY: Record<Lang, LegalDoc> = {
  uz: {
    title: "Махфийлик сиёсати",
    updated: "Охирги янгиланиш",
    intro: "Almashaman — буюмларни алмашиш, текинга бериш, сотиш ва ижарага бериш платформаси (сайт, мобил илова ва Telegram бот). Бу ерда қайси маълумотларингизни йиғишимиз ва улардан қандай фойдаланишимиз ёзилган.",
    sections: [
      { h: "Қандай маълумот йиғамиз", items: [
        "Telegram орқали кирсангиз: Telegram ID, исм, username ва профиль расми.",
        "Google орқали кирсангиз: Google ҳисоб ID'си, исм, тасдиқланган почта ва профиль расми.",
        "Почта билан рўйхатдан ўтсангиз: исм, почта ва телефон (ихтиёрий). Паролингиз очиқ ҳолда сақланмайди — фақат унинг қайтариб бўлмайдиган хеши.",
        "Почтангизга фақат хизмат хатлари (почтани тасдиқлаш, паролни тиклаш) юборилади; улар Resend хизмати орқали жўнатилади.",
        "Ўзингиз киритган маълумотлар: ҳудуд, телефон (ихтиёрий), ўзингиз ҳақингизда матн, буюмлар, расмлар, таклифлар, хабарлар, баҳо ва шарҳлар, «Хабар бер» учун сақланган қидирувлар.",
        "Техник маълумот: сайт ишлаши учун браузерда кириш калити ва тил танлови сақланади. Реклама ёки кузатув учун cookie ишлатмаймиз.",
      ]},
      { h: "Нима учун ишлатамиз", items: [
        "Сизни тизимга киритиш ва ҳисобингизни юритиш.",
        "Буюмларингизни кўрсатиш, таклиф ва хабарларни етказиш, Telegram орқали хабарнома юбориш.",
        "Алдов ва қоидабузарликларнинг олдини олиш.",
        "Сунъий интеллект: эълон матни ва расмлари Anthropic (Claude) хизматига юборилади — қоидаларга текшириш учун, «AI билан тўлдириш» босилганда эса эълонни ёзиб бериш учун. Шахсий маълумотларингиз (почта, телефон, Telegram) юборилмайди.",
      ]},
      { h: "Ким кўради", items: [
        "Ҳамма кўради: исмингиз, ҳудудингиз, аватар, Telegram username'ингиз (боғланиш учун), буюмларингиз, алмашув занжирингиз, баҳо ва шарҳлар.",
        "Суҳбатдаги хабарларни фақат алмашув иштирокчилари кўради.",
        "Почтангиз бошқаларга кўрсатилмайди. Телефон рақамингиз ҳам кўрсатилмайди, фақат профилингизда «Телефон рақамим эълонларимда кўринсин»ни ўзингиз ёқсангиз, уни ҳамма кўра олади. Буни истаган пайт ўчириб қўйишингиз мумкин.",
        "Шикоятлар ва ботга ёзган хабарларингизни сайт админи кўради — у сизга шу бот орқали жавоб беради.",
        "Маълумотларингизни сотмаймиз ва реклама учун бермаймиз. Улар Render (Германия, Франкфурт) серверларида сақланади.",
      ]},
      { h: "Сизнинг ҳуқуқларингиз", items: [
        "Платформа 16 ёшдан катталар учун. Биз туғилган санани сўрамаймиз ва сақламаймиз — фақат «16 ёшдан каттаман» деган тасдиқ вақти сақланади.",
        "Профилингизни истаган пайт ўзгартиришингиз ва буюмларингизни ўчиришингиз мумкин.",
        `Ҳисобингизни профилдаги «Ҳисобни ўчириш» тугмаси орқали (сайтда ва иловада) истаган пайт бутунлай ўчиришингиз мумкин: эълонлар, расмлар, таклифлар, ёзишмалар, шарҳлар ва сараланганлар дарҳол ўчади. Саҳифа: /delete-account. Кира олмасангиз, ${BOT} ботига ёзинг — 30 кун ичида ўчирамиз.`,
      ]},
      { h: "Алоқа", items: [`Саволлар бўйича: Telegram бот ${BOT}.`] },
    ],
  },
  oz: {
    title: "Maxfiylik siyosati",
    updated: "Oxirgi yangilanish",
    intro: "Almashaman — buyumlarni almashish, tekinga berish, sotish va ijaraga berish platformasi (sayt, mobil ilova va Telegram bot). Bu yerda qaysi maʼlumotlaringizni yigʻishimiz va ulardan qanday foydalanishimiz yozilgan.",
    sections: [
      { h: "Qanday maʼlumot yigʻamiz", items: [
        "Telegram orqali kirsangiz: Telegram ID, ism, username va profil rasmi.",
        "Google orqali kirsangiz: Google hisob ID'si, ism, tasdiqlangan pochta va profil rasmi.",
        "Pochta bilan roʻyxatdan oʻtsangiz: ism, pochta va telefon (ixtiyoriy). Parolingiz ochiq holda saqlanmaydi — faqat uning qaytarib boʻlmaydigan xeshi.",
        "Pochtangizga faqat xizmat xatlari (pochtani tasdiqlash, parolni tiklash) yuboriladi; ular Resend xizmati orqali joʻnatiladi.",
        "Oʻzingiz kiritgan maʼlumotlar: hudud, telefon (ixtiyoriy), oʻzingiz haqingizda matn, buyumlar, rasmlar, takliflar, xabarlar, baho va sharhlar, «Xabar ber» uchun saqlangan qidiruvlar.",
        "Texnik maʼlumot: sayt ishlashi uchun brauzerda kirish kaliti va til tanlovi saqlanadi. Reklama yoki kuzatuv uchun cookie ishlatmaymiz.",
      ]},
      { h: "Nima uchun ishlatamiz", items: [
        "Sizni tizimga kiritish va hisobingizni yuritish.",
        "Buyumlaringizni koʻrsatish, taklif va xabarlarni yetkazish, Telegram orqali xabarnoma yuborish.",
        "Aldov va qoidabuzarliklarning oldini olish.",
        "Sunʼiy intellekt: eʼlon matni va rasmlari Anthropic (Claude) xizmatiga yuboriladi — qoidalarga tekshirish uchun, «AI bilan toʻldirish» bosilganda esa eʼlonni yozib berish uchun. Shaxsiy maʼlumotlaringiz (pochta, telefon, Telegram) yuborilmaydi.",
      ]},
      { h: "Kim koʻradi", items: [
        "Hamma koʻradi: ismingiz, hududingiz, avatar, Telegram username'ingiz (bogʻlanish uchun), buyumlaringiz, almashuv zanjiringiz, baho va sharhlar.",
        "Suhbatdagi xabarlarni faqat almashuv ishtirokchilari koʻradi.",
        "Pochtangiz boshqalarga koʻrsatilmaydi. Telefon raqamingiz ham koʻrsatilmaydi, faqat profilingizda «Telefon raqamim eʼlonlarimda koʻrinsin»ni oʻzingiz yoqsangiz, uni hamma koʻra oladi. Buni istagan payt oʻchirib qoʻyishingiz mumkin.",
        "Shikoyatlar va botga yozgan xabarlaringizni sayt admini koʻradi — u sizga shu bot orqali javob beradi.",
        "Maʼlumotlaringizni sotmaymiz va reklama uchun bermaymiz. Ular Render (Germaniya, Frankfurt) serverlarida saqlanadi.",
      ]},
      { h: "Sizning huquqlaringiz", items: [
        "Platforma 16 yoshdan kattalar uchun. Biz tugʻilgan sanani soʻramaymiz va saqlamaymiz — faqat «16 yoshdan kattaman» degan tasdiq vaqti saqlanadi.",
        "Profilingizni istagan payt oʻzgartirishingiz va buyumlaringizni oʻchirishingiz mumkin.",
        `Hisobingizni profildagi «Hisobni oʻchirish» tugmasi orqali (saytda va ilovada) istalgan payt butunlay oʻchirishingiz mumkin: eʼlonlar, rasmlar, takliflar, yozishmalar, sharhlar va saralanganlar darhol oʻchadi. Sahifa: /delete-account. Kira olmasangiz, ${BOT} botiga yozing — 30 kun ichida oʻchiramiz.`,
      ]},
      { h: "Aloqa", items: [`Savollar boʻyicha: Telegram bot ${BOT}.`] },
    ],
  },
  ru: {
    title: "Политика конфиденциальности",
    updated: "Последнее обновление",
    intro: "Almashaman — платформа, где вещи обменивают, отдают даром, продают и сдают в аренду (сайт, мобильное приложение и Telegram-бот). Здесь описано, какие данные мы собираем и как их используем.",
    sections: [
      { h: "Какие данные мы собираем", items: [
        "При входе через Telegram: Telegram ID, имя, username и фото профиля.",
        "При входе через Google: ID аккаунта Google, имя, подтверждённый email и фото профиля.",
        "При регистрации по почте: имя, email и телефон (необязательно). Пароль не хранится в открытом виде — только его необратимый хеш.",
        "На почту приходят только служебные письма (подтверждение email, восстановление пароля); они отправляются через сервис Resend.",
        "Данные, которые вы вводите сами: регион, телефон (необязательно), текст о себе, вещи, фото, предложения, сообщения, оценки и отзывы, сохранённые поиски для уведомлений.",
        "Технические данные: для работы сайта в браузере хранятся ключ входа и выбранный язык. Рекламные и следящие cookie мы не используем.",
      ]},
      { h: "Зачем мы их используем", items: [
        "Чтобы вы могли войти и пользоваться аккаунтом.",
        "Чтобы показывать ваши вещи, доставлять предложения и сообщения, отправлять уведомления в Telegram.",
        "Чтобы предотвращать мошенничество и нарушения правил.",
        "Искусственный интеллект: текст и фото объявлений отправляются в сервис Anthropic (Claude) — для проверки на соответствие правилам, а при нажатии «Заполнить с AI» — чтобы составить объявление. Ваши личные данные (почта, телефон, Telegram) не передаются.",
      ]},
      { h: "Кто видит ваши данные", items: [
        "Видят все: имя, регион, аватар, Telegram username (для связи), ваши вещи, цепочка обменов, оценки и отзывы.",
        "Сообщения в чате видят только участники обмена.",
        "Email другим пользователям не показывается. Телефон тоже не показывается: его увидят все, только если вы сами включите в профиле «Показывать мой номер в объявлениях». Отключить это можно в любой момент.",
        "Жалобы и сообщения, отправленные боту, видит администратор сайта — он ответит вам через бота.",
        "Мы не продаём ваши данные и не передаём их для рекламы. Данные хранятся на серверах Render (Германия, Франкфурт).",
      ]},
      { h: "Ваши права", items: [
        "Платформа — для пользователей старше 16 лет. Мы не спрашиваем и не храним дату рождения — сохраняется только время подтверждения «мне больше 16 лет».",
        "Вы можете в любой момент изменить профиль и удалить свои вещи.",
        `Вы можете в любой момент полностью удалить аккаунт кнопкой «Удалить аккаунт» в профиле (на сайте и в приложении): объявления, фото, предложения, переписка, отзывы и избранное удаляются сразу. Страница: /delete-account. Если не можете войти, напишите боту ${BOT} — мы удалим аккаунт в течение 30 дней.`,
      ]},
      { h: "Контакты", items: [`По вопросам: Telegram-бот ${BOT}.`] },
    ],
  },
  en: {
    title: "Privacy Policy",
    updated: "Last updated",
    intro: "Almashaman is a platform for swapping, giving away, selling and renting out items (website, mobile app and Telegram bot). This page explains what data we collect and how we use it.",
    sections: [
      { h: "What we collect", items: [
        "If you log in with Telegram: Telegram ID, name, username and profile photo.",
        "If you log in with Google: Google account ID, name, verified email and profile photo.",
        "If you sign up with email: name, email and phone (optional). Your password is never stored in plain text — only a one-way hash.",
        "We only send service emails (email confirmation, password reset), delivered via Resend.",
        "Data you enter yourself: region, phone (optional), bio, items, photos, offers, messages, ratings and reviews, saved searches for alerts.",
        "Technical data: your login key and language choice are stored in your browser so the site works. We do not use advertising or tracking cookies.",
      ]},
      { h: "Why we use it", items: [
        "To log you in and run your account.",
        "To show your items, deliver offers and messages, and send Telegram notifications.",
        "To prevent fraud and abuse.",
        "Artificial intelligence: listing text and photos are sent to Anthropic (Claude) to check them against the rules and, when you press “Fill in with AI”, to write the listing for you. Your personal data (email, phone, Telegram) is not sent.",
      ]},
      { h: "Who can see it", items: [
        "Everyone: your name, region, avatar, Telegram username (so people can contact you), items, swap chain, ratings and reviews.",
        "Chat messages are visible only to the people in that swap.",
        "Your email is never shown to other users. Your phone number is not shown either, unless you turn on “Show my phone number on my listings” in your profile: then everyone can see it. You can turn this off at any time.",
        "Reports and messages you send to the bot are seen by the site admin, who replies through the bot.",
        "We do not sell your data or share it for advertising. It is stored on Render servers (Frankfurt, Germany).",
      ]},
      { h: "Your rights", items: [
        "The platform is for people aged 16 and over. We do not ask for or store your date of birth — only the time you confirmed “I am 16 or older”.",
        "You can edit your profile and delete your items at any time.",
        `You can delete your account at any time with the “Delete account” button in your profile (on the website and in the app): listings, photos, offers, chats, reviews and favorites are deleted immediately. Page: /delete-account. If you cannot sign in, message ${BOT} — we will delete it within 30 days.`,
      ]},
      { h: "Contact", items: [`Questions: Telegram bot ${BOT}.`] },
    ],
  },
  zh: {
    title: "隐私政策",
    updated: "最后更新",
    intro: "Almashaman 是一个交换、赠送、出售和出租物品的平台（网站、手机应用和 Telegram 机器人）。本页说明我们收集哪些数据以及如何使用。",
    sections: [
      { h: "我们收集的数据", items: [
        "通过 Telegram 登录：Telegram ID、姓名、用户名和头像。",
        "通过 Google 登录：Google 账号 ID、姓名、已验证的邮箱和头像。",
        "通过邮箱注册：姓名、邮箱和电话（可选）。密码不会以明文保存，仅保存不可逆的哈希值。",
        "我们只会发送服务邮件（邮箱验证、密码重置），通过 Resend 服务发送。",
        "您自己填写的数据：地区、电话（可选）、个人简介、物品、照片、交换请求、消息、评分和评价，以及用于提醒的已保存搜索。",
        "技术数据：为使网站正常运行，浏览器中会保存登录密钥和语言选择。我们不使用广告或跟踪 Cookie。",
      ]},
      { h: "使用目的", items: [
        "让您登录并管理账号。",
        "展示您的物品，传递交换请求和消息，并通过 Telegram 发送通知。",
        "防止欺诈和违规行为。",
        "人工智能：物品的文字和照片会发送给 Anthropic（Claude）服务，用于检查是否符合规则；点击“用 AI 填写”时，用于帮你撰写物品信息。你的个人数据（邮箱、电话、Telegram）不会被发送。",
      ]},
      { h: "谁可以看到", items: [
        "所有人可见：姓名、地区、头像、Telegram 用户名（便于联系）、物品、交换链、评分和评价。",
        "聊天消息仅交换双方可见。",
        "您的邮箱不会向其他用户显示。您的电话同样不会显示，除非您在个人资料中自行开启“在我的信息中显示电话号码”，开启后所有人都能看到。您可以随时关闭。",
        "举报以及您发给机器人的消息由网站管理员查看，管理员会通过机器人回复您。",
        "我们不出售您的数据，也不将其用于广告。数据存储在 Render 服务器（德国法兰克福）。",
      ]},
      { h: "您的权利", items: [
        "本平台仅供16岁及以上用户使用。我们不询问也不保存您的出生日期，只保存您确认“已年满16岁”的时间。",
        "您可以随时修改个人资料并删除物品。",
        `您可随时通过个人资料中的“删除账户”按钮（网站和应用均可）彻底删除账号：物品、照片、交换请求、聊天、评价和收藏将立即删除。页面：/delete-account。如无法登录，请联系 ${BOT}，我们将在 30 天内删除。`,
      ]},
      { h: "联系方式", items: [`问题请联系 Telegram 机器人 ${BOT}。`] },
    ],
  },
};

export const TERMS: Record<Lang, LegalDoc> = {
  uz: {
    title: "Фойдаланиш шартлари",
    updated: "Охирги янгиланиш",
    intro: "Almashaman'дан фойдаланиш орқали сиз қуйидаги шартларга розилик билдирасиз.",
    sections: [
      { h: "Платформа ҳақида", items: [
        "Almashaman одамларга буюмларини алмашиш, текинга бериш, сотиш ва ижарага беришда ёрдам беради. Биз бу келишувларнинг томони эмасмиз ва буюмлар сифати учун жавоб бермаймиз.",
        "Алмашув, сотув ёки ижара шартларини, учрашув жойи ва вақтини томонлар ўзаро келишади.",
        "Сотув ва ижарада пул Almashaman орқали ўтмайди: нархни, тўловни ва ижарага олинган буюмни қайтариш вақтини томонларнинг ўзи келишади.",
        "Алмашув иккала томон «Ҳа, алмашув бўлди» деб тасдиқлагач якунланади. Бир томон тасдиқлаб, иккинчиси 3 кун ичида на тасдиқласа, на бекор қилса, алмашув ўзи якунланади (олдин Telegram орқали эслатма юборилади).",
      ]},
      { h: "Ёш чегараси", items: [
        "Almashaman'дан 16 ёшдан катталар фойдаланади. Биринчи киришда «Мен 16 ёшдан каттаман ва шартларга розиман» деб тасдиқлайсиз.",
        "16 ёшга тўлмаган фойдаланувчининг ҳисоби аниқланса, у ўчирилади.",
      ]},
      { h: "Тақиқланади", items: [
        "Қонунга зид, ўғирланган, қалбаки ёки хавфли буюмлар (қурол, дори-дармон, гиёҳванд моддалар ва ҳ.к.) жойлаш.",
        "Бировни алдаш, ҳақорат қилиш ёки спам юбориш.",
        "Бировнинг расми ёки маълумотидан рухсатсиз фойдаланиш.",
        "Алкоголь, тамаки ва никотин маҳсулотлари (сигарет, носвой, кальян тамакиси, вейп ва электрон сигарет, уларнинг суюқлиги ва картриджлари).",
        "Тирик жониворларни сотиш ва алмашиш; мол, парранда, ёввойи ва экзотик ҳайвонлар. Уй ҳайвонларини (мушук, кучук, қуш, балиқ ва ҳ.к.) фақат «Уй ҳайвонлари» тоифасида текинга ҳадя қилиш мумкин. Улар учун озуқа, қафас, аквариум ва жиҳозлар жойлаш мумкин.",
        "Дори-дармон (рецептли ҳам, рецептсиз ҳам), витаминлар ва биологик фаол қўшимчалар (БАД). Тиббий асбоблар ва косметика жойлаш мумкин.",
      ]},
      { h: "Хавфсизлик", items: [
        "Учрашувни гавжум жойда ўтказинг ва буюмни олишдан олдин текширинг.",
        "Олдиндан пул ўтказманг.",
        "18 ёшга тўлмаган бўлсангиз, учрашувга ота-онангиз ёки катта ёшли яқинингиз билан боринг.",
      ]},
      { h: "Ҳисоб ва эълонлар", items: [
        "Қоидабузарлик аниқланса, эълонни ёки ҳисобни огоҳлантиришсиз ўчиришимиз мумкин.",
        "Диний адабиёт эълонлари админ текширувидан кейин чиқади.",
        "Шартлар ўзгариши мумкин; янги шартлар шу саҳифада эълон қилинади.",
      ]},
      { h: "Алоқа", items: [`Саволлар ва шикоятлар: Telegram бот ${BOT}.`] },
    ],
  },
  oz: {
    title: "Foydalanish shartlari",
    updated: "Oxirgi yangilanish",
    intro: "Almashaman'dan foydalanish orqali siz quyidagi shartlarga rozilik bildirasiz.",
    sections: [
      { h: "Platforma haqida", items: [
        "Almashaman odamlarga buyumlarini almashish, tekinga berish, sotish va ijaraga berishda yordam beradi. Biz bu kelishuvlarning tomoni emasmiz va buyumlar sifati uchun javob bermaymiz.",
        "Almashuv, sotuv yoki ijara shartlarini, uchrashuv joyi va vaqtini tomonlar oʻzaro kelishadi.",
        "Sotuv va ijarada pul Almashaman orqali oʻtmaydi: narxni, toʻlovni va ijaraga olingan buyumni qaytarish vaqtini tomonlarning oʻzi kelishadi.",
        "Almashuv ikkala tomon «Ha, almashuv boʻldi» deb tasdiqlagach yakunlanadi. Bir tomon tasdiqlab, ikkinchisi 3 kun ichida na tasdiqlasa, na bekor qilsa, almashuv oʻzi yakunlanadi (oldin Telegram orqali eslatma yuboriladi).",
      ]},
      { h: "Yosh chegarasi", items: [
        "Almashaman'dan 16 yoshdan kattalar foydalanadi. Birinchi kirishda «Men 16 yoshdan kattaman va shartlarga roziman» deb tasdiqlaysiz.",
        "16 yoshga toʻlmagan foydalanuvchining hisobi aniqlansa, u oʻchiriladi.",
      ]},
      { h: "Taqiqlanadi", items: [
        "Qonunga zid, oʻgʻirlangan, qalbaki yoki xavfli buyumlar (qurol, dori-darmon, giyohvand moddalar va h.k.) joylash.",
        "Birovni aldash, haqorat qilish yoki spam yuborish.",
        "Birovning rasmi yoki maʼlumotidan ruxsatsiz foydalanish.",
        "Alkogol, tamaki va nikotin mahsulotlari (sigaret, nosvoy, kalyan tamakisi, veyp va elektron sigaret, ularning suyuqligi va kartrijlari).",
        "Tirik jonivorlarni sotish va almashish; mol, parranda, yovvoyi va ekzotik hayvonlar. Uy hayvonlarini (mushuk, kuchuk, qush, baliq va h.k.) faqat «Uy hayvonlari» toifasida tekinga hadya qilish mumkin. Ular uchun ozuqa, qafas, akvarium va jihozlar joylash mumkin.",
        "Dori-darmon (retseptli ham, retseptsiz ham), vitaminlar va biologik faol qoʻshimchalar (BAD). Tibbiy asboblar va kosmetika joylash mumkin.",
      ]},
      { h: "Xavfsizlik", items: [
        "Uchrashuvni gavjum joyda oʻtkazing va buyumni olishdan oldin tekshiring.",
        "Oldindan pul oʻtkazmang.",
        "18 yoshga toʻlmagan boʻlsangiz, uchrashuvga ota-onangiz yoki katta yoshli yaqiningiz bilan boring.",
      ]},
      { h: "Hisob va eʼlonlar", items: [
        "Qoidabuzarlik aniqlansa, eʼlonni yoki hisobni ogohlantirishsiz oʻchirishimiz mumkin.",
        "Diniy adabiyot eʼlonlari admin tekshiruvidan keyin chiqadi.",
        "Shartlar oʻzgarishi mumkin; yangi shartlar shu sahifada eʼlon qilinadi.",
      ]},
      { h: "Aloqa", items: [`Savollar va shikoyatlar: Telegram bot ${BOT}.`] },
    ],
  },
  ru: {
    title: "Условия использования",
    updated: "Последнее обновление",
    intro: "Пользуясь Almashaman, вы соглашаетесь со следующими условиями.",
    sections: [
      { h: "О платформе", items: [
        "Almashaman помогает людям обменивать, отдавать даром, продавать и сдавать в аренду вещи. Мы не являемся стороной этих сделок и не отвечаем за качество вещей.",
        "Условия обмена, продажи или аренды, место и время встречи стороны согласуют между собой.",
        "При продаже и аренде деньги не проходят через Almashaman: цену, оплату и срок возврата арендованной вещи стороны согласуют сами.",
        "Обмен завершается, когда обе стороны подтвердят «Да, обмен состоялся». Если одна сторона подтвердила, а другая в течение 3 дней не подтвердила и не отменила обмен, он завершается автоматически (перед этим приходят напоминания в Telegram).",
      ]},
      { h: "Возрастное ограничение", items: [
        "Almashaman — для пользователей старше 16 лет. При первом входе вы подтверждаете: «Мне больше 16 лет, и я согласен(на) с условиями».",
        "Если выяснится, что пользователю нет 16 лет, аккаунт будет удалён.",
      ]},
      { h: "Запрещено", items: [
        "Размещать незаконные, краденые, поддельные или опасные вещи (оружие, лекарства, наркотики и т. п.).",
        "Обманывать, оскорблять других пользователей или рассылать спам.",
        "Использовать чужие фото или данные без разрешения.",
        "Алкоголь, табачные и никотиновые изделия (сигареты, насвай, табак для кальяна, вейпы и электронные сигареты, жидкости и картриджи к ним).",
        "Продажа и обмен живых животных; скот, птица, дикие и экзотические животные. Домашних питомцев (кошки, собаки, птицы, рыбки и т. п.) можно только отдать даром в категории «Домашние животные». Корм, клетки, аквариумы и принадлежности для них размещать можно.",
        "Лекарства (рецептурные и безрецептурные), витамины и БАДы. Медицинские приборы и косметику размещать можно.",
      ]},
      { h: "Безопасность", items: [
        "Встречайтесь в людных местах и проверяйте вещь до обмена.",
        "Не переводите деньги заранее.",
        "Если вам нет 18 лет, приходите на встречу с родителями или взрослым родственником.",
      ]},
      { h: "Аккаунт и объявления", items: [
        "При нарушении правил мы можем удалить объявление или аккаунт без предупреждения.",
        "Объявления о религиозной литературе публикуются после проверки администратором.",
        "Условия могут меняться; новая редакция публикуется на этой странице.",
      ]},
      { h: "Контакты", items: [`Вопросы и жалобы: Telegram-бот ${BOT}.`] },
    ],
  },
  en: {
    title: "Terms of Use",
    updated: "Last updated",
    intro: "By using Almashaman you agree to the following terms.",
    sections: [
      { h: "About the platform", items: [
        "Almashaman helps people swap, give away, sell and rent out items. We are not a party to these deals and are not responsible for the quality of items.",
        "The parties agree on the terms of the swap, sale or rental, the meeting place and the time between themselves.",
        "For sales and rentals, money does not pass through Almashaman: the parties agree on the price, the payment and when a rented item is returned themselves.",
        "A swap is completed when both parties confirm \"Yes, the swap happened\". If one party confirms and the other neither confirms nor cancels within 3 days, the swap is completed automatically (reminders are sent via Telegram first).",
      ]},
      { h: "Age limit", items: [
        "Almashaman is for people aged 16 and over. On first sign-in you confirm: “I am 16 or older and I agree to the Terms of Use”.",
        "If we find that a user is under 16, the account will be deleted.",
      ]},
      { h: "Not allowed", items: [
        "Posting illegal, stolen, counterfeit or dangerous items (weapons, medicines, drugs, etc.).",
        "Deceiving or insulting other users, or sending spam.",
        "Using other people's photos or data without permission.",
        "Alcohol, tobacco and nicotine products (cigarettes, nasvay, hookah tobacco, vapes and e-cigarettes, their liquids and cartridges).",
        "Selling or swapping live animals; livestock, poultry, wild and exotic animals. Pets (cats, dogs, birds, fish and so on) may only be given away for free in the Pets category. Food, cages, aquariums and accessories for them are allowed.",
        "Medicines (prescription or not), vitamins and dietary supplements. Medical devices and cosmetics are allowed.",
      ]},
      { h: "Safety", items: [
        "Meet in busy public places and check the item before swapping.",
        "Never send money in advance.",
        "If you are under 18, bring a parent or an adult relative to the meeting.",
      ]},
      { h: "Accounts and listings", items: [
        "We may remove listings or accounts that break these rules without notice.",
        "Listings of religious literature are published after an admin review.",
        "These terms may change; the new version will be published on this page.",
      ]},
      { h: "Contact", items: [`Questions and complaints: Telegram bot ${BOT}.`] },
    ],
  },
  zh: {
    title: "使用条款",
    updated: "最后更新",
    intro: "使用 Almashaman 即表示您同意以下条款。",
    sections: [
      { h: "关于平台", items: [
        "Almashaman 帮助人们交换、赠送、出售和出租物品。我们不是这些交易的任何一方，也不对物品质量负责。",
        "交换、出售或出租的条件、见面地点和时间由双方自行商定。",
        "出售和出租的款项不经过 Almashaman：价格、付款方式以及租用物品的归还时间由双方自行商定。",
        "双方都确认“是的，已完成交换”后，交换即完成。如果一方已确认，另一方在 3 天内既未确认也未取消，交换将自动完成（此前会通过 Telegram 发送提醒）。",
      ]},
      { h: "年龄限制", items: [
        "Almashaman 仅供16岁及以上用户使用。首次登录时，您需要确认“我已年满16岁，并同意使用条款”。",
        "如发现用户未满16岁，其账号将被删除。",
      ]},
      { h: "禁止行为", items: [
        "发布违法、被盗、假冒或危险物品（武器、药品、毒品等）。",
        "欺骗、辱骂其他用户或发送垃圾信息。",
        "未经许可使用他人的照片或信息。",
        "酒类、烟草及尼古丁制品（香烟、纳斯瓦伊、水烟烟草、电子烟及其烟油和烟弹）。",
        "活体动物：宠物、牲畜、家禽、鸟类、鱼类等。可以发布它们的饲料、笼子、鱼缸和用品。",
        "药品（处方药和非处方药）、维生素和保健品。可以发布医疗器械和化妆品。",
      ]},
      { h: "安全", items: [
        "请在人多的公共场所见面，并在交换前检查物品。",
        "切勿提前转账。",
        "如果您未满18岁，请由父母或成年亲属陪同见面。",
      ]},
      { h: "账号与发布", items: [
        "如违反规则，我们可能不经通知删除发布内容或账号。",
        "宗教书籍类发布需经管理员审核后才会显示。",
        "条款可能会更新，新版本将在本页公布。",
      ]},
      { h: "联系方式", items: [`问题和投诉请联系 Telegram 机器人 ${BOT}。`] },
    ],
  },
};
