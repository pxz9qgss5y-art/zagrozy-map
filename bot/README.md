# Бот каналу Нововоронцовки

Дописи як у «Шо? Куди?»: назва села зверху, далі місця; нове місце — новий допис, старий стирається, кінець — зелений підсумок. З картою й закритим чатом бот не пов'язаний.

- **Дописи:** село → що летить → місце або орієнтир, усе кнопками на клавіатурі.
- **Налаштування → Місця та орієнтири:** свої списки для кожного села, можна додавати й прибирати села.
- **Налаштування → Куди писати:** до 10 каналів і груп, де людина адмін; кожен допис виходить в усіх. Поки нічого не вибрано, це проба: дописи бачить лише той, хто натискає.
- **Налаштування → Місця та орієнтири → Таблиця Excel:** бот надсилає файл .xlsx з усіма списками в особисту розмову.
- **Налаштування → Доступ** (лише власник): одноразове запрошення на добу, забрати доступ, передати бота. Власник — перша людина, що відкрила бота (після оновлення — та, що вже ним писала).

Код бота один: `tgcloud/lib/bot.js`. Жити він може у двох місцях.

## Cloudflare (безкоштовний план)
`node bot/cloudflare/build.js` складає один файл `cloudflare/worker.js` (його й вставляють; після зміни `bot.js` скласти знову).
1. **Storage & Databases → D1**: створити базу, напр. `bot`. Таблицю бот зробить сам.
2. **Workers & Pages → Create → Hello World**: створити, **Edit code**, вставити `worker.js`, **Deploy**.
3. **Bindings → Add → D1 database**: Variable name `DB`, база `bot`.
4. **Settings → Variables and Secrets → Add**: тип **Secret**, назва `BOT_TOKEN`, значення — токен з @BotFather. Вписує лише власник; у код, чат чи репозиторій токен не потрапляє.
5. Відкрити адресу бота (`https://….workers.dev/`): вона сама з'єднає його з Telegram. Далі `/start` у боті.

## Сам Telegram (коли відкриють Serverless)
@BotFather → бот → **Serverless**; Library `bot` = `tgcloud/lib/bot.js`, Handlers `message` і `callback_query` = файли з `tgcloud/handlers`. Токен не потрібен.

Встановлення одним посиланням: гілка `bot-cloudflare` = `cloudflare/deploy/` + `cloudflare/worker.js`; `https://deploy.workers.cloudflare.com/?url=https://github.com/pxz9qgss5y-art/zagrozy-map/tree/bot-cloudflare`.

Перевірки: `node --test test/bot-u-telegram.test.js test/bot-na-cloudflare.test.js`.
