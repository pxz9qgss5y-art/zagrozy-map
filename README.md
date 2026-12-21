# Карта загроз Нікопольщини

Запуск: `node server.js` (Node 18+). Тести: `npm test`.

| Файл | Що в ньому |
|---|---|
| `server.js` | сервер: читання каналів, розпізнавання, сповіщення, API |
| `course.js` | нейромережа ймовірного курсу шахедів і FPV: вчиться на підтверджених каналами перельотах (стан — на сторінці `/debug`) |
| `public/index.html` | сторінка карти (HTML, стилі, код браузера) |
| `public/gl.html`, `public/old.html` | додаткові сторінки `/gl` і `/old` |
| `local.json` | місцеві назви, точки, громади, лінія водосховища |
| `channels.json` | канали Telegram і налаштування читання |
| `tools/eval-course.js` | перевірка нейромережі на справжньому журналі: `node tools/eval-course.js replay.json` (файл — з `/api/replay?h=72`) |
| `test/` | тести розпізнавання, навчання й нейромережі курсу (запускаються на GitHub при кожній зміні) |
| `android/` (гілка `android-app`) | додаток для Android |

Секрети (TG_SESSION, TG_API_HASH, VISICOM_KEY) — лише в Render → Environment, ніколи не в репозиторії.
