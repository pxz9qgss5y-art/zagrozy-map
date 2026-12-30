# Бот каналу Нововоронцовки

Дописи як у «Шо? Куди?»: нове місце — новий допис, старий стирається, кінець — зелений підсумок. Пишуть адміни каналу кнопками в розмові з ботом. З картою й закритим чатом бот не пов'язаний.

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

Поки канал не під'єднано, це проба: дописи бачить лише той, хто натискає. «Під'єднати канал» → вибрати → підтвердити.

Встановлення одним посиланням: гілка `bot-cloudflare` = `cloudflare/deploy/` + `cloudflare/worker.js`; `https://deploy.workers.cloudflare.com/?url=https://github.com/pxz9qgss5y-art/zagrozy-map/tree/bot-cloudflare`.

Перевірки: `node --test test/bot-u-telegram.test.js test/bot-na-cloudflare.test.js`.
