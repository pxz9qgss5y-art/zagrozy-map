# Карта загроз Нікопольщини

Запуск: `node server.js` (Node 18+). Тести: `npm test`.

| Файл | Що в ньому |
|---|---|
| `server.js` | сервер: читання каналів, розпізнавання, сповіщення, API |
| `course.js` | нейромережа ймовірного курсу шахедів і FPV: вчиться на підтверджених каналами перельотах (стан — на сторінці `/debug`) |
| `public/index.html` | сторінка карти (HTML, стилі, код браузера) |
| `public/gl.html`, `public/old.html` | додаткові сторінки `/gl` і `/old` |
| `local.json` | місцеві назви, точки, громади, лінія водосховища |
| `alarms.js` | офіційні тривоги України: питає джерело, кешує відповідь для всіх і рахує, що зафарбувати на шарі |
| `alarm-regions.json`, `public/alarm-geo.json` | назви й спрощені межі 126 районів і 1469 громад (© OpenStreetMap contributors, [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/), коди КАТОТТГ з набору [ua-geo](https://github.com/alexbabintsev/ua-geo)) |
| `channels.json` | канали Telegram і налаштування читання |
| `tools/eval-course.js` | перевірка нейромережі на справжньому журналі: `node tools/eval-course.js replay.json` (файл — з `/api/replay?h=72`) |
| `test/` | тести розпізнавання, навчання й нейромережі курсу (запускаються на GitHub при кожній зміні) |
| `android/` (гілка `android-app`) | додаток для Android |

## Офіційні тривоги

Шар вмикається в меню «Шари». Щоб він показував дані, додайте в Render → Environment **один** із ключів:

- `ALERTS_IN_UA_TOKEN` — токен alerts.in.ua (сервер питає раз на 30 с);
- `UKRAINEALARM_KEY` — ключ API «Повітряної тривоги», ukrainealarm.com (раз на 60 с). Якщо задано обидва, працює alerts.in.ua.

Без ключа, коли джерело мовчить понад 15 хв або відповіло порожнім списком, шар пише «даних немає», а не «тривоги немає». Стан видно на `/debug`.

Секрети (TG_SESSION, TG_API_HASH, VISICOM_KEY, ALERTS_IN_UA_TOKEN, UKRAINEALARM_KEY) — лише в Render → Environment, ніколи не в репозиторії.
