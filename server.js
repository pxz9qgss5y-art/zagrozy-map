'use strict';
// ============================================================================================
//  КАРТА ЗАГРОЗ НІКОПОЛЬЩИНИ — УСЕ В ОДНОМУ ФАЙЛІ. Запуск: node server.js (Node 18+, без залежностей)
//  Міняти можна лише розділ НАЛАШТУВАННЯ нижче. Сторінка карти та іконки вбудовані в кінці файлу.
// ============================================================================================

// ========================= НАЛАШТУВАННЯ =========================
// Канали: ім'я з посилання t.me/ІМ'Я. pollSeconds — як часто читати (сек). keepAlive: false — не будити сервер самому.
const CHANNELS_CONFIG = {
  "channels": [
    "ShoKudaNik",
    "warningNK",
    "huevuy_mn"
  ],
  "pollSeconds": 2,
  "ttlMinutes": 120,
  "defaultType": "fpv"
};

// Місцеві назви. points: "Назва | Місто": [широта, довгота]; areas — межі району; routes — траса двома кінцями;
// aliases — народна назва → офіційна; hromadas — склад громад; reservoir — своя лінія водосховища (необов'язково);
// tiles — свій сервіс плиток карти, напр. {"url":"https://api.maptiler.com/maps/dataviz-dark/{z}/{x}/{y}.png?key=КЛЮЧ","attribution":"© MapTiler © OpenStreetMap","dark":false}
const LOCAL_CONFIG = {
  "title": "Нікопольщина",
  "default": "Нікополь",
  "viewbox": "33.55,47.95,35.0,47.28",
  "zoom": 12,
  "fallback": {
    "Нікополь": [
      47.567,
      34.396
    ],
    "Марганець": [
      47.648,
      34.616
    ],
    "Покров": [
      47.654,
      34.111
    ]
  },
  "aliases": {
    "Орджонікідзе": "Покров",
    "Орджоникидзе": "Покров",
    "Нікопольщина": "Нікополь",
    "Нікопольський район": "Нікополь",
    "НЗФ": "Нікопольський завод феросплавів",
    "ЦРЛ": "районна лікарня",
    "центр": "@town",
    "центр міста": "@town",
    "Грушівка": "Іллінка"
  },
  "points": {
    "Пляжі | Нікополь": [
      47.5484424,
      34.4027705
    ],
    "Переїзд | Нікополь": [
      47.585126950227085,
      34.40980983250106
    ],
    "Нафтобаза | Нікополь": [
      47.56636,
      34.417465
    ],
    "Хлібокомбінат | Нікополь": [
      47.57372463918062,
      34.406742918669494
    ],
    "НКДЦ | Нікополь": [
      47.56171469253144,
      34.40539559414084
    ],
    "Рятувальна станція | Нікополь": [
      47.54848572871743,
      34.403249067966975
    ],
    "Спартак | Нікополь": [
      47.55383280842958,
      34.4040336283297
    ],
    "Євро меблі | Нікополь": [
      47.579536280236375,
      34.4195478526526
    ],
    "ПрАТ Механік | Нікополь": [
      47.56623085035152,
      34.403974953336245
    ],
    "Проф ліцей | Нікополь": [
      47.58487403013434,
      34.38862925160392
    ],
    "Насосна | 3 участок": [
      47.571578,
      34.32143
    ],
    "Насосна | Новопавлівка": [
      47.570333,
      34.445182
    ],
    "Десятка | Марганець": [
      47.64213,
      34.649021
    ],
    "Дев'ятка | Марганець": [
      47.63755,
      34.650443
    ],
    "Другий підйом | Марганець": [
      47.629313,
      34.681778
    ],
    "Голубуха | Марганець": [
      47.620851,
      34.640738
    ],
    "Держбуд | Марганець": [
      47.628929,
      34.62617
    ],
    "депо МГЗК | Марганець": [
      47.649408,
      34.695675
    ],
    "дачі Чайка | Марганець": [
      47.598775,
      34.639413
    ],
    "Молодіжна | Марганець": [
      47.634525,
      34.656892
    ],
    "Соковий завод | Марганець": [
      47.62836,
      34.657253
    ],
    "фабрика Стрічка | Марганець": [
      47.648648,
      34.652327
    ],
    "Міськвиконком | Марганець": [
      47.630967,
      34.624459
    ],
    "Стадіон | Марганець": [
      47.635638,
      34.624537
    ],
    "АТБ Борисфен | Марганець": [
      47.629056,
      34.626303
    ],
    "СШ №11 | Марганець": [
      47.63705,
      34.628957
    ],
    "Рибстан | Червоногригорівка": [
      47.6118077,
      34.5393392
    ],
    "Хутір | Червоногригорівка": [
      47.6237466,
      34.511332
    ],
    "Ферма | Покровське": [
      47.571087,
      34.1406171
    ],
    "СЕС | Нікополь": [
      47.6614882,
      34.2665599
    ],
    "СЕС | Покров": [
      47.6601913,
      34.1577722
    ],
    "СЕС | Червоногригорівка": [
      47.6279137,
      34.5069499
    ],
    "8-ма споруда | Покров": [
      47.5830228,
      34.0705458
    ],
    "Богданівський кар'єр | Покров": [
      47.6831135,
      34.10579
    ],
    "НЗФ | Нікополь": [
      47.6201451,
      34.3635818
    ],
    "Медичний коледж | Нікополь": [
      47.5534497,
      34.4059885
    ],
    "Грушівський кар'єр | Марганець": [
      47.6302778,
      34.7497222
    ],
    "Басанський кар'єр | Марганець": [
      47.6891667,
      34.7405556
    ],
    "НПТЗ | Нікополь": [
      47.585386,
      34.3468297
    ],
    "Профліцей | Марганець": [
      47.6378062,
      34.6256128
    ],
    "Ворошилівка | Марганець": [
      47.6308808,
      34.6360973
    ],
    "Живі та мертві | Нікополь": [
      47.5745201,
      34.3480418
    ],
    "бухта Чернишевського | Нікополь": [
      47.5661111,
      34.3463889
    ],
    "Річпорт | Нікополь": [
      47.5545213,
      34.376337
    ],
    "313-й км": [
      47.5921976,
      34.2698356
    ],
    "3-тя дільниця | Нікополь": [
      47.5827631,
      34.3136897
    ],
    "3-я дільниця | Нікополь": [
      47.5827631,
      34.3136897
    ],
    "3 дільниця | Нікополь": [
      47.5827631,
      34.3136897
    ],
    "третя дільниця | Нікополь": [
      47.5827631,
      34.3136897
    ],
    "Центральний ринок | Нікополь": [
      47.5589122,
      34.3954454
    ],
    "Волна | Нікополь": [
      47.5554701,
      34.4071818
    ],
    "ресторан Волна | Нікополь": [
      47.5554701,
      34.4071818
    ],
    "Партнер | Нікополь": [
      47.5596068,
      34.3833229
    ],
    "Соцмісто | Нікополь": [
      47.5756024,
      34.3642128
    ],
    "Східний квартал | Марганець": [
      47.6402357,
      34.6615883
    ],
    "АТП | Марганець": [
      47.6660726,
      34.5871141
    ],
    "Покровський кар'єр": [
      47.5965591,
      34.1510969
    ],
    "Рудник | Покров": [
      47.6695793,
      34.0627204
    ],
    "Горняк | Покров": [
      47.6656524,
      34.070362
    ],
    "25-й Елемент | Марганець": [
      47.63930415229568,
      34.67589688194601
    ],
    "25 Елемент | Марганець": [
      47.63930415229568,
      34.67589688194601
    ],
    "автоцех МГЗК | Марганець": [
      47.64568053557923,
      34.68085885394696
    ],
    "автоцех МГЗ | Марганець": [
      47.64568053557923,
      34.68085885394696
    ],
    "дачі Гірник | Марганець": [
      47.61869816731441,
      34.66927353925358
    ],
    "дачі Гігант | Марганець": [
      47.589115990369926,
      34.64550512421309
    ],
    "Love-сквер | Марганець": [
      47.63951850027333,
      34.65699339557454
    ],
    "Лав сквер | Марганець": [
      47.63951850027333,
      34.65699339557454
    ],
    "Пилорама | Марганець": [
      47.63051180194213,
      34.644923913289055
    ],
    "фабрика МГЗК | Марганець": [
      47.64794920499189,
      34.69085677347032
    ],
    "Керамзитний завод | Марганець": [
      47.66170799112266,
      34.715093830854755
    ],
    "магазин Лиман | Нікополь": [
      47.5851924,
      34.4420706
    ],
    "Стара Гавань | Нікополь": [
      47.5873326,
      34.4453033
    ],
    "міське кладовище | Нікополь": [
      47.6149405,
      34.3692208
    ],
    "міський цвинтар | Нікополь": [
      47.6149405,
      34.3692208
    ],
    "стадіон ім. Куценка | Нікополь": [
      47.57784,
      34.3605224
    ],
    "стадіон імені Куценка | Нікополь": [
      47.57784,
      34.3605224
    ],
    "стадіон Куценка | Нікополь": [
      47.57784,
      34.3605224
    ],
    "Міська лікарня №1 | Нікополь": [
      47.5563731,
      34.396571
    ],
    "Міська лікарня 1 | Нікополь": [
      47.5563731,
      34.396571
    ],
    "Міська лікарня | Нікополь": [
      47.5563731,
      34.396571
    ],
    "СШ №9 | Нікополь": [
      47.5621874,
      34.3975449
    ],
    "СШ 9 | Нікополь": [
      47.5621874,
      34.3975449
    ],
    "школа №9 | Нікополь": [
      47.5621874,
      34.3975449
    ],
    "школа 9 | Нікополь": [
      47.5621874,
      34.3975449
    ],
    "Райдержадміністрація | Нікополь": [
      47.5670995,
      34.3980106
    ],
    "РДА | Нікополь": [
      47.5670995,
      34.3980106
    ],
    "8-й квартал | Нікополь": [
      47.571277,
      34.3902704
    ],
    "8 квартал | Нікополь": [
      47.571277,
      34.3902704
    ],
    "восьмий квартал | Нікополь": [
      47.571277,
      34.3902704
    ],
    "Влад | Нікополь": [
      47.5656203,
      34.3938502
    ],
    "Влада | Нікополь": [
      47.5656203,
      34.3938502
    ],
    "Три накати | Нікополь": [
      47.5517938,
      34.385134
    ],
    "СОК Колос | Нікополь": [
      47.5511864,
      34.392206
    ],
    "Колос | Нікополь": [
      47.5511864,
      34.392206
    ],
    "Обрій | Нікополь": [
      47.5731166,
      34.3515125
    ],
    "сади Трубник-2 | Нікополь": [
      47.5955819,
      34.3114454
    ],
    "Трубник-2 | Нікополь": [
      47.5955819,
      34.3114454
    ],
    "Трубник 2 | Нікополь": [
      47.5955819,
      34.3114454
    ],
    "сквер Визволення | Нікополь": [
      47.5546082,
      34.4052519
    ],
    "Барнаульська | Нікополь": [
      47.574051,
      34.3525117
    ],
    "прохідна Труба | Нікополь": [
      47.5808218,
      34.3588252
    ],
    "Труба | Нікополь": [
      47.5808218,
      34.3588252
    ],
    "бази відпочинку | Нікополь": [
      47.5954354,
      34.4517567
    ],
    "база відпочинку | Нікополь": [
      47.5954354,
      34.4517567
    ],
    "ранчо Біла підкова | Нікополь": [
      47.5919152,
      34.4292808
    ],
    "Біла підкова | Нікополь": [
      47.5919152,
      34.4292808
    ],
    "Куба | Нікополь": [
      47.5753367,
      34.3490204
    ],
    "Профілакторій НЗФ | Нікополь": [
      47.5615951,
      34.3569648
    ],
    "профілакторій | Нікополь": [
      47.5615951,
      34.3569648
    ],
    "Міська лікарня №4 | Нікополь": [
      47.5803288,
      34.3362736
    ],
    "Міська лікарня № 4 | Нікополь": [
      47.5803288,
      34.3362736
    ],
    "лікарня №4 | Нікополь": [
      47.5803288,
      34.3362736
    ],
    "4-та лікарня | Нікополь": [
      47.5803288,
      34.3362736
    ],
    "4 лікарня | Нікополь": [
      47.5803288,
      34.3362736
    ]
  },
  "areas": {
    "Новопавлівка | Нікополь": [
      [
        47.5686319,
        34.4340713
      ],
      [
        47.5857722,
        34.4315916
      ],
      [
        47.574963,
        34.4676824
      ],
      [
        47.565773,
        34.4521929
      ]
    ],
    "Стара частина | Нікополь": [
      [
        47.5468718,
        34.4100018
      ],
      [
        47.5508818,
        34.3880221
      ],
      [
        47.5598263,
        34.4115481
      ]
    ]
  },
  "routes": {
    "траса на Марганець": [
      [
        47.6218938,
        34.4454763
      ],
      [
        47.6606965,
        34.6382366
      ]
    ]
  },
  "near": {
    "Стара частина": "Нікополь"
  },
  "hromadas": {
    "Нікопольська МТГ": {
      "centre": "Нікополь",
      "settlements": [
        "Нікополь"
      ]
    },
    "Марганецька МТГ": {
      "centre": "Марганець",
      "settlements": [
        "Марганець",
        "Мар'ївка",
        "Іллінка",
        "Вільне",
        "Добра Надія",
        "Максимівка",
        "Новокам'янка",
        "Новокиївка"
      ]
    },
    "Покровська МТГ": {
      "centre": "Покров",
      "settlements": [
        "Покров",
        "Гірницьке",
        "Миронівка",
        "Улянівка",
        "Чортомлик",
        "Шолохове"
      ]
    },
    "Покровська СТГ": {
      "centre": "Покровське",
      "settlements": [
        "Покровське",
        "Капулівка",
        "Катеринівка",
        "Красне",
        "Набережне",
        "Новософіївка",
        "Олексіївка",
        "Приміське",
        "Путилівка",
        "Старозаводське",
        "Степове",
        "Хмельницьке",
        "Шахтар"
      ]
    },
    "Червоногригорівська СТГ": {
      "centre": "Червоногригорівка",
      "settlements": [
        "Червоногригорівка",
        "Борисівка",
        "Дмитрівка",
        "Кам'янське",
        "Мусіївка",
        "Привільне",
        "Придніпровське"
      ]
    },
    "Мирівська СТГ": {
      "centre": "Мирове",
      "settlements": [
        "Мирове",
        "Весела Федорівка",
        "Виводове",
        "Вищетарасівка",
        "Глухе",
        "Долинське",
        "Жмерине",
        "Зоря",
        "Маяк",
        "Настасівка",
        "Новий Мир",
        "Новопавлівка",
        "Прогрес",
        "Стрюківка",
        "Топила"
      ]
    },
    "Мозолевська СТГ": {
      "centre": "Мозолевське",
      "settlements": [
        "Мозолевське",
        "Іванівка",
        "Бекетівка",
        "Веселе",
        "Високе",
        "Високопіль",
        "Водяне",
        "Воля",
        "Головкове",
        "Голубівка",
        "Довгівка",
        "Дружба",
        "Західне",
        "Звізда",
        "Зелене",
        "Змагання",
        "Криничувате",
        "Крутий Берег",
        "Лебединське",
        "Лошкарівка",
        "Лукіївка",
        "Максимівка",
        "Мар'ївка",
        "Маринопіль",
        "Межуївка",
        "Менделєєвка",
        "Нова Балта",
        "Новоселівка",
        "Новоіванівка",
        "Олександропіль",
        "Томаківське",
        "Христофорівка",
        "Чистопіль",
        "Шевченкове",
        "Шишкине"
      ]
    },
    "Томаківська СТГ": {
      "centre": "Томаківка",
      "settlements": [
        "Томаківка",
        "Баркове",
        "Веселий Яр",
        "Високе",
        "Ганнівка",
        "Гарбузівка",
        "Грушеве",
        "Запорізька Балка",
        "Запорізьке",
        "Зелений Гай",
        "Зелений Клин",
        "Катьощине",
        "Кисличувата",
        "Китайгородка",
        "Краснопіль",
        "Крутеньке",
        "Миролюбівка",
        "Михайлівка",
        "Новокатьощине",
        "Новокраснопіль",
        "Новомиколаївка",
        "Новомихайлівка",
        "Новоукраїнка",
        "Олександрівка",
        "Петрівка",
        "Преображенка",
        "Садове",
        "Семенівка",
        "Сергіївка",
        "Степанівка",
        "Тарасівка",
        "Урожайне",
        "Чайки",
        "Червоний Яр",
        "Чумаки"
      ]
    },
    "Грушівська СТГ": {
      "centre": "Грушівка",
      "aka": [
        "Ленінська"
      ],
      "settlements": [
        "Грушівка",
        "Гранітне",
        "Усть-Кам'янка",
        "Токівське",
        "Червоний Тік",
        "Тік",
        "Червоний Запорожець"
      ]
    },
    "Зеленодольська МТГ": {
      "centre": "Зеленодольськ",
      "settlements": [
        "Зеленодольськ",
        "Велика Костромка",
        "Мала Костромка",
        "Мар'янське"
      ]
    },
    "Нововоронцовська СТГ": {
      "centre": "Нововоронцовка",
      "settlements": [
        "Нововоронцовка",
        "Любимівка",
        "Миролюбівка",
        "Нововоскресенське",
        "Осокорівка",
        "Петрівка",
        "Трудолюбівка",
        "Хрещенівка",
        "Шевченківка",
        "Ленінське"
      ]
    }
  },
  "riverside": [
    "Нікопольська МТГ",
    "Марганецька МТГ",
    "Покровська МТГ",
    "Покровська СТГ",
    "Червоногригорівська СТГ",
    "Мирівська СТГ",
    "Грушівська СТГ",
    "Зеленодольська МТГ",
    "Нововоронцовська СТГ"
  ],
  "riversideAreas": [
    "Новопавлівка",
    "Стара частина",
    "Пляжі",
    "Рятувальна станція",
    "дачі Чайка"
  ],
  "reservoir": [
    [
      47.28,
      34.08
    ],
    [
      47.36,
      34.12
    ],
    [
      47.44,
      34.12
    ],
    [
      47.5,
      34.06
    ],
    [
      47.51,
      34.15
    ],
    [
      47.515,
      34.25
    ],
    [
      47.52,
      34.4
    ],
    [
      47.545,
      34.52
    ],
    [
      47.565,
      34.62
    ],
    [
      47.555,
      34.75
    ],
    [
      47.55,
      34.88
    ],
    [
      47.56,
      35.0
    ]
  ],
  "reservoirKm": 20,
  "ambiguous": [
    "Мирове",
    "Високе",
    "Зелене",
    "Степове",
    "Нове",
    "Південне",
    "Вільне",
    "Привільне",
    "Тихе"
  ]
};
// ======================= КІНЕЦЬ НАЛАШТУВАНЬ =======================

const VERSION = '2026-12-16.32';   // версія файлу — видно в /debug і в налаштуваннях карти
const http = require('http'), fs = require('fs'), path = require('path');
const DIR = __dirname;
const cfg = CHANNELS_CONFIG, loc = LOCAL_CONFIG;
const CHANNELS = [].concat(cfg.channel || cfg.channels || [])
  .map(s => String(s).trim().replace(/^https?:\/\/t\.me\/(s\/)?/, '').replace(/^@/, '').replace(/[/?#].*$/, ''))
  .filter(c => /^[A-Za-z0-9_]{4,}$/.test(c));
const TTL = (cfg.ttlMinutes || 120) * 60000, POLL = Math.max(2, cfg.pollSeconds || 15) * 1000;
const [W, N, E, S] = String(loc.viewbox || '33.55,47.95,35.0,47.28').split(',').map(Number); // захід,північ,схід,південь
const CENTER = { lat: (N + S) / 2, lon: (W + E) / 2 };
const UA = 'nikopol-threatmap/2.0 (self-hosted; data © OpenStreetMap)';
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);
const R = Math.PI / 180;
const km = (a, b) => 6371 * Math.hypot((b.lon - a.lon) * R * Math.cos((a.lat + b.lat) / 2 * R), (b.lat - a.lat) * R);

// ---------- Нормалізація: українські й російські написання зводяться до однієї форми ----------
const LAT2CYR = { a: 'а', e: 'е', o: 'о', c: 'с', p: 'р', x: 'х', y: 'у', i: 'і', k: 'к', m: 'м', t: 'т', h: 'н', b: 'в' };
const fixMixed = s => String(s || '').replace(/[A-Za-zА-Яа-яІіЇїЄєҐґ'’]+/g, w => /[А-Яа-яІіЇїЄєҐґ]/.test(w) && /[A-Za-z]/.test(w) ? w.replace(/[A-Za-z]/g, c => LAT2CYR[c.toLowerCase()] || c) : w);
const norm = s => fixMixed(s).toLowerCase().replace(/ё/g, 'е').replace(/[ʼ’'`‘´ьъ]/g, '')
  .replace(/[іїы]/g, 'и').replace(/[єэ]/g, 'е').replace(/ґ/g, 'г').replace(/[^a-zа-я0-9]+/g, ' ').trim();
const stem = w => { if (w.length <= 3 || /^\d+$/.test(w)) return w; const s = w.replace(/[аеиоуюяй]{1,2}$/, ''); return s.length >= 3 ? s : w; };
// Відмінки: Марганець/у Марганці, Новопавлівка/у Новопавлівці, Нікополь/Никополе
const wordPat = w => (w.length <= 3 || /^\d+$/.test(w)) ? w :
  stem(w).replace(/ец$/, '(?:е)?ц').replace(/ок$/, '(?:о)?к').replace(/к$/, '[кц]').replace(/г$/, '[гз]').replace(/х$/, '[хс]') + (/с[кц]$/.test(stem(w)) ? '' : '(?!с[кц])') + '[а-я]{0,4}';
function makeRe(name, min = 4) {
  const ws = norm(name).split(' ').filter(Boolean);
  if (!ws.length || ws.join('').length < min) return null;
  return new RegExp('(?:^| )' + ws.map(w => w.length < 4 && min < 4 ? w : wordPat(w)).join(' ') + '(?= |$)');
}

const STYPE = new Set(['вулиця', 'вул', 'улица', 'ул', 'проспект', 'просп', 'пр', 'провулок', 'пров', 'переулок', 'пер', 'бульвар', 'бульв', 'б', 'р',
  'площа', 'площадь', 'пл', 'шосе', 'шоссе', 'узвиз', 'спуск', 'произд', 'проезд', 'тупик', 'набережна', 'набережная', 'майдан', 'алея', 'аллея',
  'дорога', 'линия', 'квартал', 'микрорайон', 'мкр', 'мкрн']);
// Слова, після/перед якими назва — НЕ вулиця («мис Новопавлівський», «Залізничний вокзал», «дачі Гірник»)
const NOTSTREET = /^(мис|мыс|острив|остров|балк|заток|залив|озер|ставок|ставк|пляж|база|бази|дачи|дача|ранчо|магазин|вокзал|станци|завод|фабрик|кафе|ресторан|школ|лице|ликарн|больниц|цвинтар|кладовищ|кладбищ|пирс|причал|порт|урочищ|плавни|ферм|елеватор|элеватор|котельн|подстанц|пидстанц)/;
const TYPEW = /^(вулиц|вул$|улиц|ул$|просп|пр$|провул|пров$|переул|пер$|бульв|площ|пл$|шос|узв|спуск|произд|проезд|тупик|набережн|майдан|але|линия|квартал|мкр|микрорайон)/;
const coreOf = n => norm(n).split(' ').filter(w => !STYPE.has(w)).join(' ');

// ---------- Типи загроз, завершення, і що свідомо не показуємо ----------
const TYPES = [
  ['kab', /(?:^| )(?:каб|каби|кабы|кабив|кабов|кабами|кабах)(?= |$)|авиабомб|умпк|(?:^| )фаб ?\d/],
  ['missile', /ракет|калибр|искандер|(?:^| )х ?(?:101|59|22|69|31)(?= |$)|кинджал|кинжал|циркон|балистик|крилат|крылат|оникс/],
  // конкретні моделі БпЛА — раніше за загальні слова
  ['molniya', /молни|блискавк/],
  ['lancet', /ланцет|lancet/],
  ['orlan', /орлан/],
  ['zala', /zala|(?:^| )зала(?= |$)/],
  ['supercam', /суперкам|supercam/],
  ['mavic', /мавик|mavic|(?:^| )скид|сброс/],
  ['fpv', /fpv|фпв/],
  ['drone', /шахед|шахеед|герань|гербер|мопед/],
  ['recon', /розвидувальн|разведывательн|розвидник|разведчик/],
  ['uav', /бпла|дрон|безпилотн|беспилотн|пташк|птичк/],
];
const typeOf = nb => (TYPES.find(([, r]) => r.test(nb)) || [])[0] || null;
const END = /(?:за межи|за пределы)|впав|упал|детонац|сигнал зник|сигнал пропал|(?:^| )зник(?= |$)|(?:^| )пропал|видбий|отбой|збит|сбит|збил|знищен|уничтож|приземл|минув|миновал|(?:^| )чисто(?= |$)|знешкодж|обезвред|нейтраліз|нейтрализ|подавлен|придушен|заглушен/;
// Влучання, наслідки, робота ППО — не показуємо: це допомагає коригувати удари.
const SKIP = /прилит|прилет|влучан|влучил|попадан|вибух|взрыв|наслидк|загинул|загибл|погиб|постражд|пострада|поранен|ранен|пошкодж|повреж|(?:^| )ппо(?= |$)|(?:^| )пво(?= |$)|руйнув|зруйн|пожеж|пожар|горит|працюють наши|работают наши|наши працюють|наши работают|(?:^| )вихид|(?:^| )выход|артобстрил|артобстрел|обстрил|обстрел|артилер|артиллер|атакувал|атаковал|атакував|обстрилювал|обстреливал|зазнал|зазнав|отримал|получил/;
// Артобстріл, «працюють наші», «вихід» — увесь розділ не показуємо.
const SKIPSEC = /артобстрил|артобстрел|обстрил|обстрел|артилер|артиллер|працюють наши|работают наши|(?:^| )вихид|(?:^| )выход/;
// Підсумки за ніч/добу, статистика, новини про минулі події — це не активні загрози, повідомлення пропускається цілком.
const DIGEST = /оперативна информаци|за минулу (?:нич|добу|ничь)|за минули|за добу|за ничь|за нич та ден|минулого дня|за вчора|статистик|пидсумк|итог|(?:^| )\d+ атак|зазнав\S* \d+|обстрили за/;
const isDigest = (text, lines) => DIGEST.test(norm(text)) ||
  lines.filter(l => /^\W*\d+ ?(?:х )?(?:fpv|фпв|шахед|бпла|дрон|каб|ракет)/.test(norm(l)) || /^\W*\d+ (?:fpv|фпв)/i.test(l.replace(/^[^\p{L}\p{N}]+/u, ''))).length >= 2;
const VAGUE = /сумижн|сумежн|по всьому району|по всему району|весь район/;
const DIRW = /курс|напрям|в бик|у бик|в сторону|летит|летить|рухаеть|движет|прямуе|з боку|со сторон/;
const countOf = nb => {
  const m = nb.match(/(?:^| )(\d{1,2}) ?(?:х )?(?:шт )?(?:шахед|бпла|дрон|ракет|каб|fpv|фпв|мопед|герань|гербер|орлан|ланцет|мавик|молни|зала|zala|суперкам)/) ||
    nb.match(/(?:шахед|бпла|дрон|ракет|каб|fpv|фпв|мопед)[а-я]* ?(?:х|x) ?(\d{1,2})(?= |$)/);
  return m ? Math.max(1, Math.min(+m[1], 99)) : 1;
};

// ---------- База місць з OpenStreetMap (населені пункти, вулиці, об'єкти, громади) ----------
const OVERPASS = ['https://overpass-api.de/api/interpreter', 'https://overpass.private.coffee/api/interpreter', 'https://overpass.kumi.systems/api/interpreter'];
// Запит до Overpass. Перевантажений сервер відповідає не JSON, а XML/HTML з помилкою — показуємо зрозуміло.
async function overpassJSON(ep, q) {
  const r = await fetch(ep, { method: 'POST', headers: { 'user-agent': UA, 'content-type': 'application/x-www-form-urlencoded' },
    body: 'data=' + encodeURIComponent(q), signal: AbortSignal.timeout(240000) });
  const t = await r.text();
  if (!r.ok || t.trimStart()[0] === '<') {
    const why = (t.match(/<remark>\s*([\s\S]*?)\s*<\/remark>/) || t.match(/<strong[^>]*>([\s\S]*?)<\/strong>/) || [])[1];
    throw new Error('сервер OSM ' + new URL(ep).host + ' зайнятий' + (r.ok ? '' : ' (HTTP ' + r.status + ')') + (why ? ': ' + why.replace(/<[^>]+>/g, '').slice(0, 120) : ''));
  }
  return JSON.parse(t);
}
// Кеш бази: файл на диску + копія в «Збережених» акаунта Telegram (диск безкоштовного Render стирається при кожному оновленні,
// а Overpass часто перевантажений — тож після перезапуску база береться з Telegram за кілька секунд).
const zlib = require('zlib');
const waitTG = ms => new Promise(r => { const t0 = Date.now(); const k = () => (typeof TG !== 'undefined' && TG.ok) || Date.now() - t0 > ms ? r() : setTimeout(k, 500); k(); });
async function readCache(file) {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { }
  try {
    await waitTG(25000); if (!TG.ok) return null;
    const tag = '#zagrozy_cache ' + path.basename(file);
    const m = (await TG.client.getMessages('me', { limit: 100 })).find(x => x.message === tag && x.media);
    if (!m) return null;
    const o = JSON.parse(zlib.gunzipSync(await TG.client.downloadMedia(m, {})).toString('utf8'));
    fs.writeFile(file, JSON.stringify(o), () => { });
    log('кеш з Telegram:', path.basename(file)); return o;
  } catch (e) { log('кеш з Telegram', file, e.message); return null; }
}
async function writeCache(file, o) {
  fs.writeFile(file, JSON.stringify(o), () => { });
  try {
    await waitTG(25000); if (!TG.ok) return;
    const tag = '#zagrozy_cache ' + path.basename(file), buf = zlib.gzipSync(JSON.stringify(o));
    const old = (await TG.client.getMessages('me', { limit: 100 })).filter(x => x.message === tag).map(x => x.id);
    const { CustomFile } = require('telegram/client/uploads');
    await TG.client.sendFile('me', { file: new CustomFile(path.basename(file) + '.gz', buf.length, '', buf), caption: tag, forceDocument: true });
    if (old.length) await TG.client.deleteMessages('me', old, { revoke: true });
    log('кеш збережено в Telegram:', path.basename(file));
  } catch (e) { log('кеш у Telegram', file, e.message); }
}
const BB = `(${S},${W},${N},${E})`;
const OQ = `[out:json][timeout:180];(
node["place"~"^(city|town|village|hamlet|suburb|quarter|neighbourhood|locality|isolated_dwelling)$"]${BB};
way["highway"]["name"]${BB};
nwr["amenity"~"^(hospital|clinic|school|college|university|kindergarten|marketplace|bus_station|townhall|police|fire_station|place_of_worship|fuel|cinema|theatre|community_centre|post_office)$"]["name"]${BB};
nwr["landuse"="industrial"]["name"]${BB};
nwr["man_made"~"^(works|water_tower|pier)$"]["name"]${BB};
nwr["leisure"~"^(park|stadium)$"]["name"]${BB};
nwr["railway"~"^(station|halt)$"]["name"]${BB};
nwr["shop"]["name"]${BB};
nwr["landuse"~"^(cemetery|farmyard)$"]${BB};
nwr["amenity"~"^(grave_yard|rescue_station)$"]${BB};
nwr["man_made"~"^(pumping_station|water_works|wastewater_plant)$"]${BB};
nwr["natural"="beach"]${BB};
nwr["emergency"~"^(water_rescue|lifeguard_base|lifeguard)$"]${BB};
nwr["power"="plant"]["name"]${BB};
relation["boundary"="administrative"]["admin_level"~"^(6|7|8|9)$"]${BB};
);out tags center qt;`;
const OSM_SMALL = (() => {
  const body = OQ.slice(OQ.indexOf('(') + 2, OQ.lastIndexOf(');out')).trim().split('\n');
  const wrap = ls => `[out:json][timeout:90];(\n${ls.join('\n')}\n);out tags center qt;`;
  const places = body.filter(l => /^node\["place"|^relation\["boundary"/.test(l)), roads = body.filter(l => /^way\["highway"/.test(l));
  const rest = body.filter(l => !places.includes(l) && !roads.includes(l));
  return [['населені пункти', wrap(places), true], ['вулиці', wrap(roads), false],
    ...rest.map((l, i) => ["об'єкти " + (i + 1) + '/' + rest.length, wrap([l]), false])];
})();
// Та сама база трьома меншими запитами: перевантажений Overpass охочіше віддає маленькі. Населені пункти — першими.
const OQ_PARTS = (() => {
  const body = OQ.slice(OQ.indexOf('(') + 2, OQ.lastIndexOf(');out')).trim().split('\n');
  const wrap = ls => `[out:json][timeout:120];(\n${ls.join('\n')}\n);out tags center qt;`;
  return [wrap(body.filter(l => /^node\["place"|^relation\["boundary"/.test(l))), wrap(body.filter(l => /^way\["highway"/.test(l))),
    wrap(body.filter(l => !/^node\["place"|^relation\["boundary"|^way\["highway"/.test(l)))];
})();
const NAMEKEYS = ['name', 'name:uk', 'name:ru', 'old_name', 'old_name:uk', 'old_name:ru', 'alt_name', 'alt_name:uk', 'alt_name:ru', 'loc_name', 'short_name', 'official_name'];
const namesOf = tg => [...new Set(NAMEKEYS.flatMap(k => String(tg[k] || '').split(';')).map(s => s.trim()).filter(Boolean))];
// Об'єкти без назви отримують загальну: «кладовище», «ферма», «пляж», «насосна»…
const GENERIC = tg => tg.landuse === 'cemetery' || tg.amenity === 'grave_yard' ? 'кладовище' : tg.landuse === 'farmyard' ? 'ферма' :
  tg.natural === 'beach' ? 'пляж' : /pumping_station|water_works/.test(tg.man_made || '') ? 'насосна' : tg.man_made === 'wastewater_plant' ? 'очисні' :
  tg.amenity === 'rescue_station' || /lifeguard|water_rescue/.test(tg.emergency || '') ? 'рятувальна станція' : null;
const PRANK = { city: 5, town: 4, village: 3, hamlet: 2, suburb: 2, quarter: 2, neighbourhood: 2, locality: 1, isolated_dwelling: 1 };
const GZFILE = path.join(DIR, 'gazetteer.json');

function extract(els) {
  const g = { at: Date.now(), bb: BB, places: [], streets: [], pois: [], admins: [] };
  for (const e of els || []) {
    const tg = e.tags || {}, lat = e.lat ?? (e.center && e.center.lat), lon = e.lon ?? (e.center && e.center.lon);
    if (lat == null || lon == null) continue;
    const gen = GENERIC(tg), n = namesOf(tg); if (gen) n.push(gen); if (!n.length) continue;
    const o = { name: tg['name:uk'] || tg.name || n[0], n, g: !!gen && !tg.name, lat: +(+lat).toFixed(5), lon: +(+lon).toFixed(5) };
    if (tg.place && PRANK[tg.place]) g.places.push({ ...o, r: PRANK[tg.place] });
    else if (tg.boundary === 'administrative') g.admins.push(o);
    else if (tg.highway) g.streets.push(o);
    else g.pois.push(o);
  }
  return g;
}

let GZ = { places: [], towns: [], streets: [], pois: [], admins: [], points: [], aliases: [] };
let DEF = { name: loc.default || 'Нікополь', ...CENTER };
const gzInfo = { at: 0, err: null, places: 0, streets: 0, pois: 0 };
const AMB = new Set((loc.ambiguous || []).map(norm));

function compile(g) {
  lastG = g; g = mergeExtra(g);
  const places = (g.places || []).map(p => ({ kind: 'place', ...p, res: p.n.map(x => makeRe(x)).filter(Boolean), amb: AMB.has(norm(p.name)) }));
  for (const [name, v] of Object.entries(loc.fallback || {}))   // якщо OSM недоступний — хоча б великі міста
    if (!places.some(p => p.n.some(x => norm(x) === norm(name))))
      places.push({ kind: 'place', name, n: [name], lat: v[0], lon: v[1], r: 4, res: [makeRe(name)].filter(Boolean), amb: false });
  for (const [name, townName] of Object.entries(loc.near || {})) {
    const nn = norm(name), tn = norm(townName);
    const town = places.find(p => p.r >= 3 && p.n.some(x => norm(x) === tn));
    if (!town) continue;
    const same = places.filter(p => p.n.some(x => norm(x) === nn));
    const inside = same.filter(p => km(p, town) < 12);
    for (const p of same) if (!inside.includes(p)) places.splice(places.indexOf(p), 1);
    for (const p of inside) { p.r = Math.min(p.r, 2); p.name = name + ', ' + town.name; }
    if (!inside.length) places.push({ kind: 'place', name: name + ', ' + town.name, n: [name], lat: town.lat, lon: town.lon, r: 2, res: [makeRe(name)].filter(Boolean), amb: false, approx: true });
  }
  const towns = places.filter(p => p.r >= 3);
  const nearTown = p => { let b = null, d = 1e9; for (const t of towns) { const x = km(p, t); if (x < d) { d = x; b = t; } } return b && d < 10 ? b : null; };
  const sm = new Map();
  for (const s of g.streets || []) {
    const cores = [...new Set(s.n.map(coreOf))].filter(c => c.replace(/ /g, '').length >= 5 && /[а-я]{4}/.test(c));
    if (!cores.length) continue;
    const town = nearTown(s), key = cores[0] + '|' + (town ? town.name : '');
    let x = sm.get(key);
    if (!x) sm.set(key, x = { name: s.name, cores: new Set(), la: 0, lo: 0, c: 0, town });
    cores.forEach(c => x.cores.add(c)); x.la += s.lat; x.lo += s.lon; x.c++;
  }
  const streets = [...sm.values()].map(x => ({ kind: 'street', name: x.name, lat: x.la / x.c, lon: x.lo / x.c, town: x.town,
    res: [...x.cores].map(c => ({ re: makeRe(c), multi: c.includes(' ') })).filter(o => o.re) }));
  const pois = (g.pois || []).map(p => ({ kind: 'poi', ...p, town: nearTown(p),
    toks: [...new Set(p.n.flatMap(x => toks(x)))],
    res: p.n.filter(x => norm(x).split(' ').length >= 2).map(x => makeRe(x)).filter(Boolean) }));
  const admins = (g.admins || []).map(a => ({ kind: 'admin', ...a, adj: a.n.map(x => norm(x).split(' ')[0]) }));
  // «СЕС | Нікополь»: [47.5, 34.4] — назва і (необов'язково) місто, щоб розрізняти однакові назви
  // «Назва | Місто»: місто/громада потрібні, щоб розрізняти однакові назви («СЕС», «Ферма»)
  const pt = (raw, lat, lon, extra) => { const [key, town] = raw.split('|').map(x => x.trim());
    return { kind: 'point', key, town: town || null, name: town ? key + ', ' + town : key, lat, lon, res: [makeRe(key, 2)].filter(Boolean), ...extra }; };
  const points = [
    ...Object.entries({ ...(loc.points || {}), ...(typeof USER !== 'undefined' ? USER.points : {}) }).filter(([, v]) => Array.isArray(v)).map(([raw, v]) => pt(raw, +v[0], +v[1])),
    ...(typeof LEARN !== 'undefined' ? Object.values(LEARN.auto || {}) : []).map(a => pt(a.name + (a.town ? ' | ' + a.town : ''), a.lat, a.lon, { accO: 'навчено', src: 'навчено' })),
    ...Object.entries(loc.areas || {}).filter(([, v]) => Array.isArray(v) && v.length).map(([raw, v]) =>   // район: центр меж
      pt(raw, v.reduce((a, p) => a + +p[0], 0) / v.length, v.reduce((a, p) => a + +p[1], 0) / v.length, { area: v })),
    ...Object.entries(loc.routes || {}).filter(([, v]) => Array.isArray(v) && v.length === 2).map(([raw, v]) =>  // траса: відрізок
      pt(raw, (+v[0][0] + +v[1][0]) / 2, (+v[0][1] + +v[1][1]) / 2, { seg: v.map(p => ({ lat: +p[0], lon: +p[1] })) })),
  ];
  const aliases = Object.entries({ ...(loc.aliases || {}), ...(typeof USER !== 'undefined' ? USER.aliases : {}) }).map(([k, target]) => ({ re: makeRe(k, 2), target })).filter(a => a.re);
  GZ = { places, towns, streets, pois, admins, points, aliases };
  const d = norm(loc.default || 'Нікополь');
  const dt = towns.find(t => t.n.some(x => norm(x) === d)) || points.find(p => norm(p.name) === d);
  if (dt) DEF = dt;
  Object.assign(gzInfo, { places: places.length, streets: streets.length, pois: pois.length });
  buildHroms();
  for (const p of posts.values()) p.dirty = true;
}

let gzTry = 0, bndTry = 0;
async function loadGazetteer(force) {
  let old = null;
  if (!force) try {
    const g = old = await readCache(GZFILE);
    if (g && g.places.length) { compile(g); gzInfo.at = g.at; gzInfo.err = null; log('база з кешу:', gzInfo.places, 'н.п.,', gzInfo.streets, 'вулиць');
      if (Date.now() - g.at < 7 * 864e5 && g.bb === BB) return; }   // район змінився — завантажити базу наново
  } catch { }
  // частинами: населені пункти → вулиці → об'єкти; кожну частину пробуємо на всіх серверах
  const els = [], got = []; let lastErr = '';
  for (let i = 0; i < OQ_PARTS.length; i++) {
    for (const ep of OVERPASS) {
      try {
        log('завантажую базу OSM, частина', i + 1, ep);
        els.push(...((await overpassJSON(ep, OQ_PARTS[i])).elements || [])); got.push(i);
        break;
      } catch (e) { lastErr = e.message; log('overpass', ep, e.message); }
    }
    if (i === 0 && !got.includes(0)) break;            // без населених пунктів далі немає сенсу
    if (got.length && (!old || got.length === OQ_PARTS.length)) {   // показати те, що вже є, не чекаючи решти
      const g = extract(els);
      if (g.places.length) { compile(g); gzInfo.at = g.at; gzInfo.err = got.length < i + 1 ? 'частина бази не завантажилась: ' + lastErr : null; }
    }
  }
  if (got.length === OQ_PARTS.length) {
    const g = extract(els); writeCache(GZFILE, g); gzInfo.err = null; gzTry = 0;
    log('база OSM:', gzInfo.places, 'н.п.,', gzInfo.streets, 'вулиць,', gzInfo.pois, "об'єктів");
    return;
  }
  if (!old) gzInfo.err = (got.length ? 'завантажено частину бази; ' : '') + lastErr;
  gzTry = Math.min((gzTry || 1) * 2, 30);
  setTimeout(() => loadGazetteer(true), gzTry * 60000);   // повторити через 2, 4, 8… до 30 хв
}

// ---------- Додаткові бази (автоматично): GeoNames і Wikidata ----------
// Доповнюють OSM тим, чого в ньому немає (села, кладовища, пляжі, бухти, школи, храми…). Пріоритет: твої точки → OSM → GeoNames → Wikidata.
// Дублікати (та сама назва поруч) відкидаються. Оновлюються раз на тиждень, копія — у «Збережених» Telegram.
let lastG = null, EXTRA = null;
const XFILE = path.join(DIR, 'extra.json');
const xInfo = { geonames: null, wikidata: null, err: {} };
const CYR = /[а-яіїєґё]/i, UKR = /[іїєґ]/i;
function mergeExtra(g) {
  if (!EXTRA || !g) return g;
  const out = { ...g, places: [...(g.places || [])], pois: [...(g.pois || [])] };
  const idx = new Map();
  const add = o => { for (const x of o.n) { const k = norm(x); if (!idx.has(k)) idx.set(k, []); idx.get(k).push(o); } };
  out.places.forEach(add); out.pois.forEach(add);
  const dup = (o, lim) => o.n.some(x => (idx.get(norm(x)) || []).some(y => km(y, o) < lim));
  for (const p of EXTRA.places) if (!dup(p, 2.5)) { out.places.push(p); add(p); }
  for (const p of EXTRA.pois) if (!dup(p, 0.5)) { out.pois.push(p); add(p); }
  return out;
}
function unzipEntry(buf, want) {
  const e = buf.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06])); if (e < 0) throw new Error('не zip');
  let p = buf.readUInt32LE(e + 16); const n = buf.readUInt16LE(e + 10);
  for (let i = 0; i < n; i++) {
    const meth = buf.readUInt16LE(p + 10), cs = buf.readUInt32LE(p + 20), fl = buf.readUInt16LE(p + 28), xl = buf.readUInt16LE(p + 30), cl = buf.readUInt16LE(p + 32), lh = buf.readUInt32LE(p + 42);
    const fn = buf.toString('utf8', p + 46, p + 46 + fl);
    if (fn === want) { const d = buf.subarray(lh + 30 + buf.readUInt16LE(lh + 26) + buf.readUInt16LE(lh + 28)).subarray(0, cs); return meth === 8 ? zlib.inflateRawSync(d) : d; }
    p += 46 + fl + xl + cl;
  }
  throw new Error('у архіві немає ' + want);
}
const inArea = (lat, lon) => lat >= S && lat <= N && lon >= W && lon <= E;
function cyrNames(name, alt) {
  const all = [name, ...String(alt || '').split(',')].map(x => x.trim()).filter(x => x && CYR.test(x) && x.length <= 60);
  const uniq = [...new Set(all)];
  uniq.sort((a, b) => UKR.test(b) - UKR.test(a));   // українська назва — першою
  return uniq.slice(0, 8);
}
async function fetchGeoNames() {
  const r = await fetch('https://download.geonames.org/export/dump/UA.zip', { headers: { 'user-agent': UA }, signal: AbortSignal.timeout(180000) });
  if (!r.ok) throw new Error('HTTP ' + r.status);
  const txt = unzipEntry(Buffer.from(await r.arrayBuffer()), 'UA.txt').toString('utf8');
  const places = [], pois = [];
  for (const line of txt.split('\n')) {
    const c = line.split('\t'); if (c.length < 15) continue;
    const lat = +c[4], lon = +c[5]; if (!inArea(lat, lon)) continue;
    const fc = c[6], code = c[7], pop = +c[14] || 0;
    if (fc === 'A' || /^(PPLH|PPLQ|PPLW|ADM)/.test(code)) continue;
    const n = cyrNames(c[1], c[3]); if (!n.length) continue;
    const o = { name: n[0], n, lat: +lat.toFixed(5), lon: +lon.toFixed(5), src: 'GeoNames' };
    if (fc === 'P') places.push({ ...o, r: code === 'PPLX' ? 2 : pop >= 50000 ? 5 : pop >= 10000 ? 4 : 3 });
    else {
      const gen = code === 'CMTY' ? 'кладовище' : code === 'BCH' || code === 'BCHS' ? 'пляж' : code === 'FRM' ? 'ферма' : null;
      if (gen && !o.n.includes(gen)) o.n.push(gen);
      pois.push(o);
    }
  }
  return { places, pois };
}
async function fetchWikidata() {
  const q = `SELECT ?item ?lat ?lon ?uk ?ru ?settl WHERE {
 SERVICE wikibase:box { ?item wdt:P625 ?loc . bd:serviceParam wikibase:cornerSouthWest "Point(${W} ${S})"^^geo:wktLiteral . bd:serviceParam wikibase:cornerNorthEast "Point(${E} ${N})"^^geo:wktLiteral . }
 BIND(geof:latitude(?loc) AS ?lat) BIND(geof:longitude(?loc) AS ?lon)
 OPTIONAL { ?item rdfs:label ?uk FILTER(lang(?uk) = "uk") } OPTIONAL { ?item rdfs:label ?ru FILTER(lang(?ru) = "ru") }
 OPTIONAL { ?item wdt:P31 ?t . ?t wdt:P279* wd:Q486972 . BIND(1 AS ?settl) } } LIMIT 20000`;
  const r = await fetch('https://query.wikidata.org/sparql?format=json&query=' + encodeURIComponent(q), { headers: { 'user-agent': UA + ' (zagrozy-map)', accept: 'application/sparql-results+json' }, signal: AbortSignal.timeout(120000) });
  if (!r.ok) throw new Error('HTTP ' + r.status);
  const by = new Map();
  for (const b of (await r.json()).results.bindings) {
    const id = b.item.value, o = by.get(id) || { n: [], lat: +b.lat.value, lon: +b.lon.value, settl: false };
    for (const k of ['uk', 'ru']) if (b[k] && CYR.test(b[k].value) && !o.n.includes(b[k].value)) o.n.push(b[k].value);
    if (b.settl) o.settl = true; by.set(id, o);
  }
  const places = [], pois = [];
  for (const o of by.values()) {
    if (!o.n.length || !inArea(o.lat, o.lon) || /громада|район|область|рада$/i.test(o.n[0])) continue;
    o.n.sort((a, b) => UKR.test(b) - UKR.test(a));
    const x = { name: o.n[0], n: o.n, lat: +o.lat.toFixed(5), lon: +o.lon.toFixed(5), src: 'Wikidata' };
    if (o.settl) places.push({ ...x, r: 3 }); else pois.push(x);
  }
  return { places, pois };
}
async function loadExtra(force) {
  if (!force) {
    const c = await readCache(XFILE);
    if (c && c.places) { EXTRA = c; Object.assign(xInfo, c.info || {}); compile(lastG || {}); for (const p of posts.values()) p.dirty = true; log('дод. бази з кешу:', c.places.length, 'н.п.,', c.pois.length, "об'єктів");
      if (Date.now() - c.at < 7 * 864e5) return; }
  }
  const parts = { geonames: fetchGeoNames, wikidata: fetchWikidata }, got = {};
  for (const [k, f] of Object.entries(parts)) {
    try { got[k] = await f(); xInfo[k] = { places: got[k].places.length, pois: got[k].pois.length, at: Date.now() }; delete xInfo.err[k]; }
    catch (e) { xInfo.err[k] = e.message; log('дод. база', k, e.message); }
  }
  if (!Object.keys(got).length) return setTimeout(() => loadExtra(true), 30 * 60000);
  const prev = EXTRA || { places: [], pois: [] };
  const pick = (k, f) => got[k] ? got[k][f] : prev[f].filter(x => x.src === (k === 'geonames' ? 'GeoNames' : 'Wikidata'));
  EXTRA = { at: Date.now(), places: [...pick('geonames', 'places'), ...pick('wikidata', 'places')], pois: [...pick('geonames', 'pois'), ...pick('wikidata', 'pois')],
    info: { geonames: xInfo.geonames, wikidata: xInfo.wikidata } };
  writeCache(XFILE, EXTRA);
  compile(lastG || {}); for (const p of posts.values()) p.dirty = true;
  log('дод. бази:', EXTRA.places.length, 'н.п.,', EXTRA.pois.length, "об'єктів");
  if (Object.keys(got).length < 2) setTimeout(() => loadExtra(true), 60 * 60000);
}

// ---------- Громади: склад (local.json, з decentralization.gov.ua) і межі (OpenStreetMap) ----------
const BQ = `[out:json][timeout:240];relation["boundary"="administrative"]["name"~"громада"]${BB};out geom;`;
const BFILE = path.join(DIR, 'boundaries.json');
let BND = [], HROMS = [], curHroms = new Set();
// точка всередині межі (метод променя; порядок відрізків межі не важливий)
function pip(pt, lines) {
  let inside = false;
  for (const ln of lines) for (let i = 1; i < ln.length; i++) {
    const [y1, x1] = ln[i - 1], [y2, x2] = ln[i];
    if ((y1 > pt.lat) !== (y2 > pt.lat) && pt.lon < (x2 - x1) * (pt.lat - y1) / (y2 - y1) + x1) inside = !inside;
  }
  return inside;
}
function buildHroms() {
  const list = Object.entries(loc.hromadas || {}).map(([label, v]) => {
    const m = norm(label).match(/^([а-я]+) (мтг|стг|сгт|тг|сг)/);
    const adj = m ? m[1] : norm(label).split(' ')[0];
    return { key: label, label, adj, adjs: [adj, ...(v.aka || []).map(x => norm(x).split(' ')[0])], kind: m ? hrKind(m[2]) : '', centreName: v.centre,
      members: new Set((v.settlements || []).map(norm)) };
  });
  for (const h of list) {
    const b = BND.find(x => x.n.some(y => { const ny = norm(y);
      return ny.slice(0, 6) === h.adj.slice(0, 6) && (h.kind === 'm' ? /миска/.test(ny) : h.kind === 's' ? /селищна|силска/.test(ny) : true); }));
    h.lines = b ? b.lines : null;
    const cands = GZ.places.filter(p => p.r >= 2 && p.n.some(x => norm(x) === norm(h.centreName || '')));
    const fit = p => h.kind === 'm' ? p.r >= 4 : h.kind === 's' ? p.r === 3 || p.r === 4 : true;   // МТГ — місто, СТГ — село/селище
    const own = (loc.hromadas || {})[h.key] || {};
    if (Array.isArray(own.centreLL)) h.centre = { name: h.centreName, n: [h.centreName], lat: +own.centreLL[0], lon: +own.centreLL[1], r: 3 };
    else h.centre = (h.lines && cands.find(p => pip(p, h.lines))) || cands.sort((a, b) => fit(b) - fit(a))[0] || null;
    if (!h.centre) {   // центр не знайдено за назвою — середина сіл громади, які є в базі
      const mem = GZ.places.filter(p => p.r >= 3 && p.n.some(x => h.members.has(norm(x))) && km(p, DEF) < 60);
      if (mem.length >= 1) h.centre = { name: h.centreName || h.label, n: [h.centreName || h.label], r: 3,
        lat: mem.reduce((a, q) => a + q.lat, 0) / mem.length, lon: mem.reduce((a, q) => a + q.lon, 0) / mem.length };
    }
    if (!h.centre && h.centreName) try {   // бази OSM ще немає — центр громади з пошуку Nominatim
      const g = GEO[norm(h.centreName)];
      if (g && g.lat != null) h.centre = { name: h.centreName, n: [h.centreName], lat: g.lat, lon: g.lon, r: h.kind === 'm' ? 4 : 3 };
      else geocodeLater(norm(h.centreName), h.centreName, { settl: true });
    } catch { }
    if (!h.centre && h.lines) { const all = h.lines.flat(); h.centre = { name: h.label, lat: all.reduce((a, q) => a + q[0], 0) / all.length, lon: all.reduce((a, q) => a + q[1], 0) / all.length, r: 3 }; }
  }
  HROMS = list; gzInfo.hroms = list.filter(h => h.lines).length;
  for (const h of list) {
    if (!h.centreName || !h.centre || GZ.places.some(p => p.n.some(x => norm(x) === norm(h.centreName)))) continue;
    const vp = { kind: 'place', name: h.centreName, n: [h.centreName], lat: h.centre.lat, lon: h.centre.lon, r: h.kind === 'm' ? 4 : 3,
      res: [makeRe(h.centreName)].filter(Boolean), amb: false, accO: 'центр громади (приблизно)', hrom: h.key };
    GZ.places.push(vp); if (vp.r >= 3) GZ.towns.push(vp);
  }
  // до якої громади належить кожен населений пункт: спершу за межею, інакше за офіційним складом (найближча до центру громади)
  for (const p of GZ.places) {
    const inB = HROMS.find(h => h.lines && pip(p, h.lines));
    if (inB) { p.hrom = inB.key; continue; }
    const byList = HROMS.filter(h => h.centre && p.n.some(x => h.members.has(norm(x))) && km(p, h.centre) < 40).sort((a, b) => km(p, a.centre) - km(p, b.centre))[0];
    p.hrom = byList ? byList.key : null;
  }
}
function setBoundaries(els) {
  const list = els.filter(e => e.tags && e.tags.name).map(e => ({ name: e.tags['name:uk'] || e.tags.name, n: namesOf(e.tags),
    lines: (e.members || []).filter(m => m.type === 'way' && m.geometry && m.role !== 'inner')
      .map(m => m.geometry.filter((q, i, a) => i % 2 === 0 || i === a.length - 1).map(q => [+q.lat.toFixed(5), +q.lon.toFixed(5)])) }))
    .filter(x => x.lines.length);
  if (!list.length) throw new Error('порожня відповідь');
  BND = list; writeCache(BFILE, { at: Date.now(), bb: BB, list });
  buildHroms(); for (const p of posts.values()) p.dirty = true;
  gzInfo.hroms = HROMS.filter(h => h.lines).length; gzInfo.bndErr = null; log('межі громад:', list.length);
  return list.length;
}
async function loadBoundaries(force) {
  if (!force) try {
    const b = await readCache(BFILE);
    if (b && b.list.length) { BND = b.list; buildHroms(); for (const p of posts.values()) p.dirty = true; log('межі громад з кешу:', BND.length); if (b.bb === BB) return; }
  } catch { }
  for (const ep of OVERPASS) {
    try {
      setBoundaries((await overpassJSON(ep, BQ)).elements || []);
      return;
    } catch (e) { gzInfo.bndErr = e.message; log('межі громад', ep, e.message); }
  }
  bndTry = Math.min((bndTry || 1) * 2, 30);
  setTimeout(() => loadBoundaries(true), bndTry * 60000);
}

// ---------- Колишнє Каховське водосховище: звідки заходять дрони ----------
// Лінія русла Дніпра береться з OpenStreetMap; її можна замінити своєю в local.json ("reservoir": [[ш, д], …]).
const RQ = `[out:json][timeout:120];way["waterway"="river"]["name"~"Дніпро|Днепр|Dnipro|Dnieper"]${BB};out geom;`;
const RFILE = path.join(DIR, 'river.json');
let RIVER = Array.isArray(loc.reservoir) && loc.reservoir.length > 1 ? [loc.reservoir.map(q => [+q[0], +q[1]])] : [];
function nearestOnRiver(p) {
  let best = null;
  for (const ln of RIVER) for (let i = 1; i < ln.length; i++) {
    const a = { lat: ln[i - 1][0], lon: ln[i - 1][1] }, b = { lat: ln[i][0], lon: ln[i][1] };
    const kx = Math.cos(a.lat * R), dx = (b.lon - a.lon) * kx, dy = b.lat - a.lat;
    let u = ((p.lon - a.lon) * kx * dx + (p.lat - a.lat) * dy) / (dx * dx + dy * dy || 1); u = Math.max(0, Math.min(1, u));
    const q = { lat: a.lat + dy * u, lon: a.lon + (b.lon - a.lon) * u }; q.d = km(p, q);
    if (!best || q.d < best.d) best = q;
  }
  return best;
}
async function loadRiver(force) {
  if (Array.isArray(loc.reservoir) && loc.reservoir.length > 1) return;
  if (!force) try { const r = JSON.parse(fs.readFileSync(RFILE, 'utf8')); if (r.lines && r.lines.length) { RIVER = r.lines; log('русло з кешу'); return; } } catch { }
  for (const ep of OVERPASS) {
    try {
      const r = await fetch(ep, { method: 'POST', headers: { 'user-agent': UA, 'content-type': 'application/x-www-form-urlencoded' },
        body: 'data=' + encodeURIComponent(RQ), signal: AbortSignal.timeout(180000) });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const lines = ((await r.json()).elements || []).filter(e => e.geometry).map(e => e.geometry.map(q => [+q.lat.toFixed(5), +q.lon.toFixed(5)]));
      if (!lines.length) throw new Error('порожня відповідь');
      RIVER = lines; gzInfo.river = 'OpenStreetMap'; fs.writeFile(RFILE, JSON.stringify({ at: Date.now(), lines }), () => { });
      for (const p of posts.values()) p.dirty = true; log('русло Дніпра:', lines.length, 'ліній'); return;
    } catch (e) { log('русло', ep, e.message); }
  }
  setTimeout(() => loadRiver(true), 10 * 60000);
}
// Перша точка загрози, названа лише громадою / містом / селом біля води, ставиться навпроти — над водосховищем.

gzInfo.river = RIVER.length ? (Array.isArray(loc.reservoir) ? 'своя лінія з налаштувань' : 'OpenStreetMap') : 'немає';
// Точка над колишнім водосховищем навпроти місця p. Найточніше — південна межа громади (вона йде серединою водосховища,
// там межа з Запорізькою областю): найпівденніша точка межі на тій самій довготі. Запасний варіант — лінія з налаштувань.
// На заході (Грушівка, Мар'янське, Нововоронцовка) колишнє водосховище дуже широке, середина — за 10–15 км від берега.
// Там дрон з'являється над водою не далі ~5 км від названого місця, а не посеред водосховища.
function waterOpposite(p, hromKey) {
  const w = waterOpposite0(p, hromKey); if (!w || p.lon >= 34.05) return w;   // східніше (Покров, Горняк) — як і раніше
  const d = km(p, w); if (d <= 6) return w;
  const f = 5 / d; return { lat: p.lat + (w.lat - p.lat) * f, lon: p.lon + (w.lon - p.lon) * f };
}
function waterOpposite0(p, hromKey) {
  // спершу — середина колишнього водосховища навпроти місця (лінія з налаштувань): так старт справді над водою,
  // а не на набережній, і для різних місць він різний
  for (const ln of RIVER) for (let i = 1; i < ln.length; i++) {   // точка лінії на тій самій довготі — рівно на південь від місця
    const [a0, a1] = [ln[i - 1], ln[i]];
    if (Math.abs(a1[0] - a0[0]) > Math.abs(a1[1] - a0[1]) * Math.cos(a0[0] * R)) continue;   // відрізок «північ–південь» — нижче
    if ((a0[1] - p.lon) * (a1[1] - p.lon) > 0 || a0[1] === a1[1]) continue;
    const f = (p.lon - a0[1]) / (a1[1] - a0[1]), lat = a0[0] + (a1[0] - a0[0]) * f;
    if (lat < p.lat - 0.005 && p.lat - lat < 0.15) return { lat, lon: p.lon };
  }
  for (const ln of RIVER) for (let i = 1; i < ln.length; i++) {   // там, де водосховище йде на південь (Нововоронцовка, Осокорівка) — рівно на схід
    const [a0, a1] = [ln[i - 1], ln[i]];
    if (Math.abs(a1[0] - a0[0]) <= Math.abs(a1[1] - a0[1]) * Math.cos(a0[0] * R)) continue;
    if ((a0[0] - p.lat) * (a1[0] - p.lat) > 0) continue;
    const f = (p.lat - a0[0]) / (a1[0] - a0[0]), lon = a0[1] + (a1[1] - a0[1]) * f;
    if (lon > p.lon + 0.007 && lon - p.lon < 0.3) return { lat: p.lat, lon };
  }
  for (const ln of RIVER) {   // місце за краєм лінії — рівно на південь, на широті найближчого кінця (лише якщо край іде зі сходу на захід)
    const ends = [ln[0], ln[ln.length - 1]], e0 = ends.sort((a, b) => Math.abs(a[1] - p.lon) - Math.abs(b[1] - p.lon))[0];
    const nb = e0 === ln[0] ? ln[1] : ln[ln.length - 2];
    if (!nb || Math.abs(nb[0] - e0[0]) > Math.abs(nb[1] - e0[1]) * Math.cos(e0[0] * R)) continue;
    const out = p.lon < Math.min(ln[0][1], ln[ln.length - 1][1]) || p.lon > Math.max(ln[0][1], ln[ln.length - 1][1]);
    if (out && Math.abs(e0[1] - p.lon) < 0.15 && e0[0] < p.lat - 0.005 && p.lat - e0[0] < 0.15) return { lat: e0[0], lon: p.lon };
  }
  const q0 = RIVER.length ? nearestOnRiver(p) : null;
  if (q0 && q0.d <= (loc.reservoirKm || 15) && q0.lat < p.lat - 0.005) return { lat: q0.lat, lon: q0.lon };
  const h = HROMS.find(x => x.lines && (x.key === hromKey || (!hromKey && pip(p, x.lines))));
  if (h) {
    const vs = h.lines.flat().map(v => ({ lat: v[0], lon: v[1] }));
    for (const w of [0.03, 0.06, 0.12]) {
      const near = vs.filter(v => Math.abs(v.lon - p.lon) < w && v.lat < p.lat - 0.005);
      if (!near.length) continue;
      const sv = near.reduce((a, b) => b.lat < a.lat ? b : a);
      if (km(sv, p) > 30) break;
      return { lat: sv.lat - 0.006, lon: sv.lon };   // трохи південніше межі — у воду, а не на берег
    }
  }
  const q = nearestOnRiver(p);
  return q && q.d <= (loc.reservoirKm || 15) ? { lat: q.lat, lon: q.lon } : null;
}
// Початок загрози біля води:
//  • прибережний район/місце (Новопавлівка, Стара частина, Пляжі…) — дрон з'являється над водою навпроти саме цього району;
//  • лише громада / місто / село прибережної громади — над водою навпроти нього.
const FROM_WATER = { fpv: 1, mavic: 1, molniya: 1, lancet: 1, orlan: 1, zala: 1, supercam: 1, recon: 1, uav: 1, drone: 1, other: 1 }, WHOLE = ['громада', 'місто', 'село', 'центр'];
function startOverWater(tr) {
  const p = tr.pts[0];
  if (!p || !FROM_WATER[tr.type] || (!RIVER.length && !HROMS.some(h => h.lines))) return;
  const RA = (loc.riversideAreas || []).map(norm);
  const isRA = q => q && q.acc !== 'водосховище' && RA.some(k => norm(q.label).startsWith(k));
  const ai = tr.pts.slice(0, 3).findIndex(isRA), anchor = ai >= 0 ? tr.pts[ai] : null;
  const RS = new Set((loc.riverside || []).map(norm));
  const wholeRiverside = WHOLE.includes(p.acc) && (!RS.size || (p.hrom && RS.has(norm(p.hrom))));
  if (anchor && (ai === 0 || wholeRiverside)) {
    const w = waterOpposite(anchor);
    if (!w) return;
    const name = anchor.label.split(',')[0];
    if (ai === 0) tr.pts.unshift({ ...w, t: p.t - 1, label: 'над водосховищем навпроти: ' + name, acc: 'водосховище' });
    else Object.assign(p, w, { label: p.label + ' — над водосховищем навпроти: ' + name, acc: 'водосховище' });
    return;
  }
  if (!wholeRiverside) return;
  // Названо лише громаду/місто, але далі є конкретне місце — дрон з'являється над водою навпроти нього,
  // а не в одній і тій самій «середній» точці громади (інакше всі маршрути віялом з однієї точки і зиґзаґи).
  const firstReal = tr.pts.slice(1, 4).find(q => !['громада', 'місто', 'центр'].includes(q.acc) && q.acc !== 'водосховище' && !/^пошук/.test(q.acc));
  if (firstReal) {
    const w2 = waterOpposite(firstReal, p.hrom);
    if (w2 && km(w2, firstReal) < 8) {
      Object.assign(p, w2, { label: p.label + ' — над водосховищем навпроти: ' + firstReal.label.split(',')[0], acc: 'водосховище' });
      return;
    }
  }
  if (firstReal) return;   // перше місце далеко від води — звідки дрон з'явився, невідомо, тож не вигадуємо
  const w = waterOpposite(p, p.hrom);
  if (w) Object.assign(p, w, { label: p.label + ' — над водосховищем', acc: 'водосховище' });
}

// ---------- Пошук місця в рядку ----------
const wordBefore = (t, i) => t.slice(0, i).trim().split(' ').pop() || '';
const wordAfter = (t, i, len) => t.slice(i + len).trim().split(' ')[0] || '';
const blank = (t, h) => t.slice(0, h.i) + ' '.repeat(h.len) + t.slice(h.i + h.len);
function hitsIn(t, list, accept) {
  const out = [];
  for (const e of list) for (const x of e.res) {
    const re = x.re || x, m = re.exec(t);
    if (!m) continue;
    const h = { e, i: m.index + (m[0][0] === ' ' ? 1 : 0), len: m[0].trim().length, multi: !!x.multi };
    if (!accept || accept(h)) { out.push(h); break; }
  }
  return out;
}
const close = (h, t) => { const w = t.slice(h.i, h.i + h.len); let b = 0;
  for (const x of h.e.n || [h.e.name]) { const nx = norm(x); let k = 0; while (k < nx.length && nx[k] === w[k]) k++; b = Math.max(b, k - Math.abs(nx.length - w.length) / 10); } return b; };
const rankHits = (hits, t) => hits.sort((a, b) => b.len - a.len || close(b, t) - close(a, t) || (b.e.r || 0) - (a.e.r || 0));
const noOverlap = (hits, t) => {
  const keep = [];
  for (const h of rankHits(hits, t))
    if (!keep.some(k => h.i < k.i + k.len && k.i < h.i + h.len)) keep.push(h);
  return keep;
};
// Слова для пошуку об'єктів: «СШ №16» = школа 16, «ЦРЛ» = лікарня, «кладбище» = кладовище…
const SYN = [[/^(школ|лице|лици|гимназ|сш$|зош$|нвк$|гимн)/, 'школ'], [/^(ликарн|больниц|црл$|лечебн|шпитал)/, 'ликарн'],
  [/^(кладовищ|кладбищ|цвинтар)/, 'кладов'], [/^(пляж)/, 'пляж'], [/^(насосн)/, 'насосн'], [/^(садоч|садик|дитсад|дс$|днз$)/, 'садоч'],
  [/^(ринок|рынок|базар)/, 'ринок'], [/^(вокзал|автовокзал|автостанц)/, 'вокзал'], [/^(рятувальн|спасательн)/, 'рятувальн']];
const STOPT = new Set(['прат', 'пат', 'тов', 'ват', 'зат', 'ооо', 'оао', 'пп', 'кп', 'комунальне', 'коммунальное', 'имени', 'имени', 'номер', 'ступенив', 'ступеней']);
const toks = s => norm(String(s).replace(/корп\S*\s*№?\s*\d+/gi, ' ')).split(' ')
  .filter(w => w && !STOPT.has(w)).map(w => { for (const [r, v] of SYN) if (r.test(w)) return v; return w; })
  .filter(w => /^\d+$/.test(w) || w.length >= 4).map(w => /^\d+$/.test(w) ? w : stem(w));
const accOf = p => p.accO ? p.accO : p.seg ? 'траса' : p.area ? 'район' : p.approx ? 'місто' : p.kind === 'street' ? 'вулиця' : p.kind === 'poi' ? "об'єкт" : p.kind === 'point' ? 'точка' :
  p.kind === 'admin' ? 'громада' : p.r >= 4 ? 'місто' : p.r === 3 ? 'село' : 'місцевість';
const mk = (p, label) => ({ lat: p.lat, lon: p.lon, acc: accOf(p), hrom: p.hrom || undefined, src: p.src || undefined,
  label: label || ((p.kind === 'street' || p.kind === 'poi') && p.town ? (p.g ? p.name[0].toUpperCase() + p.name.slice(1) : p.name) + ', ' + p.town.name : p.name) });

function poiMatch(n, ctx) {
  const bt = toks(n);
  if (!bt.length || bt.every(b => /^\d+$/.test(b))) return null;
  const found = [];
  for (const p of GZ.pois) {
    if (!bt.every(b => /^\d+$/.test(b) ? p.toks.includes(b) : p.toks.some(x => !/^\d+$/.test(x) && (x.startsWith(b) || b.startsWith(x))))) continue;
    if (p.toks.length > 3 * bt.length + 1) continue;   // запит покриває лише дрібну частину назви — випадковий збіг
    const d = km(p, ctx); if (d < (p.g ? 6 : ctx.r >= 4 ? 8 : 15)) found.push([d, p]);
  }
  if (!found.length) return null;
  found.sort((a, b) => a[0] - b[0]);
  const r = mk(found[0][1]);
  if (found.length > 1) r.alts = found.slice(0, 6).map(([d, p]) => ({ ...mk(p), bias: 0 }));
  return r;
}
function nearestStreet(cands, ctx, maxKm = 15) {
  let best = null, bd = 1e9;
  for (const s of cands) { const d = km(s, ctx); if (d < bd) { bd = d; best = s; } }
  return best && bd < maxKm ? best : null;
}
function resolveTarget(target, ctx) {
  if (target === '@town') return { lat: ctx.lat, lon: ctx.lon, label: 'центр, ' + ctx.name, acc: 'центр' };
  const n = norm(target);
  const p = GZ.points.find(x => norm(x.name) === n) || GZ.places.find(x => x.n.some(y => norm(y) === n));
  if (p) return mk(p);
  if (/завод|комбинат|фабрик|ринок|школ|лице|ликарн|кладовищ|цвинтар|стадион|парк|сквер|вокзал|елеватор|порт/.test(n)) { const q = poiMatch(n, ctx); if (q) return q; }
  const c = ' ' + coreOf(target) + ' ', s = nearestStreet(GZ.streets.filter(x => x.res.some(o => o.re.test(c))), ctx);
  if (s) return mk(s);
  return poiMatch(n, ctx);
}
const HR = /(?:^| )([а-я]{4,}) (мтг|стг|сгт|сг|тг|отг|миска громада|селищна громада|силска громада|громада|громади)(?= |$)/;
// Тип громади важливий: «Покровська МТГ» — місто Покров, «Покровська СТГ» — громада з центром у селі/селищі.
const hrKind = k => /^м/.test(k) ? 'm' : /^(с|селищн|силск)/.test(k) ? 's' : '';
function hromadaTown(adj, kind) {
  let best = null, score = -1;
  for (const t of GZ.towns) for (const x of t.n) {
    const nx = norm(x); let k = 0; while (k < nx.length && nx[k] === adj[k]) k++;
    if (k < 5) continue;
    const mCentre = HROMS.some(h => h.kind === 'm' && t.n.some(y => norm(y) === norm(h.centreName || '')));
    const fits = kind === 'm' ? t.r >= 4 : kind === 's' ? t.r <= 4 && !mCentre : true;  // місто для МТГ; село/селище для СТГ (не Покров)
    if (kind && !fits) continue;                 // краще «не знайдено», ніж не те місто
    const sc = k;
    if (sc > score) { score = sc; best = t; }
  }
  return best;
}
function hromadaInfo(adj, kind) {
  const same = h => (h.adjs || [h.adj]).some(a => a.slice(0, 6) === adj.slice(0, 6));   // «Ленінська» = стара назва Грушівської
  return HROMS.find(h => same(h) && (!kind || !h.kind || h.kind === kind) && h.centre) || null;
}
function hromada(adj, kindWord) {
  const hi = hromadaInfo(adj, hrKind(kindWord));
  if (hi) return { lat: hi.centre.lat, lon: hi.centre.lon, label: hi.label, acc: 'громада', area: hi.lines ? hi.key : undefined, hrom: hi.key };
  const kind = hrKind(kindWord), want = kind === 'm' ? /миска/ : kind === 's' ? /селищна|силска/ : /./;
  const same = x => x.adj.some(y => y.length >= 6 && y.slice(0, 6) === adj.slice(0, 6));
  const a = GZ.admins.find(x => same(x) && x.n.some(y => want.test(norm(y)))) || (kind ? null : GZ.admins.find(same));
  if (a) return mk(a);
  const best = hromadaTown(adj, kind);
  return best && { lat: best.lat, lon: best.lon, label: best.name + ' (громада)', acc: 'громада' };
}

// Nominatim — запасний пошук для назв, яких немає в базі (1 запит/с, кеш на диску)
const GCF = path.join(DIR, 'geocache.json');
let GEO = {}; try { GEO = JSON.parse(fs.readFileSync(GCF, 'utf8')); } catch { }
// Знайдене через Visicom/пошук зберігаємо і в Telegram («Збережені»): після перезапуску Render не питаємо ті самі назви вдруге
let geoDirty = false;
setTimeout(async () => { try {
  const g = await readCache(GCF);
  if (g) { let n = 0; for (const [k, v] of Object.entries(g)) if (v && v.lat != null && !(GEO[k] && GEO[k].lat != null)) { GEO[k] = v; n++; }
    if (n) { log('пошук назв: з кешу відновлено ' + n); for (const p of posts.values()) p.dirty = true; } }
} catch (e) { log('кеш пошуку', e.message); } }, 5000);
setInterval(() => { if (!geoDirty) return; geoDirty = false;
  // результати Visicom не зберігаємо надовго: права на їхні дані — у Visicom, використовуємо лише через сам API
  const found = {}; for (const [k, v] of Object.entries(GEO)) if (v && v.lat != null && v.src !== 'Visicom') found[k] = v;
  writeCache(GCF, found); }, 10 * 60000);
const gq = new Map(); let gbusy = false;
const geoKnown = key => key in GEO && !(GEO[key] == null || (GEO[key].miss != null && Date.now() - GEO[key].miss > (GEO[key].soft ? 1800e3 : 6 * 3600e3)));
function geocodeLater(key, q, o = {}) { if (geoKnown(key) || gq.has(key) || gq.size > 100) return; gq.set(key, { q, ...o }); drainGeo(); }
// Visicom (український геосервіс) — основний пошук назв, яких немає в базі. Ключ: Render → Environment → VISICOM_KEY.
// Без ключа або при помилці — Nominatim (OpenStreetMap), як раніше.
const VKEY = process.env.VISICOM_KEY || '';
const vStat = { n: 0, ok: 0, err: '', day: '' };
const VTC = new Map(), vtStat = { ok: null, n: 0, err: '' };   // тайли карти Visicom
const inBox = (lat, lon) => lat >= S - 0.1 && lat <= N + 0.1 && lon >= W - 0.15 && lon <= E + 0.15;
async function visicom(job) {
  const d = new Date().toISOString().slice(0, 10); if (vStat.day !== d) { vStat.day = d; vStat.n = 0; }
  vStat.n++;
  const c = job.near || DEF;
  const u = 'https://api.visicom.ua/data-api/5.0/uk/geocode.json?text=' + encodeURIComponent(String(job.base || job.q).replace(/[«»"“”„]/g, '')) +
    '&near=' + c.lon.toFixed(5) + ',' + c.lat.toFixed(5) + '&radius=' + (job.settl ? 60000 : 25000) + '&country=ua&limit=5' +
    (job.settl ? '&categories=adm_settlement' : '') + '&key=' + encodeURIComponent(VKEY);
  const r = await fetch(u, { headers: { 'user-agent': UA }, signal: AbortSignal.timeout(15000) });
  const t = await r.text();
  if (!r.ok) throw new Error('HTTP ' + r.status + ' ' + t.slice(0, 80));
  const j = JSON.parse(t), fs1 = j.type === 'FeatureCollection' ? j.features || [] : j.type === 'Feature' ? [j] : Array.isArray(j) ? j : [];
  for (const f of fs1) {
    let xy = (f.geo_centroid && f.geo_centroid.coordinates) || (f.geometry && f.geometry.type === 'Point' && f.geometry.coordinates);
    if (!xy && f.bbox) xy = [(f.bbox[0] + f.bbox[2]) / 2, (f.bbox[1] + f.bbox[3]) / 2];
    if (!xy) continue;
    let [lon, lat] = xy.map(Number); if (inBox(lon, lat) && !inBox(lat, lon)) [lat, lon] = [lon, lat];
    if (!inBox(lat, lon)) continue;
    vStat.ok++; vStat.err = '';
    return { lat, lon, name: (f.properties && f.properties.name) || job.q, src: 'Visicom' };
  }
  return null;
}
function geoDone(key) {
  fs.writeFile(GCF, JSON.stringify(GEO), () => { }); if (GEO[key] && GEO[key].lat != null && GEO[key].src !== 'Visicom') geoDirty = true;
  if (HROMS.some(h => norm(h.centreName || '') === key)) { buildHroms(); for (const p of posts.values()) p.dirty = true; }
  for (const p of posts.values()) if (p.pending) p.dirty = true;
}
async function drainGeo() {
  if (gbusy) return; gbusy = true;
  while (gq.size) {
    const [key, job] = gq.entries().next().value; gq.delete(key); const q = job.q;
    if (VKEY) try {
      const v = await visicom(job);
      if (v) { GEO[key] = v; geoDone(key); await new Promise(r => setTimeout(r, 300)); continue; }
    } catch (e) { vStat.err = e.message; log('visicom', e.message); }
    try {   // Photon (komoot) — пошук по OpenStreetMap з іншого сервера, без ключа
      const c = job.near || DEF, t = String(job.base || job.q).replace(/[«»"“”„]/g, '');
      const r = await fetch('https://photon.komoot.io/api/?q=' + encodeURIComponent(t) + '&limit=5&lat=' + c.lat.toFixed(4) + '&lon=' + c.lon.toFixed(4) + '&bbox=' + [W, S, E, N].join(','), { headers: { 'user-agent': UA }, signal: AbortSignal.timeout(12000) });
      if (r.ok) {
        const f = ((await r.json()).features || []).map(x => ({ lon: +x.geometry.coordinates[0], lat: +x.geometry.coordinates[1], name: x.properties && x.properties.name }))
          .find(x => inBox(x.lat, x.lon) && km(x, c) < (job.settl ? 45 : 15));
        if (f) { GEO[key] = { lat: f.lat, lon: f.lon, name: f.name || q, src: 'Photon' }; geoDone(key); await new Promise(r => setTimeout(r, 300)); continue; }
      }
    } catch (e) { log('photon', e.message); }
    try {
      const u = 'https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=ua&accept-language=uk&bounded=1&viewbox=' +
        [W, N, E, S].join(',') + '&q=' + encodeURIComponent(q);
      const r = await fetch(u, { headers: { 'user-agent': UA }, signal: AbortSignal.timeout(15000) });
      if (r.ok) {
        const a = await r.json();
        GEO[key] = a[0] ? { lat: +a[0].lat, lon: +a[0].lon, name: String(a[0].display_name).split(',')[0] } : { miss: Date.now() };   // «не знайдено» — повторимо через 6 год
        geoDone(key);
      }
    } catch (e) { log('nominatim', e.message); }
    if (!(key in GEO) || GEO[key] == null) { GEO[key] = { miss: Date.now(), soft: 1 }; geoDone(key); }
    await new Promise(r => setTimeout(r, 1200));
  }
  gbusy = false;
}

function locate(body, isItem, ctx, hint) {
  let t = norm(body).replace(/слава украин\S*|героям слава|слава героям|слава нации|смерть ворогам/g, ' ').replace(/\s+/g, ' ').trim();
  if (!t) return { locs: [], town: null, pending: false };
  const T0 = t, res = [];
  if (VAGUE.test(t)) return { locs: [], town: null, pending: false, vague: true };
  const placeOk = h => !/^(ринок|ринку|рынок|сквер|парк|стадион|кар.?ер|карьер)/.test(wordAfter(t, h.i, h.len)) && (!h.e.amb || /^(с|село|сел|смт|селище|селищ)$/.test(wordBefore(t, h.i)) || (isItem && h.len >= T0.length - 3));
  const tw = rankHits(hitsIn(t, GZ.towns, placeOk), t)[0];
  const lctx = tw ? tw.e : ctx;
  { // Свої точки. Якщо точка прив'язана до міста/громади, вона береться, коли це місто є в повідомленні
    // або точка ближче 10 км до місця з повідомлення; з кількох однакових — та, що відповідає повідомленню, потім найближча.
    const hintOk = e => !e.town || (hint || '').includes(norm(e.town).slice(0, 6));
    const byName = new Map();
    for (const h of hitsIn(t, GZ.points)) { const k = norm(h.e.key); if (!byName.has(k)) byName.set(k, []); byName.get(k).push(h); }
    // довші назви — першими: «Міська лікарня № 4» не має з'їсти коротша «Міська лікарня»
    for (const hs of [...byName.values()].sort((a, b) => Math.max(...b.map(h => h.len)) - Math.max(...a.map(h => h.len)))) {
      const ok = hs.filter(h => t.slice(h.i, h.i + h.len).trim().length === h.len).filter(h => hintOk(h.e) || km(h.e, lctx) < 10)
        .sort((a, b) => hintOk(b.e) - hintOk(a.e) || km(a.e, lctx) - km(b.e, lctx));
      if (!ok.length) continue;
      const h = ok[0];
      const vill = GZ.places.filter(p => p.r >= 3 && !p.approx && p.n.some(x => norm(x) === norm(h.e.key)));
      if (vill.length && /^(с|село|сел|смт|селище|селищ)$/.test(wordBefore(t, h.i))) continue;   // «с. Новопавлівка» — село, не район міста
      // запасні варіанти з тією ж назвою поблизу (напр. Нікопольська і Покровська СЕС) — остаточно вибере маршрут
      // якщо в дописі назване місто цієї точки (напр. «Нікополь» → «СЕС | Нікополь»), однойменні точки інших міст не розглядаємо
      const alts = [h, ...hs.filter(o => o !== h && (hintOk(h.e) && h.e.town ? hintOk(o.e) : (hintOk(o.e) || km(o.e, lctx) < 25)))].map(o => ({ ...mk(o.e), bias: hintOk(o.e) ? 0 : 1.5 }));
      for (const p of vill) if (km(p, lctx) < 40) alts.push({ ...mk(p), bias: 2 });
      if (alts.length > 1 && alts[0].label !== mk(h.e).label) alts.unshift({ ...mk(h.e), bias: 0 });
      res.push({ ...mk(h.e), seg: h.e.seg, alts: alts.length > 1 ? alts : undefined, i: h.i }); t = blank(t, h);
    }
  }
  for (const a of GZ.aliases) {
    const m = a.re.exec(t); if (!m) continue;
    const h = { i: m.index + (m[0][0] === ' ' ? 1 : 0), len: m[0].trim().length };
    const r = resolveTarget(a.target, lctx);
    if (r) { res.push({ ...r, i: h.i }); t = blank(t, h); }
  }
  const hm = HR.exec(t);
  if (hm) { const r = hromada(hm[1], hm[2]); if (r) res.push({ ...r, i: hm.index }); t = blank(t, { i: hm.index, len: hm[0].length }); }
  // вулиці: якщо поруч слово «вул./просп./пров.» тощо, або назва з кількох слів, або весь рядок — це назва
  const sh = hitsIn(t, GZ.streets, h => !NOTSTREET.test(wordBefore(t, h.i)) && !NOTSTREET.test(wordAfter(t, h.i, h.len)) && (TYPEW.test(wordBefore(t, h.i)) || TYPEW.test(wordAfter(t, h.i, h.len)) || h.multi) ||
    (isItem && h.len >= t.trim().length * 0.6 && !NOTSTREET.test(wordBefore(t, h.i)) && !NOTSTREET.test(wordAfter(t, h.i, h.len))));
  const groups = new Map();
  for (const h of sh) { const k = h.i + ':' + h.len; if (!groups.has(k)) groups.set(k, { h, c: [] }); groups.get(k).c.push(h.e); }
  for (const { h, c } of [...groups.values()].sort((a, b) => b.h.len - a.h.len)) {
    if (res.some(r => r.span && h.i < r.span[1] && r.span[0] < h.i + h.len)) continue;
    const s = nearestStreet(c, lctx);
    if (s) { res.push({ ...mk(s), i: h.i, span: [h.i, h.i + h.len] }); t = blank(t, h); }
  }
  // населені пункти, мікрорайони
  const ph = hitsIn(t, GZ.places, placeOk);
  const inH = o => !!(o.e.hrom && curHroms.has(o.e.hrom));
  const score = o => (/^(с|село|сел|смт|селище|селищ)$/.test(wordBefore(t, o.i)) && o.e.r >= 3 ? 1000 : 0) + (inH(o) ? 100 : 0) - km(o.e, lctx);
  for (const h of ph) { h.twins = ph.filter(o => o.i === h.i && o.len === h.len && norm(o.e.name) === norm(h.e.name)); h.dup = h.twins.some(o => o !== h && score(o) > score(h)); }
  for (const h of noOverlap(ph.filter(h => !h.dup), t)) {
    const tw = h.twins.filter(o => o !== h && km(o.e, lctx) < 40);
    if (tw.length) h.alts = [h, ...tw].map(o => ({ ...mk(o.e), bias: curHroms.size && !inH(o) ? 3 : 0 }));
    if (h.e.r >= 3 && res.some(r => km(r, h.e) < 8 && r.acc !== 'громада')) continue;  // уже є точніше місце в цьому місті
    res.push({ ...mk(h.e), alts: h.alts, i: h.i });
  }
  if (!res.length) for (const h of hitsIn(t, GZ.pois)) res.push({ ...mk(h.e), i: h.i });
  let pending = false;
  if (!res.length && isItem && T0.length >= 4 && T0.length <= 60) {
    const r = poiMatch(T0, lctx);
    if (r) res.push({ ...r, i: 0 });
    else {
      const br = (body.match(/\(([^)]{3,40})\)/) || [])[1];   // «с. Грушівка (Іллінка)» — у дужках офіційна назва, шукаємо її
      const q = (br && !/або|район|громад/i.test(br) ? br : body.replace(/\s*\([^)]*\)/g, '')).replace(/(^|\s)(с|смт|м|с-ще|сел)\.\s*/gi, '$1').replace(/(^|\s)МТГ(?=\s|$)/gi, '$1міська громада')
        .replace(/(^|\s)СТГ(?=\s|$)/gi, '$1селищна громада').replace(/(^|\s)(ОТГ|ТГ)(?=\s|$)/gi, '$1громада').trim();
      // Село/селище (є «с.», «смт» або назва зі складу громади) шукаємо саме по собі в межах району — не прив'язуючи до міста
      const nm = norm(q).replace(/ \(.*$/, '');
      const settl = /(^|\s)(с|смт|с-ще|сел|село|селище)\.?\s/i.test(body) || HROMS.some(h => h.members.has(nm));
      const q2 = !settl && lctx && lctx.name && !norm(q).includes(norm(lctx.name).slice(0, 5)) ? q + ', ' + lctx.name : q;   // «Медичний коледж, Нікополь»
      const key = norm(q2), lim = settl ? 45 : lctx && lctx.r >= 4 ? 8 : 12;
      if (geoKnown(key)) { const g = GEO[key]; if (g && g.lat != null && (!lctx || km(g, lctx) < lim)) res.push({ lat: g.lat, lon: g.lon, label: body.trim(), acc: g.src === 'Visicom' ? 'пошук Visicom' : 'пошук OSM', i: 0 }); }
      else { geocodeLater(key, q2, { base: q, settl, near: lctx && lctx.lat ? lctx : null }); pending = true; }
    }
  }
  res.sort((a, b) => a.i - b.i);
  return { locs: res.map(({ i, span, ...x }) => x), town: tw && !tw.e.amb ? tw.e : null, pending };
}

// ---------- Час «14:46» у повідомленні → мітка часу (за Києвом) ----------
let TZ = 'Europe/Kyiv'; try { new Intl.DateTimeFormat('en', { timeZone: TZ }); } catch { TZ = 'Europe/Kiev'; }
const FMT = new Intl.DateTimeFormat('en-GB', { timeZone: TZ, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' });
function kyivOffset(t) { const p = Object.fromEntries(FMT.formatToParts(new Date(t)).map(x => [x.type, x.value])); return Date.UTC(+p.year, p.month - 1, +p.day, +p.hour, +p.minute, +p.second) - Math.floor(t / 1000) * 1000; }
function itemTime(postT, hh, mm) {
  if (hh > 23 || mm > 59) return postT;
  const off = kyivOffset(postT), d = new Date(postT + off);
  let x = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), hh, mm) - off;
  if (x > Date.now() + 5 * 60000) x -= 864e5;
  if (x < postT - 12 * 3600e3) x += 864e5;
  return x;
}

// Яке одне місто/село названо в рядку (Покров і Покровське в одному слові — це одне); «Червоногр. СТГ» → Червоногригорівка
function townOfLine(l) {
  let t = norm(l);
  for (const h of hitsIn(t, GZ.points)) t = blank(t, h);          // «траса на Марганець» — не Марганець
  const m = HR.exec(t);
  if (m) { const hi = hromadaInfo(m[1], hrKind(m[2])); return hi && hi.centre && hi.centre.n ? hi.centre : hromadaTown(m[1], hrKind(m[2])); }
  const hs = noOverlap(hitsIn(t, GZ.towns, h => !h.e.amb), t);
  if (hs.length === 1) return hs[0].e;
  if (hs.length > 1) return undefined;                               // «Нікополь/Марганець» — заголовок, не контекст
  return null;
}
// ---------- Вибір маршруту серед усіх варіантів ----------
// Кожен неоднозначний пункт має кілька варіантів (дві СЕС, кілька кладовищ…). Перебираються ВСІ комбінації варіантів
// (динамічним програмуванням — результат той самий, що й при повному переборі, але миттєво) і береться найправдоподібніший
// маршрут: найкоротший, і такий, що дрон встигає пролетіти відстань за час між рядками.
const VMAX = { fpv: 120, mavic: 70, molniya: 150, lancet: 150, orlan: 150, zala: 100, supercam: 120, recon: 150, uav: 220, drone: 220, kab: 1000, missile: 5000, other: 200 };   // км/год
function bestPath(pts, type) {
  const n = pts.length; if (!pts.some(p => p.alts && p.alts.length > 1)) return;
  const C = pts.map(p => p.alts && p.alts.length > 1 ? p.alts : [p]), v = VMAX[type] || 200;
  const node = (c, i) => (c.bias || 0) - (typeof learnedBonus === 'function' ? learnedBonus(pts[i] && pts[i].nm, c) : 0);
  const step = (a, b, dt) => { const d = km(a, b), lim = v * Math.max(dt, 60000) / 3600e3 + 1; return d + (d > lim ? 50 + (d - lim) * 5 : 0); };
  const F = C.map(c => c.map(() => 0)), Bk = C.map(c => c.map(() => 0)), P = C.map(c => c.map(() => 0));
  C[0].forEach((c, j) => F[0][j] = node(c, 0));
  for (let i = 1; i < n; i++) C[i].forEach((c, j) => {
    let best = Infinity, bi = 0;
    C[i - 1].forEach((q, k) => { const x = F[i - 1][k] + step(q, c, pts[i].t - pts[i - 1].t); if (x < best) { best = x; bi = k; } });
    F[i][j] = best + node(c, i); P[i][j] = bi;
  });
  for (let i = n - 2; i >= 0; i--) C[i].forEach((c, j) => { Bk[i][j] = Math.min(...C[i + 1].map((q, k) => Bk[i + 1][k] + node(q, i + 1) + step(c, q, pts[i + 1].t - pts[i].t))); });
  const total = Math.min(...F[n - 1]);
  let j = F[n - 1].indexOf(total); const pick = [];
  for (let i = n - 1; i >= 0; i--) { pick[i] = j; j = P[i][j]; }
  pts.forEach((p, i) => {
    if (C[i].length < 2) return;
    const c = C[i][pick[i]];
    Object.assign(p, { lat: c.lat, lon: c.lon, label: c.label, acc: c.acc });
    // інший варіант, що дає майже такий самий маршрут (до +30 %) і лежить поруч — показуємо як «або»
    const close = C[i].filter((q, k) => k !== pick[i] && km(q, c) < 12 && F[i][k] + Bk[i][k] <= total * 1.3 + 1.5);
    if (close.length) { p.acc = 'неточно'; p.label += ' (або ' + close.slice(0, 2).map(q => q.label).join(', ') + ')'; }
  });
}

// Точка, до якої дрон фізично не міг долетіти (або «викид» далеко від обох сусідів), прибирається з маршруту
// й показується в /debug як сумнівна. Надійні точки (свої точки, вулиці, райони, села, міста) не прибираються.
// Межа району: точка далі ніж ~10 км за межами району — помилка розпізнавання (дрон «під Києвом»), не показуємо
const inRegion = x => x && x.lat >= S - 0.09 && x.lat <= N + 0.09 && x.lon >= W - 0.13 && x.lon <= E + 0.13 && !leftBank(x);
// Правий (наш) берег як багатокутник: лінія з налаштувань, продовжена на південь і на схід, і далека північ/захід
const RIGHT = (() => { const l = Array.isArray(loc.reservoir) && loc.reservoir.length > 1 ? loc.reservoir.map(q => [+q[0], +q[1]]) : null;
  if (!l) return null; const f = l[0], e = l[l.length - 1];
  const poly = [[f[0] - 1, f[1]], ...l, [e[0], e[1] + 1], [N + 1, e[1] + 1], [N + 1, W - 1], [f[0] - 1, W - 1]]; poly.push(poly[0]); return poly; })();
function leftBank(x) {   // на південь від середини водосховища більш ніж на ~2,5 км
  if (!x || x.acc === 'водосховище' || typeof RIVER === 'undefined' || !RIVER.length) return false;
  const q = nearestOnRiver(x); if (!q || q.d >= 25 || q.d <= 2.8) return false;
  if (RIGHT) return !pip(x, [RIGHT]);   // своя лінія: правий берег — усе на захід/північ від неї (і там, де водосховище повертає на південь)
  return x.lat < q.lat - 0.025;
}
// Стрибок, якого дрон фізично не міг зробити за цей час (з запасом на неточність часу в каналі)
const tooFar = (a, b, type) => km(a, b) > (VMAX[type] || 200) * Math.max(Math.abs(a.t - b.t), 60000) / 3600e3 * 1.3 + 4;
const SURE = new Set(['точка', 'вулиця', 'район', 'траса', 'село', 'місто', 'громада', 'центр', 'водосховище']);
function dropOutliers(tr, dbg, unres) {
  const v = VMAX[tr.type] || 200;
  for (let pass = 0; pass < 3 && tr.pts.length > 1; pass++) {
    // Із двох точок, між якими «неможливий стрибок», прибираємо ту, без якої маршрут стає нормальним
    // (а не просто першу по черзі): «ЗОШ №12 → Вакулове» — прибрати Вакулове, а не школу.
    const lim = (a, b) => v * Math.max(Math.abs(a.t - b.t), 60000) / 3600e3 + 2;
    const cand = [];
    tr.pts.forEach((p, i) => {
      if (SURE.has(p.acc) && !p.src) return;   // з додаткових баз (GeoNames/Wikidata) — можна прибрати
      const pr = tr.pts[i - 1], nx = tr.pts[i + 1], nb = [pr, nx].filter(Boolean);
      const excess = nb.reduce((a, q) => a + Math.max(0, km(p, q) - lim(p, q)), 0);
      const spike = nb.length === 2 && km(pr, nx) < 6 && nb.every(q => km(p, q) > 8);
      const lone = nb.length === 1 && km(p, nb[0]) > 12;
      if (!(excess > 0 || spike || lone)) return;
      const fixes = !(pr && nx) || km(pr, nx) <= lim(pr, nx);          // без цієї точки сусіди узгоджені
      const far = tr.pts.filter(q => q !== p).every(q => km(p, q) > 6) ? 1 : 0;   // далеко від усіх інших точок
      cand.push({ i, score: (fixes ? 100 : 0) + far * 50 + (/село|н\.п|місто/.test(p.acc) ? 5 : 0) + Math.min(excess, 40) });
    });
    if (!cand.length) {
      // Обидві точки «надійні» (точка/вулиця/село), але стрибок неможливий: не стрибаємо маркером —
      // сумнівну точку відкладаємо окремо (показується «?» на карті), маршрут іде по узгоджених точках.
      const firm = p => ['точка', 'вулиця', 'район', 'траса', 'село'].includes(p.acc);
      let q = -1;
      for (let i = 1; i < tr.pts.length; i++) if (firm(tr.pts[i]) && firm(tr.pts[i - 1]) && tooFar(tr.pts[i - 1], tr.pts[i], tr.type)) {
        const a = tr.pts[i - 1], b = tr.pts[i], others = tr.pts.filter(x => x !== a && x !== b);
        const farA = others.length && others.every(x => km(x, a) > 8), farB = !others.length || others.every(x => km(x, b) > 8);
        q = farA && !farB ? i - 1 : i; break;
      }
      if (q < 0) break;
      const d = tr.pts.splice(q, 1)[0];
      (tr.doubt = tr.doubt || []).push(d);
      dbg.push([d.label, 'сумнівно: не збігається з маршрутом — показано окремо «?»']);
      if (QC) QC.push({ name: d.raw || d.label, status: 'під питанням', guess: 'неможливий стрибок: ' + d.label, near: [tr.pts[q - 1], tr.pts[q]].filter(Boolean) });
      continue;
    }
    const bad = cand.sort((a, b) => b.score - a.score)[0].i;
    const p = tr.pts.splice(bad, 1)[0];
    dbg.push([p.label, 'прибрано: неможливий стрибок маршруту (' + p.acc + ')']); if (QC) QC.push({ name: p.raw || p.label, status: 'під питанням', guess: 'прибрано з маршруту: було ' + p.label, near: [tr.pts[bad - 1], tr.pts[bad]].filter(Boolean) }); unres.push(p.label.split(',')[0]);
  }
}

// ---------- Розбір повідомлення каналу ----------
// Формат: «🔴 Загроза FPV» + рядки «⬜ 14:46 с. Добра Надія» (нові зверху), «🔺» — поточне місце,
// «🟢 … Впав / Сигнал зник» — загроза завершена. Також розуміє звичайний текст («3 шахеди курсом на Марганець»).
const posts = new Map(), chanCtx = new Map();
function parsePost(post, postT, text) {
  const ch = post.split('/')[0];
  const lines = text.split('\n').map(s => s.trim()).filter(Boolean);
  if (/обмин(у|ом)? полонен|обмин полон|повернул\S* додому|звильнен\S* з полону|з полону повернул/.test(norm(text))) return { tracks: [], dbg: [[lines[0] || '', 'новина (не загроза) — не показується']], unres: [], pending: false };
  if (isDigest(text, lines)) return { tracks: [], dbg: [[lines[0] || '', 'підсумок / статистика — не показується']], unres: [], pending: false };
  let ctx = null;
  for (const l of lines) { const tw = townOfLine(l); if (tw) { ctx = tw; break; } }
  const cc = chanCtx.get(ch);
  if (ctx) { if (!cc || postT >= cc.t) chanCtx.set(ch, { town: ctx, t: postT }); }
  else if (cc && Math.abs(postT - cc.t) < 3 * 3600e3) ctx = cc.town;
  ctx = ctx || DEF;
  const lineTown = lines.map(townOfLine);
  curHroms = new Set();   // громади, названі в повідомленні (явно «… СТГ» або через місто/село)
  for (const l of lines) { const m = HR.exec(norm(l)); if (m) { const hi = hromadaInfo(m[1], hrKind(m[2])); if (hi) curHroms.add(hi.key); } }
  for (const tw of lineTown) if (tw && tw.hrom) curHroms.add(tw.hrom);
  const hint = lines.filter((l, k) => lineTown[k] !== undefined).map(norm).join(' ') + ' ' + norm(DEF.name || '');
  const ctxAt = k => { for (let d = 0; d < lines.length; d++) { if (lineTown[k - d]) return lineTown[k - d]; if (lineTown[k + d]) return lineTown[k + d]; } return ctx; };
  const tracks = [], dbg = [], unres = [];
  const lineLoc = [];
  QC = []; const twn = k => { const c = tm0 => (tm0 && tm0.name) || ''; return c(lineTown[k] || ctxAt(k) || ctx); };
  let cur = null, pending = false;
  const newTrack = (type, status, header) => { cur = { type, status, count: 1, pts: [], header: header || '' }; tracks.push(cur); return cur; };
  const addPt = (tr, x, at, isCur) => { const l = tr.pts[tr.pts.length - 1]; if (!l || l.label !== x.label) tr.pts.push({ ...x, t: at, cur: !!isCur }); };
  for (let li = 0; li < lines.length; li++) {
    const raw = lines[li];
    const st0 = /🟢|✅|☑/u.test(raw) ? 'ended' : /🔴|🟠|🟡|🚨|⚠|❗|‼/u.test(raw) ? 'active' : null;
    const s = raw.replace(/^[^\p{L}\p{N}]+/u, '').trim();
    const tm = s.match(/^(\d{1,2})[:.](\d{2})\s*[-–—:]?\s*(.*)$/);
    const body = (tm ? tm[3] : s).trim(), nb = norm(body);
    if (!nb) continue;
    const ty = typeOf(nb), isEnd = END.test(nb), isSkip = SKIP.test(nb);
    const at = (tm ? itemTime(postT, +tm[1], +tm[2]) : postT) + (lines.length - li) * 50;
    if (isEnd && !(ty && !tm)) { if (cur && !cur.skip) { cur.status = 'ended'; cur.lastT = Math.max(cur.lastT || 0, at); } dbg.push([raw, 'завершення загрози']); continue; }
    if (!tm && SKIPSEC.test(nb)) { cur = { skip: true }; dbg.push([raw, 'розділ не показується (артилерія / наші сили)']); continue; }
    if (cur && cur.skip && !(ty && !tm)) { dbg.push([raw, 'не показується']); continue; }
    if (isSkip) { dbg.push([raw, 'не показується (влучання/наслідки/ППО/наші сили)']); continue; }
    if (!tm && ty) {
      const L = isEnd ? { locs: [] } : locate(body, false, ctx, hint);
      if (L.town) ctx = L.town;
      if (L.locs.length) {   // звичайний текст з місцем
        const groups = DIRW.test(nb) && L.locs.length > 1 ? [L.locs] : L.locs.map(x => [x]);
        for (const g of groups) { const tr = newTrack(ty, st0 || 'active', body); tr.count = countOf(nb); g.forEach((x, k) => addPt(tr, x, at + k, k === g.length - 1)); }
        dbg.push([raw, TYPESN[ty] + ' → ' + L.locs.map(x => x.label + ' (' + x.acc + ')').join(', ')]);
      } else {               // заголовок «Загроза FPV»
        newTrack(ty, st0 || (isEnd ? 'ended' : 'active'), body).count = countOf(nb);
        dbg.push([raw, 'заголовок: ' + TYPESN[ty] + (cur.status === 'ended' ? ' (завершено)' : '')]);
      }
      continue;
    }
    if (!tm && !cur) { dbg.push([raw, '—']); continue; }
    if (/^(транзит|напрям|в напрям|у напрям|курс|курсом|в бик|у бик|в сторону|у сторону|рухаеться на|рухаеться в|летить на|летить в|прямуе)/.test(nb)) {
      if (!cur || cur.skip) newTrack(ty || cfg.defaultType || 'other', st0 || 'active');
      const tgtTxt = body.replace(/^\s*(транзит(ом)?|напрям(ок|ку)|в напрямку|у напрямку|курс(ом)?|в бік|у бік|в сторону|у сторону|рухається|летить|прямує)\s*(на|до|в|у)?\s*[-–—:]?\s*/i, '').trim();
      const LT = tgtTxt ? locate(tgtTxt, true, tm ? ctxAt(li) : ctx, hint) : { locs: [] };
      const g = LT.locs[0];
      cur.toward = { label: (g && inRegion(g) ? g.label : tgtTxt.replace(/^м\.?\s*/i, '')) || 'невідомо', ...(g && inRegion(g) ? { lat: g.lat, lon: g.lon } : {}), transit: /^транзит/.test(nb) || !(g && inRegion(g)), t: at };
      cur.lastT = Math.max(cur.lastT || 0, at);
      dbg.push([raw, 'напрямок руху → ' + cur.toward.label + (cur.toward.transit ? ' (транзит, за межі району)' : '') + ' — не позиція']);
      continue;
    }
    if (!cur || cur.skip) newTrack(ty || cfg.defaultType || 'other', st0 || 'active');
    const bodyMain = body.replace(/\([^)]*\)/g, ' ').replace(/\s+/g, ' ').trim() || body;
    let L = locate(bodyMain, !!tm, tm ? ctxAt(li) : ctx, hint);
    if (!L.locs.length && bodyMain !== body) { const inner = (body.match(/\(([^)]*)\)/) || [])[1]; if (inner) { const L2 = locate(inner, !!tm, tm ? ctxAt(li) : ctx, hint); if (L2.locs.length) L = L2; } }
    if (L.town) ctx = L.town;
    if (L.vague) { dbg.push([raw, 'загальне місце — без точки']); continue; }
    cur.lastT = Math.max(cur.lastT || 0, at);
    if (L.locs.length && !inRegion(L.locs[0])) { const alt = L.locs.find(inRegion);
      if (alt) L.locs = [alt, ...L.locs.filter(x => x !== alt)];
      else { dbg.push([raw, 'поза районом — відкинуто: ' + L.locs[0].label]); QC.push({ name: body, town: twn(li), li, status: 'під питанням', guess: 'знайдено поза районом: ' + L.locs[0].label, sample: raw }); L.locs = []; continue; } }
    if (L.locs.length) { addPt(cur, { ...L.locs[0], raw: body, nm: norm(mainName(body)).slice(0, 40) }, at, /🔺|▲|📍|➡|🔻/u.test(raw)); lineLoc[li] = L.locs[0]; dbg.push([raw, '→ ' + L.locs[0].label + ' (' + L.locs[0].acc + ')']);
      if (L.locs[0].src || /^пошук/.test(L.locs[0].acc)) QC.push({ name: body, town: twn(li), li, status: 'під питанням', guess: L.locs[0].label + ' (' + (L.locs[0].src || L.locs[0].acc) + ')', sample: raw }); }
    else if (tm) { pending = pending || L.pending; unres.push(body); if (!L.pending) QC.push({ name: body, town: twn(li), li, status: 'не знайдено', sample: raw }); (cur.unres = cur.unres || []).push(body); dbg.push([raw, L.pending ? 'шукаю в OpenStreetMap…' : 'НЕ ЗНАЙДЕНО']); }
    else dbg.push([raw, '—']);
  }
  const onSeg = (p, a, b) => { const kx = Math.cos(a.lat * R), dx = (b.lon - a.lon) * kx, dy = b.lat - a.lat;
    let u = ((p.lon - a.lon) * kx * dx + (p.lat - a.lat) * dy) / (dx * dx + dy * dy || 1); u = Math.max(0, Math.min(1, u));
    return { lat: a.lat + dy * u, lon: a.lon + (b.lon - a.lon) * u }; };
  const out = tracks.filter(tr => tr.pts.length).map((tr, k) => {
    tr.pts.sort((a, b) => (a.cur - b.cur) || (a.t - b.t));
    tr.pts.forEach((p, j) => {
      if (!p.seg) return;
      const nb = [tr.pts[j - 1], tr.pts[j + 1]].filter(q => q && !q.seg);
      if (nb.length) Object.assign(p, onSeg({ lat: nb.reduce((a, q) => a + q.lat, 0) / nb.length, lon: nb.reduce((a, q) => a + q.lon, 0) / nb.length }, p.seg[0], p.seg[1]));
    });
    bestPath(tr.pts, tr.type);
    dropOutliers(tr, dbg, unres);
    tr.pts = tr.pts.filter((p, i) => i === 0 || p.cur || !['місто', 'громада'].includes(p.acc) || !tr.pts.slice(0, i).some(q => km(q, p) < 10));
    startOverWater(tr);
    // «Мирівська СТГ», «Томаківська СТГ» тощо — це лише назва громади, а не місце дрона. Центр громади може бути
    // за 20+ км від реальних точок, тож лінію з нього не малюємо, якщо далі є конкретне місце.
    while (tr.pts.length > 1 && tr.pts[0].acc === 'громада') tr.pts.shift();
    // «Нікополь», «Покровська СТГ» посеред маршруту — це підказка, де шукати, а не місце дрона: центр міста дає зиґзаґ
    tr.pts = tr.pts.filter((p, i, a) => i === 0 || i === a.length - 1 || !['місто', 'громада'].includes(p.acc));
    // одне й те саме місце двічі поспіль — одна точка
    tr.pts = tr.pts.filter((p, i, a) => i === 0 || p.label !== a[i - 1].label);
    // сумнівні «?» далеко від маршруту (інша громада, збіг назви) — не показуємо зовсім
    if (tr.doubt) tr.doubt = tr.doubt.filter(d => tr.pts.some(p => km(p, d) < 8));
    tr.pts = tr.pts.map(({ seg, alts, hrom, raw, ...p }) => p);
    const doubt = (tr.doubt || []).map(({ seg, alts, hrom, raw, ...p }) => p);
    return { id: post + '#' + k, type: tr.type, status: tr.status, count: tr.count, t: tr.status === 'ended' ? Math.max(tr.pts[tr.pts.length - 1].t, tr.lastT || 0) : tr.pts[tr.pts.length - 1].t, pts: tr.pts,
      header: tr.header, src: ch, link: 'https://t.me/' + post, ...(doubt.length ? { doubt } : {}), ...(tr.toward ? { toward: tr.toward } : {}) };
  });
  // Загроза є, але жодного місця не вдалося визначити — все одно показуємо (у списку, без точки на карті),
  // щоб карта ніколи не «мовчала», коли канал пише про загрозу.
  tracks.filter(tr => !tr.skip && !tr.pts.length && tr.type).forEach((tr, k) => {
    out.push({ id: post + '#n' + k, type: tr.type, status: tr.status, count: tr.count, t: tr.lastT || postT, pts: [], nopos: true,
      lines: (tr.unres || []).slice(0, 4), header: tr.header, src: ch, link: 'https://t.me/' + post, ...(tr.toward ? { toward: tr.toward } : {}) });
  });
  for (const q of QC) if (!q.near && q.li != null) {   // сусідні знайдені рядки того ж допису — щоб було зрозуміло, де шукати
    const vg = x => ['місто', 'громада', 'водосховище', 'центр'].includes(x.acc);   // загальні місця — лише якщо нічого точнішого
    const find = (from, step) => { let fb = null; for (let k = from; k >= 0 && k < lines.length; k += step) if (lineLoc[k]) { if (!vg(lineLoc[k])) return lineLoc[k]; fb = fb || lineLoc[k]; } return fb; };
    const a = find(q.li - 1, -1), b = find(q.li + 1, 1);     // вище = пізніше, нижче = раніше
    q.near = [b, a].filter(Boolean);
  }
  const qs = QC; QC = null; noteQ(post, qs);
  return { tracks: out, dbg, unres, pending };
}
const TYPESN = { kab: 'КАБ', missile: 'ракета', fpv: 'FPV', molniya: 'Молнія', lancet: 'Ланцет', orlan: 'Орлан', zala: 'ZALA', supercam: 'Supercam', mavic: 'Мавік/скиди', drone: 'шахед', recon: 'розвідник', uav: 'БпЛА (тип не визначено)', other: 'загроза' };

// ---------- Читання каналу (публічна веб-версія t.me/s/…) ----------
function clean(h) {
  return h.replace(/<br\s*\/?>/g, '\n').replace(/<[^>]+>/g, '')
    .replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&')
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/[ \t]+/g, ' ').replace(/\s*\n\s*/g, '\n').trim();
}
const chStat = {};
// Записати допис (з веб-сторінки або з Telegram API). Повертає true, якщо щось змінилось.
function ingest(ch, id, t, text, via) {
  const post = ch + '/' + id, old = posts.get(post);
  if (!t || !text || Date.now() - t > TTL) return false;
  if (old && via === 'web' && old.via === 'api' && apiOK()) return false;      // API свіжіший — веб-копію не слухаємо
  if (old && old.text === text && !old.dirty) { if (via === 'api') old.via = 'api'; return false; }
  posts.set(post, { t, text, ch, ...parsePost(post, t, text), dirty: false, via,
    changed: old && old.text !== text ? Date.now() : (old ? old.changed : Date.now()),
    edits: (old ? old.edits || 0 : 0) + (old && old.text !== text ? 1 : 0) });
  return true;
}
async function poll(ch) {
  try {
    const r = await fetch('https://t.me/s/' + ch + '?_=' + Date.now(), { cache: 'no-store', headers: { 'user-agent': 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15', 'accept-language': 'uk,ru;q=0.8', 'cache-control': 'no-cache', pragma: 'no-cache' },
      signal: AbortSignal.timeout(20000) });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const html = await r.text();
    if (!/tgme_widget_message/.test(html)) throw new Error('канал не знайдено або в нього вимкнено веб-перегляд');
    let n = 0; const seenIds = [];
    for (const part of html.split('data-post="').slice(1)) {
      const post = part.slice(0, part.indexOf('"')), id = +post.split('/')[1];
      seenIds.push(id);
      const t = Date.parse((part.match(/<time[^>]*datetime="([^"]+)"/) || [])[1]);
      const m = part.match(/js-message_text[^>]*>([\s\S]*?)<\/div>/);
      if (!t || !m || Date.now() - t > TTL) continue;
      n++;
      if (ingest(ch, id, t, clean(m[1]), 'web')) bump();
    }
    if (seenIds.length > 3 && !apiOK()) {
      const lo = Math.min(...seenIds), ids = new Set(seenIds);
      for (const k of [...posts.keys()]) { const [c, id] = k.split('/'); if (c === ch && +id > lo && !ids.has(+id)) posts.delete(k); }
    }
    chStat[ch] = { ok: true, at: Date.now(), posts: n, every: POLL / 1000, via: apiOK() ? 'API + веб' : 'веб' };
    return true;
  } catch (e) { chStat[ch] = { ok: false, at: Date.now(), err: e.message }; log(ch, e.message); return false; }
}
// Опитування кожні POLL мс; якщо Telegram відповідає помилкою (напр. 429 «забагато запитів»),
// інтервал для цього каналу подвоюється до 60 с, а після успіху знову стає звичайним.
async function pollLoop(ch, delay = POLL) {
  const t0 = Date.now(), ok = await poll(ch);
  const next = ok ? POLL + Math.floor(Math.random() * 500) : Math.min(60000, Math.max(POLL, delay) * 2);   // невеликий розкид, щоб не виглядати як бот
  if (!ok) chStat[ch].retryIn = next / 1000;
  setTimeout(() => pollLoop(ch, next), Math.max(0, next - (Date.now() - t0)));
}
setInterval(() => { for (const [k, p] of posts) if (Date.now() - p.t > TTL + 30 * 60000) posts.delete(k); }, 60000);

// ---------- Telegram API (акаунт користувача) ----------
// Читає канали як звичайний застосунок Telegram: нові дописи і ПРАВКИ приходять одразу.
// Потрібно: package.json з бібліотекою "telegram", у Render → Environment: TG_API_ID, TG_API_HASH, а після входу на /login — TG_SESSION.
// Якщо чогось немає — карта працює як раніше, через веб-сторінки t.me/s.
const TG = { id: +process.env.TG_API_ID || 0, hash: process.env.TG_API_HASH || '', session: process.env.TG_SESSION || '',
  lib: null, client: null, ok: false, at: 0, err: '', ents: {}, login: null };
try { TG.lib = require('telegram'); } catch { TG.err = 'бібліотека telegram не встановлена (потрібен package.json і Build Command: npm install)'; }
function apiOK() { return TG.ok && Date.now() - TG.at < 120000; }
let bump = () => { };
function tgClient(session) {
  const { TelegramClient } = TG.lib, { StringSession } = require('telegram/sessions');
  const c = new TelegramClient(new StringSession(session || ''), TG.id, TG.hash, { connectionRetries: 1e9, retryDelay: 3000, autoReconnect: true });
  try { c.setLogLevel('error'); } catch { }
  return c;
}
function tgIngest(ch, m) {
  if (!m || !m.id) return false;
  return ingest(ch, m.id, (m.date || 0) * 1000, String(m.message || '').replace(/[ \t]+/g, ' ').replace(/\s*\n\s*/g, '\n').trim(), 'api');
}
async function tgSync(ch) {      // повна звірка останніх дописів (на випадок пропущених оновлень і видалень)
  const msgs = await TG.client.getMessages(TG.ents[ch], { limit: 40 });
  let ch1 = false; const ids = new Set();
  for (const m of msgs) { ids.add(m.id); if (tgIngest(ch, m)) ch1 = true; }
  if (ids.size > 3) {
    const lo = Math.min(...ids);
    for (const k of [...posts.keys()]) { const [c, id] = k.split('/'); if (c === ch && +id > lo && !ids.has(+id)) { posts.delete(k); ch1 = true; } }
  }
  return ch1;
}
async function tgStart() {
  if (!TG.lib || !TG.id || !TG.hash) { if (TG.lib) TG.err = 'не вказано TG_API_ID / TG_API_HASH'; return; }
  if (!TG.session) { TG.err = 'не виконано вхід — відкрий /login'; return; }
  try {
    if (TG.client) { try { await TG.client.disconnect(); } catch { } }
    TG.client = tgClient(TG.session);
    await TG.client.connect();
    if (!(await TG.client.checkAuthorization())) throw new Error('сесія недійсна — увійди знову на /login і онови TG_SESSION');
    const { Api } = TG.lib, byId = {};
    for (const ch of CHANNELS) {
      const e = await TG.client.getEntity(ch);
      TG.ents[ch] = e; byId[String(e.id)] = ch;
      if (e.left !== false) { try { await TG.client.invoke(new Api.channels.JoinChannel({ channel: e })); } catch (er) { log('join', ch, er.message); } }
    }
    const chOf = m => byId[String(m && m.peerId && m.peerId.channelId)];
    const { NewMessage } = require('telegram/events'), { EditedMessage } = require('telegram/events/EditedMessage');
    const on = ev => { const m = ev.message, ch = chOf(m); if (ch && tgIngest(ch, m)) { TG.at = Date.now(); bump(); } };
    TG.client.addEventHandler(on, new NewMessage({}));
    TG.client.addEventHandler(on, new EditedMessage({}));
    TG.ok = true; TG.err = '';
    const loop = async () => {
      try { let c = false; for (const ch of CHANNELS) if (await tgSync(ch)) c = true; TG.at = Date.now(); TG.ok = true; TG.err = ''; if (c) bump(); }
      catch (e) { TG.err = e.message; const w = +(String(e.message).match(/wait of (\d+)/i) || [])[1]; if (w) return setTimeout(loop, (w + 2) * 1000); }
      setTimeout(loop, 15000);
    };
    loop();
    log('Telegram API: підключено, канали:', CHANNELS.join(', '));
  } catch (e) { TG.ok = false; TG.err = e.message; log('Telegram API:', e.message); setTimeout(tgStart, 60000); }
}
setTimeout(tgStart, 500);
function loginPage(msg, step, extra = '') {
  const f = {
    key: `<label>api_hash (з my.telegram.org — як пароль, щоб чужі не увійшли)</label><input name="key" type="password" required>
<label>Номер телефону акаунта, наприклад +380…</label><input name="phone" type="tel" required><button>Надіслати код</button>`,
    code: `<label>Код, який прийшов у Telegram</label><input name="code" inputmode="numeric" autocomplete="one-time-code" required>
<label>Хмарний пароль (двоетапна перевірка), якщо є</label><input name="pw" type="password"><button>Увійти</button>`,
    done: '' }[step];
  return `<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><meta charset="utf-8"><title>Вхід у Telegram</title>
<style>body{font:16px -apple-system,system-ui;background:#0f1117;color:#e8e8ee;margin:0;padding:20px;max-width:520px}input,textarea{width:100%;box-sizing:border-box;font:16px monospace;padding:12px;border-radius:10px;border:1px solid #333;background:#1a1d26;color:#fff;margin:6px 0 14px}
button{width:100%;padding:14px;border:0;border-radius:12px;background:#2f7cf6;color:#fff;font-size:17px}label{color:#9a9bb0;font-size:14px}.m{background:#1a1d26;padding:12px;border-radius:10px;margin-bottom:16px}</style>
<h2>Вхід у Telegram для карти</h2>${msg ? `<div class="m">${msg}</div>` : ''}${f ? `<form method="post">${f}</form>` : ''}${extra}`;
}
function readBody(req) { return new Promise(r => { let b = ''; req.on('data', d => { b += d; if (b.length > 1e4) req.destroy(); }); req.on('end', () => r(Object.fromEntries(new URLSearchParams(b)))); }); }
async function handleLogin(req, res) {
  const send = h => { res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' }); res.end(h); };
  if (!TG.lib) return send(loginPage('❌ ' + esc(TG.err), 'done'));
  if (!TG.id || !TG.hash) return send(loginPage('❌ Спершу додай у Render → Environment змінні <b>TG_API_ID</b> і <b>TG_API_HASH</b>.', 'done'));
  if (apiOK()) return send(loginPage('✅ Сервер уже підключений до Telegram. Нічого робити не треба.', 'done'));
  if (req.method !== 'POST') return send(loginPage(TG.login ? 'Код уже надіслано. Введи його нижче.' : '', TG.login ? 'code' : 'key'));
  const b = await readBody(req), { Api } = TG.lib;
  try {
    if (b.key !== undefined) {
      if (b.key.trim() !== TG.hash) return send(loginPage('❌ Невірний api_hash.', 'key'));
      const c = tgClient(''); await c.connect();
      const phone = b.phone.replace(/[^\d+]/g, '');
      const r = await c.sendCode({ apiId: TG.id, apiHash: TG.hash }, phone);
      TG.login = { c, phone, hash: r.phoneCodeHash, at: Date.now() };
      return send(loginPage('📩 Код надіслано в Telegram (у чат «Telegram» на цьому акаунті).', 'code'));
    }
    const L = TG.login;
    if (!L || Date.now() - L.at > 10 * 60000) { TG.login = null; return send(loginPage('Час вийшов — почни спочатку.', 'key')); }
    try { await L.c.invoke(new Api.auth.SignIn({ phoneNumber: L.phone, phoneCodeHash: L.hash, phoneCode: String(b.code).trim() })); }
    catch (e) {
      if (!/SESSION_PASSWORD_NEEDED/.test(e.errorMessage || e.message)) throw e;
      if (!b.pw) return send(loginPage('🔒 На акаунті є хмарний пароль. Введи код ще раз і пароль.', 'code'));
      await L.c.signInWithPassword({ apiId: TG.id, apiHash: TG.hash }, { password: async () => b.pw, onError: async er => { throw er; } });
    }
    const ses = L.c.session.save(); TG.login = null;
    try { await L.c.disconnect(); } catch { }
    TG.session = ses; setTimeout(tgStart, 1000);
    return send(loginPage('✅ Вхід виконано! Сервер уже читає канали через API.<br><br>Щоб вхід не злетів після перезапуску: <b>скопіюй рядок нижче</b> і додай у Render → Environment змінну <b>TG_SESSION</b> з цим значенням. Нікому його не показуй — це як ключ від акаунта.', 'done',
      `<textarea rows="8" readonly onclick="this.select()">${esc(ses)}</textarea><button onclick="navigator.clipboard.writeText(document.querySelector('textarea').value);this.textContent='Скопійовано ✓'">Скопіювати</button>`));
  } catch (e) {
    const m = e.errorMessage || e.message;
    const ua = { PHONE_CODE_INVALID: 'невірний код', PHONE_CODE_EXPIRED: 'код застарів — почни спочатку', PASSWORD_HASH_INVALID: 'невірний хмарний пароль', PHONE_NUMBER_INVALID: 'невірний номер' }[m];
    if (/EXPIRED/.test(m)) TG.login = null;
    return send(loginPage('❌ ' + esc(ua || m), TG.login ? 'code' : 'key'));
  }
}

// ---------- Завантаження бази OSM через телефон ----------
// Якщо Overpass не віддає дані серверу Render (спільні IP часто блокуються), базу завантажує браузер телефона
// (інша мережа) і пересилає серверу. Сервер зберігає її в Telegram — робиться один раз.
function importPage() {
  return `<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><meta charset="utf-8"><title>База OSM</title>
<style>body{font:16px -apple-system,system-ui;background:#0f1117;color:#e8e8ee;margin:0;padding:20px;max-width:560px}input{width:100%;box-sizing:border-box;font:16px monospace;padding:12px;border-radius:10px;border:1px solid #333;background:#1a1d26;color:#fff;margin:6px 0 14px}
button{width:100%;padding:14px;border:0;border-radius:12px;background:#2f7cf6;color:#fff;font-size:17px}label{color:#9a9bb0;font-size:14px}#log{white-space:pre-wrap;background:#1a1d26;padding:12px;border-radius:10px;margin-top:16px;font-size:14px;line-height:1.5}</style>
<h2>Завантажити базу OSM через телефон</h2>
<p style="color:#9a9bb0">Займе 1–5 хв. Не закривай сторінку і не блокуй телефон, поки не з'явиться ✅. Краще через Wi-Fi.</p>
<label>api_hash (з my.telegram.org — як пароль)</label><input id="k" type="password">
<button id="go">Почати</button><div id="log"></div>
<script>
const EPS=${JSON.stringify(OVERPASS)}, P=${JSON.stringify(OSM_SMALL)}, BQ=${JSON.stringify(BQ)};
const L=t=>{document.getElementById('log').textContent+=t+'\\n'};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function q(name,query,tries){for(let a=0;a<tries;a++){for(const ep of EPS){try{L('⏳ '+name+' ← '+new URL(ep).host);
  const r=await fetch(ep,{method:'POST',body:'data='+encodeURIComponent(query),headers:{'content-type':'application/x-www-form-urlencoded'}});
  const t=await r.text(); if(!r.ok||t.trim()[0]==='<')throw new Error('сервер зайнятий'+(r.ok?'':' ('+r.status+')')); const j=JSON.parse(t);L('   ✓ '+(j.elements||[]).length+' записів');return j.elements||[];}
  catch(e){L('   ✗ '+e.message);await sleep(4000)}} L('   … чекаю 15 с і пробую ще');await sleep(15000);} return null;}
document.getElementById('go').onclick=async()=>{const b=document.getElementById('go');b.disabled=true;b.textContent='Завантажую…';
 try{const base=[],miss=[];
  for(const [name,query,need] of P){const e=await q(name,query,need?4:2); if(e)base.push(...e); else if(need)throw new Error('не вдалося: '+name); else {miss.push(name);L('   ⚠ пропускаю: '+name);}}
  const bnd=await q('межі громад',BQ,3)||[]; if(!bnd.length)miss.push('межі громад');
  if(miss.length)L('⚠ Не завантажилось: '+miss.join(', ')+'. Решту збережу — можна буде повторити пізніше.');
  L('⏳ надсилаю на сервер…');const r=await fetch('api/osm-upload',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({key:document.getElementById('k').value.trim(),base,bnd})});
  const j=await r.json(); if(!j.ok)throw new Error(j.err); L('✅ Готово! Населених пунктів: '+j.places+', вулиць: '+j.streets+", об'єктів: "+j.pois+', меж громад: '+j.hroms+'. Можна закривати.');b.textContent='Готово';}
 catch(e){L('❌ '+e.message);b.disabled=false;b.textContent='Спробувати ще раз';}};
</script>`;
}
// ---------- Відгуки бета-тесту: приходять власнику в Telegram («Збережені») з позначкою #відгук_карта ----------
const FFILE = path.join(DIR, 'feedback.json');
let FEED = { n: 0, list: [], queue: [] }, feedDirty = false;
setTimeout(async () => { try { const f = await readCache(FFILE); if (f && f.list) FEED = { n: Math.max(f.n || 0, FEED.n), list: f.list.concat(FEED.list).slice(-300), queue: (f.queue || []).concat(FEED.queue) }; } catch { } }, 6000);
const fbRate = new Map();
async function feedFlush() {
  if (!FEED.queue.length || !apiOK()) return;
  while (FEED.queue.length) {
    const f = FEED.queue[0];
    try { await TG.client.sendMessage('me', { message: f.msg }); FEED.queue.shift(); feedDirty = true; }
    catch (e) { log('відгук → Telegram', e.message); break; }
  }
}
setInterval(() => { feedFlush().catch(() => { }); if (feedDirty) { feedDirty = false; writeCache(FFILE, FEED); } }, 60000);
async function handleFeedback(req, res) {
  const out = (o, c = 200) => { res.writeHead(c, { 'content-type': 'application/json; charset=utf-8' }); res.end(JSON.stringify(o)); };
  try {
    if (req.method !== 'POST') return out({ ok: false }, 405);
    const ip = String(req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').split(',')[0].trim(), now = Date.now();
    const hist = (fbRate.get(ip) || []).filter(t => now - t < 10 * 60000);
    if (hist.length >= 5) return out({ ok: false, err: 'Забагато відгуків поспіль — спробуйте за кілька хвилин' }, 429);
    const b = JSON.parse(await readRaw(req, 2e4) || '{}');
    const clean = (x, n) => String(x || '').replace(/[\u0000-\u0008\u000b-\u001f]/g, '').trim().slice(0, n);
    const text = clean(b.text, 2000), kind = ({ bug: '🐞 Помилка', idea: '💡 Пропозиція', other: '💬 Інше' })[b.kind] || '💬 Інше';
    if (text.length < 3) return out({ ok: false, err: 'Напишіть хоча б кілька слів' }, 400);
    hist.push(now); fbRate.set(ip, hist); if (fbRate.size > 5000) fbRate.clear();
    FEED.n++;
    const contact = clean(b.contact, 120), ver = clean(b.ver, 40), dev = clean(b.dev, 80);
    const msg = `#відгук_карта №${FEED.n} · ${kind}\n${new Date().toLocaleString('uk-UA', { timeZone: TZ })} · версія ${ver || VERSION}${dev ? ' · ' + dev : ''}\n\n${text}${contact ? '\n\nКонтакт: ' + contact : ''}`;
    FEED.list.push({ n: FEED.n, t: now, kind, text, contact, ver, dev }); if (FEED.list.length > 300) FEED.list.shift();
    FEED.queue.push({ msg }); if (FEED.queue.length > 300) FEED.queue.shift();
    feedDirty = true; feedFlush().catch(() => { });
    log('відгук №' + FEED.n + ': ' + kind);
    out({ ok: true, n: FEED.n });
  } catch (e) { out({ ok: false, err: 'Не вдалося надіслати' }, 400); }
}
function readRaw(req, max) { return new Promise((ok, no) => { const ch = []; let n = 0; req.on('data', d => { n += d.length; if (n > max) { no(new Error('завеликий файл')); req.destroy(); } else ch.push(d); }); req.on('end', () => ok(Buffer.concat(ch).toString('utf8'))); }); }
async function handleUpload(req, res) {
  const out = o => { res.writeHead(200, { 'content-type': 'application/json; charset=utf-8' }); res.end(JSON.stringify(o)); };
  try {
    if (req.method !== 'POST') return out({ ok: false, err: 'POST' });
    const b = JSON.parse(await readRaw(req, 80e6));
    if (!TG.hash || b.key !== TG.hash) return out({ ok: false, err: 'невірний api_hash' });
    const g = extract(b.base || []);
    if (!g.places.length) return out({ ok: false, err: 'у базі немає населених пунктів' });
    compile(g); gzInfo.at = g.at; gzInfo.err = null; gzTry = 0; writeCache(GZFILE, g);
    let hroms = 0; try { setBoundaries(b.bnd || []); hroms = gzInfo.hroms; } catch (e) { gzInfo.bndErr = e.message; }
    log('база OSM з телефона:', gzInfo.places, 'н.п.,', gzInfo.streets, 'вулиць');
    out({ ok: true, places: gzInfo.places, streets: gzInfo.streets, pois: gzInfo.pois, hroms });
  } catch (e) { out({ ok: false, err: e.message }); }
}

// ---------- Невідомі назви → Excel → твої координати ----------
// Сервер збирає назви, які не знайшов або знайшов сумнівно, у таблицю /unknown.xlsx.
// Ти дописуєш координати (з Google Maps) і завантажуєш файл назад на /points — точки одразу працюють
// (найвищий пріоритет) і зберігаються в «Збережених» Telegram.
var USER = { points: {}, aliases: {}, ok: [] };
const UFILE = path.join(DIR, 'userdata.json'), QFILE = path.join(DIR, 'questions.json');
var QLOG = {}, qDirty = false, QC = null;
// Новий журнал невідомих починається з цієї позначки: усе, що було записано раніше, відкидається
const QLOG_EPOCH = '2026-12-16.17';
const qSave = () => writeCache(QFILE, { __epoch: QLOG_EPOCH, items: QLOG });
// Де шукати невідому назву: між якими знайденими точками вона стоїть, найближчий населений пункт і громада
function whereInfo(near) {
  const c = { lat: near.reduce((a, p) => a + p.lat, 0) / near.length, lon: near.reduce((a, p) => a + p.lon, 0) / near.length };
  let pl = null, d = 1e9;
  for (const t of GZ.places) { if (t.r < 2) continue; const x = km(c, t) - (t.r >= 4 ? 3 : 0); if (x < d) { d = x; pl = t; } }
  const h = HROMS.find(h => h.lines && pip(c, h.lines)) || (pl && pl.hrom && HROMS.find(x => x.key === pl.hrom));
  const lbl = p => String(p.label).split(' — ')[0];
  return { place: pl ? pl.name.split(',')[0] : '', hromada: h ? h.label : '', ll: [+c.lat.toFixed(5), +c.lon.toFixed(5)],
    between: near.length === 2 ? 'після «' + lbl(near[0]) + '», перед «' + lbl(near[1]) + '»' + ' (між ними ' + km(near[0], near[1]).toFixed(1) + ' км)' : 'поруч із «' + lbl(near[0]) + '»' };
}
const qKey = (name, town) => norm(name) + '|' + norm(town || '');
function noteQ(post, list) {
  const now = Date.now();
  for (const q of list || []) {
    if (!q.name || q.name.length > 80) continue;
    const k = qKey(q.name, q.town);
    if (USER.ok.includes(k)) continue;
    const e = QLOG[k] || (QLOG[k] = { name: q.name, town: q.town || '', first: now, posts: [] });
    Object.assign(e, { status: q.status, guess: q.guess || '', sample: q.sample || e.sample || '', last: now });
    if (q.near && q.near.length) { Object.assign(e, whereInfo(q.near));
      if (q.near.length === 2 && km(q.near[0], q.near[1]) < 4) { const k2 = post + '|' + e.ll.join(','); e.lk = e.lk || []; if (!e.lk.includes(k2)) { e.lk.push(k2); if (e.lk.length > 40) e.lk.shift(); (e.lls = e.lls || []).push(e.ll); if (e.lls.length > 30) e.lls.shift(); } } }
    if (!e.posts.includes(post)) { e.posts.push(post); if (e.posts.length > 50) e.posts.shift(); }
    qDirty = true;
  }
}
setInterval(() => { if (qDirty) { qDirty = false; qSave(); } }, 20 * 60000);
const mainName = s => String(s).replace(/\s*\([^)]*\)/g, '').replace(/\s+/g, ' ').trim() || String(s).trim();
function townAt(ll) {   // місто для точки — за координатами (найближче місто до 8 км, інакше село до 3 км)
  let b = null, d = 1e9;
  for (const t of GZ.towns) { const x = km({ lat: ll[0], lon: ll[1] }, t); if (x < d) { d = x; b = t; } }
  if (b && d < 8) return b.name;
  let v = null, dv = 1e9; for (const t of GZ.places) { if (t.r < 3) continue; const x = km({ lat: ll[0], lon: ll[1] }, t); if (x < dv) { dv = x; v = t; } }
  return v && dv < 3 ? v.name : '';
}
function userResolved(e) {
  const n = norm(mainName(e.name)), t = norm(e.town || '');
  return Object.keys(USER.points).some(k => { const [a, b] = k.split('|').map(x => norm(x || '')); return a === n && (!b || !t || b === t); }) ||
    Object.keys(USER.aliases).some(k => norm(k) === n);
}
// --- мінімальний запис/читання .xlsx без бібліотек ---
const CRC = (() => { const t = new Int32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c; } return t; })();
const crc32 = b => { let c = -1; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0; };
function zipFiles(files) {
  const parts = [], cen = []; let off = 0;
  for (const [name, str] of files) {
    const data = Buffer.from(str, 'utf8'), z = zlib.deflateRawSync(data), nm = Buffer.from(name, 'utf8'), crc = crc32(data);
    const h = Buffer.alloc(30); h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(20, 4); h.writeUInt16LE(0x0800, 6); h.writeUInt16LE(8, 8);
    h.writeUInt32LE(crc, 14); h.writeUInt32LE(z.length, 18); h.writeUInt32LE(data.length, 22); h.writeUInt16LE(nm.length, 26);
    const c = Buffer.alloc(46); c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(20, 4); c.writeUInt16LE(20, 6); c.writeUInt16LE(0x0800, 8); c.writeUInt16LE(8, 10);
    c.writeUInt32LE(crc, 16); c.writeUInt32LE(z.length, 20); c.writeUInt32LE(data.length, 24); c.writeUInt16LE(nm.length, 28); c.writeUInt32LE(off, 42);
    parts.push(h, nm, z); cen.push(c, nm); off += 30 + nm.length + z.length;
  }
  const cd = Buffer.concat(cen), e = Buffer.alloc(22); e.writeUInt32LE(0x06054b50, 0); e.writeUInt16LE(files.length, 8); e.writeUInt16LE(files.length, 10);
  e.writeUInt32LE(cd.length, 12); e.writeUInt32LE(off, 16);
  return Buffer.concat([...parts, cd, e]);
}
function unzipAll(buf) {
  const e = buf.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06])); if (e < 0) throw new Error('це не Excel-файл (.xlsx)');
  let p = buf.readUInt32LE(e + 16); const n = buf.readUInt16LE(e + 10), out = {};
  for (let i = 0; i < n; i++) {
    const meth = buf.readUInt16LE(p + 10), cs = buf.readUInt32LE(p + 20), fl = buf.readUInt16LE(p + 28), xl = buf.readUInt16LE(p + 30), cl = buf.readUInt16LE(p + 32), lh = buf.readUInt32LE(p + 42);
    const fn = buf.toString('utf8', p + 46, p + 46 + fl);
    const d = buf.subarray(lh + 30 + buf.readUInt16LE(lh + 26) + buf.readUInt16LE(lh + 28)).subarray(0, cs);
    out[fn] = meth === 8 ? zlib.inflateRawSync(d) : d; p += 46 + fl + xl + cl;
  }
  return out;
}
const xesc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])).replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g, '');
const unx = s => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&amp;/g, '&');
const COLS = ['Назва (як пише канал)', 'Населений пункт поруч', 'Громада', 'Де саме (сусідні точки маршруту)', 'Відкрити район на карті', 'Статус', 'Що знайшов сервер', 'Скільки дописів', 'Останній раз', 'Приклад рядка',
  'КООРДИНАТИ (встав з Google Maps, напр. 47.6318, 34.6245)', 'АБО це те саме, що… (назва, яку карта знає)', 'Правильно? (напиши «так», якщо сервер знайшов вірно)'];
function buildXlsx() {
  const junk = e => { const n = norm(String(e.name).replace(/^\d{1,2}[:.]\d{2}\s*/, '')); return END.test(n) || SKIP.test(n) || /^(транзит|напрям|в напрям|у напрям|курс)/.test(n); };
  const rows = Object.values(QLOG).filter(e => !userResolved(e) && !junk(e) && Date.now() - e.last < 30 * 864e5)
    .sort((a, b) => (a.status === 'не знайдено' ? 0 : 1) - (b.status === 'не знайдено' ? 0 : 1) || b.posts.length - a.posts.length);
  const col = i => String.fromCharCode(65 + i);
  const cell = (r, i, v, st) => v && v.url ? `<c r="${col(i)}${r}" t="str"${st ? ` s="${st}"` : ''}><f>${xesc('HYPERLINK("' + v.url + '","' + v.text + '")')}</f><v>${xesc(v.text)}</v></c>` : typeof v === 'number' ? `<c r="${col(i)}${r}"${st ? ` s="${st}"` : ''}><v>${v}</v></c>` :
    `<c r="${col(i)}${r}" t="inlineStr"${st ? ` s="${st}"` : ''}><is><t xml:space="preserve">${xesc(v)}</t></is></c>`;
  const F = 10;   // з цієї колонки — те, що заповнюєш ти
  const data = [COLS.map((h, i) => cell(1, i, h, i >= F ? 2 : 1)).join('')];
  rows.forEach((e, k) => { const r = k + 2;
    const map = e.ll ? { url: 'https://www.google.com/maps/search/?api=1&query=' + e.ll[0] + ',' + e.ll[1], text: '🗺 ' + (e.place || 'відкрити') } : '';
    data.push([e.name, e.place || e.town || '', e.hromada || '', e.between || '(сусідніх точок немає — дивись приклад рядка)', map, e.status, e.guess, e.posts.length,
      new Date(e.last).toLocaleString('uk-UA', { timeZone: TZ }), e.sample, '', '', '']
      .map((v, i) => cell(r, i, v, i >= F ? 3 : 0)).join('')); });
  const widths = [26, 18, 24, 44, 16, 13, 30, 9, 17, 36, 30, 26, 22];
  const sheet = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${widths.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('')}</cols><sheetData>${data.map((d, i) => `<row r="${i + 1}">${d}</row>`).join('')}</sheetData></worksheet>`;
  const styles = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="4"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFFFF2CC"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFE2EFDA"/></patternFill></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="4"><xf/><xf fontId="1" applyFont="1"><alignment wrapText="1"/></xf><xf fontId="1" fillId="2" applyFont="1" applyFill="1"><alignment wrapText="1"/></xf><xf fillId="3" applyFill="1"/></cellXfs></styleSheet>`;
  return zipFiles([
    ['[Content_Types].xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>'],
    ['_rels/.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>'],
    ['xl/workbook.xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Невідомі місця" sheetId="1" r:id="rId1"/></sheets></workbook>'],
    ['xl/_rels/workbook.xml.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>'],
    ['xl/worksheets/sheet1.xml', sheet], ['xl/styles.xml', styles]]);
}
function readTable(buf) {           // .xlsx (Excel / Numbers) або .csv → масив рядків
  if (buf[0] === 0x50 && buf[1] === 0x4b) {
    const f = unzipAll(buf);
    const ss = f['xl/sharedStrings.xml'] ? [...f['xl/sharedStrings.xml'].toString('utf8').matchAll(/<si>([\s\S]*?)<\/si>/g)]
      .map(m => unx([...m[1].matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g)].map(x => x[1]).join(''))) : [];
    const sh = Object.keys(f).filter(k => /^xl\/worksheets\/sheet\d+\.xml$/.test(k)).sort()[0];
    if (!sh) throw new Error('у файлі немає аркуша');
    const rows = [];
    for (const m of f[sh].toString('utf8').matchAll(/<row[^>]*>([\s\S]*?)<\/row>/g)) {
      const r = [];
      for (const c of m[1].matchAll(/<c ([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
        const ref = (c[1].match(/r="([A-Z]+)\d+"/) || [])[1]; if (!ref) continue;
        const i = [...ref].reduce((a, ch) => a * 26 + ch.charCodeAt(0) - 64, 0) - 1, t = (c[1].match(/t="(\w+)"/) || [])[1], body = c[2] || '';
        const v = (body.match(/<v>([\s\S]*?)<\/v>/) || [])[1];
        r[i] = t === 's' ? ss[+v] ?? '' : t === 'inlineStr' ? unx([...body.matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g)].map(x => x[1]).join('')) : v != null ? unx(v) : '';
      }
      rows.push(r);
    }
    return rows;
  }
  const txt = buf.toString('utf8').replace(/^﻿/, ''), sep = (txt.split('\n')[0].match(/;/g) || []).length > (txt.split('\n')[0].match(/,/g) || []).length ? ';' : txt.includes('\t') ? '\t' : ',';
  return txt.split(/\r?\n/).map(l => { const out = []; let cur = '', q = false;
    for (let i = 0; i < l.length; i++) { const ch = l[i]; if (q) { if (ch === '"' && l[i + 1] === '"') { cur += '"'; i++; } else if (ch === '"') q = false; else cur += ch; }
      else if (ch === '"') q = true; else if (ch === sep) { out.push(cur); cur = ''; } else cur += ch; }
    out.push(cur); return out; });
}
const parseLL = s => { const m = String(s || '').match(/(4[6-9][.,]\d{2,})[^\d]+?(3[2-6][.,]\d{2,})/) || String(s || '').match(/(3[2-6][.,]\d{2,})[^\d]+?(4[6-9][.,]\d{2,})/);
  if (!m) return null; let a = +m[1].replace(',', '.'), b = +m[2].replace(',', '.'); if (a < 40) [a, b] = [b, a]; return inArea(a, b) || inBox(a, b) ? [+a.toFixed(6), +b.toFixed(6)] : null; };
function applyTable(rows) {
  const head = (rows[0] || []).map(x => norm(x || ''));
  const ci = re => head.findIndex(h => re.test(h));
  const cN = Math.max(0, ci(/^назва/)), cT = ci(/^(населении|мисто)/), cLL = ci(/координат/), cA = ci(/те саме|alias/), cOk = ci(/правильно/);
  let pts = 0, als = 0, oks = 0; const bad = [];
  for (const r of rows.slice(1)) {
    const name = String(r[cN] || '').trim(); if (!name) continue;
    const town = cT >= 0 ? String(r[cT] || '').trim() : '';
    const llRaw = cLL >= 0 ? r[cLL] : '', al = cA >= 0 ? String(r[cA] || '').trim() : '', ok = cOk >= 0 && /^(так|да|yes|\+|ок|ok|вірно)/i.test(String(r[cOk] || '').trim());
    if (String(llRaw || '').trim()) {
      const ll = parseLL(llRaw);
      if (!ll) { bad.push(name + ': «' + llRaw + '»'); continue; }
      const tw = townAt(ll) || town, main = mainName(name), inner = (name.match(/\(([^)]{3,40})\)/) || [])[1];
      for (const k of Object.keys(USER.points)) if (norm(mainName(k.split('|')[0])) === norm(main) && norm(k.split('|')[1] || '') === norm(tw)) delete USER.points[k];
      USER.points[tw ? main + ' | ' + tw : main] = ll; pts++;
      if (inner && !/або|район|громад/i.test(inner)) USER.points[tw ? inner.trim() + ' | ' + tw : inner.trim()] = ll;   // «Жовтневе (стара 3-я школа)» — обидві назви
    }
    else if (al) { USER.aliases[name] = al; als++; }
    else if (ok) { const k = qKey(name, town); if (!USER.ok.includes(k)) USER.ok.push(k); oks++; }
  }
  for (const k of Object.keys(QLOG)) { const e = QLOG[k]; if (userResolved(e) || USER.ok.includes(k)) delete QLOG[k]; }
  writeCache(UFILE, USER); qSave();
  compile(lastG || {}); for (const p of posts.values()) p.dirty = true;
  return { pts, als, oks, bad };
}
async function loadUser() {
  const u = await readCache(UFILE); if (u && u.points) { USER = { points: {}, aliases: {}, ok: [], ...u }; compile(lastG || {}); for (const p of posts.values()) p.dirty = true; log('твої точки:', Object.keys(USER.points).length); }
  const q = await readCache(QFILE);
  if (q && q.__epoch === QLOG_EPOCH && q.items) QLOG = { ...q.items, ...QLOG };
  else { log('журнал невідомих: почато новий (' + QLOG_EPOCH + ')'); qDirty = true; setTimeout(qSave, 60000); }
}
setTimeout(() => loadUser().catch(e => log('твої точки', e.message)), 2000);
function pointsPage(msg) {
  return `<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><meta charset="utf-8"><title>Мої точки</title>
<style>body{font:16px -apple-system,system-ui;background:#0f1117;color:#e8e8ee;margin:0;padding:20px;max-width:560px}input{width:100%;box-sizing:border-box;font:16px monospace;padding:12px;border-radius:10px;border:1px solid #333;background:#1a1d26;color:#fff;margin:6px 0 14px}
a.b,button{display:block;text-align:center;text-decoration:none;width:100%;box-sizing:border-box;padding:14px;border:0;border-radius:12px;background:#2f7cf6;color:#fff;font-size:17px;margin:8px 0}label{color:#9a9bb0;font-size:14px}.m{background:#1a1d26;padding:12px;border-radius:10px;margin:12px 0;white-space:pre-wrap}ol{color:#c8c9d6;padding-left:20px;line-height:1.5}</style>
<h2>Невідомі місця → мої координати</h2>
<ol><li>Завантаж таблицю: у ній усі назви, які карта не знайшла або знайшла під питанням.</li>
<li>Відкрий її в Excel або Numbers. У жовтій колонці <b>КООРДИНАТИ</b> встав координати з Google Maps (затисни місце на карті → скопіюй цифри). Або в колонці «те саме, що» напиши назву, яку карта вже знає. Або «так», якщо сервер знайшов правильно.</li>
<li>Збережи як .xlsx і завантаж нижче.</li></ol>
<a class="b" href="unknown.xlsx">📥 Завантажити таблицю (${Object.values(QLOG).filter(e => !userResolved(e)).length} назв)</a>
${msg ? `<div class="m">${msg}</div>` : ''}
<label>api_hash (з my.telegram.org — як пароль)</label><input id="k" type="password">
<label>Заповнена таблиця (.xlsx або .csv)</label><input id="f" type="file" accept=".xlsx,.csv,.numbers,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv">
<button id="go">📤 Завантажити мої координати</button><div class="m" id="out" style="display:none"></div>
<p style="color:#9a9bb0">Зараз твоїх точок: ${Object.keys(USER.points).length}, інших назв: ${Object.keys(USER.aliases).length}.</p>
<script>
document.getElementById('go').onclick=async()=>{const o=document.getElementById('out'),f=document.getElementById('f').files[0];o.style.display='block';
 if(!f){o.textContent='Вибери файл';return} if(/\\.numbers$/i.test(f.name)){o.textContent='Це файл Numbers. Збережи як Excel: Поділитися → Експортувати → Excel.';return}
 o.textContent='⏳ Надсилаю…';const b=new Uint8Array(await f.arrayBuffer());let s='';for(let i=0;i<b.length;i+=8192)s+=String.fromCharCode.apply(null,b.subarray(i,i+8192));
 const r=await fetch('api/points-upload',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({key:document.getElementById('k').value.trim(),data:btoa(s)})});
 const j=await r.json();o.textContent=j.ok?('✅ Додано точок: '+j.pts+', інших назв: '+j.als+', підтверджено: '+j.oks+(j.bad.length?'\\n⚠ Не зміг прочитати координати:\\n'+j.bad.join('\\n'):'')+'\\nКарта вже використовує нові точки.'):('❌ '+j.err);};
</script>`;
}
async function handlePointsUpload(req, res) {
  const out = o => { res.writeHead(200, { 'content-type': 'application/json; charset=utf-8' }); res.end(JSON.stringify(o)); };
  try {
    const b = JSON.parse(await readRaw(req, 20e6));
    if (!TG.hash || b.key !== TG.hash) return out({ ok: false, err: 'невірний api_hash' });
    const rows = readTable(Buffer.from(b.data || '', 'base64'));
    if (rows.length < 2) return out({ ok: false, err: 'таблиця порожня' });
    out({ ok: true, ...applyTable(rows) });
  } catch (e) { out({ ok: false, err: e.message }); }
}

// ===================== «Штурман»: самонавчання маршрутів =====================
// 1) Підтверджені місця: якщо назва стоїть у послідовному маршруті (сусіди узгоджені за швидкістю) — запам'ятовуємо, де вона.
//    Далі для неоднозначних назв перевага тому варіанту, який уже багато разів підтверджувався.
// 2) Переходи: «після A дрон зазвичай летить у B» — для прогнозу.
// 3) Автоточки: невідома назва, яка кілька разів стоїть між тими самими знайденими точками, отримує приблизні координати
//    (позначка «навчено», у таблиці Excel — «перевір»). Твої точки завжди важливіші.
var LEARN = { names: {}, trans: {}, auto: {} };
const LFILE = path.join(DIR, 'learn.json');
let lDirty = false; const lSeen = new Set();
const VAGUE_ACC = new Set(['місто', 'громада', 'водосховище', 'центр', 'неточно']);
function lConfirm(nm, p) {
  if (!nm || nm.length < 3) return;
  const cl = LEARN.names[nm] || (LEARN.names[nm] = []);
  let c = cl.find(c => km(c, p) < 1.2);
  if (c) { c.lat = +((c.lat * c.n + p.lat) / (c.n + 1)).toFixed(5); c.lon = +((c.lon * c.n + p.lon) / (c.n + 1)).toFixed(5); c.n++; c.at = Date.now(); }
  else { cl.push({ lat: +p.lat.toFixed(5), lon: +p.lon.toFixed(5), n: 1, at: Date.now() }); if (cl.length > 6) cl.sort((a, b) => b.n - a.n).pop(); }
  lDirty = true;
}
function learnFrom(evs) {
  for (const e of evs) {
    if (e.nopos || e.pts.length < 3) continue;
    const ps = e.pts;
    for (let i = 0; i < ps.length; i++) {
      const p = ps[i]; if (!p.nm || VAGUE_ACC.has(p.acc)) continue;
      const a = ps[i - 1], b = ps[i + 1];
      const ok = [a, b].filter(Boolean).every(q => !tooFar(q, p, e.type)) && (a || b);
      if (!ok) continue;
      const k = e.id + '|' + p.nm + '|' + p.lat.toFixed(3);
      if (!lSeen.has(k)) { lSeen.add(k); lConfirm(p.nm, p); }
      if (b && b.nm && !VAGUE_ACC.has(b.acc) && b.nm !== p.nm) {
        const tk = e.id + '|' + p.nm + '>' + b.nm;
        if (!lSeen.has(tk)) { lSeen.add(tk); const t = LEARN.trans[p.nm] || (LEARN.trans[p.nm] = {}); t[b.nm] = (t[b.nm] || 0) + 1; lDirty = true; }
      }
    }
  }
  if (lSeen.size > 20000) lSeen.clear();
}
// перевага підтвердженим місцям у виборі між варіантами (bestPath): чим частіше підтверджено — тим більший бонус
function learnedBonus(nm, c) {
  const cl = nm && LEARN.names[nm]; if (!cl) return 0;
  const m = cl.filter(x => km(x, c) < 1.5).reduce((a, x) => a + x.n, 0);
  return m ? Math.min(4, Math.log2(1 + m)) : 0;
}
// куди зазвичай летять далі з цього місця
const ptOf = nm => nm && GZ.points.find(x => x.src !== 'навчено' && !x.seg && norm(x.key) === nm);
// Вивчене, що суперечить вашим точкам (наприклад, «НЗФ» на набережній через стару помилку розпізнавання), — забуваємо
function cleanLearn() {
  let n = 0;
  for (const k of Object.keys(LEARN.names)) {
    const pt = ptOf(k); if (!pt) continue;
    const keep = LEARN.names[k].filter(c => km(c, pt) < 1.5);
    if (keep.length !== LEARN.names[k].length) { n += LEARN.names[k].length - keep.length; if (keep.length) LEARN.names[k] = keep; else delete LEARN.names[k]; }
    if (LEARN.auto && LEARN.auto[k]) { delete LEARN.auto[k]; n++; }
  }
  if (n) { lDirty = true; log('навчання: забуто ' + n + ' хибних запам\'ятовувань, що суперечать вашим точкам'); }
}
setInterval(cleanLearn, 5 * 60000); setTimeout(cleanLearn, 40000);
function nextFrom(nm) {
  const t = nm && LEARN.trans[nm]; if (!t) return [];
  const tot = Object.values(t).reduce((a, b) => a + b, 0);
  return Object.entries(t).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([n, c]) => {
    const pt = ptOf(n);   // якщо для назви є ваша точка — беремо її, а не те, що карта колись «вивчила»
    if (pt) return { n: pt.name, nm: n, lat: pt.lat, lon: pt.lon, p: c / tot, seen: c };
    const cl = (LEARN.names[n] || []).slice().sort((a, b) => b.n - a.n)[0];
    return cl ? { n: LEARN.auto[n] ? LEARN.auto[n].name : (cl.name || n.replace(/^./, x => x.toUpperCase())), nm: n, lat: cl.lat, lon: cl.lon, p: c / tot, seen: c } : null;
  }).filter(Boolean);
}
// автоточки з невідомих назв: ≥3 спостереження, розкид ≤1,5 км
function buildAuto() {
  const out = {};
  for (const e of Object.values(QLOG)) {
    if (e.status !== 'не знайдено' || !e.lls || e.lls.length < 3 || userResolved(e)) continue;
    const c = { lat: e.lls.reduce((a, x) => a + x[0], 0) / e.lls.length, lon: e.lls.reduce((a, x) => a + x[1], 0) / e.lls.length };
    if (e.lls.some(x => km({ lat: x[0], lon: x[1] }, c) > 1.5)) continue;
    const name = mainName(e.name);
    out[norm(name)] = { name, town: e.place || '', lat: +c.lat.toFixed(5), lon: +c.lon.toFixed(5), n: e.lls.length };
  }
  const changed = JSON.stringify(out) !== JSON.stringify(LEARN.auto);
  LEARN.auto = out;
  if (changed) { lDirty = true; compile(lastG || {}); for (const p of posts.values()) p.dirty = true; }
}
setInterval(() => { try { buildAuto(); } catch (e) { log('автоточки', e.message); } if (lDirty) { lDirty = false; writeCache(LFILE, LEARN); } }, 10 * 60000);
setTimeout(async () => { try { const l = await readCache(LFILE); if (l && l.names) { LEARN = { names: {}, trans: {}, auto: {}, ...l }; compile(lastG || {}); for (const p of posts.values()) p.dirty = true; log('навчання:', Object.keys(LEARN.names).length, 'назв'); } } catch (e) { log('навчання', e.message); } }, 4000);

// ===================== Прогноз на сервері (для сповіщень) =====================
const PREDS = { fpv: [40, 70, 110, 5], mavic: [20, 40, 65, 8], molniya: [60, 95, 140, 8], lancet: [60, 95, 130, 8], drone: [110, 165, 200, 15],
  orlan: [60, 100, 150, 10], zala: [60, 90, 130, 10], supercam: [60, 90, 130, 10], recon: [40, 80, 140, 10], uav: [40, 80, 180, 8], other: [40, 70, 150, 6] };
const brgOf = (a, b) => (Math.atan2((b.lon - a.lon) * Math.cos(a.lat * Math.PI / 180), b.lat - a.lat) * 180 / Math.PI + 360) % 360;
const angD = (a, b) => { const d = Math.abs(a - b) % 360; return d > 180 ? 360 - d : d; };
function predictS(e) {
  if (e.status === 'ended' || e.nopos || e.pts.length < 2) return null;
  const [mn, typ, mx, h] = PREDS[e.type] || PREDS.other, pts = e.pts.slice(-6), segs = [];
  for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i], d = km(a, b); if (d < 0.15) continue; const dt = (b.t - a.t) / 3600e3; segs.push({ b: brgOf(a, b), v: dt > 0.004 ? d / dt : null }); }
  if (!segs.length) return null;
  let sx = 0, sy = 0, sw = 0; segs.forEach((s, k) => { const w = 2 ** k; sx += Math.sin(s.b * Math.PI / 180) * w; sy += Math.cos(s.b * Math.PI / 180) * w; sw += w; });
  const brg = (Math.atan2(sx, sy) * 180 / Math.PI + 360) % 360, Rb = Math.min(1, Math.hypot(sx, sy) / sw);
  let half = Math.max(18, Math.min(70, 16 + Math.sqrt(Math.max(0, -2 * Math.log(Rb || 1e-6))) * 180 / Math.PI * 0.9)); if (segs.length === 1) half = Math.max(half, 34);
  const vs = segs.map(s => s.v).filter(v => v && v > mn * .5 && v < mx * 1.6).sort((a, b) => a - b);
  const v = Math.max(mn, Math.min(mx, vs.length ? vs[vs.length >> 1] : typ)), last = e.pts[e.pts.length - 1];
  if ((Date.now() - last.t) / 60000 > h * 1.6) return null;
  return { brg, half, v, dist: v * h / 60, h, last };
}

// ===================== Веб-сповіщення (Web Push, без сторонніх бібліотек) =====================
// Працює на айфоні, якщо карту додано на початковий екран (iOS 16.4+). Ключі VAPID створюються самі й зберігаються в Telegram.
const crypto = require('crypto');
var VAPID = null, SUBS = {};
const VFILE = path.join(DIR, 'vapid.json'), SFILE = path.join(DIR, 'subs.json');
const b64u = b => Buffer.from(b).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64u = s => Buffer.from(String(s).replace(/-/g, '+').replace(/_/g, '/'), 'base64');
function vapidPub() { return Buffer.concat([Buffer.from([4]), unb64u(VAPID.jwk.x), unb64u(VAPID.jwk.y)]); }
async function initPush() {
  const v = await readCache(VFILE);
  if (v && v.jwk) VAPID = v;
  else { const { privateKey } = crypto.generateKeyPairSync('ec', { namedCurve: 'prime256v1' }); VAPID = { jwk: privateKey.export({ format: 'jwk' }) }; writeCache(VFILE, VAPID); }
  const s = await readCache(SFILE); if (s) SUBS = s;
  log('сповіщення: підписок', Object.keys(SUBS).length);
}
setTimeout(() => initPush().catch(e => log('push', e.message)), 5000);
function vapidAuth(endpoint) {
  const aud = new URL(endpoint).origin, h = b64u(JSON.stringify({ typ: 'JWT', alg: 'ES256' }));
  const pl = b64u(JSON.stringify({ aud, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: 'mailto:zagrozy-map@users.noreply.github.com' }));
  const key = crypto.createPrivateKey({ key: VAPID.jwk, format: 'jwk' });
  const sig = crypto.sign('sha256', Buffer.from(h + '.' + pl), { key, dsaEncoding: 'ieee-p1363' });
  return 'vapid t=' + h + '.' + pl + '.' + b64u(sig) + ', k=' + b64u(vapidPub());
}
function encryptPush(sub, payload) {          // RFC 8291 (aes128gcm)
  const uaPub = unb64u(sub.keys.p256dh), auth = unb64u(sub.keys.auth);
  const ecdh = crypto.createECDH('prime256v1'); ecdh.generateKeys();
  const asPub = ecdh.getPublicKey(), shared = ecdh.computeSecret(uaPub);
  const ikm = Buffer.from(crypto.hkdfSync('sha256', shared, auth, Buffer.concat([Buffer.from('WebPush: info\0'), uaPub, asPub]), 32));
  const salt = crypto.randomBytes(16);
  const cek = Buffer.from(crypto.hkdfSync('sha256', ikm, salt, Buffer.from('Content-Encoding: aes128gcm\0'), 16));
  const nonce = Buffer.from(crypto.hkdfSync('sha256', ikm, salt, Buffer.from('Content-Encoding: nonce\0'), 12));
  const c = crypto.createCipheriv('aes-128-gcm', cek, nonce);
  const ct = Buffer.concat([c.update(Buffer.concat([Buffer.from(payload), Buffer.from([2])])), c.final(), c.getAuthTag()]);
  const head = Buffer.alloc(21); salt.copy(head, 0); head.writeUInt32BE(4096, 16); head.writeUInt8(65, 20);
  return Buffer.concat([head, asPub, ct]);
}
const pushStat = { sent: 0, fail: 0, err: '' };
async function sendPush(id, msg) {
  const s = SUBS[id]; if (!s || !VAPID) return false;
  try {
    const r = await fetch(s.sub.endpoint, { method: 'POST', body: encryptPush(s.sub, JSON.stringify(msg)), signal: AbortSignal.timeout(15000),
      headers: { 'content-encoding': 'aes128gcm', 'content-type': 'application/octet-stream', ttl: '600', urgency: 'high', topic: String(msg.tag || 'z').replace(/[^A-Za-z0-9_-]/g, '').slice(0, 32) || 'z', authorization: vapidAuth(s.sub.endpoint) } });
    if (r.status === 404 || r.status === 410) { delete SUBS[id]; writeCache(SFILE, SUBS); return false; }
    if (!r.ok) throw new Error('HTTP ' + r.status + ' ' + (await r.text()).slice(0, 80));
    pushStat.sent++; return true;
  } catch (e) { pushStat.fail++; pushStat.err = e.message; log('push', e.message); return false; }
}
const pushed = new Map();   // що вже надсилали: id підписки|загроза|місце|рівень → час
const TN = { fpv: 'FPV', molniya: 'Молнія', lancet: 'Ланцет', drone: 'Шахед', orlan: 'Орлан', zala: 'ZALA', supercam: 'Supercam', mavic: 'Мавік/скиди', uav: 'БпЛА', recon: 'Розвідник', missile: 'Ракета', kab: 'КАБ', other: 'Загроза' };
const BOOT = Date.now();
function pushCheck(evs) {
  if (!VAPID || !Object.keys(SUBS).length) return;
  const now = Date.now();
  for (const [k, t] of pushed) if (now - t > 3 * 3600e3) pushed.delete(k);
  const once = (k, f) => { if (pushed.has(k)) return; pushed.set(k, now); f(); };
  for (const [id, s] of Object.entries(SUBS)) {
    const pr = s.prefs || {};
    for (const e of evs) {
      if (e.status === 'ended' || now - e.t > 10 * 60000 || e.t < BOOT - 3 * 60000 ||   // після перезапуску не повторюємо старе
         (pr.types && pr.types[e.type] === false)) continue;
      const last = e.pts[e.pts.length - 1], tn = TN[e.type] || 'Загроза', where = last ? String(last.label).split(' — ')[0] : (e.lines || []).join(', ') || 'місце не вказано';
      if (pr.all) once(id + '|' + e.id + '|new', () => sendPush(id, { title: '⚠️ ' + tn + (e.count > 1 ? ' ×' + e.count : ''), body: where, tag: e.id, url: '/?e=' + encodeURIComponent(e.id) }));
      if (!last) continue;
      for (const pl of pr.places || []) {
        const d = km(last, pl), r = pl.r || 3;
        if (d <= r / 2) once(id + '|' + e.id + '|' + pl.n + '|2', () => sendPush(id, { title: '🚨 ' + tn + ' дуже близько: ' + pl.n, body: where + ' · ' + d.toFixed(1).replace('.', ',') + ' км', tag: e.id, url: '/?e=' + encodeURIComponent(e.id), urgent: true }));
        else if (d <= r) once(id + '|' + e.id + '|' + pl.n + '|1', () => sendPush(id, { title: '⚠️ ' + tn + ' поруч: ' + pl.n, body: where + ' · ' + d.toFixed(1).replace('.', ',') + ' км', tag: e.id, url: '/?e=' + encodeURIComponent(e.id) }));
        else if (pr.pred) {
          const p = predictS(e); if (!p) continue;
          const dp = km(p.last, pl);
          if (dp <= p.dist * 1.1 && angD(brgOf(p.last, pl), p.brg) <= p.half)
            once(id + '|' + e.id + '|' + pl.n + '|p', () => sendPush(id, { title: '🧭 ' + tn + ' рухається в бік: ' + pl.n, body: 'Ймовірно ~' + Math.max(1, Math.round(dp / p.v * 60)) + ' хв · зараз ' + where, tag: e.id, url: '/?e=' + encodeURIComponent(e.id) }));
        }
      }
    }
  }
}
async function handlePush(req, res, p) {
  const out = o => { res.writeHead(200, { 'content-type': 'application/json; charset=utf-8' }); res.end(JSON.stringify(o)); };
  try {
    if (p === '/api/push/key') return out({ key: VAPID ? b64u(vapidPub()) : null });
    const b = JSON.parse(await readRaw(req, 1e5) || '{}');
    const id = b.sub && b.sub.endpoint ? crypto.createHash('sha1').update(b.sub.endpoint).digest('hex').slice(0, 16) : b.id;
    if (p === '/api/push/sub') {
      if (!b.sub || !b.sub.endpoint || !b.sub.keys) return out({ ok: false, err: 'немає підписки' });
      const places = (b.prefs && b.prefs.places || []).filter(x => x && isFinite(x.lat) && isFinite(x.lon)).slice(0, 10)
        .map(x => ({ n: String(x.n || 'Місце').slice(0, 40), lat: +x.lat, lon: +x.lon, r: Math.min(30, Math.max(0.5, +x.r || 3)) }));
      SUBS[id] = { sub: b.sub, prefs: { all: !!(b.prefs && b.prefs.all), pred: !!(b.prefs && b.prefs.pred), types: (b.prefs && b.prefs.types) || {}, places }, at: Date.now() };
      writeCache(SFILE, SUBS); return out({ ok: true, id });
    }
    if (p === '/api/push/unsub') { if (SUBS[id]) { delete SUBS[id]; writeCache(SFILE, SUBS); } return out({ ok: true }); }
    if (p === '/api/push/test') { const ok = await sendPush(id, { title: '✅ Сповіщення працюють', body: 'Так виглядатиме попередження про загрозу.', tag: 'test', url: '/' }); return out({ ok, err: ok ? '' : pushStat.err || 'не вдалося' }); }
    out({ ok: false, err: '?' });
  } catch (e) { out({ ok: false, err: e.message }); }
}

// ---------- Точки з відеоперехоплення («Штурман-відео» на твоєму сервері) ----------
// Програма надсилає сюди положення дрона, визначене по відео й ортофото. Ключ: Render → Environment → VIDEO_KEY.
const VKEY_VIDEO = process.env.VIDEO_KEY || '';
const VIDEO = new Map();      // проліт -> { stream, pts, last, ended }
const vidStat = { n: 0, last: 0, err: '' };
function nearName(p) {
  let b = null, d = 1e9;
  for (const q of [...GZ.points, ...GZ.towns, ...GZ.places.filter(x => x.r >= 3)]) { const x = km(p, q) - (q.kind === 'point' ? 0.3 : 0); if (x < d) { d = x; b = q; } }
  return b && d < 4 ? String(b.name).split(',')[0].split(' | ')[0] : null;
}
async function handleVideo(req, res) {
  const out = (o, c = 200) => { res.writeHead(c, { 'content-type': 'application/json; charset=utf-8' }); res.end(JSON.stringify(o)); };
  try {
    const b = JSON.parse(await readRaw(req, 2e5));
    if (!VKEY_VIDEO || b.key !== VKEY_VIDEO) return out({ ok: false, err: 'невірний ключ (VIDEO_KEY)' }, 403);
    const f = b.fix || {}, id = String(f.session || f.stream || 'video').slice(0, 60);
    const v = VIDEO.get(id) || { stream: String(f.stream || 'відео').slice(0, 40), pts: [], last: 0, ended: false };
    if (f.retract) { VIDEO.delete(id); bump(); return out({ ok: true }); }   // проліт виявився нашим — прибрати з карти
    if (f.end) { v.ended = true; VIDEO.set(id, v); return out({ ok: true }); }
    if (!isFinite(f.lat) || !isFinite(f.lon) || !inRegion({ lat: +f.lat, lon: +f.lon })) return out({ ok: false, err: 'точка поза районом' });
    let tt = +f.t || Date.now(); if (tt < 1e11) tt *= 1000;   // якщо прийшли секунди — у мілісекунди
    const t = Math.min(Date.now(), tt), p = { lat: +(+f.lat).toFixed(6), lon: +(+f.lon).toFixed(6), t, alt: f.alt, hdg: f.hdg, conf: f.conf, unc: f.unc, speed: f.speed };
    const l = v.pts[v.pts.length - 1];
    if (l && t - l.t < 8000 && km(l, p) < 0.08) v.pts[v.pts.length - 1] = { ...p, t: l.t, t2: t };   // часті уточнення — оновлюємо останню точку
    else v.pts.push(p);
    if (v.pts.length > 400) v.pts.shift();
    v.last = t; v.ended = false; VIDEO.set(id, v);
    vidStat.n++; vidStat.last = Date.now();
    bump(); out({ ok: true });
  } catch (e) { vidStat.err = e.message; out({ ok: false, err: e.message }); }
}
function videoEvents() {
  const now = Date.now(), out = [];
  for (const [id, v] of VIDEO) {
    if (now - v.last > TTL) { VIDEO.delete(id); continue; }
    if (!v.pts.length) continue;
    const ended = v.ended || now - v.last > 90000;
    const pts = v.pts.map((p, i) => { const nm = nearName(p); return { lat: p.lat, lon: p.lon, t: p.t2 || p.t, acc: 'відео', unc: p.unc,
      label: 'Відео' + (nm ? ': біля ' + nm : '') + (p.alt ? ' · ' + p.alt + ' м' : '') }; });
    out.push({ id: 'video:' + id, type: 'fpv', status: ended ? 'ended' : 'active', count: 1, t: v.last, video: true, src: 'відео', link: '',
      srcs: ['відео: ' + v.stream], links: [''], pts, header: 'Відеоперехоплення' });
  }
  return out;
}

// ---------- HTTP ----------
// Одна загроза з кількох каналів → один маркер (той самий тип, ±6 хв, спільне місце в межах 1,5 км)
// Одна загроза з кількох каналів (або кілька дописів одного каналу про той самий дрон) → один маркер.
// Однакова, якщо: сумісний тип (невизначений БпЛА зливається з конкретним), різниця в часі до 6 хв,
// і хоч одне спільне місце (та сама назва або ближче 1,5 км).
const GENERIC_T = new Set(['uav', 'other']);
const baseL = l => String(l).split(' — ')[0].replace(/ \(або .*$/, '').replace(/ \(громада\)$/, '');
const sameKind = (a, b) => a === b || GENERIC_T.has(a) || GENERIC_T.has(b);
// Кожен допис каналу — окрема загроза (канали пишуть новий допис на кожен дрон, а оновлення — правками того ж допису).
// Дописи різних каналів зливаються, лише якщо це явно той самий дрон: сумісний тип, час перетинається (±6 хв),
// є спільне місце, і жодна з загроз не завершилась раніше, ніж почалась інша. Від кожного каналу — максимум один допис у загрозі.
const MAX_ACTIVE = { fpv: 20, mavic: 45, molniya: 40, lancet: 40, orlan: 60, zala: 60, supercam: 60, recon: 60, uav: 60, drone: 90, missile: 15, kab: 15, other: 30 }; // хв
function events() {
  const now = Date.now(), W6 = 6 * 60000;
  const ev0 = [...posts.values()].flatMap(p => p.tracks.map(tr => (tr._txt = norm(p.text || ''), tr))).filter(tr => now - tr.t < TTL);
  const hmK = t => new Date(t).toLocaleTimeString('uk-UA', { timeZone: TZ, hour: '2-digit', minute: '2-digit' });
  // Канал часто пише ту саму загрозу новим дописом, повторюючи старі рядки («21:39 Покровська СТГ» → потім «21:47 Мар'янське, 21:39 Покровська СТГ»).
  // Старий допис, усі точки якого є в новішому дописі того ж каналу (те саме місце й та сама хвилина), — уже не окрема загроза.
  const pid = tr => +String(tr.id).split('#')[0].split('/')[1] || 0;
  const covered = (a, b) => a.pts.length && a.pts.every(p => (['громада', 'місто', 'водосховище'].includes(p.acc) && b._txt.includes(norm(hmK(p.t))) && b._txt.includes(norm(baseL(p.label)))) || b.pts.some(q => (baseL(q.label) === baseL(p.label) || km(p, q) < 0.3) && (Math.abs(q.t - p.t) < 120000 || (q.t >= p.t && q.t - p.t < 30 * 60000))));
  const ev = ev0.filter(a => a.nopos || !ev0.some(b => b !== a && b.src === a.src && !b.nopos && pid(b) > pid(a) && sameKind(a.type, b.type) && covered(a, b)));
  const first = x => x.pts.length ? x.pts[0].t : x.t;
  const out = [];
  const fits = (o, e) => sameKind(o.type, e.type) && !o.srcs.includes(e.src) &&
    first(e) <= o.t + W6 && first(o) <= e.t + W6 &&
    !(o.status === 'ended' && o.t < first(e) - 60000) && !(e.status === 'ended' && e.t < first(o) - 60000);
  for (const e of ev.filter(e => !e.nopos).sort((a, b) => first(a) - first(b))) {
    const lastE = e.pts[e.pts.length - 1];
    const vagueP = p => ['місто', 'громада', 'водосховище'].includes(p.acc);
    // повтор того самого дописом того ж каналу: усі конкретні точки збігаються з уже відомими (або лише та сама громада над водою)
    const dupOf = o => sameKind(o.type, e.type) && o.srcs.includes(e.src) && first(e) <= o.t + W6 && first(o) <= e.t + W6 && (() => {
      const real = e.pts.filter(p => !vagueP(p));
      if (real.length < 2) return false;   // лише громада / одна точка — це може бути інша FPV
      // дубль — лише ті самі назви в ту саму хвилину (±2 хв); дві різні FPV поруч, але в інший час, лишаються окремими
      const same = (p, q) => baseL(p.label) === baseL(q.label) && Math.abs(p.t - q.t) < 120000;
      return real.every(p => o.pts.some(q => same(p, q))) || o.pts.filter(q => !vagueP(q)).every(q => e.pts.some(p => same(p, q)));
    })();
    const cands = out.filter(o => !o.nopos && (fits(o, e) || dupOf(o)) && o.pts.some(p => e.pts.some(q => baseL(p.label) === baseL(q.label) || km(p, q) < 1.5)));
    const score = o => km(o.pts[o.pts.length - 1], lastE) + Math.abs(o.t - e.t) / 60000;
    const m = cands.sort((a, b) => score(a) - score(b))[0];
    if (!m) { out.push({ ...e, srcs: [e.src], links: [e.link] }); continue; }
    if (!m.srcs.includes(e.src)) { m.srcs.push(e.src); m.links.push(e.link); }
    if (GENERIC_T.has(m.type) && !GENERIC_T.has(e.type)) m.type = e.type;          // конкретний тип важливіший
    m.count = Math.max(m.count, e.count);
    const lastM = m.pts[m.pts.length - 1];
    const vague = p => ['місто', 'громада', 'водосховище'].includes(p.acc);
    const newer = e.pts.filter(p => p.t > lastM.t && km(p, lastM) > 0.2 && !(vague(p) && m.pts.some(q => km(q, p) < 10)));
    if (newer.length) {   // точки з іншого каналу додаємо, лише якщо дрон міг туди долетіти
      const ok = [], bad = [];
      for (const p of newer.sort((a, b) => a.t - b.t)) { const l = ok[ok.length - 1] || lastM; (tooFar(l, p, m.type) && !vague(l) ? bad : ok).push(p); }   // від приблизної точки (громада/над водою) швидкість не рахуємо
      if (ok.length) m.pts = m.pts.concat(ok);
      if (bad.length) m.doubt = (m.doubt || []).concat(bad);
    }
    if (e.doubt) m.doubt = (m.doubt || []).concat(e.doubt);
    if (e.toward && (!m.toward || e.toward.t > m.toward.t)) m.toward = e.toward;
    if (e.t > m.t) { m.t = e.t; m.status = e.status; } else if (Math.abs(e.t - m.t) < 60000 && e.status === 'ended') m.status = 'ended';
  }
  for (const e of ev.filter(e => e.nopos)) {   // «без точки»: приєднується, лише якщо є рівно одна схожа загроза
    const c = out.filter(o => fits(o, e));
    if (c.length === 1) { c[0].srcs.push(e.src); c[0].links.push(e.link); continue; }
    out.push({ ...e, srcs: [e.src], links: [e.link] });
  }
  for (const o of out) delete o._txt;   // службове поле — не віддаємо в браузер
  // після склеювання каналів — та сама чистка маршруту, що й для одного допису
  for (const o of out) if (!o.nopos && o.pts.length) {
    let ps = o.pts.slice();
    while (ps.length > 1 && ps[0].acc === 'громада') ps.shift();
    ps = ps.filter((p, i, a) => i === 0 || i === a.length - 1 || !['місто', 'громада'].includes(p.acc));
    ps = ps.filter((p, i, a) => i === 0 || p.label !== a[i - 1].label);
    if (ps.length > 1 && ps[0].acc === 'водосховище') {
      const fr = ps.find((p, i) => i > 0 && !['громада', 'місто', 'центр', 'водосховище'].includes(p.acc));
      if (fr && km(ps[0], fr) > 8) {
        const w = waterOpposite(fr);
        if (w && km(w, fr) <= 8) ps[0] = { ...ps[0], ...w, label: String(ps[0].label).split(' — ')[0] + ' — над водосховищем навпроти: ' + String(fr.label).split(',')[0] };
        else ps.shift();
      }
    }
    o.pts = ps;
    if (o.doubt) { const seen = new Set(); o.doubt = o.doubt.filter(d => { const k = d.label + '|' + d.lat.toFixed(4); if (seen.has(k)) return false; seen.add(k); return ps.some(p => km(p, d) < 8) && !ps.some(p => km(p, d) < 0.05); }); if (!o.doubt.length) delete o.doubt; }
  }
  for (const o of out) if (o.status !== 'ended' && now - o.t > (MAX_ACTIVE[o.type] || 30) * 60000) { o.status = 'ended'; o.stale = true; }
  return out.sort((a, b) => b.t - a.t);
}
// Миттєві оновлення: сторінки підписуються на потік (Server-Sent Events) і отримують дані одразу, як вони змінились.
let evCache = '[]', evVer = 0; const streams = new Set();
// Маршрут, що кидається туди-назад на десятки км (кілька шахедів в одному дописі або просто перелік сіл під загрозою),
// не можна малювати однією лінією — показуємо точки окремо, без лінії і без прогнозу.
function brg(a, b) { const R = Math.PI / 180, y = Math.sin((b.lon - a.lon) * R) * Math.cos(b.lat * R),
  x = Math.cos(a.lat * R) * Math.sin(b.lat * R) - Math.sin(a.lat * R) * Math.cos(b.lat * R) * Math.cos((b.lon - a.lon) * R); return (Math.atan2(y, x) / R + 360) % 360; }
function zigzag(pts) {
  const p = pts.filter(x => !['громада', 'водосховище', 'місто'].includes(x.acc));
  let rev = 0, prev = null;
  for (let i = 1; i < p.length; i++) {
    const d = km(p[i - 1], p[i]); if (d < 4) continue;
    const b = brg(p[i - 1], p[i]);
    if (prev != null) { const df = Math.abs(((b - prev + 540) % 360) - 180); if (df < 50) rev++; }   // розворот > 130°
    prev = b;
  }
  return rev;
}
function refreshEvents() {
  const evs = events().concat(videoEvents()).sort((a, b) => b.t - a.t);
  for (const e of evs) {
    if (e.doubt) { const seen = new Set(); e.doubt = e.doubt.filter(p => { const k = p.label + '|' + p.lat.toFixed(4) + '|' + p.lon.toFixed(4); return !seen.has(k) && seen.add(k); }); }
    if (!e.video && e.pts.length >= 3) { const z = zigzag(e.pts); if (z >= 2 || (z >= 1 && (e.count > 1 || ['drone', 'missile', 'kab'].includes(e.type)))) e.scatter = true; }
  }
  try { learnFrom(evs); } catch (e) { log('навчання', e.message); }
  for (const e of evs) if (e.status !== 'ended' && e.pts.length) { const nx = nextFrom(e.pts[e.pts.length - 1].nm); if (nx.length) e.next = nx; }
  try { pushCheck(evs); } catch (e) { log('push', e.message); }
  const s = JSON.stringify(evs);
  if (s === evCache) return;
  evCache = s; evVer++;
  for (const res of streams) { try { res.write(`event: events\ndata: ${s}\n\n`); } catch { streams.delete(res); } }
}
bump = refreshEvents;
setInterval(refreshEvents, 1000);
setInterval(() => { for (const res of streams) { try { res.write(`event: ping\ndata: ${Date.now()}\n\n`); } catch { streams.delete(res); } } }, 20000);
function health() {
  const now = Date.now();
  const bad = apiOK() ? [] : CHANNELS.filter(c => !chStat[c] || !chStat[c].ok || now - chStat[c].at > 90000);
  return { ok: CHANNELS.length > 0 && bad.length === 0, bad };
}
// Безкоштовний Render засинає без відвідувачів; сервер сам «відвідує» себе кожні 10 хв (вимкнути: "keepAlive": false).
if (process.env.RENDER_EXTERNAL_URL && cfg.keepAlive !== false)
  setInterval(() => fetch(process.env.RENDER_EXTERNAL_URL + '/healthz').catch(() => { }), 10 * 60000);
const TILES = loc.tiles || { url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png', attribution: '© OpenStreetMap', dark: true };
const MANIFEST = JSON.stringify({ name: (loc.title || 'Нікопольщина') + ' — загрози', short_name: loc.title || 'Загрози', start_url: '/', display: 'standalone',
  background_color: '#07080c', theme_color: '#07080c', lang: 'uk', icons: [{ src: '/icon-192.png', sizes: '192x192', type: 'image/png' }, { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' }] });
const SW = `const C='shell-v3',KEEP=['/','/manifest.webmanifest','/icon-192.png','/icon-512.png','/apple-touch-icon.png'];
self.addEventListener('push',e=>{let d={};try{d=e.data.json()}catch{d={title:'Загроза',body:e.data&&e.data.text()}}
e.waitUntil(self.registration.showNotification(d.title||'Загроза',{body:d.body||'',...(d.tag?{tag:d.tag,renotify:true}:{}),requireInteraction:!!d.urgent,icon:'/icon-192.png',badge:'/icon-192.png',data:{url:d.url||'/'}}))});
self.addEventListener('notificationclick',e=>{e.notification.close();const u=(e.notification.data&&e.notification.data.url)||'/';
e.waitUntil(clients.matchAll({type:'window',includeUncontrolled:true}).then(l=>{for(const c of l){if('focus' in c){c.postMessage({open:u});return c.focus()}}return clients.openWindow(u)}))});
self.addEventListener('install',e=>{self.skipWaiting();e.waitUntil(caches.open(C).then(c=>c.addAll(['/'])))});
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==C).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(u.origin!==location.origin||u.pathname.startsWith('/api/'))return;
if(!KEEP.includes(u.pathname))return;
e.respondWith(fetch(e.request).then(r=>{if(r.ok&&e.request.method==='GET'){const c=r.clone();caches.open(C).then(x=>x.put(e.request,c))}return r}).catch(()=>caches.match(e.request)))});`;
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
function debugPage() {
  const list = [...posts.entries()].sort((a, b) => b[1].t - a[1].t).slice(0, 40);
  const st = Object.entries(chStat).map(([c, s]) => `<p><b>@${esc(c)}</b>: ${s.ok ? 'OK, повідомлень: ' + s.posts : 'ПОМИЛКА: ' + esc(s.err)} · ${new Date(s.at).toLocaleTimeString('uk-UA', { timeZone: TZ })}</p>`).join('');
  return `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Що розпізнано</title>
<style>body{font:14px system-ui;background:#0e0e14;color:#ececf4;margin:0;padding:12px}.p{background:#1a1a24;border-radius:10px;padding:10px;margin:10px 0}
.l{display:flex;gap:8px;padding:3px 0;border-bottom:1px solid #26263a}.l span:first-child{flex:1;white-space:pre-wrap}.l span:last-child{flex:1;color:#9ad}
.bad{color:#ff6b81!important}a{color:#9ad}</style><h3>Що розпізнано</h3>
<p>Версія сервера: <b>${VERSION}</b> · Telegram API: ${apiOK() ? '<b style="color:#3ddc84">підключено</b>' : '<span class="bad">не працює</span> — ' + esc(TG.err || 'запуск…') + ' (<a href="login">вхід</a>)'} · зараз ${new Date().toLocaleTimeString('uk-UA', { timeZone: TZ })}</p>
<p>База OSM: ${gzInfo.places} н.п., ${gzInfo.streets} вулиць, ${gzInfo.pois} об'єктів${gzInfo.err ? ' · помилка: ' + esc(gzInfo.err) : ''}</p>
<p>Межі громад: ${gzInfo.hroms || 0} з ${HROMS.length}${gzInfo.bndErr ? ' · помилка: ' + esc(gzInfo.bndErr) : ''} · Лінія водосховища: ${esc(gzInfo.river || 'немає')}</p>
<p>Додаткові бази: GeoNames ${xInfo.geonames ? xInfo.geonames.places + ' н.п., ' + xInfo.geonames.pois + " об'єктів" : '—'}${xInfo.err.geonames ? ' <span class="bad">(' + esc(xInfo.err.geonames) + ')</span>' : ''} · Wikidata ${xInfo.wikidata ? xInfo.wikidata.places + ' н.п., ' + xInfo.wikidata.pois + " об'єктів" : '—'}${xInfo.err.wikidata ? ' <span class="bad">(' + esc(xInfo.err.wikidata) + ')</span>' : ''}</p>
<p>Навчання: ${Object.keys(LEARN.names).length} підтверджених назв · ${Object.values(LEARN.trans).reduce((a, t) => a + Object.keys(t).length, 0)} переходів · ${Object.keys(LEARN.auto || {}).length} автоточок · Сповіщення: ${Object.keys(SUBS).length} підписок, надіслано ${pushStat.sent}${pushStat.err ? ' · <span class="bad">' + esc(pushStat.err) + '</span>' : ''}</p>
<p>Карта Visicom: ${!VKEY ? 'ключ не додано (VISICOM_KEY)' : vtStat.ok === false ? '<span class="bad">ключ не має доступу до «Visicom Tiles» (' + esc(vtStat.err) + ')</span>' : vtStat.n ? 'працює, тайлів ' + vtStat.n : 'ще не завантажувалась'}${vtStat.err && vtStat.ok !== false ? ' · ' + esc(vtStat.err) : ''}</p>
<p>Відеоперехоплення: ${VKEY_VIDEO ? 'ключ є' : 'ключ VIDEO_KEY не додано'} · отримано точок ${vidStat.n}${vidStat.last ? ', остання о ' + new Date(vidStat.last).toLocaleTimeString('uk-UA', { timeZone: TZ }) : ''}${vidStat.err ? ' · <span class="bad">' + esc(vidStat.err) + '</span>' : ''}</p>
<p>Пошук назв: ${VKEY ? 'Visicom — сьогодні запитів ' + vStat.n + ', знайдено всього ' + vStat.ok + (vStat.err ? ' · <span class="bad">помилка: ' + esc(vStat.err) + '</span>' : '') : 'Nominatim (ключ Visicom не додано)'}</p>${gzInfo.streets < 100 || !gzInfo.hroms ? '<p class="bad">База OSM неповна — <a href="osm">завантажити через телефон</a></p>' : ''}${CHANNELS.length ? st : '<p class="bad">У channels.json не вказано канал.</p>'}
<p>Відгуки бета-тесту: отримано ${FEED.n}${FEED.queue.length ? ', <span class="bad">ще не доставлено в Telegram: ' + FEED.queue.length + '</span>' : ''} (приходять у «Збережені» з позначкою #відгук_карта)</p>
<p><a href="points">📋 Невідомі місця → Excel → мої координати</a> · <a href="api/unresolved">список (JSON)</a></p>
${list.map(([k, p]) => `<div class="p"><a href="https://t.me/${esc(k)}" target="_blank">${esc(k)} · ${new Date(p.t).toLocaleString('uk-UA', { timeZone: TZ })}</a> <small style="color:#8e8fa3">· правок побачено: ${p.edits || 0}, остання зміна о ${new Date(p.changed || p.t).toLocaleTimeString('uk-UA', { timeZone: TZ })}</small>
${p.dbg.map(([a, b]) => `<div class="l"><span>${esc(a)}</span><span class="${/НЕ ЗНАЙДЕНО/.test(b) ? 'bad' : ''}">${esc(b)}</span></div>`).join('')}</div>`).join('') || '<p>Поки що немає повідомлень.</p>'}`;
}
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.svg': 'image/svg+xml', '.json': 'application/json' };
const HANDLE = (req, res) => {
  const u = new URL(req.url, 'http://x'), p = u.pathname;
  const json = o => { res.writeHead(200, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }); res.end(JSON.stringify(o)); };
  if (p === '/api/events') { res.writeHead(200, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }); return res.end(evCache); }
  if (p === '/api/stream') {
    res.writeHead(200, { 'content-type': 'text/event-stream; charset=utf-8', 'cache-control': 'no-store', connection: 'keep-alive', 'x-accel-buffering': 'no' });
    res.write(`retry: 3000\nevent: events\ndata: ${evCache}\n\n`); streams.add(res);
    req.on('close', () => streams.delete(res)); return;
  }
  if (p === '/manifest.webmanifest') { res.writeHead(200, { 'content-type': 'application/manifest+json' }); return res.end(MANIFEST); }
  if (p === '/sw.js') { res.writeHead(200, { 'content-type': 'text/javascript', 'cache-control': 'no-cache' }); return res.end(SW); }
  { const ic = p.slice(1); if (typeof ICONS !== 'undefined' && ICONS[ic]) { res.writeHead(200, { 'content-type': ic.endsWith('.svg') ? 'image/svg+xml' : 'image/png', 'cache-control': 'public, max-age=604800' }); return res.end(Buffer.from(ICONS[ic], 'base64')); } }
  if (p === '/api/river') return json(RIVER);
  if (p === '/api/areas') return json(HROMS.filter(h => h.lines).map(h => ({ key: h.key, label: h.label, lines: h.lines, centre: h.centre ? [h.centre.lat, h.centre.lon] : null })));
  if (p === '/api/hromadas') return json(HROMS.map(h => ({ name: h.label, centre: h.centre ? h.centre.name : null, boundary: !!h.lines,
    settlements: GZ.places.filter(q => q.hrom === h.key && q.r >= 2).map(q => q.name) })));
  if (p === '/api/places') {   // для прогнозу руху на телефоні: населені пункти й відомі точки (компактно)
    const seen = new Set(), out = [];
    for (const q of [...GZ.points, ...GZ.towns, ...GZ.places.filter(q => q.r >= 3)]) {
      const nm = String(q.name || '').split(',')[0].trim(); if (!nm || q.lat == null) continue;
      const k = norm(nm) + Math.round(q.lat * 50) + ',' + Math.round(q.lon * 50); if (seen.has(k)) continue; seen.add(k);
      out.push([nm, +q.lat.toFixed(5), +q.lon.toFixed(5), q.kind === 'point' ? 1 : q.r || 3]);
    }
    return json(out);
  }
  if (p === '/api/config') return json({ center: [DEF.lat, DEF.lon], zoom: loc.zoom || 12, title: loc.title || 'Нікопольщина', channels: CHANNELS, tiles: TILES, visicom: !!VKEY && vtStat.ok !== false });
  // Тайли Visicom через наш сервер — ключ не потрапляє в браузер. Кеш у пам'яті + браузер кешує на тиждень.
  const vt = p.match(/^\/vt\/(\d{1,2})\/(\d+)\/(\d+)\.png$/);
  if (vt) {
    if (!VKEY) { res.writeHead(404); return res.end(); }
    const [, z, x, y] = vt, k = z + '/' + x + '/' + y, hit = VTC.get(k);
    const send = b => { res.writeHead(200, { 'content-type': 'image/png', 'cache-control': 'public, max-age=604800', 'access-control-allow-origin': '*' }); res.end(b); };
    if (hit) { VTC.delete(k); VTC.set(k, hit); return send(hit); }
    fetch('https://tms' + (1 + (+x + +y) % 3) + '.visicom.ua/2.0.0/planet3/base/' + k + '.png?key=' + encodeURIComponent(VKEY), { headers: { 'user-agent': UA, referer: 'https://' + (req.headers.host || 'localhost') + '/' }, signal: AbortSignal.timeout(15000) })
      .then(async r => { if (!r.ok) { vtStat.err = 'HTTP ' + r.status; if (r.status === 401 || r.status === 403) vtStat.ok = false; res.writeHead(r.status === 404 ? 404 : 502); return res.end(); }
        const b = Buffer.from(await r.arrayBuffer()); vtStat.ok = true; vtStat.n++; VTC.set(k, b); if (VTC.size > 1500) VTC.delete(VTC.keys().next().value); send(b); })
      .catch(e => { vtStat.err = e.message; res.writeHead(502); res.end(); });
    return;
  }
  if (p === '/api/status') return json({ version: VERSION, api: { ok: apiOK(), err: TG.err }, now: Date.now(), channels: CHANNELS, chStat, gz: gzInfo, geoQueue: gq.size, health: health(), clients: streams.size });
  if (p === '/api/unresolved') {
    const c = {}; for (const x of posts.values()) for (const n of x.unres) c[n] = (c[n] || 0) + 1;
    return json(Object.entries(c).sort((a, b) => b[1] - a[1]).map(([name, count]) => ({ name, count })));
  }
  if (p === '/login') { handleLogin(req, res); return; }
  if (p === '/osm') { res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' }); return res.end(importPage()); }
  if (p === '/api/osm-upload') { handleUpload(req, res); return; }
  if (p === '/api/ext/video') { handleVideo(req, res); return; }
  if (p === '/api/ext/unknown' || p === '/api/ext/points') {   // для помічника «Штурмана»: невідомі місця і додавання точок
    (async () => {
      const out = (o, c = 200) => { res.writeHead(c, { 'content-type': 'application/json; charset=utf-8' }); res.end(JSON.stringify(o)); };
      try {
        const b = req.method === 'POST' ? JSON.parse(await readRaw(req, 2e5) || '{}') : { key: u.searchParams.get('key') };
        if (!VKEY_VIDEO || b.key !== VKEY_VIDEO) return out({ ok: false, err: 'невірний ключ (VIDEO_KEY)' }, 403);
        if (p === '/api/ext/unknown') return out({ ok: true, items: Object.values(QLOG).filter(e => !userResolved(e) && Date.now() - e.last < 30 * 864e5)
          .sort((a, c) => c.posts.length - a.posts.length).slice(0, 80)
          .map(e => ({ name: e.name, status: e.status, place: e.place || e.town || '', hromada: e.hromada || '', near: e.between || '', ll: e.ll || null, count: e.posts.length, guess: e.guess || '' })) });
        let n = 0;
        for (const x of (b.points || []).slice(0, 50)) {
          const ll = [+x.lat, +x.lon]; if (!x.name || !inRegion({ lat: ll[0], lon: ll[1] })) continue;
          const tw = townAt(ll) || '', main = mainName(String(x.name).slice(0, 60));
          USER.points[tw ? main + ' | ' + tw : main] = [+ll[0].toFixed(6), +ll[1].toFixed(6)]; n++;
        }
        if (n) { writeCache(UFILE, USER); for (const k of Object.keys(QLOG)) if (userResolved(QLOG[k])) delete QLOG[k]; compile(lastG || {}); for (const q of posts.values()) q.dirty = true; }
        out({ ok: true, added: n });
      } catch (e) { out({ ok: false, err: e.message }); }
    })();
    return;
  }
  if (p.startsWith('/api/push/')) { handlePush(req, res, p); return; }
  if (p === '/api/feedback') { handleFeedback(req, res); return; }
  if (p === '/points') { res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' }); return res.end(pointsPage()); }
  if (p === '/api/points-upload') { handlePointsUpload(req, res); return; }
  if (p === '/unknown.xlsx') { const b = buildXlsx(); res.writeHead(200, { 'content-type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'content-disposition': "attachment; filename*=UTF-8''" + encodeURIComponent('Невідомі місця ' + new Date().toISOString().slice(0, 10) + '.xlsx'), 'cache-control': 'no-store' }); return res.end(b); }
  if (p === '/debug') { res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' }); return res.end(debugPage()); }
  if (p === '/healthz') { res.writeHead(200); return res.end('ok'); }
  if (p === '/' || p === '/index.html') { res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-cache' }); return res.end(INDEX_HTML); }
  res.writeHead(404); res.end('not found');
};
http.createServer((req, res) => {
  try { HANDLE(req, res); }
  catch (e) { log('HTTP', String(req.url).slice(0, 80), e.message); try { if (!res.headersSent) res.writeHead(500); res.end(); } catch { } }
}).listen(process.env.PORT || 3000, () => log('карта: http://localhost:' + (process.env.PORT || 3000)));
// остання лінія захисту: помилка в таймері чи обіцянці пишеться в журнал, а карта працює далі
process.on('uncaughtException', e => log('ПОМИЛКА', e && e.stack ? e.stack.split('\n').slice(0, 3).join(' | ') : String(e)));
process.on('unhandledRejection', e => log('ПОМИЛКА (async)', e && e.message ? e.message : String(e)));

compile({});
setTimeout(() => loadExtra(false).catch(e => log('дод. бази', e.message)), 3000);   // паралельно з OSM
loadGazetteer(false).catch(e => log(e.message)).then(() => { if (!HROMS.length || HROMS.some(h => !h.centre)) buildHroms(); }).then(() => loadBoundaries(false)).catch(e => log(e.message)).then(() => loadRiver(false)).catch(e => log(e.message));
if (!CHANNELS.length) log('УВАГА: у channels.json не вказано ім\'я каналу');
CHANNELS.forEach((ch, i) => setTimeout(() => pollLoop(ch), 1500 + i * Math.round(POLL / Math.max(1, CHANNELS.length))));

// ========================= ВБУДОВАНІ СТОРІНКА ТА ІКОНКИ =========================
var ICONS = {"icon-192.png": "iVBORw0KGgoAAAANSUhEUgAAAMAAAADACAYAAABS3GwHAAAWfmNhQlgAABZ+anVtYgAAAB5qdW1kYzJwYQARABCAAACqADibcQNjMnBhAAAAFlhqdW1iAAAAR2p1bWRjMm1hABEAEIAAAKoAOJtxA3VybjpjMnBhOjdkOTM2MmFkLWVmN2EtNGEwMC1hMWE5LTlmZjdhY2IyZWY4OQAAAAOTanVtYgAAAClqdW1kYzJhcwARABCAAACqADibcQNjMnBhLmFzc2VydGlvbnMAAAAAuGp1bWIAAABEanVtZGNib3IAEQAQgAAAqgA4m3ETYzJwYS5pbmdyZWRpZW50LnYzAAAAABhjMnNoZjg7MLVXxjfci+84j7QdIwAAAGxjYm9yo2lkYzpmb3JtYXRpaW1hZ2UvcG5namluc3RhbmNlSUR4LHhtcDppaWQ6ODcxMjFiYzctNTdjNC00NTkxLWJmYTUtYTk5ZGM5MmQwZDdmbHJlbGF0aW9uc2hpcGhwYXJlbnRPZgAAAeJqdW1iAAAAQWp1bWRjYm9yABEAEIAAAKoAOJtxE2MycGEuYWN0aW9ucy52MgAAAAAYYzJzaAueH5/I/JPqEnqoj7Bjr1IAAAGZY2JvcqJnYWN0aW9uc4KiZmFjdGlvbmtjMnBhLm9wZW5lZGpwYXJhbWV0ZXJzoWtpbmdyZWRpZW50c4GiY3VybHgtc2VsZiNqdW1iZj1jMnBhLmFzc2VydGlvbnMvYzJwYS5pbmdyZWRpZW50LnYzZGhhc2hYIDbziMcLKABUoeKBxwzyRW+IQ2Oj4v2IjGzfhYcE8SFepGZhY3Rpb254HWNvbS5hbnRocm9waWMuY2xhdWRlLnByb3ZpZGVkanBhcmFtZXRlcnOheB9jb20uYW50aHJvcGljLm9yaWdpbi1jb25maWRlbmNlZ3Vua25vd25rZGVzY3JpcHRpb254ZkNsYXVkZSBwcm92aWRlZCB0aGlzIGZpbGUgYXQgdGhlIHJlcXVlc3Qgb2YgYSB1c2VyIGFuZCBtYXkgaGF2ZSBjcmVhdGVkIG9yIG1vZGlmaWVkIHRoZSBmaWxlIGNvbnRlbnRzLm1zb2Z0d2FyZUFnZW50oWRuYW1lZkNsYXVkZXJhbGxBY3Rpb25zSW5jbHVkZWT1AAAAyGp1bWIAAABAanVtZGNib3IAEQAQgAAAqgA4m3ETYzJwYS5oYXNoLmRhdGEAAAAAGGMyc2gfeOmCEM8HUfU/siO3n3zoAAAAgGNib3KlY2FsZ2ZzaGEyNTZjcGFkTQAAAAAAAAAAAAAAAABkaGFzaFggFBk43fnWRYvEYT7SSRJe226Q3KOC5N5zAQg3D5orPCZkbmFtZW5qdW1iZiBtYW5pZmVzdGpleGNsdXNpb25zgaJlc3RhcnQYIWZsZW5ndGgZFooAAAI+anVtYgAAACdqdW1kYzJjbAARABCAAACqADibcQNjMnBhLmNsYWltLnYyAAAAAg9jYm9ypWNhbGdmc2hhMjU2aXNpZ25hdHVyZXhNc2VsZiNqdW1iZj0vYzJwYS91cm46YzJwYTo3ZDkzNjJhZC1lZjdhLTRhMDAtYTFhOS05ZmY3YWNiMmVmODkvYzJwYS5zaWduYXR1cmVqaW5zdGFuY2VJRHgseG1wOmlpZDo1YjMwZTY4ZS01MTNmLTQwMDgtYTFjMC04ZDM4MzllMDBmNjZyY3JlYXRlZF9hc3NlcnRpb25zg6JjdXJseC1zZWxmI2p1bWJmPWMycGEuYXNzZXJ0aW9ucy9jMnBhLmluZ3JlZGllbnQudjNkaGFzaFggNvOIxwsoAFSh4oHHDPJFb4hDY6Pi/YiMbN+FhwTxIV6iY3VybHgqc2VsZiNqdW1iZj1jMnBhLmFzc2VydGlvbnMvYzJwYS5hY3Rpb25zLnYyZGhhc2hYIIcZTiG42t3hPF5Q95CJ/zGC7zzzl8j5j4B+g/85+dnAomN1cmx4KXNlbGYjanVtYmY9YzJwYS5hc3NlcnRpb25zL2MycGEuaGFzaC5kYXRhZGhhc2hYIKhpg3bWaVrd1mUH0MI9VlXXbyIT1JzSOQZosXb8wdEwdGNsYWltX2dlbmVyYXRvcl9pbmZvo2RuYW1lb0FudGhyb3BpYyBGaWxlc2d2ZXJzaW9uZTEuMC4wa3NwZWNWZXJzaW9uZTIuNC4wAAAQOGp1bWIAAAAoanVtZGMyY3MAEQAQgAAAqgA4m3EDYzJwYS5zaWduYXR1cmUAAAAQCGNib3LShFkCEqIBJhghWQIKMIICBjCCAY2gAwIBAgIUQOWgCu7COdC+uIP6BkIFPWdVEwAwCgYIKoZIzj0EAwMwSTEXMBUGA1UEChMOQW50aHJvcGljLCBQQkMxLjAsBgNVBAMTJUFudGhyb3BpYyBDb250ZW50IENyZWRlbnRpYWxzIFJvb3QgQ0EwHhcNMjYwODA3MTg0MzU2WhcNMjgwODA2MTk0MzU2WjBEMRcwFQYDVQQKEw5BbnRocm9waWMsIFBCQzEpMCcGA1UEAxMgQW50aHJvcGljIENsYXVkZSBDb250ZW50IFNpZ25pbmcwWTATBgcqhkjOPQIBBggqhkjOPQMBBwNCAASYegpry1AYBRTVNL1CpTlbROnY3dey+UrsF9C3phYrATN3ZHf93Mo8RQN0KOUuOn19P4oWNFWe5n2/She9N7eTo1gwVjAOBgNVHQ8BAf8EBAMCB4AwFQYDVR0lBA4wDAYKKwYBBAGD6F4CATAMBgNVHRMBAf8EAjAAMB8GA1UdIwQYMBaAFM5R4gSBTmRbI/jjxM+aPpzB11zCMAoGCCqGSM49BAMDA2cAMGQCMDFzHRSeAXrSy1WOzkbhPZ6Km2wGTmZ/2gK18k8BQGXyqz88Rdrz6CTX9flAnYNVxgIwcF9c3fVhqmJKpi+UhasNUMko69cyX6STPfta3Q8EjyzDjzoyrol46FP6VFHhvUcJoWNwYWRZDZ4AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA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", "icon-512.png": "iVBORw0KGgoAAAANSUhEUgAAAgAAAAIACAYAAAD0eNT6AAAWfmNhQlgAABZ+anVtYgAAAB5qdW1kYzJwYQARABCAAACqADibcQNjMnBhAAAAFlhqdW1iAAAAR2p1bWRjMm1hABEAEIAAAKoAOJtxA3VybjpjMnBhOjliNzVmOWRlLTFkMjgtNDZjMi04NzUxLWUwNmIzZTMyY2U3OQAAAAOTanVtYgAAAClqdW1kYzJhcwARABCAAACqADibcQNjMnBhLmFzc2VydGlvbnMAAAAAuGp1bWIAAABEanVtZGNib3IAEQAQgAAAqgA4m3ETYzJwYS5pbmdyZWRpZW50LnYzAAAAABhjMnNoOANTkGoG/Ia8mVmq/IQQpAAAAGxjYm9yo2lkYzpmb3JtYXRpaW1hZ2UvcG5namluc3RhbmNlSUR4LHhtcDppaWQ6N2EyMzJhZjEtY2FmMS00N2ZlLWE5OTQtMWRjMGVhNjY2ZTBibHJlbGF0aW9uc2hpcGhwYXJlbnRPZgAAAeJqdW1iAAAAQWp1bWRjYm9yABEAEIAAAKoAOJtxE2MycGEuYWN0aW9ucy52MgAAAAAYYzJzaC8tJzKPPvWCJ3B3KLdsl68AAAGZY2JvcqJnYWN0aW9uc4KiZmFjdGlvbmtjMnBhLm9wZW5lZGpwYXJhbWV0ZXJzoWtpbmdyZWRpZW50c4GiY3VybHgtc2VsZiNqdW1iZj1jMnBhLmFzc2VydGlvbnMvYzJwYS5pbmdyZWRpZW50LnYzZGhhc2hYIF92JT5k3T3kcbsMb9qa/+0a4o7huBeNSWGqISQnVRj5pGZhY3Rpb254HWNvbS5hbnRocm9waWMuY2xhdWRlLnByb3ZpZGVkanBhcmFtZXRlcnOheB9jb20uYW50aHJvcGljLm9yaWdpbi1jb25maWRlbmNlZ3Vua25vd25rZGVzY3JpcHRpb254ZkNsYXVkZSBwcm92aWRlZCB0aGlzIGZpbGUgYXQgdGhlIHJlcXVlc3Qgb2YgYSB1c2VyIGFuZCBtYXkgaGF2ZSBjcmVhdGVkIG9yIG1vZGlmaWVkIHRoZSBmaWxlIGNvbnRlbnRzLm1zb2Z0d2FyZUFnZW50oWRuYW1lZkNsYXVkZXJhbGxBY3Rpb25zSW5jbHVkZWT1AAAAyGp1bWIAAABAanVtZGNib3IAEQAQgAAAqgA4m3ETYzJwYS5oYXNoLmRhdGEAAAAAGGMyc2jiuEGZ/iuwmCGgaCBaggpWAAAAgGNib3KlY2FsZ2ZzaGEyNTZjcGFkTQAAAAAAAAAAAAAAAABkaGFzaFggXCnR3ar28C2ecKfsb/0c4/BZWOyMMxBJRGTy7tv0onpkbmFtZW5qdW1iZiBtYW5pZmVzdGpleGNsdXNpb25zgaJlc3RhcnQYIWZsZW5ndGgZFooAAAI+anVtYgAAACdqdW1kYzJjbAARABCAAACqADibcQNjMnBhLmNsYWltLnYyAAAAAg9jYm9ypWNhbGdmc2hhMjU2aXNpZ25hdHVyZXhNc2VsZiNqdW1iZj0vYzJwYS91cm46YzJwYTo5Yjc1ZjlkZS0xZDI4LTQ2YzItODc1MS1lMDZiM2UzMmNlNzkvYzJwYS5zaWduYXR1cmVqaW5zdGFuY2VJRHgseG1wOmlpZDphOTk5NzA4Ni1kMzQzLTRlODQtODk5MC1mNGViNmE5YzFmOTRyY3JlYXRlZF9hc3NlcnRpb25zg6JjdXJseC1zZWxmI2p1bWJmPWMycGEuYXNzZXJ0aW9ucy9jMnBhLmluZ3JlZGllbnQudjNkaGFzaFggX3YlPmTdPeRxuwxv2pr/7RrijuG4F41JYaohJCdVGPmiY3VybHgqc2VsZiNqdW1iZj1jMnBhLmFzc2VydGlvbnMvYzJwYS5hY3Rpb25zLnYyZGhhc2hYINRX936irSeyb8xHs+yh/YHwGq4CD45Qlpm9oMUjA+OComN1cmx4KXNlbGYjanVtYmY9YzJwYS5hc3NlcnRpb25zL2MycGEuaGFzaC5kYXRhZGhhc2hYIJNyG41X8bQOICG4ez7Elwc4ATlqNCm0cXAUCrubwwKPdGNsYWltX2dlbmVyYXRvcl9pbmZvo2RuYW1lb0FudGhyb3BpYyBGaWxlc2d2ZXJzaW9uZTEuMC4wa3NwZWNWZXJzaW9uZTIuNC4wAAAQOGp1bWIAAAAoanVtZGMyY3MAEQAQgAAAqgA4m3EDYzJwYS5zaWduYXR1cmUAAAAQCGNib3LShFkCEqIBJhghWQIKMIICBjCCAY2gAwIBAgIUQOWgCu7COdC+uIP6BkIFPWdVEwAwCgYIKoZIzj0EAwMwSTEXMBUGA1UEChMOQW50aHJvcGljLCBQQkMxLjAsBgNVBAMTJUFudGhyb3BpYyBDb250ZW50IENyZWRlbnRpYWxzIFJvb3QgQ0EwHhcNMjYwODA3MTg0MzU2WhcNMjgwODA2MTk0MzU2WjBEMRcwFQYDVQQKEw5BbnRocm9waWMsIFBCQzEpMCcGA1UEAxMgQW50aHJvcGljIENsYXVkZSBDb250ZW50IFNpZ25pbmcwWTATBgcqhkjOPQIBBggqhkjOPQMBBwNCAASYegpry1AYBRTVNL1CpTlbROnY3dey+UrsF9C3phYrATN3ZHf93Mo8RQN0KOUuOn19P4oWNFWe5n2/She9N7eTo1gwVjAOBgNVHQ8BAf8EBAMCB4AwFQYDVR0lBA4wDAYKKwYBBAGD6F4CATAMBgNVHRMBAf8EAjAAMB8GA1UdIwQYMBaAFM5R4gSBTmRbI/jjxM+aPpzB11zCMAoGCCqGSM49BAMDA2cAMGQCMDFzHRSeAXrSy1WOzkbhPZ6Km2wGTmZ/2gK18k8BQGXyqz88Rdrz6CTX9flAnYNVxgIwcF9c3fVhqmJKpi+UhasNUMko69cyX6STPfta3Q8EjyzDjzoyrol46FP6VFHhvUcJoWNwYWRZDZ4AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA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", "apple-touch-icon.png": "iVBORw0KGgoAAAANSUhEUgAAALQAAAC0CAYAAAA9zQYyAAAWfmNhQlgAABZ+anVtYgAAAB5qdW1kYzJwYQARABCAAACqADibcQNjMnBhAAAAFlhqdW1iAAAAR2p1bWRjMm1hABEAEIAAAKoAOJtxA3VybjpjMnBhOjI0MWQ0OWY4LTVjY2QtNDE1Ny05ZjhmLWFhY2ZjNjFkMGMzNAAAAAOTanVtYgAAAClqdW1kYzJhcwARABCAAACqADibcQNjMnBhLmFzc2VydGlvbnMAAAAAuGp1bWIAAABEanVtZGNib3IAEQAQgAAAqgA4m3ETYzJwYS5pbmdyZWRpZW50LnYzAAAAABhjMnNodmN3vUE4nGgdWotp99nlCQAAAGxjYm9yo2lkYzpmb3JtYXRpaW1hZ2UvcG5namluc3RhbmNlSUR4LHhtcDppaWQ6OWU4YTYzMjAtMmU1Zi00MDI3LThkYmMtYjhmMzU2YzZhMmIxbHJlbGF0aW9uc2hpcGhwYXJlbnRPZgAAAeJqdW1iAAAAQWp1bWRjYm9yABEAEIAAAKoAOJtxE2MycGEuYWN0aW9ucy52MgAAAAAYYzJzaA7Lr9y/I93lM7iGXDvv1TgAAAGZY2JvcqJnYWN0aW9uc4KiZmFjdGlvbmtjMnBhLm9wZW5lZGpwYXJhbWV0ZXJzoWtpbmdyZWRpZW50c4GiY3VybHgtc2VsZiNqdW1iZj1jMnBhLmFzc2VydGlvbnMvYzJwYS5pbmdyZWRpZW50LnYzZGhhc2hYIFdZ5a935DxoBG2RMhgCIbmfsd9OpY83oDPC1h+FB/AppGZhY3Rpb254HWNvbS5hbnRocm9waWMuY2xhdWRlLnByb3ZpZGVkanBhcmFtZXRlcnOheB9jb20uYW50aHJvcGljLm9yaWdpbi1jb25maWRlbmNlZ3Vua25vd25rZGVzY3JpcHRpb254ZkNsYXVkZSBwcm92aWRlZCB0aGlzIGZpbGUgYXQgdGhlIHJlcXVlc3Qgb2YgYSB1c2VyIGFuZCBtYXkgaGF2ZSBjcmVhdGVkIG9yIG1vZGlmaWVkIHRoZSBmaWxlIGNvbnRlbnRzLm1zb2Z0d2FyZUFnZW50oWRuYW1lZkNsYXVkZXJhbGxBY3Rpb25zSW5jbHVkZWT1AAAAyGp1bWIAAABAanVtZGNib3IAEQAQgAAAqgA4m3ETYzJwYS5oYXNoLmRhdGEAAAAAGGMyc2iGnkYu4SW2E9zpeblwgvDhAAAAgGNib3KlY2FsZ2ZzaGEyNTZjcGFkTQAAAAAAAAAAAAAAAABkaGFzaFggLglmgT9V622mdAeY6dUms+6SGoqdO0fg7s8mNaX+bTxkbmFtZW5qdW1iZiBtYW5pZmVzdGpleGNsdXNpb25zgaJlc3RhcnQYIWZsZW5ndGgZFooAAAI+anVtYgAAACdqdW1kYzJjbAARABCAAACqADibcQNjMnBhLmNsYWltLnYyAAAAAg9jYm9ypWNhbGdmc2hhMjU2aXNpZ25hdHVyZXhNc2VsZiNqdW1iZj0vYzJwYS91cm46YzJwYToyNDFkNDlmOC01Y2NkLTQxNTctOWY4Zi1hYWNmYzYxZDBjMzQvYzJwYS5zaWduYXR1cmVqaW5zdGFuY2VJRHgseG1wOmlpZDo0NzQ3NmM3MS1lYTNiLTQzZTAtYjAzMy0yOTg0YzAzNTEyY2RyY3JlYXRlZF9hc3NlcnRpb25zg6JjdXJseC1zZWxmI2p1bWJmPWMycGEuYXNzZXJ0aW9ucy9jMnBhLmluZ3JlZGllbnQudjNkaGFzaFggV1nlr3fkPGgEbZEyGAIhuZ+x306ljzegM8LWH4UH8CmiY3VybHgqc2VsZiNqdW1iZj1jMnBhLmFzc2VydGlvbnMvYzJwYS5hY3Rpb25zLnYyZGhhc2hYIPo7VcTZojO3KewWKwQrd/1KaNhS9z8fIGwvFOfhSnC6omN1cmx4KXNlbGYjanVtYmY9YzJwYS5hc3NlcnRpb25zL2MycGEuaGFzaC5kYXRhZGhhc2hYIJp0EUM8z8LyyoN+rGu2yWfys1GV/PwV3sTzZtivxRd0dGNsYWltX2dlbmVyYXRvcl9pbmZvo2RuYW1lb0FudGhyb3BpYyBGaWxlc2d2ZXJzaW9uZTEuMC4wa3NwZWNWZXJzaW9uZTIuNC4wAAAQOGp1bWIAAAAoanVtZGMyY3MAEQAQgAAAqgA4m3EDYzJwYS5zaWduYXR1cmUAAAAQCGNib3LShFkCEqIBJhghWQIKMIICBjCCAY2gAwIBAgIUQOWgCu7COdC+uIP6BkIFPWdVEwAwCgYIKoZIzj0EAwMwSTEXMBUGA1UEChMOQW50aHJvcGljLCBQQkMxLjAsBgNVBAMTJUFudGhyb3BpYyBDb250ZW50IENyZWRlbnRpYWxzIFJvb3QgQ0EwHhcNMjYwODA3MTg0MzU2WhcNMjgwODA2MTk0MzU2WjBEMRcwFQYDVQQKEw5BbnRocm9waWMsIFBCQzEpMCcGA1UEAxMgQW50aHJvcGljIENsYXVkZSBDb250ZW50IFNpZ25pbmcwWTATBgcqhkjOPQIBBggqhkjOPQMBBwNCAASYegpry1AYBRTVNL1CpTlbROnY3dey+UrsF9C3phYrATN3ZHf93Mo8RQN0KOUuOn19P4oWNFWe5n2/She9N7eTo1gwVjAOBgNVHQ8BAf8EBAMCB4AwFQYDVR0lBA4wDAYKKwYBBAGD6F4CATAMBgNVHRMBAf8EAjAAMB8GA1UdIwQYMBaAFM5R4gSBTmRbI/jjxM+aPpzB11zCMAoGCCqGSM49BAMDA2cAMGQCMDFzHRSeAXrSy1WOzkbhPZ6Km2wGTmZ/2gK18k8BQGXyqz88Rdrz6CTX9flAnYNVxgIwcF9c3fVhqmJKpi+UhasNUMko69cyX6STPfta3Q8EjyzDjzoyrol46FP6VFHhvUcJoWNwYWRZDZ4AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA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", "icon.svg": "PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCA2NCA2NCIgeG1sbnM6YzJwYT0iaHR0cDovL2MycGEub3JnL21hbmlmZXN0Ij48cmVjdCB3aWR0aD0iNjQiIGhlaWdodD0iNjQiIHJ4PSIxNCIgZmlsbD0iIzA3MDgwYyIvPjxnIGZpbGw9Im5vbmUiIHN0cm9rZT0iIzJlYzRiNiIgc3Ryb2tlLXdpZHRoPSIyIj48Y2lyY2xlIGN4PSIzMiIgY3k9IjMyIiByPSIyNSIgb3BhY2l0eT0iLjYiLz48Y2lyY2xlIGN4PSIzMiIgY3k9IjMyIiByPSIxOCIgb3BhY2l0eT0iLjQ1Ii8+PGNpcmNsZSBjeD0iMzIiIGN5PSIzMiIgcj0iMTEiIG9wYWNpdHk9Ii4zIi8+PC9nPjxwYXRoIGQ9Ik0zOCAxNEw0NSAyOEwzOCAyNUwzMSAyOFoiIGZpbGw9IiNmZjlmMWMiLz48Y2lyY2xlIGN4PSIzMiIgY3k9IjMyIiByPSIyLjUiIGZpbGw9IiNlY2VjZjQiLz48bWV0YWRhdGE+PGMycGE6bWFuaWZlc3Q+QUFBV2dtcDFiV0lBQUFBZWFuVnRaR015Y0dFQUVRQVFnQUFBcWdBNG0zRURZekp3WVFBQUFCWmNhblZ0WWdBQUFFZHFkVzFrWXpKdFlRQVJBQkNBQUFDcUFEaWJjUU4xY200Nll6SndZVHBsTldNeU56QmpPQzFsTTJFekxUUmxOell0T1daaVl5MHhOelEwTVRCak5tSm1OallBQUFBRGwycDFiV0lBQUFBcGFuVnRaR015WVhNQUVRQVFnQUFBcWdBNG0zRURZekp3WVM1aGMzTmxjblJwYjI1ekFBQUFBTHhxZFcxaUFBQUFSR3AxYldSalltOXlBQkVBRUlBQUFLb0FPSnR4RTJNeWNHRXVhVzVuY21Wa2FXVnVkQzUyTXdBQUFBQVlZekp6YURBV0lwdnFORDVDT21BVHFzdERoNHdBQUFCd1kySnZjcU5wWkdNNlptOXliV0YwYldsdFlXZGxMM04yWnl0NGJXeHFhVzV6ZEdGdVkyVkpSSGdzZUcxd09tbHBaRG81T0RBeE1tWXlZUzFqWVRNM0xUUmxObVl0T1ROa05TMDVZemhpWTJJd05qTmlPREZzY21Wc1lYUnBiMjV6YUdsd2FIQmhjbVZ1ZEU5bUFBQUI0bXAxYldJQUFBQkJhblZ0WkdOaWIzSUFFUUFRZ0FBQXFnQTRtM0VUWXpKd1lTNWhZM1JwYjI1ekxuWXlBQUFBQUJoak1uTm84YjdTU0N5VGNDWDdXVFV5empnMGJRQUFBWmxqWW05eW9tZGhZM1JwYjI1emdxSm1ZV04wYVc5dWEyTXljR0V1YjNCbGJtVmthbkJoY21GdFpYUmxjbk9oYTJsdVozSmxaR2xsYm5SemdhSmpkWEpzZUMxelpXeG1JMnAxYldKbVBXTXljR0V1WVhOelpYSjBhVzl1Y3k5ak1uQmhMbWx1WjNKbFpHbGxiblF1ZGpOa2FHRnphRmdndEFCRndyeUxNSkgyWko5SXpTMEk5M2xtN1pQZTU0SGk0MDdFTTV5ckNJbWtabUZqZEdsdmJuZ2RZMjl0TG1GdWRHaHliM0JwWXk1amJHRjFaR1V1Y0hKdmRtbGtaV1JxY0dGeVlXMWxkR1Z5YzZGNEgyTnZiUzVoYm5Sb2NtOXdhV011YjNKcFoybHVMV052Ym1acFpHVnVZMlZuZFc1cmJtOTNibXRrWlhOamNtbHdkR2x2Ym5obVEyeGhkV1JsSUhCeWIzWnBaR1ZrSUhSb2FYTWdabWxzWlNCaGRDQjBhR1VnY21WeGRXVnpkQ0J2WmlCaElIVnpaWElnWVc1a0lHMWhlU0JvWVhabElHTnlaV0YwWldRZ2IzSWdiVzlrYVdacFpXUWdkR2hsSUdacGJHVWdZMjl1ZEdWdWRITXViWE52Wm5SM1lYSmxRV2RsYm5TaFpHNWhiV1ZtUTJ4aGRXUmxjbUZzYkVGamRHbHZibk5KYm1Oc2RXUmxaUFVBQUFESWFuVnRZZ0FBQUVCcWRXMWtZMkp2Y2dBUkFCQ0FBQUNxQURpYmNSTmpNbkJoTG1oaGMyZ3VaR0YwWVFBQUFBQVlZekp6YURWWUZjREdoRXlxN0ZheDJTOEpsdFFBQUFDQVkySnZjcVZqWVd4blpuTm9ZVEkxTm1Od1lXUk1BQUFBQUFBQUFBQUFBQUFBWkdoaGMyaFlJQlVtV2tvY3dwREZDWk9nRGZ0RDZHZExlZ1RJY0xmWlVNZGlyRzR5bHdPNVpHNWhiV1Z1YW5WdFltWWdiV0Z1YVdabGMzUnFaWGhqYkhWemFXOXVjNEdpWlhOMFlYSjBHUUhSWm14bGJtZDBhQmtlQkFBQUFqNXFkVzFpQUFBQUoycDFiV1JqTW1Oc0FCRUFFSUFBQUtvQU9KdHhBMk15Y0dFdVkyeGhhVzB1ZGpJQUFBQUNEMk5pYjNLbFkyRnNaMlp6YUdFeU5UWnBjMmxuYm1GMGRYSmxlRTF6Wld4bUkycDFiV0ptUFM5ak1uQmhMM1Z5Ympwak1uQmhPbVUxWXpJM01HTTRMV1V6WVRNdE5HVTNOaTA1Wm1KakxURTNORFF4TUdNMlltWTJOaTlqTW5CaExuTnBaMjVoZEhWeVpXcHBibk4wWVc1alpVbEVlQ3g0YlhBNmFXbGtPak0wWkdObU5qUXhMVFJqTlRJdE5EbGlNQzFoWldaa0xUQmtOakZpTkRJeE0ySTBPWEpqY21WaGRHVmtYMkZ6YzJWeWRHbHZibk9Eb21OMWNteDRMWE5sYkdZamFuVnRZbVk5WXpKd1lTNWhjM05sY25ScGIyNXpMMk15Y0dFdWFXNW5jbVZrYVdWdWRDNTJNMlJvWVhOb1dDQzBBRVhDdklzd2tmWmtuMGpOTFFqM2VXYnRrOTduZ2VMalRzUXpuS3NJaWFKamRYSnNlQ3B6Wld4bUkycDFiV0ptUFdNeWNHRXVZWE56WlhKMGFXOXVjeTlqTW5CaExtRmpkR2x2Ym5NdWRqSmthR0Z6YUZnZ2NTWUpkRDdZZEF4UHNkcEtnWTVhbEdOSDdqMGRyVWc3Q3c2UmZsTGU1RGFpWTNWeWJIZ3BjMlZzWmlOcWRXMWlaajFqTW5CaExtRnpjMlZ5ZEdsdmJuTXZZekp3WVM1b1lYTm9MbVJoZEdGa2FHRnphRmdncUtoTEEzK1VOK3J1MGZ0dlhwWGlFR1ZDYnkwMWExUXlzdGZwa3lGWGExQjBZMnhoYVcxZloyVnVaWEpoZEc5eVgybHVabStqWkc1aGJXVnZRVzUwYUhKdmNHbGpJRVpwYkdWelozWmxjbk5wYjI1bE1TNHdMakJyYzNCbFkxWmxjbk5wYjI1bE1pNDBMakFBQUJBNGFuVnRZZ0FBQUNocWRXMWtZekpqY3dBUkFCQ0FBQUNxQURpYmNRTmpNbkJoTG5OcFoyNWhkSFZ5WlFBQUFCQUlZMkp2Y3RLRVdRSVNvZ0VtR0NGWkFnb3dnZ0lHTUlJQmphQURBZ0VDQWhSQTVhQUs3c0k1MEw2NGcvb0dRZ1U5WjFVVEFEQUtCZ2dxaGtqT1BRUURBekJKTVJjd0ZRWURWUVFLRXc1QmJuUm9jbTl3YVdNc0lGQkNRekV1TUN3R0ExVUVBeE1sUVc1MGFISnZjR2xqSUVOdmJuUmxiblFnUTNKbFpHVnVkR2xoYkhNZ1VtOXZkQ0JEUVRBZUZ3MHlOakE0TURjeE9EUXpOVFphRncweU9EQTRNRFl4T1RRek5UWmFNRVF4RnpBVkJnTlZCQW9URGtGdWRHaHliM0JwWXl3Z1VFSkRNU2t3SndZRFZRUURFeUJCYm5Sb2NtOXdhV01nUTJ4aGRXUmxJRU52Ym5SbGJuUWdVMmxuYm1sdVp6QlpNQk1HQnlxR1NNNDlBZ0VHQ0NxR1NNNDlBd0VIQTBJQUJKaDZDbXZMVUJnRkZOVTB2VUtsT1Z0RTZkamQxN0w1U3V3WDBMZW1GaXNCTTNka2QvM2N5anhGQTNRbzVTNDZmWDAvaWhZMFZaN21mYjlLRjcwM3Q1T2pXREJXTUE0R0ExVWREd0VCL3dRRUF3SUhnREFWQmdOVkhTVUVEakFNQmdvckJnRUVBWVBvWGdJQk1Bd0dBMVVkRXdFQi93UUNNQUF3SHdZRFZSMGpCQmd3Rm9BVXpsSGlCSUZPWkZzaitPUEV6NW8rbk1IWFhNSXdDZ1lJS29aSXpqMEVBd01EWndBd1pBSXdNWE1kRko0QmV0TExWWTdPUnVFOW5vcWJiQVpPWm4vYUFyWHlUd0ZBWmZLclB6eEYydlBvSk5mMStVQ2RnMVhHQWpCd1gxemQ5V0dxWWtxbUw1U0ZxdzFReVNqcjF6SmZwSk05KzFyZER3U1BMTU9QT2pLdWlYam9VL3BVVWVHOVJ3bWhZM0JoWkZrTm5nQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBUFpZUURtbHVmRjYvYlN5MW9qekowWnFQOFJQd3FPaGlIT29jNlp1RFYvN0ZhcEJQWExvTGYzL1p2VlVzd2VqaGQ2c0lYN3JWTWJDZk1yc0NGSXJkeHdOaGxvPTwvYzJwYTptYW5pZmVzdD48L21ldGFkYXRhPjwvc3ZnPg=="};
var INDEX_HTML = "<!doctype html>\n<html lang=\"uk\"><head><meta charset=\"utf-8\">\n<meta name=\"viewport\" content=\"width=device-width,initial-scale=1,viewport-fit=cover,maximum-scale=1\">\n<meta name=\"apple-mobile-web-app-capable\" content=\"yes\">\n<meta name=\"mobile-web-app-capable\" content=\"yes\">\n<meta name=\"apple-mobile-web-app-status-bar-style\" content=\"black-translucent\">\n<meta name=\"apple-mobile-web-app-title\" content=\"Загрози\">\n<meta name=\"theme-color\" content=\"#04060b\">\n<link rel=\"manifest\" href=\"/manifest.webmanifest\">\n<link rel=\"apple-touch-icon\" href=\"/apple-touch-icon.png\">\n<link rel=\"icon\" href=\"/icon.svg\" type=\"image/svg+xml\">\n<title>Нікопольщина — загрози</title>\n<link rel=\"stylesheet\" href=\"https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.css\">\n<style>\n:root{\n --bg:#04060b;--p1:rgba(12,15,24,.74);--p2:rgba(22,26,38,.86);--p3:rgba(255,255,255,.045);\n --line:rgba(255,255,255,.075);--line2:rgba(255,255,255,.14);--tx:#eef0f7;--mu:#8b90a7;--mu2:#5a5f75;\n --calm:#2fd27a;--warn:#ffb020;--hot:#ff3d5a;--acc:#6d7bff;--acc2:#a78bff;--pred:#b78cff;\n --ease:cubic-bezier(.2,.8,.2,1);--spring:cubic-bezier(.34,1.45,.5,1);--out:cubic-bezier(.16,1,.3,1);\n --top:env(safe-area-inset-top);--bot:env(safe-area-inset-bottom);--r:22px}\n*{box-sizing:border-box;-webkit-tap-highlight-color:transparent;margin:0}\nhtml,body{height:100%;background:var(--bg);color:var(--tx);font:15px/1.38 -apple-system,BlinkMacSystemFont,\"SF Pro Text\",\"SF Pro Display\",system-ui,sans-serif;\n overflow:hidden;-webkit-font-smoothing:antialiased;overscroll-behavior:none;user-select:none;-webkit-user-select:none}\nbutton{font:inherit;color:inherit;background:none;border:0;cursor:pointer}\nsvg.i{width:20px;height:20px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round;flex:none}\n.num{font-variant-numeric:tabular-nums}\n.glass{background:var(--p1);-webkit-backdrop-filter:blur(24px) saturate(1.7);backdrop-filter:blur(24px) saturate(1.7);border:1px solid var(--line);\n box-shadow:0 10px 30px rgba(0,0,0,.35),inset 0 1px 0 rgba(255,255,255,.05)}\n\n/* ---------- Заставка ---------- */\n#splash{position:fixed;inset:0;z-index:5000;display:grid;place-items:center;background:radial-gradient(120% 80% at 50% 40%,#0b1224 0,#04060b 60%);transition:opacity .7s var(--ease),visibility .7s}\n#splash.out{opacity:0;visibility:hidden}\n.sp{display:flex;flex-direction:column;align-items:center;gap:22px}\n.radar{width:150px;height:150px;border-radius:50%;position:relative;border:1px solid rgba(109,123,255,.35);\n background:radial-gradient(circle,rgba(109,123,255,.16) 0,transparent 68%),repeating-radial-gradient(circle,transparent 0 24px,rgba(109,123,255,.14) 24px 25px)}\n.radar::before{content:\"\";position:absolute;inset:0;border-radius:50%;background:conic-gradient(from 0deg,rgba(130,150,255,.55),transparent 22%);animation:spin 2.2s linear infinite}\n.radar::after{content:\"\";position:absolute;left:50%;top:50%;width:8px;height:8px;margin:-4px;border-radius:50%;background:#aab4ff;box-shadow:0 0 18px #8d9bff}\n.radar i{position:absolute;width:7px;height:7px;border-radius:50%;background:var(--hot);box-shadow:0 0 12px var(--hot);animation:blip 2.2s infinite}\n.radar i:nth-child(1){left:28%;top:30%;animation-delay:.3s}.radar i:nth-child(2){left:66%;top:58%;animation-delay:1.1s;background:var(--warn);box-shadow:0 0 12px var(--warn)}\n@keyframes blip{0%,100%{opacity:0;transform:scale(.4)}15%{opacity:1;transform:scale(1.2)}60%{opacity:.2}}\n.sp b{font-size:24px;font-weight:800;letter-spacing:-.6px;background:linear-gradient(90deg,#fff,#aab4ff);-webkit-background-clip:text;background-clip:text;color:transparent}\n.sp small{color:var(--mu);font-size:13px;letter-spacing:.3px;margin-top:-14px}\n@keyframes spin{to{transform:rotate(360deg)}}\n\n/* ---------- Карта ---------- */\n#map{position:fixed;inset:0;background:#070a12}\n.t-dark{filter:invert(1) hue-rotate(190deg) brightness(.74) contrast(1.08) saturate(.4)}\n.t-vdark{filter:invert(1) hue-rotate(185deg) brightness(.82) contrast(1.05) saturate(.55)}\n.t-sat{filter:brightness(.72) saturate(.85) contrast(1.05)}\n#vign{position:fixed;inset:0;pointer-events:none;z-index:400;background:radial-gradient(130% 90% at 50% 45%,transparent 55%,rgba(2,4,9,.55) 100%)}\n.leaflet-control-attribution{background:rgba(0,0,0,.35)!important;color:#6b6f82!important;font-size:9px!important;margin-bottom:calc(var(--bot) + 182px)!important}\n.leaflet-control-attribution a{color:#8a8fa5!important}\n.leaflet-tooltip{background:var(--p2);color:var(--tx);border:1px solid var(--line2);border-radius:10px;font-size:12.5px;box-shadow:0 6px 20px rgba(0,0,0,.4);padding:5px 9px}\n.leaflet-tooltip::before{display:none}\n.hl{background:none!important;border:0!important;box-shadow:none!important;color:rgba(255,255,255,.34)!important;font-size:10px!important;font-weight:700;letter-spacing:.8px;\n text-transform:uppercase;text-shadow:0 1px 3px #000,0 0 8px #000;white-space:nowrap;transition:color .5s}\n.hl.hot{color:#ff8a9c!important;text-shadow:0 0 10px rgba(255,61,90,.8),0 1px 3px #000}\n\n/* ---------- Верхня панель ---------- */\n#hud{position:fixed;left:10px;right:10px;top:calc(var(--top) + 8px);z-index:1000;display:flex;gap:8px;align-items:center;animation:drop .8s .2s var(--out) both}\n@keyframes drop{from{transform:translateY(-36px);opacity:0}}\n.cap{display:flex;align-items:center;gap:10px;height:50px;padding:0 14px 0 12px;border-radius:25px;flex:1;min-width:0}\n.cap .tx{min-width:0;display:flex;flex-direction:column;line-height:1.15}\n.cap b{font-weight:750;font-size:16px;letter-spacing:-.3px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}\n.cap small{color:var(--mu);font-size:11.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}\n.cap .clk{margin-left:auto;font-weight:700;font-size:15px;letter-spacing:.2px;color:#cfd3e6}\n.dotl{width:10px;height:10px;border-radius:50%;background:var(--mu2);flex:none;position:relative}\n.dotl.ok{background:var(--calm)}.dotl.ok::after{content:\"\";position:absolute;inset:-4px;border-radius:50%;border:2px solid var(--calm);animation:ring 2s infinite}\n.dotl.bad{background:var(--hot)}\n@keyframes ring{from{transform:scale(.6);opacity:1}to{transform:scale(2.3);opacity:0}}\n.ib{width:50px;height:50px;border-radius:25px;display:grid;place-items:center;flex:none;position:relative;transition:transform .3s var(--spring),background .35s,border-color .35s,color .35s}\n.ib:active{transform:scale(.86)}\n.ib.on{background:rgba(109,123,255,.32);border-color:rgba(140,152,255,.6)}\n#predBtn.on{background:rgba(183,140,255,.3);border-color:rgba(183,140,255,.65);color:#e7dcff}\n#predBtn.on::after{content:\"\";position:absolute;inset:-1px;border-radius:inherit;border:1.5px solid var(--pred);animation:ring 2.4s infinite;opacity:.6}\n\n/* ---------- Рівень небезпеки ---------- */\n#lvl{position:fixed;left:10px;right:10px;top:calc(var(--top) + 66px);z-index:999;height:40px;border-radius:20px;display:flex;align-items:center;gap:10px;padding:0 6px 0 8px;\n animation:drop .8s .3s var(--out) both;overflow:hidden;transition:background .6s,border-color .6s}\n#lvl .ico{width:28px;height:28px;border-radius:14px;display:grid;place-items:center;flex:none;background:color-mix(in srgb,var(--lc) 24%,transparent);color:var(--lc)}\n#lvl .ico svg{width:16px;height:16px}\n#lvl .lt{font-size:12px;font-weight:800;letter-spacing:1px;color:var(--lc);flex:none}\n#lvl .ld{font-size:13px;color:#cfd3e6;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;flex:1;min-width:0}\n#lvl .go{height:28px;padding:0 11px;border-radius:14px;background:rgba(255,255,255,.08);font-size:12.5px;font-weight:650;flex:none}\n#lvl.l1{--lc:var(--calm)}#lvl.l2{--lc:var(--warn)}\n#lvl.l3{--lc:#fff;background:linear-gradient(90deg,rgba(255,61,90,.92),rgba(220,30,70,.86));border-color:rgba(255,120,140,.5)}\n#lvl.l3 .ld{color:#fff}#lvl.l3 .ico{background:rgba(255,255,255,.22)}\n#lvl.l3::before{content:\"\";position:absolute;inset:0;background:linear-gradient(90deg,transparent,rgba(255,255,255,.22),transparent);transform:translateX(-100%);animation:sweep 2.4s infinite}\n@keyframes sweep{to{transform:translateX(100%)}}\n#lvl.l2 .ico{animation:pulse 1.6s infinite}\n@keyframes pulse{50%{box-shadow:0 0 0 6px color-mix(in srgb,var(--lc) 0%,transparent),0 0 0 0 transparent;transform:scale(1.08)}}\n\n/* ---------- Фільтри ---------- */\n#chips{position:fixed;left:0;right:0;top:calc(var(--top) + 114px);z-index:998;display:flex;gap:7px;overflow-x:auto;padding:0 10px 8px;scrollbar-width:none;\n animation:drop .8s .38s var(--out) both;mask-image:linear-gradient(90deg,transparent,#000 10px,#000 calc(100% - 18px),transparent)}\n#chips::-webkit-scrollbar{display:none}\n.chip{flex:none;display:flex;align-items:center;gap:7px;height:32px;padding:0 12px 0 9px;border-radius:16px;font-size:13px;font-weight:600;transition:all .35s var(--ease)}\n.chip .cc{width:18px;height:18px;display:grid;place-items:center}\n.chip .cc svg{width:15px;height:15px;fill:var(--c);stroke:var(--c)}\n.chip .cn{min-width:18px;height:18px;border-radius:9px;background:var(--c);color:#06070b;font-size:11px;font-weight:800;display:none;place-items:center;padding:0 5px}\n.chip.has .cn{display:grid}\n.chip.off{opacity:.4}.chip.off .cc svg{fill:none}\n.chip:active{transform:scale(.93)}\n#banner{position:fixed;left:10px;right:10px;top:calc(var(--top) + 156px);z-index:1001;border-radius:14px;padding:10px 14px;font-size:13px;display:none;\n background:rgba(120,30,45,.9);-webkit-backdrop-filter:blur(16px);backdrop-filter:blur(16px)}\n#banner.show{display:block;animation:drop .45s var(--ease)}\n#banner.info{background:rgba(28,52,104,.92)}\n\n/* ---------- Шторка ---------- */\n#sheet{position:fixed;left:0;right:0;bottom:0;height:calc(100% - var(--top) - 64px);z-index:1002;border-radius:28px 28px 0 0;border-bottom:0;\n display:flex;flex-direction:column;transform:translateY(calc(100% - 176px));will-change:transform;box-shadow:0 -14px 50px rgba(0,0,0,.55);background:rgba(10,13,21,.84)}\n#sheet.anim{transition:transform .6s var(--spring)}\n#grab{padding:9px 0 2px;touch-action:none;cursor:grab}\n#grab span{display:block;width:38px;height:5px;border-radius:3px;background:var(--line2);margin:0 auto}\n#views{position:relative;flex:1;overflow:hidden;overflow:clip}\n#sheet{overflow:hidden;overflow:clip}\n.view{position:absolute;inset:0;display:flex;flex-direction:column;transition:transform .5s var(--out),opacity .4s var(--ease),filter .5s}\n.view.r{transform:translateX(104%);opacity:0;pointer-events:none}\n.view.l{transform:translateX(-26%) scale(.96);opacity:0;pointer-events:none;filter:blur(2px)}\n.vh{display:flex;align-items:center;gap:10px;padding:4px 16px 8px;touch-action:none}\n.vh h2{font-size:21px;font-weight:780;letter-spacing:-.5px;flex:1}\n.back{width:36px;height:36px;border-radius:18px;display:grid;place-items:center;background:var(--p2);border:1px solid var(--line)}\n.scroll{overflow-y:auto;flex:1;padding:0 12px calc(var(--bot) + 20px);-webkit-overflow-scrolling:touch;overflow-x:hidden}\n.head{display:flex;align-items:center;gap:12px;padding:2px 16px 10px;touch-action:none}\n.big{display:flex;align-items:baseline;gap:8px;flex:1;min-width:0}\n.big .n{font-size:34px;font-weight:820;letter-spacing:-1.4px;line-height:1;transition:color .5s}\n.big .n.hot{color:var(--hot);text-shadow:0 0 24px rgba(255,61,90,.45)}\n.big .t{color:var(--mu);font-size:14px;white-space:nowrap}\n.tabs{display:flex;background:rgba(255,255,255,.06);border-radius:12px;padding:3px;position:relative;flex:none}\n.tabs button{position:relative;z-index:1;padding:6px 11px;font-size:13px;font-weight:650;color:var(--mu);transition:color .3s}\n.tabs button.on{color:var(--tx)}\n.tabs .ind{position:absolute;top:3px;bottom:3px;border-radius:9px;background:rgba(255,255,255,.13);transition:left .45s var(--spring),width .45s var(--spring)}\n.sec{font-size:11.5px;font-weight:750;letter-spacing:.9px;text-transform:uppercase;color:var(--mu2);margin:16px 6px 8px;display:flex;align-items:center;gap:8px}\n.sec::after{content:\"\";flex:1;height:1px;background:var(--line)}\n\n/* ---------- Картки ---------- */\n.card{display:flex;gap:12px;width:100%;text-align:left;align-items:center;padding:12px 12px 12px 12px;border-radius:20px;margin-bottom:8px;position:relative;overflow:hidden;\n background:linear-gradient(135deg,color-mix(in srgb,var(--c) 9%,transparent),rgba(255,255,255,.025) 55%);border:1px solid var(--line);\n transition:transform .3s var(--spring),background .3s,opacity .4s}\n.card::before{content:\"\";position:absolute;left:0;top:14px;bottom:14px;width:3px;border-radius:0 3px 3px 0;background:var(--c);box-shadow:0 0 12px var(--c)}\n.card:active{transform:scale(.972)}\n.card.end{opacity:.5;background:rgba(255,255,255,.025)}.card.end::before{box-shadow:none;opacity:.5}\n.card.in{animation:cardIn .6s var(--out) both}\n#list.calm .ev,#list.calm .sc,#list.calm .bar i,#det.calm .fact,#det.calm .tli,#det.calm .cand i{animation:none!important}\n@keyframes cardIn{from{transform:translateY(18px) scale(.96);opacity:0}}\n.badge{width:46px;height:46px;border-radius:15px;display:grid;place-items:center;flex:none;position:relative;\n background:radial-gradient(circle at 35% 30%,color-mix(in srgb,var(--c) 30%,#141826),color-mix(in srgb,var(--c) 10%,#0b0e16));border:1px solid color-mix(in srgb,var(--c) 40%,transparent)}\n.badge svg{width:25px;height:25px;fill:var(--c);stroke:var(--c);filter:drop-shadow(0 0 6px color-mix(in srgb,var(--c) 60%,transparent))}\n.badge.live::after{content:\"\";position:absolute;inset:-1px;border-radius:inherit;border:2px solid var(--c);animation:ringSm 1.8s infinite;pointer-events:none}\n@keyframes ringSm{from{transform:scale(1);opacity:.9}to{transform:scale(1.22);opacity:0}}\n.cb{flex:1;min-width:0}\n.ct{display:flex;align-items:center;gap:6px;font-weight:720;font-size:15.5px;letter-spacing:-.25px}\n.ct>span:first-child{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}\n.cp{display:block;font-size:14px;margin-top:1px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:#dde0ec}\n.cm{color:var(--mu);font-size:12.5px;margin-top:4px;display:flex;gap:6px;flex-wrap:wrap;align-items:center}\n.cm b{color:var(--tx);font-weight:650}\n.st{font-size:10.5px;font-weight:800;letter-spacing:.3px;padding:2px 7px;border-radius:7px;background:rgba(255,61,90,.2);color:#ff8597;flex:none;text-transform:uppercase}\n.st.e{background:rgba(255,255,255,.08);color:var(--mu)}\n.st.q{background:rgba(255,176,32,.17);color:#ffc75c}\n.vid{font-size:10.5px;font-weight:800;letter-spacing:.3px;padding:2px 7px;border-radius:7px;background:rgba(61,139,255,.2);color:#9cc3ff;flex:none;text-transform:uppercase}\n.pp{font-size:11.5px;font-weight:700;color:#d9c7ff;background:rgba(183,140,255,.16);padding:2px 7px;border-radius:7px;display:inline-flex;gap:4px;align-items:center}\n.chev{color:var(--mu2)}\n.empty{text-align:center;padding:26px 20px 10px;color:var(--mu)}\n.empty .radar{width:128px;height:128px;margin:0 auto 16px;border-color:rgba(47,210,122,.3);\n background:radial-gradient(circle,rgba(47,210,122,.14) 0,transparent 68%),repeating-radial-gradient(circle,transparent 0 20px,rgba(47,210,122,.12) 20px 21px)}\n.empty .radar::before{background:conic-gradient(from 0deg,rgba(47,210,122,.45),transparent 22%)}\n.empty .radar::after{background:#7dffb6;box-shadow:0 0 16px #2fd27a}\n.empty b{display:block;color:var(--tx);font-size:17px;margin-bottom:4px}\n.skel{height:72px;border-radius:20px;margin-bottom:8px;background:linear-gradient(90deg,rgba(255,255,255,.04),rgba(255,255,255,.09),rgba(255,255,255,.04));background-size:200% 100%;animation:sh 1.3s infinite}\n@keyframes sh{to{background-position:-200% 0}}\n\n/* ---------- Хроніка й огляд ---------- */\n.tlx{position:relative;padding-left:18px;margin-left:8px}\n.tlx::before{content:\"\";position:absolute;left:3px;top:6px;bottom:6px;width:2px;background:linear-gradient(var(--line2),transparent)}\n.ev{position:relative;padding:8px 10px;margin-bottom:6px;border-radius:14px;background:rgba(255,255,255,.03);border:1px solid var(--line);display:flex;gap:10px;align-items:center;width:100%;text-align:left;animation:cardIn .5s var(--out) both}\n.ev::before{content:\"\";position:absolute;left:-19px;top:50%;width:10px;height:10px;margin-top:-5px;border-radius:50%;background:var(--bg);border:2.5px solid var(--c)}\n.ev svg{width:18px;height:18px;fill:var(--c);stroke:var(--c);flex:none}\n.ev .et{font-weight:700;font-size:13px;color:var(--mu);width:42px;flex:none}\n.ev .en{flex:1;min-width:0;font-size:13.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}\n.stats{display:grid;grid-template-columns:1fr 1fr;gap:8px}\n.sc{border-radius:18px;padding:12px 13px;background:rgba(255,255,255,.035);border:1px solid var(--line);animation:cardIn .55s var(--out) both}\n.sc small{display:block;color:var(--mu);font-size:11.5px}\n.sc b{display:block;font-size:24px;font-weight:800;letter-spacing:-.8px;margin-top:2px}\n.bars{display:flex;flex-direction:column;gap:8px}\n.bar{display:grid;grid-template-columns:22px 1fr auto;gap:10px;align-items:center;font-size:13px}\n.bar svg{width:18px;height:18px;fill:var(--c);stroke:var(--c)}\n.bar .tr{height:10px;border-radius:5px;background:rgba(255,255,255,.06);overflow:hidden;position:relative}\n.bar .tr i{position:absolute;inset:0 auto 0 0;border-radius:5px;background:linear-gradient(90deg,color-mix(in srgb,var(--c) 60%,transparent),var(--c));transform-origin:left;animation:grow .9s var(--out) both}\n@keyframes grow{from{transform:scaleX(0)}}\n.spark{width:100%;height:64px;display:block}\n\n/* ---------- Деталі ---------- */\n.hero{position:relative;display:flex;gap:14px;align-items:center;padding:8px 6px 16px}\n.hero .badge{width:68px;height:68px;border-radius:22px}.hero .badge svg{width:36px;height:36px}\n.hero h3{font-size:24px;font-weight:820;letter-spacing:-.7px}\n.hero p{color:var(--mu);font-size:13.5px;margin-top:2px}\n.facts{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:4px}\n.fact{border-radius:16px;padding:11px 13px;background:rgba(255,255,255,.035);border:1px solid var(--line);animation:cardIn .5s var(--out) both;min-width:0}\n.fact small{display:block;color:var(--mu);font-size:11.5px;margin-bottom:2px}\n.fact b{display:block;font-size:16px;font-weight:720;letter-spacing:-.2px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}\n.tl{position:relative;margin:6px 0 0 6px;padding-left:22px}\n.tl::before{content:\"\";position:absolute;left:5px;top:8px;bottom:8px;width:2px;background:linear-gradient(var(--c),transparent);border-radius:1px;transform-origin:top;animation:growY .9s var(--ease) both}\n@keyframes growY{from{transform:scaleY(0)}}\n.tli{position:relative;padding:7px 0 12px;animation:cardIn .5s var(--out) both}\n.tli::before{content:\"\";position:absolute;left:-22px;top:11px;width:12px;height:12px;border-radius:50%;background:var(--bg);border:2.5px solid var(--c)}\n.tli.now::before{background:var(--c);box-shadow:0 0 0 5px color-mix(in srgb,var(--c) 28%,transparent)}\n.tli b{color:var(--mu);font-weight:650;font-size:13px;margin-right:8px}\n.tli span{font-weight:650}\n.tli i{display:block;font-style:normal;color:var(--mu2);font-size:12px;margin-top:1px}\n.predbox{border-radius:20px;padding:14px;background:linear-gradient(140deg,rgba(183,140,255,.16),rgba(109,123,255,.06) 60%);border:1px solid rgba(183,140,255,.3);position:relative;overflow:hidden;animation:cardIn .6s var(--out) both}\n.predbox::after{content:\"\";position:absolute;inset:0;background:linear-gradient(110deg,transparent 30%,rgba(255,255,255,.07),transparent 70%);transform:translateX(-100%);animation:sweep 3.2s infinite;pointer-events:none}\n.ph{display:flex;align-items:center;gap:12px;margin-bottom:10px}\n.comp{width:54px;height:54px;border-radius:50%;flex:none;position:relative;background:radial-gradient(circle,rgba(183,140,255,.18),transparent 70%);border:1px solid rgba(183,140,255,.35)}\n.comp svg{position:absolute;inset:0;width:100%;height:100%;transition:transform 1s var(--spring)}\n.comp em{position:absolute;font-style:normal;font-size:8.5px;font-weight:800;color:var(--mu);left:50%;transform:translateX(-50%)}\n.ph b{display:block;font-size:16px;font-weight:760}.ph small{color:#cbbcf5;font-size:12.5px}\n.cand{display:grid;grid-template-columns:1fr auto;gap:2px 10px;padding:8px 0;border-top:1px solid rgba(255,255,255,.07)}\n.cand span{font-weight:650;font-size:14px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}\n.cand em{font-style:normal;font-weight:800;color:#e3d6ff;font-size:14px}\n.cand .tr{grid-column:1/-1;height:6px;border-radius:3px;background:rgba(255,255,255,.07);overflow:hidden}\n.cand .tr i{display:block;height:100%;border-radius:3px;background:linear-gradient(90deg,#8b6dff,#d3b8ff);transform-origin:left;animation:grow 1s var(--out) both}\n.cand small{grid-column:1/-1;color:var(--mu);font-size:11.5px}\n.tome{margin-top:10px;border-radius:14px;padding:10px 12px;background:rgba(255,61,90,.2);border:1px solid rgba(255,61,90,.4);color:#ffd0d7;font-weight:650;font-size:13.5px;display:flex;gap:8px;align-items:center}\n.srcs{display:flex;gap:8px;flex-wrap:wrap}\n.src{display:flex;align-items:center;gap:6px;padding:8px 12px;border-radius:12px;background:rgba(255,255,255,.06);color:#aab6ff;font-size:13.5px;text-decoration:none}\n.btn{display:flex;align-items:center;justify-content:center;gap:8px;width:100%;height:50px;border-radius:16px;margin-top:14px;font-weight:700;\n background:linear-gradient(135deg,rgba(109,123,255,.32),rgba(167,139,255,.22));color:#dcdfff;border:1px solid rgba(140,152,255,.3);transition:transform .25s var(--spring)}\n.btn:active{transform:scale(.97)}\n.note{color:var(--mu);font-size:12.5px;line-height:1.5;padding:12px 4px}\n\n/* ---------- Налаштування ---------- */\n.grp{border-radius:18px;background:rgba(255,255,255,.035);border:1px solid var(--line);overflow:hidden;margin-bottom:12px}\n.row{display:flex;align-items:center;gap:12px;padding:13px 14px;border-bottom:1px solid var(--line)}\n.row:last-child{border-bottom:0}\n.row>span{flex:1}.row small{color:var(--mu)}\n.row .ri{width:30px;height:30px;border-radius:9px;display:grid;place-items:center;flex:none;background:var(--rc,#333);color:#fff}\n.row .ri svg{width:17px;height:17px}\n.sw{width:51px;height:31px;border-radius:16px;background:rgba(255,255,255,.14);position:relative;transition:background .3s;flex:none}\n.sw::after{content:\"\";position:absolute;top:2px;left:2px;width:27px;height:27px;border-radius:50%;background:#fff;transition:transform .4s var(--spring);box-shadow:0 2px 6px rgba(0,0,0,.3)}\n.sw.on{background:var(--calm)}.sw.on::after{transform:translateX(20px)}\n.sw.pv.on{background:var(--pred)}\n.seg{display:flex;background:rgba(255,255,255,.07);border-radius:10px;padding:2px;flex:none}\n.seg button{padding:5px 9px;border-radius:8px;font-size:12.5px;color:var(--mu);transition:all .3s var(--ease)}\n.seg button.on{background:rgba(255,255,255,.16);color:var(--tx)}\na.lnk{color:#aab6ff;text-decoration:none}\n\n/* ---------- Маркери ---------- */\n.mk{position:relative;width:46px;height:46px;display:grid;place-items:center;transition:opacity .8s,filter .8s,transform .45s var(--spring)}\n.mk .sq{position:absolute;inset:3px;border-radius:14px;transform:rotate(45deg);background:radial-gradient(circle at 40% 35%,#20253a,#0b0e17);\n border:2.5px solid var(--c);box-shadow:0 0 22px color-mix(in srgb,var(--c) 55%,transparent),0 6px 16px rgba(0,0,0,.65)}\n.mk.ap .sq{border-style:dashed}\n.mk .ic{position:relative;width:26px;height:26px;transition:transform .7s var(--ease)}\n.mk .ic svg{width:100%;height:100%;fill:var(--c);stroke:var(--c);filter:drop-shadow(0 0 4px color-mix(in srgb,var(--c) 70%,transparent))}\n.mk .hd{position:absolute;inset:-12px;transition:transform .8s var(--ease);pointer-events:none}\n.mk .hd::before{content:\"\";position:absolute;left:50%;top:0;margin-left:-6px;border:6px solid transparent;border-bottom:9px solid var(--c);border-top:0;filter:drop-shadow(0 0 4px var(--c))}\n.mk b{position:absolute;right:-8px;top:-8px;background:var(--c);color:#05060a;border-radius:10px;font-size:11.5px;font-weight:850;padding:0 6px;line-height:19px;box-shadow:0 2px 6px rgba(0,0,0,.45);z-index:2}\n.mk.new::after{content:\"\";position:absolute;left:50%;top:50%;width:46px;height:46px;margin:-23px 0 0 -23px;border-radius:50%;border:2px solid var(--c);animation:ring3d 1.8s infinite;pointer-events:none}\n@keyframes ring3d{from{transform:scale(.45,.17);opacity:1}to{transform:scale(1.7,.62);opacity:0}}   /* хвиля по «землі» — сплюснута, як у перспективі */\n.mk.end{filter:grayscale(.9) brightness(.8)}.mk.end .sq{box-shadow:none}\n.mk.sel{transform:scale(1.22)}\n/* «майже 3D»: значок висить над землею — тінь на місці загрози, тонка ніжка, блиск і фаска на корпусі */\n.mk .gs{position:absolute;left:50%;top:50%;width:34px;height:12px;margin:-6px 0 0 -17px;border-radius:50%;background:radial-gradient(closest-side,rgba(0,0,0,.75),rgba(0,0,0,.35) 55%,transparent);pointer-events:none}\n.mk .gs::after{content:\"\";position:absolute;left:50%;top:50%;width:6px;height:6px;margin:-3px;border-radius:50%;background:var(--c);box-shadow:0 0 8px var(--c)}\n.mk .lift{position:absolute;inset:0;display:grid;place-items:center;transform:translateY(-11px);transition:transform .6s var(--ease)}\n.mk .stalk{position:absolute;left:50%;top:50%;width:2px;height:12px;margin-left:-1px;background:linear-gradient(color-mix(in srgb,var(--c) 80%,transparent),transparent);transform:translateY(-12px)}\n.mk.fly .lift{animation:bob3d 2.6s ease-in-out infinite}\n@keyframes bob3d{50%{transform:translateY(-15px)}}\n.mk.fly .gs{animation:shadow3d 2.6s ease-in-out infinite}\n@keyframes shadow3d{50%{transform:scale(.82);opacity:.75}}\n.mk.end .lift{transform:translateY(-4px)}.mk.end .stalk{display:none}\n.mk .sq{background:radial-gradient(circle at 32% 24%,rgba(255,255,255,.22),transparent 38%),radial-gradient(circle at 40% 35%,#262c45,#0b0e17 72%)!important;\n box-shadow:0 0 22px color-mix(in srgb,var(--c) 55%,transparent),inset 0 2px 1px rgba(255,255,255,.16),inset 0 -4px 7px rgba(0,0,0,.55),0 10px 18px rgba(0,0,0,.55)!important}\n.mk .ic svg{filter:drop-shadow(0 1px 0 rgba(0,0,0,.6)) drop-shadow(0 0 4px color-mix(in srgb,var(--c) 70%,transparent))}\n/* розкладка на екрані: зсув значка й «нитка» до справжнього місця */\n.ldr{position:absolute;left:23px;top:23px;height:2px;margin-top:-1px;transform-origin:0 50%;background:linear-gradient(90deg,var(--c),color-mix(in srgb,var(--c) 30%,transparent));border-radius:1px;pointer-events:none;opacity:.85}\n.dclH{visibility:hidden!important}\n.mk.fly.quad .ic svg{animation:hover 1.5s ease-in-out infinite}\n.mk.fly.plane .ic svg,.mk.fly.missile .ic svg{animation:bank 2.4s ease-in-out infinite}\n@keyframes hover{0%,100%{translate:0 0;scale:1}50%{translate:.6px -1.6px;scale:1.05}}\n@keyframes bank{0%,100%{scale:1 1}50%{scale:.84 1}}\n.twd{position:absolute;transform:translate(-50%,-50%);white-space:nowrap;font-size:10.5px;font-weight:700;padding:2px 7px;border-radius:8px;background:rgba(8,10,16,.8);border:1px dashed var(--c);color:#e9ebf5}\n.arw{width:0;height:0;margin:0 auto;border-left:6px solid transparent;border-right:6px solid transparent;border-bottom:12px solid var(--c);filter:drop-shadow(0 0 2px rgba(0,0,0,.8))}\n.lab{position:absolute;top:46px;left:50%;transform:translateX(-50%);white-space:nowrap;font-size:11px;font-weight:700;padding:2px 7px;border-radius:8px;\n background:rgba(8,10,16,.82);border:1px solid color-mix(in srgb,var(--c) 45%,transparent);color:#e9ebf5;pointer-events:none;max-width:200px;overflow:hidden;text-overflow:ellipsis}\n.ghost{width:26px;height:26px;display:grid;place-items:center;filter:drop-shadow(0 0 7px var(--c))}\n.ghost svg{width:22px;height:22px;fill:var(--c);stroke:var(--c);opacity:.95}\n.ghost.quad svg{animation:hover 1s ease-in-out infinite}\n.pop{animation:popin .7s var(--spring) both}\n@keyframes popin{from{transform:scale(0) rotate(-40deg);opacity:0}}\n.plc{display:grid;place-items:center;width:30px;height:30px;border-radius:10px;background:rgba(61,139,255,.92);border:2px solid #fff;box-shadow:0 4px 14px rgba(0,0,0,.5);color:#fff}\n.plc svg{width:16px;height:16px}\n.plc.hot{background:#ff3d5a;animation:pulse 1.2s infinite}\n.pl-row{display:flex;align-items:center;gap:10px;padding:11px 14px;border-bottom:1px solid var(--line)}\n.pl-row:last-child{border-bottom:0}.pl-row b{flex:1;font-weight:650;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}\n.pl-row .x{width:30px;height:30px;border-radius:15px;background:rgba(255,61,90,.16);color:#ff8597;display:grid;place-items:center}\n.addb{display:flex;align-items:center;justify-content:center;gap:8px;width:100%;padding:12px;font-weight:650;color:#aab6ff}\n.pst{font-size:12.5px;padding:10px 14px;color:var(--mu);line-height:1.45}\n.pst.ok{color:#7dffb6}.pst.bad{color:#ff8597}\n.hist{font-size:10.5px;font-weight:800;color:#9ff0c8;background:rgba(47,210,122,.14);padding:1px 6px;border-radius:6px;margin-left:6px;vertical-align:1px}\n.dq{width:24px;height:24px;border-radius:50%;display:grid;place-items:center;font-size:13px;font-weight:900;color:var(--c);background:rgba(8,10,16,.85);border:2px dashed var(--c);opacity:.75;animation:popin .5s var(--spring) both}\n.dot{width:11px;height:11px;border-radius:50%;background:#0b0d14;border:2.5px solid var(--c);animation:popin .45s var(--spring) both}\n.rip{width:26px;height:26px;border-radius:50%;border:3px solid var(--c);animation:rip 2s var(--ease) forwards}\n@keyframes rip{from{transform:scale(.4,.16);opacity:1}to{transform:scale(11,4.2);opacity:0}}\n.flow{stroke-dasharray:3 15;animation:flow .7s linear infinite}\n@keyframes flow{to{stroke-dashoffset:-18}}\n.draw{stroke-dasharray:100;stroke-dashoffset:100;animation:draw 1.5s var(--ease) forwards}\n@keyframes draw{to{stroke-dashoffset:0}}\n.cone{animation:cone 2.6s ease-in-out infinite}\n@keyframes cone{50%{fill-opacity:.05}}\n.pvec{stroke-dasharray:2 10;animation:flow 1.1s linear infinite}\n.parr{width:22px;height:22px;display:grid;place-items:center;color:var(--pred);filter:drop-shadow(0 0 6px var(--pred))}\n.parr svg{width:22px;height:22px;fill:currentColor;animation:bob 1.4s ease-in-out infinite}\n@keyframes bob{50%{translate:0 -3px}}\n.pc{background:rgba(26,18,48,.9)!important;border:1px solid rgba(183,140,255,.5)!important;color:#eadfff!important;font-weight:700;font-size:11.5px!important;border-radius:9px!important;padding:2px 7px!important}\n.pring{background:none!important;border:0!important;box-shadow:none!important;color:rgba(214,196,255,.75)!important;font-size:10px!important;font-weight:800;text-shadow:0 1px 3px #000}\n.me{position:relative;width:18px;height:18px;border-radius:50%;background:#3d8bff;border:3px solid #fff;box-shadow:0 2px 10px rgba(61,139,255,.7)}\n.me::after{content:\"\";position:absolute;inset:-10px;border-radius:50%;background:rgba(61,139,255,.25);animation:ring 2.2s infinite;z-index:-1}\n\n/* ---------- Сповіщення ---------- */\n#toast{position:fixed;left:10px;right:10px;top:calc(var(--top) + 8px);z-index:3000;border-radius:20px;padding:12px 14px;display:flex;gap:12px;align-items:center;\n transform:translateY(-170%) scale(.96);transition:transform .65s var(--spring);background:var(--p2);-webkit-backdrop-filter:blur(26px);backdrop-filter:blur(26px);\n border:1px solid var(--line2);box-shadow:0 14px 44px rgba(0,0,0,.55)}\n#toast.show{transform:none}\n#fb{position:fixed;inset:0;z-index:4000;display:none;align-items:flex-end;justify-content:center;background:rgba(0,0,0,.55);padding:10px 10px calc(var(--bot) + 10px)}\n#fb.show{display:flex}\n.fbx{width:100%;max-width:520px;border-radius:24px;padding:14px;display:flex;flex-direction:column;gap:10px;background:var(--p2);animation:cardIn .4s var(--out)}\n.fbh{display:flex;align-items:center;justify-content:space-between}.fbh b{font-size:17px}\n.fbc{width:32px;height:32px;border-radius:16px;background:rgba(255,255,255,.08)}\n.fbk{align-self:stretch}.fbk button{flex:1;padding:8px 4px}\n#fbT,#fbC{width:100%;border-radius:14px;border:1px solid var(--line2);background:rgba(255,255,255,.05);color:var(--tx);font:inherit;font-size:16px;padding:11px 12px;user-select:text;-webkit-user-select:text}\n#fbT{min-height:130px;resize:vertical}\n.fbs{height:48px;border-radius:14px;background:#6d7bff;color:#fff;font-weight:750}\n.fbs:disabled{opacity:.5}\n.fbx small{color:var(--mu);font-size:11.5px;text-align:center}\n.fbb{display:flex;align-items:center;justify-content:center;gap:8px;width:100%;padding:12px;margin:6px 0 4px;border-radius:16px;border:1px dashed var(--line2);color:#aab6ff;font-weight:650;font-size:14px}\n.pcard{position:relative;margin:2px 12px 8px;padding:11px 44px 11px 13px;border-radius:16px;background:rgba(125,92,255,.12);border:1px solid rgba(125,92,255,.35);font-size:13px;color:#cfd2e0;line-height:1.4}\n.pcard b{color:#fff}.pcard>b:first-child{display:block;font-size:14px;margin-bottom:2px}\n.pcard .pcOn{display:block;margin-top:8px;padding:8px 12px;border-radius:11px;background:#7d5cff;color:#fff;font-weight:700;font-size:13.5px}\n.pcard .pcX{position:absolute;right:8px;top:8px;width:28px;height:28px;border-radius:14px;background:rgba(255,255,255,.08);color:#cfd2e0}\n#toast>span:nth-child(2){flex:1;min-width:0}\n#toast .tx{flex:none;width:34px;height:34px;border-radius:17px;display:grid;place-items:center;background:rgba(255,255,255,.08);color:#cfd2e0;font-size:15px;margin-left:2px}\n#toast .badge{width:40px;height:40px;border-radius:13px}\n#toast b{display:block;font-size:14.5px}#toast small{color:var(--mu);font-size:13px}\n#flash{position:fixed;inset:0;z-index:2999;pointer-events:none;box-shadow:inset 0 0 0 0 rgba(255,61,90,0);transition:box-shadow .4s}\n#flash.on{box-shadow:inset 0 0 90px 10px rgba(255,61,90,.55)}\n\n@media(min-width:900px){\n #sheet{left:12px;right:auto;width:410px;bottom:12px;height:calc(100% - var(--top) - 170px);border-radius:28px;transform:none!important;border-bottom:1px solid var(--line)}\n #grab{display:none}#hud{right:auto;width:410px}#lvl{right:auto;width:410px}\n #chips{left:432px;top:calc(var(--top) + 14px)}#banner{left:auto;right:12px;width:380px}\n .leaflet-control-attribution{margin-bottom:0!important}}\n@media(prefers-reduced-motion:reduce){*,*::before,*::after{animation-duration:.01ms!important;animation-iteration-count:1!important;transition-duration:.01ms!important}}\n</style></head><body>\n<div id=\"splash\"><div class=\"sp\"><div class=\"radar\"><i></i><i></i></div><b id=\"spT\">Нікопольщина</b><small>Карта загроз · наживо</small></div></div>\n<div id=\"map\"></div><div id=\"vign\"></div><div id=\"flash\"></div>\n\n<div id=\"hud\">\n <div class=\"cap glass\"><span id=\"live\" class=\"dotl\"></span><span class=\"tx\"><b id=\"ttl\">Нікопольщина</b><small><span id=\"clk\" class=\"num\">--:--</span> · <span id=\"stat\">підключення…</span></small></span></div>\n <button class=\"ib glass\" id=\"predBtn\" aria-label=\"Прогноз руху\"><svg class=\"i\" viewBox=\"0 0 24 24\"><path d=\"M3 20l6-6\"/><path d=\"M9 14l3-8 3 8\"/><path d=\"M12 6V3\"/><path d=\"M15 14l6-6\"/><circle cx=\"12\" cy=\"14\" r=\"1.6\" fill=\"currentColor\"/></svg></button>\n <button class=\"ib glass\" id=\"meBtn\" aria-label=\"Моє місце\"><svg class=\"i\" viewBox=\"0 0 24 24\"><path d=\"M12 2v3M12 19v3M2 12h3M19 12h3\"/><circle cx=\"12\" cy=\"12\" r=\"7\"/><circle cx=\"12\" cy=\"12\" r=\"2.5\" fill=\"currentColor\"/></svg></button>\n <button class=\"ib glass\" id=\"setBtn\" aria-label=\"Налаштування\"><svg class=\"i\" viewBox=\"0 0 24 24\"><path d=\"M4 7h10M18 7h2M4 17h4M12 17h8\"/><circle cx=\"16\" cy=\"7\" r=\"2\"/><circle cx=\"10\" cy=\"17\" r=\"2\"/></svg></button>\n</div>\n<div id=\"lvl\" class=\"glass l1\"><span class=\"ico\" id=\"lvlI\"></span><span class=\"lt\" id=\"lvlT\">СПОКІЙНО</span><span class=\"ld\" id=\"lvlD\">Загроз не зафіксовано</span><button class=\"go\" id=\"lvlB\" style=\"display:none\">Показати</button></div>\n<div id=\"chips\"></div>\n<div id=\"banner\"></div>\n\n<section id=\"sheet\" class=\"glass\">\n <div id=\"grab\"><span></span></div>\n <div id=\"views\">\n  <div class=\"view\" id=\"vList\">\n   <div class=\"head\"><div class=\"big\"><span class=\"n num\" id=\"cnt\">0</span><span class=\"t\" id=\"cntT\">загроз зараз</span></div>\n    <div class=\"tabs\" id=\"tabs\"><span class=\"ind\"></span><button data-t=\"now\" class=\"on\">Зараз</button><button data-t=\"log\">Хроніка</button><button data-t=\"sum\">Огляд</button></div></div>\n   <div id=\"pushCard\"></div>\n   <div class=\"scroll\" id=\"list\"><div class=\"skel\"></div><div class=\"skel\" style=\"opacity:.6\"></div><div class=\"skel\" style=\"opacity:.3\"></div></div>\n  </div>\n  <div class=\"view r\" id=\"vDet\">\n   <div class=\"vh\"><button class=\"back\" data-back aria-label=\"Назад\"><svg class=\"i\" viewBox=\"0 0 24 24\"><path d=\"M15 18l-6-6 6-6\"/></svg></button><h2>Загроза</h2></div>\n   <div class=\"scroll\" id=\"det\"></div>\n  </div>\n  <div class=\"view r\" id=\"vSet\">\n   <div class=\"vh\"><button class=\"back\" data-back aria-label=\"Назад\"><svg class=\"i\" viewBox=\"0 0 24 24\"><path d=\"M15 18l-6-6 6-6\"/></svg></button><h2>Налаштування</h2></div>\n   <div class=\"scroll\" id=\"set\"></div>\n  </div>\n </div>\n</section>\n<div id=\"toast\"></div>\n<div id=\"fb\" aria-hidden=\"true\"><div class=\"fbx glass\">\n <div class=\"fbh\"><b>Відгук або пропозиція</b><button class=\"fbc\" aria-label=\"Закрити\">✕</button></div>\n <div class=\"seg fbk\"><button data-k=\"bug\">🐞 Помилка</button><button data-k=\"idea\" class=\"on\">💡 Пропозиція</button><button data-k=\"other\">💬 Інше</button></div>\n <textarea id=\"fbT\" maxlength=\"2000\" placeholder=\"Що не так або що покращити? Якщо помилка — що ви робили і що побачили.\"></textarea>\n <input id=\"fbC\" maxlength=\"120\" placeholder=\"Як з вами зв'язатись (необов'язково): @телеграм\">\n <button class=\"fbs\" id=\"fbS\">Надіслати</button>\n <small>Ваше місцезнаходження не надсилається. Додається лише версія карти й тип телефона.</small>\n</div></div>\n\n<script src=\"https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js\"></script>\n<script>\n// ===================== Типи загроз =====================\n// Силуети (вигляд згори, ніс угору — повертаються за напрямком руху). Спрощені обриси за публічними фото.\nconst T={\n fpv:{n:'FPV',c:'#2ee6c8',k:'quad',i:'<circle cx=\"6\" cy=\"6\" r=\"3.2\"/><circle cx=\"18\" cy=\"6\" r=\"3.2\"/><circle cx=\"6\" cy=\"18\" r=\"3.2\"/><circle cx=\"18\" cy=\"18\" r=\"3.2\"/><rect x=\"9.3\" y=\"7.5\" width=\"5.4\" height=\"9\" rx=\"1.4\"/><path d=\"M7.2 7.2L16.8 16.8M16.8 7.2L7.2 16.8\" stroke-width=\"1.7\"/>'},\n molniya:{n:'Молнія',c:'#ffd84a',k:'plane',i:'<path d=\"M11 2.2h2l.5 3.3v11.2L12.7 21h-1.4l-.8-4.3V5.5z\"/><path d=\"M2 7.6h20v2.6H2z\"/><path d=\"M7.4 17.6h9.2v1.9H7.4z\"/>'},\n lancet:{n:'Ланцет',c:'#ff7a3d',k:'plane',i:'<path d=\"M11.25 2h1.5l.6 19.5h-2.7z\"/><path d=\"M4.5 6.4l7.5 2.1 7.5-2.1v1.9l-7.5 2.2-7.5-2.2z\"/><path d=\"M3.2 14.8l8.8 2.4 8.8-2.4v2.1L12 19.4l-8.8-2.5z\"/>'},\n drone:{n:'Шахед',c:'#ffa62b',k:'plane',i:'<path d=\"M12 1.8L21.6 18.4l-1.9.4-1.3-2.4L12 17.4l-6.4-1L4.3 18.8l-1.9-.4z\"/>'},\n orlan:{n:'Орлан',c:'#86e39a',k:'plane',i:'<path d=\"M11 2.5c0-.6 2-.6 2 0v15.3h-2z\"/><path d=\"M1.5 7.2h21v2.1h-21z\"/><path d=\"M8.2 16.6h7.6v1.7H8.2z\"/><path d=\"M9 20.4h6v1.3H9z\"/>'},\n zala:{n:'ZALA',c:'#9fd6ff',k:'plane',i:'<path d=\"M12 4.2L23 13.6l-2.6 1.3L12 10.6l-8.4 4.3L1 13.6z\"/><path d=\"M11 8.8h2v6.4h-2z\"/>'},\n supercam:{n:'Supercam',c:'#cdb0ff',k:'plane',i:'<path d=\"M10.8 3h2.4v9.5h-2.4z\"/><path d=\"M2 8h20v2.2H2z\"/><path d=\"M7.8 8h1.5v11.6H7.8zM14.7 8h1.5v11.6h-1.5z\"/><path d=\"M6.8 18.4h10.4v1.8H6.8z\"/>'},\n mavic:{n:'Мавік/скиди',c:'#52d0ff',k:'quad',i:'<circle cx=\"7\" cy=\"7\" r=\"2.6\"/><circle cx=\"17\" cy=\"7\" r=\"2.6\"/><circle cx=\"7\" cy=\"17\" r=\"2.6\"/><circle cx=\"17\" cy=\"17\" r=\"2.6\"/><rect x=\"9\" y=\"8\" width=\"6\" height=\"8.5\" rx=\"2\"/><path d=\"M8.5 8.5l2 2M15.5 8.5l-2 2M8.5 15.5l2-2M15.5 15.5l-2-2\" stroke-width=\"1.6\"/><circle cx=\"12\" cy=\"6.6\" r=\"1.4\"/>'},\n uav:{n:'Невизначений БпЛА',c:'#ffbd7a',k:'',i:'<circle cx=\"12\" cy=\"12\" r=\"8.6\" fill=\"none\" stroke-width=\"2.2\"/><text x=\"12\" y=\"16.6\" text-anchor=\"middle\" font-size=\"13\" font-weight=\"800\" font-family=\"system-ui,sans-serif\" stroke=\"none\">?</text>'},\n recon:{n:'Розвідник',c:'#66d4ef',k:'eye',i:'<path d=\"M12 6C6.5 6 3 12 3 12s3.5 6 9 6 9-6 9-6-3.5-6-9-6Zm0 9.5a3.5 3.5 0 1 1 0-7 3.5 3.5 0 0 1 0 7Z\"/>'},\n missile:{n:'Ракета',c:'#ff3d5a',k:'missile',i:'<path d=\"M12 2C14 5 14.5 9 14.5 13V17L18 21L14.5 20L12 22L9.5 20L6 21L9.5 17V13C9.5 9 10 5 12 2Z\"/>'},\n kab:{n:'КАБ',c:'#bd85ff',k:'bomb',i:'<path d=\"M12 3C16 3 18 8 18 13C18 16 15.5 18 12 18C8.5 18 6 16 6 13C6 8 8 3 12 3ZM9 18L8 22H16L15 18Z\"/>'},\n other:{n:'Загроза',c:'#a3a8bd',k:'',i:'<circle cx=\"12\" cy=\"12\" r=\"6\"/>'}};\nconst ROT={fpv:1,mavic:1,molniya:1,lancet:1,drone:1,orlan:1,zala:1,supercam:1,missile:1,kab:1};\nconst APPROX=['місто','громада','пошук OSM','пошук Visicom','центр','неточно','водосховище','навчено'];\n// радіус невизначеності (км): наскільки точно відоме місце\nconst ACCR={'відео':.08,'точка':.15,'вулиця':.35,\"об'єкт\":.3,'район':.9,'траса':1.2,'село':1.3,'місцевість':1.5,'навчено':.9,'пошук OSM':1.5,'пошук Visicom':1.2,'неточно':2.5,'центр':2,'місто':4,'водосховище':3,'громада':7};\nconst ACCN={'вулиця':'вулиця','точка':'точне місце',\"об'єкт\":\"об'єкт\",'район':'район міста','село':'село','місцевість':'місцевість','траса':'траса',\n 'місто':'місто загалом','громада':'громада загалом','центр':'центр','неточно':'неточно','водосховище':'над водосховищем','пошук OSM':'пошук OSM','пошук Visicom':'пошук Visicom','навчено':'навчено автоматично (перевір)','відео':'з відеоперехоплення'};\n// Орієнтовні швидкості (км/год) і горизонт прогнозу (хв). Прогноз — лише ймовірність за напрямком останніх точок.\nconst PRED={fpv:{min:40,typ:70,max:110,h:5},mavic:{min:20,typ:40,max:65,h:8},molniya:{min:60,typ:95,max:140,h:8},lancet:{min:60,typ:95,max:130,h:8},\n drone:{min:110,typ:165,max:200,h:15},orlan:{min:60,typ:100,max:150,h:10},zala:{min:60,typ:90,max:130,h:10},supercam:{min:60,typ:90,max:130,h:10},\n recon:{min:40,typ:80,max:140,h:10},uav:{min:40,typ:80,max:180,h:8},other:{min:40,typ:70,max:150,h:6}};\n\n// ===================== Утиліти =====================\nconst $=s=>document.querySelector(s);\nconst ls={get(k,d){try{const v=localStorage.getItem('tm_'+k);return v==null?d:JSON.parse(v)}catch{return d}},set(k,v){try{localStorage.setItem('tm_'+k,JSON.stringify(v))}catch{}}};\nconst esc=s=>String(s??'').replace(/[&<>\"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','\"':'&quot;'}[c]));\nconst TZ='Europe/Kyiv';\nconst hm=t=>new Date(t).toLocaleTimeString('uk-UA',{hour:'2-digit',minute:'2-digit',timeZone:TZ});\nconst ago=t=>{const m=Math.round((Date.now()-t)/60000);return m<1?'щойно':m<60?m+' хв тому':Math.floor(m/60)+' год '+(m%60)+' хв тому'};\nconst R=Math.PI/180,km=(a,b)=>6371*Math.hypot((b.lon-a.lon)*R*Math.cos((a.lat+b.lat)/2*R),(b.lat-a.lat)*R);\nconst bearing=(a,b)=>(Math.atan2((b.lon-a.lon)*Math.cos(a.lat*R),b.lat-a.lat)/R+360)%360;\nconst angd=(a,b)=>{const d=Math.abs(a-b)%360;return d>180?360-d:d};\nconst dest=(p,brg,d)=>{const la=p.lat+d/111.2*Math.cos(brg*R);return{lat:la,lon:p.lon+d/(111.2*Math.cos(la*R))*Math.sin(brg*R)}};\nconst fmtKm=d=>d<1?Math.round(d*1000)+' м':d.toFixed(1).replace('.',',')+' км';\nconst plural=(n,a,b,c)=>{n=Math.abs(n)%100;const k=n%10;return n>10&&n<20?c:k===1?a:k>1&&k<5?b:c};\nconst svgT=t=>`<svg viewBox=\"0 0 24 24\">${t.i}</svg>`;\nconst DIRS=['північ','північний схід','схід','південний схід','південь','південний захід','захід','північний захід'];\nconst DIRS_S=['пн','пн-сх','сх','пд-сх','пд','пд-зх','зх','пн-зх'];\nconst dirOf=(b,s)=>(s?DIRS_S:DIRS)[Math.round(b/45)%8];\nconst I={chev:'<svg class=\"i chev\" viewBox=\"0 0 24 24\"><path d=\"M9 6l6 6-6 6\"/></svg>',ext:'<svg class=\"i\" viewBox=\"0 0 24 24\" style=\"width:16px;height:16px\"><path d=\"M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5\"/></svg>',\n shield:'<svg class=\"i\" viewBox=\"0 0 24 24\"><path d=\"M12 3l8 3v6c0 4.5-3.4 8.2-8 9-4.6-.8-8-4.5-8-9V6z\"/><path d=\"M9 12l2 2 4-4\"/></svg>',\n warn:'<svg class=\"i\" viewBox=\"0 0 24 24\"><path d=\"M12 3l10 18H2z\"/><path d=\"M12 10v5M12 18h.01\"/></svg>',\n alarm:'<svg class=\"i\" viewBox=\"0 0 24 24\"><path d=\"M12 4a7 7 0 0 1 7 7v5l2 3H3l2-3v-5a7 7 0 0 1 7-7z\"/><path d=\"M10 21h4\"/></svg>',\n pred:'<svg class=\"i\" viewBox=\"0 0 24 24\" style=\"width:14px;height:14px\"><path d=\"M3 20l6-6\"/><path d=\"M9 14l3-8 3 8\"/><path d=\"M15 14l6-6\"/></svg>'};\n\nconst P={on:ls.get('on',{}),age:ls.get('age',60),ended:ls.get('ended',true),sound:ls.get('sound',false),vib:ls.get('vib',true),\n pred:ls.get('pred',false),labels:ls.get('labels',true),style:ls.get('style',null)||'auto',unc:ls.get('unc',true),places:ls.get('places',[]),pushAll:ls.get('pushAll',false),pushPred:ls.get('pushPred',true),tab:'now'};\nconst save=()=>{for(const k of ['on','age','ended','sound','vib','pred','labels','style','unc','places','pushAll','pushPred'])ls.set(k,P[k])};\nlet data=[],cfg={},AREAS={},PLACES=[],me=null,meMk=null,watch=null,ac=null,lastOk=0,seen=null,listSeen=null,sel=null,view='list';\nconst reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;\n\n// ===================== Годинник і заставка =====================\nconst clk=()=>{$('#clk').textContent=new Date().toLocaleTimeString('uk-UA',{hour:'2-digit',minute:'2-digit',timeZone:TZ})};clk();setInterval(clk,10000);\nlet splashGone=false;const hideSplash=()=>{if(splashGone)return;splashGone=true;$('#splash').classList.add('out')};setTimeout(hideSplash,2600);\n\n// ===================== Карта =====================\nlet ADM=false;try{if(/[?&]admin\\b/.test(location.search))localStorage.setItem('adm','1');if(/[?&]noadmin\\b/.test(location.search))localStorage.removeItem('adm');ADM=localStorage.getItem('adm')==='1'}catch{}\nconst map=L.map('map',{zoomControl:false,attributionControl:true,zoomSnap:.25}).setView([47.567,34.396],12);\nconst STY={vdark:{url:'/vt/{z}/{x}/{y}.png',tms:true,cls:'t-vdark',a:'Карта © <a href=\"https://api.visicom.ua/\">Visicom</a>'},\n visicom:{url:'/vt/{z}/{x}/{y}.png',tms:true,cls:'',a:'Карта © <a href=\"https://api.visicom.ua/\">Visicom</a>'},\n dark:{url:'https://tile.openstreetmap.org/{z}/{x}/{y}.png',cls:'t-dark',a:'© OpenStreetMap'},\n light:{url:'https://tile.openstreetmap.org/{z}/{x}/{y}.png',cls:'',a:'© OpenStreetMap'},\n sat:{url:'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',cls:'t-sat',a:'Зображення © Esri'}};\nlet tiles=null,customTiles=null;\nlet hasV=false;\nfunction setTiles(){const st=P.style==='auto'?(hasV?'vdark':'dark'):(P.style==='vdark'||P.style==='visicom')&&!hasV?'dark':P.style;\n const s=st==='dark'&&customTiles?{url:customTiles.url,cls:customTiles.dark===false?'':'t-dark',a:customTiles.attribution||'© OpenStreetMap'}:STY[st]||STY.dark;\n if(tiles)map.removeLayer(tiles);tiles=L.tileLayer(s.url,{maxZoom:19,tms:!!s.tms,attribution:s.a,className:s.cls}).addTo(map)}\nsetTiles();\nconst borders=L.layerGroup().addTo(map),hotL=L.layerGroup().addTo(map),predL=L.layerGroup().addTo(map),layer=L.layerGroup().addTo(map);\nconst plL=L.layerGroup().addTo(map);\nconst HOME='<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M3 11l9-7 9 7\"/><path d=\"M5 10v10h14V10\"/></svg>';\nfunction drawPlaces(hot){plL.clearLayers();for(const pl of P.places){const h=hot&&hot.has(pl.n);\n L.circle([pl.lat,pl.lon],{radius:pl.r*1000,color:h?'#ff3d5a':'#3d8bff',weight:1.5,opacity:.6,dashArray:'6 6',fillColor:h?'#ff3d5a':'#3d8bff',fillOpacity:h?.1:.04,interactive:false}).addTo(plL);\n L.marker([pl.lat,pl.lon],{icon:L.divIcon({className:'',html:`<div class=\"plc${h?' hot':''}\">${HOME}</div>`,iconSize:[30,30],iconAnchor:[15,15]}),zIndexOffset:2500}).bindTooltip(esc(pl.n)+' · радіус '+pl.r+' км',{direction:'top',offset:[0,-14]}).addTo(plL)}}\nfunction addPlace(lat,lon,def){const n=(prompt('Назва місця (наприклад: Дім, Робота, Батьки)',def||'Дім')||'').trim();if(!n)return;\n P.places=P.places.filter(x=>x.n!==n).concat([{n:n.slice(0,40),lat:+lat.toFixed(5),lon:+lon.toFixed(5),r:3}]).slice(-10);save();drawPlaces();drawLevel();pushSync();\n tip('Додано «'+n+'». Радіус і сповіщення — в налаштуваннях');if(view==='set')drawSettings()}\nmap.on('contextmenu',ev=>addPlace(ev.latlng.lat,ev.latlng.lng));\nconst sheetVisible=()=>{if(innerWidth>=900)return 0;const sh=$('#sheet');if(typeof snaps==='function'&&typeof sheetState!=='undefined'){const s=snaps()[sheetState];if(s!=null)return Math.max(0,sh.offsetHeight-s)}const r=sh.getBoundingClientRect();return Math.max(0,innerHeight-r.top)};   // кінцева висота шторки, навіть поки вона ще їде\nfunction focus(ll,z){z=z||Math.max(map.getZoom(),14);\n // загроза — посередині видимої частини карти: між панеллю фільтрів і шторкою (+ висота «підйому» значка)\n const top=document.querySelector('#chips').getBoundingClientRect().bottom,bot=innerHeight-sheetVisible(),want=(top+bot)/2+12,off=innerHeight/2-want;\n const pt=map.project(L.latLng(ll),z).add([0,off]);map.flyTo(map.unproject(pt,z),z,{duration:reduce?0:1.1,easeLinearity:.2})}\n\n// ===================== Прогноз руху =====================\n// Напрямок і швидкість — з останніх точок маршруту (свіжіші важать більше). Конус — розкид напрямку.\n// Ймовірні місця — населені пункти й відомі точки в конусі: чим ближче до осі й ближче за відстанню, тим вища ймовірність.\nfunction predict(e){\n if(!e||e.status==='ended'||e.nopos||e.scatter||e.pts.length<2)return null;\n const c=PRED[e.type]||PRED.other,pts=e.pts.slice(-6),segs=[];\n for(let i=1;i<pts.length;i++){const a=pts[i-1],b=pts[i],d=km(a,b);if(d<0.15)continue;const dt=(b.t-a.t)/3600e3;segs.push({b:bearing(a,b),d,v:dt>0.004?d/dt:null})}\n if(!segs.length)return null;\n let sx=0,sy=0,sw=0;segs.forEach((s,k)=>{const w=Math.pow(2,k);sx+=Math.sin(s.b*R)*w;sy+=Math.cos(s.b*R)*w;sw+=w});\n const brg=(Math.atan2(sx,sy)/R+360)%360,Rb=Math.min(1,Math.hypot(sx,sy)/sw),spread=Math.sqrt(Math.max(0,-2*Math.log(Rb||1e-6)))/R;\n let half=Math.max(18,Math.min(70,16+spread*.9));if(segs.length===1)half=Math.max(half,34);\n const vs=segs.map(s=>s.v).filter(v=>v&&v>c.min*.5&&v<c.max*1.6).sort((a,b)=>a-b);\n const v=Math.max(c.min,Math.min(c.max,vs.length?vs[vs.length>>1]:c.typ));\n const last=e.pts[e.pts.length-1],age=(Date.now()-last.t)/60000;if(age>c.h*1.6)return null;\n const dist=v*c.h/60;\n const passed=e.pts.slice(0,-1);\n const cands=[];\n for(const p of PLACES){const q={lat:p[1],lon:p[2]},d=km(last,q);if(d<0.5||d>dist*1.2)continue;\n  const a=angd(bearing(last,q),brg);if(a>half*1.25)continue;if(passed.some(x=>km(x,q)<0.8))continue;\n  const s=Math.exp(-1.6*(a/half)**2)*Math.exp(-d/(dist*.9))*(p[3]===1?1.35:p[3]>=4?1.25:1);cands.push({n:p[0],lat:q.lat,lon:q.lon,d,s,eta:d/v*60})}\n // історія: куди дрони з цього місця летіли раніше (сервер навчився) — підсилює відповідні варіанти\n const mxS=cands.reduce((a,x)=>Math.max(a,x.s),.05);\n for(const nx of e.next||[]){const q={lat:nx.lat,lon:nx.lon},d=km(last,q);if(d<0.4||d>dist*1.4)continue;\n  const ex=cands.find(c=>c.n===nx.n||km(c,q)<1);if(ex){ex.s=ex.s*(1+2*nx.p)+mxS*nx.p;ex.hist=nx.seen}\n  else cands.push({n:nx.n,lat:q.lat,lon:q.lon,d,s:mxS*nx.p*1.2,eta:d/v*60,hist:nx.seen})}\n cands.sort((x,y)=>y.s-x.s);\n const top=[];for(const x of cands){if(top.some(t=>km(t,x)<1.2||t.n===x.n))continue;top.push(x);if(top.length>=4)break}\n const tot=top.reduce((a,x)=>a+x.s,0)+.35*(top[0]?top[0].s:1);\n top.forEach(x=>x.p=Math.max(3,Math.round(x.s/tot*100)));\n let toMe=null;if(me){const d=km(last,me),a=angd(bearing(last,me),brg);if(d<=dist*1.15&&a<=half)toMe={d,eta:d/v*60}}\n return{brg,half,v,dist,h:c.h,last,cands:top,toMe,age};\n}\nfunction conePoly(p,brg,half,d,n=18){const out=[[p.lat,p.lon]];for(let i=0;i<=n;i++){const q=dest(p,brg-half+2*half*i/n,d);out.push([q.lat,q.lon])}return out}\nfunction drawPred(){\n predL.clearLayers();if(!P.pred)return;\n const act=visible().filter(e=>e.status!=='ended'&&e.pts.length>1);\n for(const e of act){const pr=predict(e);if(!pr)continue;const t=T[e.type]||T.other,isSel=sel===e.id||act.length===1;\n  [[1,.16],[.66,.13],[.33,.1]].forEach(([f,o])=>L.polygon(conePoly(pr.last,pr.brg,pr.half,pr.dist*f),{stroke:f===1,color:'#b78cff',weight:1,opacity:.55,dashArray:'3 6',\n   fillColor:t.c,fillOpacity:o,className:'cone',interactive:false}).addTo(predL));\n  const tip=dest(pr.last,pr.brg,pr.dist);\n  L.polyline([[pr.last.lat,pr.last.lon],[tip.lat,tip.lon]],{color:'#d6c4ff',weight:2.5,opacity:.9,className:'pvec',interactive:false}).addTo(predL);\n  L.marker([tip.lat,tip.lon],{icon:L.divIcon({className:'',html:`<div class=\"parr\"><svg viewBox=\"0 0 24 24\" style=\"transform:rotate(${pr.brg}deg)\"><path d=\"M12 3l7 16-7-4-7 4z\"/></svg></div>`,iconSize:[22,22],iconAnchor:[11,11]}),interactive:false}).addTo(predL);\n  if(isSel){[1/3,2/3].forEach(f=>{const q=dest(pr.last,pr.brg,pr.dist*f);L.marker([q.lat,q.lon],{icon:L.divIcon({className:'',html:'',iconSize:[0,0]}),interactive:false})\n    .bindTooltip('~'+Math.round(pr.h*f)+' хв',{permanent:true,direction:'center',className:'pring'}).addTo(predL)});\n   pr.cands.forEach(c=>L.circleMarker([c.lat,c.lon],{radius:5,color:'#d6c4ff',weight:2,fillColor:'#7d5cff',fillOpacity:.9}).bindTooltip(esc(c.n)+' · '+c.p+'%',{permanent:true,direction:'right',offset:[8,0],className:'pc'}).addTo(predL))}\n }\n}\n\n// ===================== Шари загроз (постійні, анімовані) =====================\nconst TR={};\nsetTimeout(()=>map.on('zoomend',()=>{if(Object.values(TR).length)drawMap()}),0);\nconst sigOf=e=>e.status+'|'+e.count+'|'+(e.toward?e.toward.label+e.toward.lat:'')+'|'+e.pts.map(p=>p.lat.toFixed(5)+','+p.lon.toFixed(5)).join(';')+'|'+(e.doubt||[]).length+'|'+P.unc;\nconst shortPl=s=>String(s||'').split(' — ')[0].split(',')[0];\nfunction icon(e,last,rot,op,isNew){\n const t=T[e.type]||T.other,ended=e.status==='ended',fresh=!ended&&Date.now()-e.t<180000,hasRot=rot!=null;\n const cls='mk '+(t.k||'')+(!ended?' fly':'')+(isNew?' pop':'')+(fresh?' new':'')+(APPROX.includes(last.acc)?' ap':'')+(ended?' end':'')+(sel===e.id?' sel':'');\n const lab=P.labels&&!ended?`<span class=\"lab\">${hm(last.t||e.t)} · ${esc(last.acc==='водосховище'?'над водою':shortPl(last.label))}</span>`:'';\n const fo=e._fan&&e._fan.n>1?e._fan:null,fa=fo?2*Math.PI*fo.k/fo.n-Math.PI/2:0,fr=fo?(fo.n>4?26:20):0;\n return L.divIcon({className:'',iconSize:[46,46],iconAnchor:[23-Math.round(fr*Math.cos(fa)),23-Math.round(fr*Math.sin(fa))],\n  html:`<span class=\"${cls}\" style=\"--c:${t.c};opacity:${op}\"><span class=\"gs\"></span><span class=\"stalk\"></span><span class=\"lift\"><span class=\"sq\"></span>${hasRot&&!ended?`<span class=\"hd\" style=\"transform:rotate(${rot}deg)\"></span>`:''}<span class=\"ic\" style=\"transform:rotate(${hasRot?rot:0}deg)\">${svgT(t)}</span>${e.count>1?'<b>'+e.count+'</b>':''}</span>${lab}</span>`});\n}\nfunction ripple(ll,c){if(reduce)return;const r=L.marker(ll,{icon:L.divIcon({className:'',html:`<div class=\"rip\" style=\"--c:${c}\"></div>`,iconSize:[26,26],iconAnchor:[13,13]}),interactive:false}).addTo(layer);setTimeout(()=>layer.removeLayer(r),2100)}\nfunction animateMove(o,to,ms){\n const m=o.mk,from=m.getLatLng(),t0=performance.now();cancelAnimationFrame(o.raf);\n if(reduce){m.setLatLng(to);return}\n const step=now=>{const k=Math.min(1,(now-t0)/ms),e=1-Math.pow(1-k,3);\n  const ll=L.latLng(from.lat+(to.lat-from.lat)*e,from.lng+(to.lng-from.lng)*e);m.setLatLng(ll);\n  if(o.tail){const p=o.tail.getLatLngs();p[p.length-1]=ll;o.tail.setLatLngs(p)}\n  if(k<1)o.raf=requestAnimationFrame(step);else{o.sig='';setTimeout(()=>drawMap(),60)}};\n o.raf=requestAnimationFrame(step);\n}\nfunction drawTrack(o,e,isNew){\n const now=Date.now(),lim=P.age*60000,t=T[e.type]||T.other,ended=e.status==='ended',pts=e.pts,last=pts[pts.length-1],prev=pts[pts.length-2];\n const dim=sel&&sel!==e.id?.35:1;\n const op=(ended?.55:Math.max(.5,1-(now-e.t)/lim*.5))*dim;\n const off=e._off||{la:0,lo:0},S=p=>({...p,lat:p.lat+off.la,lon:p.lon+off.lo});\n const ll=pts.map(p=>[p.lat+off.la,p.lon+off.lo]),LS=S(last);\n const old=o.mk&&o.mk.getLatLng(),moved=old&&(Math.abs(old.lat-LS.lat)>1e-6||Math.abs(old.lng-LS.lon)>1e-6);\n o.grp.clearLayers();o.tail=null;\n if(last.area&&AREAS[last.area])AREAS[last.area].forEach(ln=>L.polyline(ln,{color:t.c,weight:2,opacity:op*.85,dashArray:'7 7',interactive:false}).addTo(o.grp));\n if(pts.length>1&&e.scatter){   // кілька цілей / перелік місць — без лінії маршруту\n  pts.slice(0,-1).forEach((p,j)=>L.marker(ll[j],{icon:L.divIcon({className:'',html:`<div class=\"dot\" style=\"--c:${t.c}\"></div>`,iconSize:[16,16],iconAnchor:[8,8]})})\n   .bindTooltip(hm(p.t)+' · '+esc(p.label)+'<br><small>перелік місць, не маршрут</small>',{direction:'top',offset:[0,-6]}).on('click',()=>openDetail(e.id)).addTo(o.grp));\n }else if(pts.length>1){\n  // слід: старіші відрізки блідіші\n  const COARSE=['село','місто','громада','водосховище','район','центр'];\n  for(let i=1;i<ll.length;i++){const f=i/(ll.length-1),a=pts[i-1],b=pts[i],rough=COARSE.includes(a.acc)||COARSE.includes(b.acc);\n   // відрізок до/від центру села чи громади — приблизний: малюємо пунктиром\n   const isLast=i===ll.length-1&&moved;\n   if(!ended&&!rough)L.polyline([ll[i-1],isLast?[old.lat,old.lng]:ll[i]],{color:'#000',weight:9,opacity:.38*op,lineCap:'round',interactive:false,className:'shd'}).addTo(o.grp);\n   const seg=L.polyline([ll[i-1],isLast?[old.lat,old.lng]:ll[i]],{color:t.c,weight:ended?3:5,opacity:op*(ended?.35:.18+.42*f),lineCap:'round',dashArray:ended?'2 9':rough?'8 8':null,interactive:false}).addTo(o.grp);\n   if(isLast)o.tail=seg;\n   // стрілка напрямку посередині відрізка + час, щоб було видно порядок і повернення назад\n   if(km(a,b)>0.4){const r=bearing(a,b);L.marker([(ll[i-1][0]+ll[i][0])/2,(ll[i-1][1]+ll[i][1])/2],{interactive:false,icon:L.divIcon({className:'',iconSize:[14,14],iconAnchor:[7,7],\n    html:`<div class=\"arw\" style=\"--c:${t.c};opacity:${(ended?.5:.95)*dim};transform:rotate(${r}deg)\"></div>`})}).addTo(o.grp)}}\n  if(!ended&&!moved){const fl=L.polyline(ll,{color:'#fff',weight:2,opacity:op*.55,className:'flow',interactive:false}).addTo(o.grp);\n   if(isNew&&!reduce){const el=fl.getElement();if(el){el.setAttribute('pathLength','100');el.classList.add('draw')}}}\n  pts.slice(0,-1).forEach((p,j)=>L.marker(ll[j],{icon:L.divIcon({className:'',html:`<div class=\"dot\" style=\"--c:${t.c};opacity:${dim}\"></div>`,iconSize:[16,16],iconAnchor:[8,8]})})\n   .bindTooltip(hm(p.t)+' · '+esc(p.label)+(COARSE.includes(p.acc)?'<br><small>приблизно: '+esc(p.acc)+'</small>':''),{direction:'top',offset:[0,-6]}).on('click',()=>openDetail(e.id)).addTo(o.grp));\n }\n if(P.unc&&!ended){const r=last.acc==='відео'&&last.unc?Math.max(30,last.unc):(ACCR[last.acc]||1)*1000;L.circle([LS.lat,LS.lon],{radius:r,color:t.c,weight:1,opacity:.45,dashArray:'3 5',fillColor:t.c,fillOpacity:.07,interactive:false}).addTo(o.grp)}\n if(e.toward&&e.toward.lat!=null&&!ended&&km(last,e.toward)>0.3){const tw=e.toward;\n  L.polyline([[LS.lat,LS.lon],[tw.lat,tw.lon]],{color:t.c,weight:2,opacity:.55*dim,dashArray:'1 7',lineCap:'round',interactive:false}).addTo(o.grp);\n  L.marker([tw.lat,tw.lon],{interactive:false,icon:L.divIcon({className:'',iconSize:[0,0],html:`<span class=\"twd\" style=\"--c:${t.c}\">напрямок · ${esc(shortPl(tw.label))}</span>`})}).addTo(o.grp)}\n (e.doubt||[]).forEach(p=>L.marker([p.lat,p.lon],{icon:L.divIcon({className:'',html:`<div class=\"dq\" style=\"--c:${t.c}\">?</div>`,iconSize:[24,24],iconAnchor:[12,12]})})\n  .bindTooltip('Сумнівно: '+esc(p.label)+' · '+hm(p.t)+'<br><small>не збігається з маршрутом — не враховано</small>',{direction:'top',offset:[0,-10]}).on('click',()=>openDetail(e.id)).addTo(o.grp));\n const rot=!e.scatter&&prev&&ROT[e.type]&&km(prev,last)>0.05?bearing(prev,last):null;\n if(!o.mk){o.mk=L.marker(old||[LS.lat,LS.lon],{icon:icon(e,last,rot,op,isNew),zIndexOffset:ended?0:1000}).on('click',()=>openDetail(o.id)).addTo(layer)}\n else{o.mk.setIcon(icon(e,last,rot,op,false));o.mk.setZIndexOffset(ended?0:sel===e.id?2000:1000)}\n if(moved)animateMove(o,L.latLng(LS.lat,LS.lon),1500);else o.mk.setLatLng([LS.lat,LS.lon]);\n if((isNew||moved)&&!ended)ripple([LS.lat,LS.lon],t.c);\n}\nconst hiddenAct=()=>{const now=Date.now(),lim=P.age*60000;return data.filter(e=>P.on[e.type]===false&&e.status!=='ended'&&now-e.t<lim)};\nconst visible=()=>{const now=Date.now(),lim=P.age*60000;\n return data.filter(e=>P.on[e.type]!==false&&now-e.t<lim&&(P.ended||e.status!=='ended')).sort((a,b)=>(a.status==='ended')-(b.status==='ended')||(!!a.nopos)-(!!b.nopos)||b.t-a.t)};\n// Розкладка на екрані: значки, що накладаються, розсуваються (з «ниткою» до справжнього місця),\n// підписи й стрілки, які щось закривають, ховаються. Перераховується після кожного малювання й зміни масштабу.\nfunction declutter(){\n const box=document.querySelector('#map').getBoundingClientRect(),items=[];\n for(const id in TR){const o=TR[id],el=o.mk&&o.mk.getElement&&o.mk.getElement();if(!el)continue;const m=el.querySelector('.mk');if(!m)continue;\n  m.style.translate='';const l=el.querySelector('.ldr');if(l)l.remove();\n  const r=el.getBoundingClientRect();const e=data.find(x=>x.id===id);\n  items.push({el,m,lab:m.querySelector('.lab'),x:r.left+r.width/2,y:r.top+r.height/2,pri:(e&&e.status!=='ended'?2:0)+(sel===id?4:0)+(e?e.t/1e13:0)})}\n items.sort((a,b)=>b.pri-a.pri);\n const placed=[],D=40;\n for(const it of items){let best=[0,0];\n  const free=(dx,dy)=>placed.every(p=>Math.hypot(it.x+dx-p.x,it.y+dy-p.y)>=D);\n  if(!free(0,0)){let ok=false;for(let r=D*.6;r<=D*2.8&&!ok;r+=7)for(let a=0;a<360;a+=30){const dx=r*Math.cos(a*Math.PI/180),dy=r*Math.sin(a*Math.PI/180);if(free(dx,dy)){best=[dx,dy];ok=true;break}}}\n  const [dx,dy]=best;it.x+=dx;it.y+=dy;placed.push(it);\n  if(dx||dy){it.m.style.translate=`${dx.toFixed(1)}px ${dy.toFixed(1)}px`;const ld=document.createElement('span');ld.className='ldr';ld.style.setProperty('--c',getComputedStyle(it.m).getPropertyValue('--c'));\n   ld.style.width=Math.hypot(dx,dy).toFixed(1)+'px';ld.style.transform=`rotate(${Math.atan2(dy,dx)}rad)`;it.el.insertBefore(ld,it.el.firstChild)}}\n // підписи: не закривають значки й одне одного (важливіші — першими)\n const R=[];for(const p of placed)R.push({l:p.x-20,r:p.x+20,t:p.y-34,b:p.y+12});\n const hit=(a,b)=>a.l<b.r&&a.r>b.l&&a.t<b.b&&a.b>b.t;\n for(const p of placed){if(!p.lab)continue;p.lab.classList.remove('dclH');const lr=p.lab.getBoundingClientRect();const q={l:lr.left,r:lr.right,t:lr.top,b:lr.bottom};\n  if(R.some(b=>hit(q,b)&&!(b.l===p.x-20&&b.t===p.y-34)))p.lab.classList.add('dclH');else R.push(q)}\n // стрілки й підписи напрямку під значками — ховаємо\n for(const a of document.querySelectorAll('.arw,.twd,.leaflet-tooltip.pc')){a.classList.remove('dclH');const r=a.getBoundingClientRect();\n  if(placed.some(p=>r.left<p.x+30&&r.right>p.x-30&&r.top<p.y+18&&r.bottom>p.y-41))a.classList.add('dclH')}\n}\nlet dclT=0;const dcl=()=>{cancelAnimationFrame(dclT);dclT=requestAnimationFrame(declutter)};\nsetTimeout(()=>{map.on('zoomend',dcl);map.on('moveend',dcl)},0);\nfunction drawMap(force){\n const v=visible().filter(e=>e.pts.length),keep=new Set(v.map(e=>e.id)),now=Date.now(),lim=P.age*60000;\n for(const id in TR)if(!keep.has(id)){const o=TR[id];cancelAnimationFrame(o.raf);layer.removeLayer(o.grp);if(o.mk)layer.removeLayer(o.mk);delete TR[id]}\n for(const [id,g] of GH)if(!keep.has(id)){layer.removeLayer(g.m);GH.delete(id)}\n // кілька загроз в одній точці (напр. «над водосховищем») — розводимо значки віялом, щоб не ховались один під одним\n const fanG=[];for(const e of v){const l=e.pts[e.pts.length-1];let g=fanG.find(g=>km(g.p,l)<0.15);if(!g)fanG.push(g={p:l,a:[]});g.a.push(e)}\n for(const g of fanG)g.a.forEach((e,k)=>e._fan={k,n:g.a.length});\n // маршрути з однаковими місцями (Держбуд, Стадіон…) лягали один на одного — розводимо їх паралельними «смугами»\n const key=p=>p.lat.toFixed(3)+','+p.lon.toFixed(3),par=new Map(),fd=x=>{while(par.get(x)!==x)x=par.get(x);return x};\n const routes=v.filter(e=>e.pts.length>1&&!e.scatter);routes.forEach(e=>par.set(e.id,e.id));\n const owner=new Map();for(const e of routes)for(const p of e.pts){const k=key(p),o=owner.get(k);if(o&&fd(o)!==fd(e.id))par.set(fd(e.id),fd(o));else if(!o)owner.set(k,e.id)}\n const lanes=new Map();for(const e of routes){const r=fd(e.id);if(!lanes.has(r))lanes.set(r,[]);lanes.get(r).push(e)}\n for(const e of v){e._lane=null;e._off=null}\n // дозволено: дві й більше загроз поруч розводимо на місцевості, але не далі 500 м від справжнього місця\n const spread=g=>{const n=g.length,r=n===2?300:400;g.sort((a,b)=>a.t-b.t).forEach((e,k)=>{const a=n===2?(k?Math.PI/2:-Math.PI/2):2*Math.PI*k/n,lat=e.pts[e.pts.length-1].lat;\n  e._off={la:r*Math.cos(a)/111320,lo:r*Math.sin(a)/(111320*Math.cos(lat*Math.PI/180)),m:r};e._lane={k,n};e._fan={k:0,n:1}})};\n for(const g of lanes.values())if(g.length>1)spread(g);\n for(const g of fanG){const rest=g.a.filter(e=>!e._off);if(rest.length>1)spread(rest)}\n for(const e of v.slice().reverse()){\n  setGhost(e);\n  let o=TR[e.id],isNew=false;\n  if(!o){o=TR[e.id]={id:e.id,grp:L.layerGroup().addTo(layer),sig:''};isNew=!!listSeen}\n  const s=sigOf(e)+'|'+e._fan.k+'/'+e._fan.n+'|'+(e._lane?e._lane.k+'/'+e._lane.n:'')+'|'+(sel?1:0)+'|'+(now-e.t>180000)+'|'+Math.round((now-e.t)/lim*6)+'|'+(sel===e.id)+'|'+P.labels;\n  if(force||o.sig!==s){drawTrack(o,e,isNew);o.sig=s}\n }\n drawHot();drawPred();dcl();\n}\n\n// ===================== Громади під загрозою =====================\n// Межі громад приходять як набір ліній; точку всередині визначаємо «променем» (кількість перетинів), порядок ліній не важливий.\nfunction inArea(p,lines){let c=0;for(const ln of lines)for(let i=1;i<ln.length;i++){const a=ln[i-1],b=ln[i];\n if((a[0]>p.lat)!==(b[0]>p.lat)&&p.lon<a[1]+(p.lat-a[0])/(b[0]-a[0])*(b[1]-a[1]))c++}return c%2===1}\nconst LBL={};\nfunction drawHot(){\n hotL.clearLayers();const hot=new Map();\n for(const e of visible())if(e.status!=='ended'&&e.pts.length){const l=e.pts[e.pts.length-1];\n  for(const k in AREAS)if(inArea(l,AREAS[k])){if(!hot.has(k))hot.set(k,T[e.type]||T.other);break}}\n for(const k in LBL){const el=LBL[k].getElement&&LBL[k].getElement();if(el)el.classList.toggle('hot',hot.has(k))}\n for(const [k,t] of hot)AREAS[k].forEach(ln=>{L.polyline(ln,{color:'#ff3d5a',weight:9,opacity:.14,interactive:false}).addTo(hotL);\n  L.polyline(ln,{color:'#ff6b81',weight:2,opacity:.75,dashArray:'6 6',className:'flow',interactive:false}).addTo(hotL)});\n return hot;\n}\n\n// ===================== Імітація польоту по відомому маршруту =====================\n// «Привид» дрона пролітає реальні точки маршруту від першої до поточної й повторює це. Далі останньої точки не летить.\nconst GH=new Map();\nfunction setGhost(e){\n const t=T[e.type]||T.other,old=GH.get(e.id);\n if(e.status==='ended'||e.scatter||e.pts.length<2||reduce){if(old){layer.removeLayer(old.m);GH.delete(e.id)}return}\n const o0=e._off||{la:0,lo:0},pts=e.pts.map(p=>({lat:p.lat+o0.la,lon:p.lon+o0.lo})),seg=[];let tot=0;\n for(let i=1;i<pts.length;i++){const d=km(pts[i-1],pts[i]);seg.push(d);tot+=d}\n if(tot<0.05){if(old){layer.removeLayer(old.m);GH.delete(e.id)}return}\n const html=`<div class=\"ghost ${t.k||''}\" style=\"--c:${t.c}\"><svg viewBox=\"0 0 24 24\">${t.i}</svg></div>`;\n if(old){old.pts=pts;old.seg=seg;old.tot=tot;return}\n const m=L.marker([pts[0].lat,pts[0].lon],{icon:L.divIcon({className:'',html,iconSize:[26,26],iconAnchor:[13,13]}),interactive:false,zIndexOffset:500}).addTo(layer);\n GH.set(e.id,{m,pts,seg,tot,t0:performance.now(),dur:Math.min(9000,Math.max(3500,tot*700))});ghostKick();\n}\nlet ghostOn=false,ghostLast=0;\nfunction ghostKick(){if(!ghostOn&&GH.size&&!document.hidden){ghostOn=true;requestAnimationFrame(ghostLoop)}}\nfunction ghostLoop(now){\n if(!GH.size||document.hidden){ghostOn=false;return}\n if(now-ghostLast<33){requestAnimationFrame(ghostLoop);return}ghostLast=now;   // ~30 кадрів/с вистачає\n for(const g of GH.values()){\n  const cyc=g.dur+1200,k=((now-g.t0)%cyc)/g.dur;\n  const el=g.m.getElement&&g.m.getElement();if(el)el.style.opacity=k>1?0:k<.06?k/.06:k>.94?(1-k)/.06:1;\n  if(k>1)continue;\n  let d=k*g.tot,i=0;while(i<g.seg.length-1&&d>g.seg[i]){d-=g.seg[i];i++}\n  const a=g.pts[i],b=g.pts[i+1],f=g.seg[i]?Math.min(1,d/g.seg[i]):1;\n  g.m.setLatLng([a.lat+(b.lat-a.lat)*f,a.lon+(b.lon-a.lon)*f]);\n  const s=el&&el.querySelector('svg');if(s)s.style.rotate=bearing(a,b)+'deg';\n }\n requestAnimationFrame(ghostLoop);\n}\ndocument.addEventListener('visibilitychange',ghostKick);\n\n// ===================== Рівень небезпеки =====================\nfunction drawLevel(){\n const act=visible().filter(e=>e.status!=='ended');\n const near=me?act.filter(e=>e.pts.length).map(e=>({e,d:km(me,e.pts[e.pts.length-1]),pr:P.pred?predict(e):null})).sort((a,b)=>a.d-b.d):[];\n const toMe=near.find(x=>x.pr&&x.pr.toMe);\n // мої місця: загроза в радіусі або прогноз у їхній бік\n const plHot=new Set();let plMsg=null,plGo=null;\n for(const pl of P.places)for(const e of act){if(!e.pts.length)continue;const d=km(pl,e.pts[e.pts.length-1]);\n  if(d<=pl.r){plHot.add(pl.n);if(!plMsg){plMsg=`${(T[e.type]||T.other).n} за ${fmtKm(d)} від «${pl.n}»`;plGo=e.id}}}\n drawPlaces(plHot);\n let lv=1,txt,title,go=null;\n const hid=hiddenAct();\n if(!act.length&&hid.length){lv=2;title='ПРИХОВАНО';txt=`Вимкнено фільтром: ${hid.length} ${plural(hid.length,'загроза','загрози','загроз')}`;go='__all'}\n else if(!act.length){title='СПОКІЙНО';txt=me?'Поруч загроз немає':'Загроз не зафіксовано'}\n else if(plMsg&&!(me&&near[0]&&near[0].d<=3)){lv=3;title='НЕБЕЗПЕКА';txt=plMsg;go=plGo}\n else if(me&&near[0]&&(near[0].d<=3||toMe)){lv=3;title='НЕБЕЗПЕКА';const x=toMe||near[0],t=T[x.e.type]||T.other;\n  txt=toMe?`${t.n} рухається у ваш бік · ~${Math.max(1,Math.round(toMe.pr.toMe.eta))} хв`:`${t.n} за ${fmtKm(x.d)} від вас`;go=x.e.id}\n else{lv=2;title='УВАГА';const n=act.length;\n  txt=near[0]?`${n} ${plural(n,'загроза','загрози','загроз')} · найближча ${fmtKm(near[0].d)}`:`${n} ${plural(n,'загроза','загрози','загроз')} у районі`;go=(near[0]&&near[0].e.id)||act[0].id}\n const el=$('#lvl'),was=el.className;el.className='glass l'+lv;\n $('#lvlI').innerHTML=lv===1?I.shield:lv===2?I.warn:I.alarm;$('#lvlT').textContent=title;$('#lvlD').textContent=txt;\n const b=$('#lvlB');b.style.display=go?'':'none';b.textContent=go==='__all'?'Увімкнути':'Показати';\n b.onclick=()=>{if(go==='__all'){for(const e of hiddenAct())P.on[e.type]=true;save();document.querySelectorAll('.chip').forEach(c=>c.classList.toggle('off',P.on[c.dataset.k]===false));drawAll(true);pushSync()}else openDetail(go)};\n if(lv===3&&!was.includes('l3')){const f=$('#flash');f.classList.add('on');setTimeout(()=>f.classList.remove('on'),900)}\n}\n\n// ===================== Шторка =====================\nconst sheet=$('#sheet');\nconst snaps=()=>{const h=sheet.offsetHeight;return{peek:h-176,half:Math.max(0,h-Math.round(innerHeight*.54)),full:0}};\nlet sheetState='peek';\nfunction setSheet(s,anim=true){if(innerWidth>=900)return;sheetState=s;sheet.classList.toggle('anim',anim);sheet.style.transform=`translateY(${snaps()[s]}px)`}\n(function drag(){\n let y0=0,start=0,dragging=false,moved=false,vy=0,lastY=0,lastT=0;\n const cur=()=>{const m=sheet.style.transform.match(/-?[\\d.]+/);return m?+m[0]:snaps().peek};\n const down=e=>{if(innerWidth>=900||e.target.closest('button'))return;dragging=true;moved=false;y0=e.clientY;start=cur();lastY=y0;lastT=performance.now();sheet.classList.remove('anim')};\n const move=e=>{if(!dragging)return;const s=snaps();let y=start+(e.clientY-y0);if(Math.abs(e.clientY-y0)>4)moved=true;\n  if(y<0)y=y*.25;if(y>s.peek)y=s.peek+(y-s.peek)*.25;\n  sheet.style.transform=`translateY(${y}px)`;const n=performance.now();vy=(e.clientY-lastY)/Math.max(1,n-lastT);lastY=e.clientY;lastT=n};\n const up=()=>{if(!dragging)return;dragging=false;\n  if(!moved){setSheet(sheetState==='peek'?'half':sheetState==='half'?'full':'peek');return}\n  const s=snaps(),y=cur()+vy*180;setSheet(Object.entries(s).sort((a,b)=>Math.abs(a[1]-y)-Math.abs(b[1]-y))[0][0])};\n for(const el of [$('#grab'),...document.querySelectorAll('.vh,.head')])el.addEventListener('pointerdown',down);\n addEventListener('pointermove',move);addEventListener('pointerup',up);addEventListener('pointercancel',up);\n})();\naddEventListener('resize',()=>{setSheet(sheetState,false);moveInd()});\n\n// ===================== Вікна (переходи) =====================\nconst VIEWS={list:'#vList',det:'#vDet',set:'#vSet'};\nfunction go(to){\n if(to===view)return;const from=view;view=to;\n const a=$(VIEWS[from]),b=$(VIEWS[to]),back=to==='list';\n b.classList.remove('l','r');a.classList.add(back?'r':'l');\n if(!back&&sheetState==='peek')setSheet('half');\n if(back){sel=null;drawMap(true)}\n}\ndocument.querySelectorAll('[data-back]').forEach(b=>b.onclick=()=>go('list'));\nfunction moveInd(){const on=$('#tabs .on'),ind=$('#tabs .ind');if(on&&ind){ind.style.left=on.offsetLeft+'px';ind.style.width=on.offsetWidth+'px'}}\n$('#tabs').querySelectorAll('button').forEach(b=>b.onclick=()=>{P.tab=b.dataset.t;$('#tabs').querySelectorAll('button').forEach(x=>x.classList.toggle('on',x===b));moveInd();\n $('#list').scrollTop=0;listSeen=null;drawList();if(sheetState==='peek')setSheet('half')});\nrequestAnimationFrame(moveInd);\n\n// ===================== Список / хроніка / огляд =====================\nlet shownCount=0;\nfunction tweenCount(n){const el=$('#cnt'),from=shownCount;shownCount=n;if(reduce||from===n){el.textContent=n;return}\n const t0=performance.now();const f=now=>{const k=Math.min(1,(now-t0)/650);el.textContent=Math.round(from+(n-from)*(1-Math.pow(1-k,3)));if(k<1)requestAnimationFrame(f)};requestAnimationFrame(f)}\nfunction card(e,i,isNew){\n const t=T[e.type]||T.other,ended=e.status==='ended',last=e.pts[e.pts.length-1];\n const d=me&&last?km(me,last):null,pr=P.pred?predict(e):null;\n const place=e.nopos?(e.lines&&e.lines.length?e.lines.join(' · '):'місце не вказано'):last.label;\n const st=ended?'<span class=\"st e\">завершено</span>':e.nopos?'<span class=\"st q\">без точки</span>':'<span class=\"st\">триває</span>';\n const route=e.pts.length>1?'старт: '+esc(shortPl(e.pts[0].label)):'';\n const pp=pr&&pr.cands[0]?`<span class=\"pp\">${I.pred}${dirOf(pr.brg,1)} → ${esc(pr.cands[0].n)} ${pr.cands[0].p}%</span>`:pr?`<span class=\"pp\">${I.pred}курс ${dirOf(pr.brg,1)}</span>`:'';\n return `<button class=\"card${ended?' end':''}${isNew?' in':''}\" style=\"--c:${t.c};animation-delay:${Math.min(i,8)*45}ms\" data-id=\"${esc(e.id)}\">\n  <span class=\"badge${!ended&&Date.now()-e.t<180000?' live':''}\">${svgT(t)}</span>\n  <span class=\"cb\"><span class=\"ct\"><span>${t.n}${e.count>1?' ×'+e.count:''}</span>${st}${e.video?'<span class=\"vid\">відео</span>':''}</span>\n  <span class=\"cp\">${esc(place)}</span>\n  <span class=\"cm\"><b class=\"num\">${hm(e.t)}</b><span>${ago(e.t)}</span>${route?'<span>· '+route+'</span>':''}${e.toward?'<span>· → '+(e.toward.transit?'транзит: ':'напрямок: ')+esc(shortPl(e.toward.label))+'</span>':''}${d!=null?'<span>· <b>'+fmtKm(d)+'</b></span>':''}${pp}</span></span>${I.chev}</button>`;\n}\nlet listHtml='',listTab='';\nfunction setList(list,h){if(h===listHtml&&P.tab===listTab)return false;list.classList.toggle('calm',P.tab===listTab&&listHtml!=='');listHtml=h;listTab=P.tab;list.innerHTML=h;return true}\nconst FBB='<button class=\"fbb fbOpen\">💬 Бета-тест: залишити відгук чи пропозицію</button>';\nfunction bindFb(){document.querySelectorAll('.fbOpen').forEach(b=>b.onclick=openFb)}\nlet fbKind='idea';\nfunction openFb(){const f=$('#fb');f.classList.add('show');f.setAttribute('aria-hidden','false');setTimeout(()=>$('#fbT').focus(),250)}\nfunction closeFb(){const f=$('#fb');f.classList.remove('show');f.setAttribute('aria-hidden','true')}\n(function(){const f=$('#fb');f.onclick=e=>{if(e.target===f)closeFb()};$('#fb .fbc').onclick=closeFb;\n f.querySelectorAll('.fbk button').forEach(b=>b.onclick=()=>{fbKind=b.dataset.k;f.querySelectorAll('.fbk button').forEach(x=>x.classList.toggle('on',x===b))});\n $('#fbS').onclick=async()=>{const t=$('#fbT').value.trim(),btn=$('#fbS');if(t.length<3){tip('Напишіть хоча б кілька слів');return}\n  btn.disabled=true;btn.textContent='Надсилаю…';\n  try{const ua=navigator.userAgent,dev=(/iPhone|iPad/.test(ua)?'iPhone':/Android/.test(ua)?'Android':'комп’ютер')+(standalone()?' · з початкового екрана':'');\n   const r=await(await fetch('api/feedback',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({text:t,kind:fbKind,contact:$('#fbC').value.trim(),ver:$('#verS')?$('#verS').textContent:'',dev})})).json();\n   if(r.ok){$('#fbT').value='';closeFb();tip('Дякуємо! Відгук №'+r.n+' надіслано')}else tip(r.err||'Не вдалося надіслати')}\n  catch{tip('Немає зв’язку — спробуйте ще раз')}\n  btn.disabled=false;btn.textContent='Надіслати'}})();\nfunction drawList(){\n const v=visible(),act=v.filter(e=>e.status!=='ended');\n tweenCount(act.length);\n $('#cnt').classList.toggle('hot',act.length>0);\n $('#cntT').textContent=plural(act.length,'загроза зараз','загрози зараз','загроз зараз');\n const cnt={};act.concat(hiddenAct()).forEach(e=>cnt[e.type]=(cnt[e.type]||0)+1);\n document.querySelectorAll('.chip').forEach(c=>{const n=cnt[c.dataset.k]||0;c.classList.toggle('has',n>0);c.querySelector('.cn').textContent=n;c.style.order=n>0?-n:0});\n const list=$('#list'),st=list.scrollTop;\n if(P.tab==='log')setList(list,logHtml(v));\n else if(P.tab==='sum')setList(list,sumHtml(v));\n else{\n  if(!v.length){setList(list,`<div class=\"empty\"><div class=\"radar\"></div><b>Загроз не зафіксовано</b>за останні ${P.age<60?P.age+' хв':P.age/60+' год'}. Карта оновлюється наживо.</div>`+FBB);listSeen=listSeen||new Set();bindFb();return}\n  const live=v.filter(e=>e.status!=='ended'),done=v.filter(e=>e.status==='ended');let i=0,h='';\n  if(live.length)h+=`<div class=\"sec\">Зараз</div>`+live.map(e=>card(e,i++,listSeen&&!listSeen.has(e.id))).join('');\n  if(done.length)h+=`<div class=\"sec\">Завершені</div>`+done.map(e=>card(e,i++,listSeen&&!listSeen.has(e.id))).join('');\n  setList(list,h+FBB);listSeen=new Set(v.map(e=>e.id));\n }\n list.scrollTop=st;\n list.querySelectorAll('[data-id]').forEach(c=>c.onclick=()=>openDetail(c.dataset.id));bindFb();\n}\nfunction logHtml(v){\n const evs=[];for(const e of v)for(const p of e.pts)evs.push({e,p});\n v.filter(e=>e.nopos).forEach(e=>evs.push({e,p:{t:e.t,label:(e.lines||[]).join(' · ')||'без точки'}}));\n if(!evs.length)return`<div class=\"empty\"><div class=\"radar\"></div><b>Хроніка порожня</b>Тут з'являтиметься кожен рух загроз за обраний період.</div>`;\n evs.sort((a,b)=>b.p.t-a.p.t);let h='',hour='';\n evs.slice(0,160).forEach(({e,p},k)=>{const hh=new Date(p.t).toLocaleTimeString('uk-UA',{hour:'2-digit',timeZone:TZ})+':00';\n  if(hh!==hour){hour=hh;h+=(h?'</div>':'')+`<div class=\"sec\">${hh}</div><div class=\"tlx\">`}\n  const t=T[e.type]||T.other;h+=`<button class=\"ev\" data-id=\"${esc(e.id)}\" style=\"--c:${t.c};animation-delay:${Math.min(k,12)*25}ms\"><span class=\"et num\">${hm(p.t)}</span>${svgT(t)}<span class=\"en\">${esc(p.label)}</span></button>`});\n return h+'</div>';\n}\nfunction sumHtml(v){\n const act=v.filter(e=>e.status!=='ended'),now=Date.now(),by={},hr={};\n v.forEach(e=>by[e.type]=(by[e.type]||0)+1);\n const mx=Math.max(1,...Object.values(by));\n // активність по 10-хвилинних інтервалах\n const N=Math.max(6,Math.round(P.age/10)),bins=new Array(N).fill(0);\n v.forEach(e=>e.pts.forEach(p=>{const k=N-1-Math.floor((now-p.t)/600000);if(k>=0&&k<N)bins[k]++}));\n const bm=Math.max(1,...bins),W=100,H=40,pts=bins.map((b,i)=>[i/(N-1)*W,H-4-b/bm*(H-8)]);\n const path=pts.map((p,i)=>(i?'L':'M')+p[0].toFixed(1)+' '+p[1].toFixed(1)).join(' ');\n for(const e of act)if(e.pts.length){const l=e.pts[e.pts.length-1];for(const k in AREAS)if(inArea(l,AREAS[k])){hr[k]=(hr[k]||0)+1;break}}\n const nearest=me?act.filter(e=>e.pts.length).map(e=>km(me,e.pts[e.pts.length-1])).sort((a,b)=>a-b)[0]:null;\n return `<div class=\"stats\">\n  <div class=\"sc\"><small>Активних зараз</small><b class=\"num\" style=\"color:${act.length?'var(--hot)':'var(--calm)'}\">${act.length}</b></div>\n  <div class=\"sc\" style=\"animation-delay:60ms\"><small>Всього за ${P.age<60?P.age+' хв':P.age/60+' год'}</small><b class=\"num\">${v.length}</b></div>\n  <div class=\"sc\" style=\"animation-delay:120ms\"><small>Найближча до вас</small>${nearest!=null?`<b class=\"num\">${fmtKm(nearest)}</b>`:`<b style=\"font-size:14px;font-weight:600;color:var(--mut,#9aa)\">натисни ◎ угорі</b>`}</div>\n  <div class=\"sc\" style=\"animation-delay:180ms\"><small>Громад під загрозою</small><b class=\"num\">${Object.keys(hr).length}</b></div></div>\n  <div class=\"sec\">Активність</div><div class=\"sc\" style=\"padding:10px\"><svg class=\"spark\" viewBox=\"0 0 ${W} ${H}\" preserveAspectRatio=\"none\">\n   <defs><linearGradient id=\"sg\" x1=\"0\" x2=\"0\" y1=\"0\" y2=\"1\"><stop offset=\"0\" stop-color=\"#ff3d5a\" stop-opacity=\".45\"/><stop offset=\"1\" stop-color=\"#ff3d5a\" stop-opacity=\"0\"/></linearGradient></defs>\n   <path d=\"${path} L${W} ${H} L0 ${H}Z\" fill=\"url(#sg)\"/><path d=\"${path}\" fill=\"none\" stroke=\"#ff6b81\" stroke-width=\"1.6\" vector-effect=\"non-scaling-stroke\"/></svg>\n   <div style=\"display:flex;justify-content:space-between;color:var(--mu);font-size:11px;margin-top:4px\"><span>${P.age<60?P.age+' хв':P.age/60+' год'} тому</span><span>зараз</span></div></div>\n  <div class=\"sec\">За типами</div><div class=\"sc\"><div class=\"bars\">${Object.entries(by).sort((a,b)=>b[1]-a[1]).map(([k,n],i)=>{const t=T[k]||T.other;\n   return `<div class=\"bar\" style=\"--c:${t.c}\">${svgT(t)}<span class=\"tr\"><i style=\"width:${n/mx*100}%;animation-delay:${i*70}ms\"></i></span><b class=\"num\">${n}</b></div>`}).join('')||'<span style=\"color:var(--mu)\">Немає даних</span>'}</div></div>\n  ${Object.keys(hr).length?`<div class=\"sec\">Громади під загрозою</div><div class=\"sc\">${Object.entries(hr).map(([k,n])=>`<div class=\"bar\" style=\"--c:#ff3d5a\"><span>●</span><span>${esc(areaLabel[k]||k)}</span><b>${n}</b></div>`).join('')}</div>`:''}`;\n}\n\n// ===================== Деталі загрози =====================\nfunction compass(b){return `<div class=\"comp\"><svg viewBox=\"0 0 54 54\" style=\"transform:rotate(${b}deg)\"><path d=\"M27 6l6 22-6-4-6 4z\" fill=\"#d6c4ff\"/><path d=\"M27 48l-4-14 4 3 4-3z\" fill=\"rgba(255,255,255,.25)\"/></svg><em style=\"top:2px\">ПН</em></div>`}\nfunction openDetail(id,refresh){\n const e=data.find(x=>x.id===id);if(!e)return;sel=id;const dEl=$('#det'),keep=dEl.scrollTop;dEl.classList.toggle('calm',!!refresh);\n const t=T[e.type]||T.other,ended=e.status==='ended',last=e.pts[e.pts.length-1],first=e.pts[0];\n const d=me&&last?km(me,last):null,dur=e.pts.length>1?Math.max(1,Math.round((last.t-first.t)/60000)):null,pr=P.pred?predict(e):null;\n const srcs=(e.srcs||[e.src]).map((s,k)=>{const u=(e.links||[e.link])[k];return u?`<a class=\"src\" href=\"${esc(u)}\" target=\"_blank\" rel=\"noopener\">@${esc(s)} ${I.ext}</a>`:`<span class=\"src\">${esc(s)}</span>`}).join('');\n const facts=[['Зараз',e.nopos?'невідомо':shortPl(last.label)],['Оновлено',hm(e.t)+' · '+ago(e.t)],\n  d!=null?['Від вас',fmtKm(d)]:['Точність',e.nopos?'без точки':ACCN[last.acc]||last.acc],\n  dur?['Тривалість',dur+' хв · '+e.pts.length+' '+plural(e.pts.length,'пункт','пункти','пунктів')]:['Джерел',String((e.srcs||[e.src]).length)]];\n let pbox='';\n if(P.pred&&!ended&&!e.nopos){\n  if(pr)pbox=`<div class=\"sec\">Прогноз · ймовірно</div><div class=\"predbox\"><div class=\"ph\">${compass(pr.brg)}<div><b>Курс на ${dirOf(pr.brg)}</b><small>~${Math.round(pr.v)} км/год · горизонт ${pr.h} хв · розкид ±${Math.round(pr.half)}°</small></div></div>\n   ${pr.cands.length?pr.cands.map((c,k)=>`<div class=\"cand\"><span>${esc(c.n)}${c.hist?`<span class=\"hist\">історія ×${c.hist}</span>`:''}</span><em class=\"num\">${c.p}%</em><span class=\"tr\"><i style=\"width:${c.p}%;animation-delay:${k*90}ms\"></i></span><small>${fmtKm(c.d)} · ~${Math.max(1,Math.round(c.eta))} хв</small></div>`).join(''):'<div class=\"cand\"><span style=\"color:var(--mu);font-weight:500\">У конусі руху немає відомих населених пунктів</span></div>'}\n   ${pr.toMe?`<div class=\"tome\">${I.warn} Ви в конусі руху · ~${fmtKm(pr.toMe.d)}, приблизно ${Math.max(1,Math.round(pr.toMe.eta))} хв</div>`:''}\n   <div class=\"note\" style=\"padding:10px 0 0\">Розрахунок за напрямком останніх точок. Дрон може змінити курс будь-якої миті — це не факт, а ймовірність.</div></div>`;\n  else pbox=`<div class=\"sec\">Прогноз</div><div class=\"note\" style=\"padding:4px 6px\">Замало точок для прогнозу — потрібно щонайменше два різні місця на маршруті.</div>`;\n }\n $('#det').innerHTML=`<div class=\"hero\" style=\"--c:${t.c}\"><span class=\"badge${ended?'':' live'}\">${svgT(t)}</span>\n  <div><h3>${t.n}${e.count>1?' ×'+e.count:''}</h3><p>${e.stale?'Канал давно не оновлював — ймовірно, завершено':ended?'Загрозу завершено':e.nopos?'Канал повідомив без точного місця':'Загроза триває'}${e.header&&!/^загроза/i.test(e.header)?' · '+esc(e.header):''}</p></div></div>\n  <div class=\"facts\">${facts.map((f,k)=>`<div class=\"fact\" style=\"animation-delay:${80+k*60}ms\"><small>${f[0]}</small><b>${esc(f[1])}</b></div>`).join('')}</div>\n  ${e.toward?`<div class=\"sec\">Напрямок руху (за каналом)</div><div class=\"note\" style=\"padding:4px 6px\">→ <b>${esc(e.toward.label)}</b> · ${hm(e.toward.t)}${e.toward.transit?'<br><span style=\"color:var(--mu2)\">Транзит — летить за межі району. Це напрямок, а не місце дрона.</span>':'<br><span style=\"color:var(--mu2)\">Куди летить — не місце дрона. На карті тонкий пунктир.</span>'}</div>`:''}\n  ${e._off?`<div class=\"note\" style=\"padding:4px 6px\">Поруч ще ${e._lane.n-1} ${plural(e._lane.n-1,'загроза','загрози','загроз')} — на карті значки розведено до ${e._off.m} м, щоб не злипались.</div>`:''}\n  ${pbox}\n  ${e.nopos?`<div class=\"sec\">Що написав канал</div><div class=\"note\">${(e.lines||[]).map(esc).join('<br>')||'Місце не вказано.'}</div>`:\n  `<div class=\"sec\">Маршрут</div><div class=\"tl\" style=\"--c:${t.c}\">${e.pts.slice().reverse().map((p,k)=>`<div class=\"tli${k===0&&!ended?' now':''}\" style=\"animation-delay:${200+k*70}ms\"><b class=\"num\">${hm(p.t)}</b><span>${esc(p.label)}</span><i>${esc(ACCN[p.acc]||p.acc)}</i></div>`).join('')}</div>`}\n  ${(e.doubt||[]).length?`<div class=\"sec\">Сумнівні точки</div><div class=\"note\" style=\"padding:4px 6px\">${e.doubt.map(p=>`<b class=\"num\">${hm(p.t)}</b> ${esc(p.label)}`).join('<br>')}<br><span style=\"color:var(--mu2)\">Дрон фізично не міг туди долетіти за цей час — найімовірніше, помилка назви. На маршрут не впливає, на карті позначено «?».</span></div>`:''}\n  <div class=\"sec\">${(e.srcs||[]).length>1?'Джерела':'Джерело'}</div><div class=\"srcs\">${srcs}</div>\n  ${e.nopos?'':`<button class=\"btn\" id=\"showOnMap\"><svg class=\"i\" viewBox=\"0 0 24 24\"><path d=\"M9 4L3 6v14l6-2 6 2 6-2V4l-6 2z\"/><path d=\"M9 4v14M15 6v14\"/></svg>Показати на карті</button>`}\n  <div class=\"note\">Дані з відкритих Telegram-каналів, можливі помилки й затримка. Не замінює офіційні тривоги.</div>`;\n const b=$('#showOnMap');if(b)b.onclick=()=>{setSheet('peek');setTimeout(()=>fit(e),150)};\n if(refresh){dEl.scrollTop=keep;return}\n $('#det').scrollTop=0;go('det');drawMap(true);setTimeout(()=>{$('#det').scrollTop=0},520);\n if(last)setTimeout(()=>fit(e),reduce?0:250);\n}\nfunction fit(e){if(!e.pts.length)return;const pr=P.pred?predict(e):null,of=e._off||{la:0,lo:0},ll=e.pts.map(p=>[p.lat+of.la,p.lon+of.lo]);\n if(pr){const q=dest(pr.last,pr.brg,pr.dist);ll.push([q.lat,q.lon])}\n if(ll.length===1){focus(ll[0],14);return}\n const tp=document.querySelector('#chips').getBoundingClientRect().bottom,sv=sheetVisible(),pad=innerHeight-tp-sv>260?52:14;   // мало місця (піднята шторка) — менші відступи\n map.flyToBounds(L.latLngBounds(ll),{paddingTopLeft:[44,tp+pad],paddingBottomRight:[44,sv+pad],maxZoom:15,duration:reduce?0:1.1})}\n\n// ===================== Налаштування =====================\nfunction drawSettings(){\n const tg=(k,label,hint,col,ic,cls)=>`<div class=\"row\">${ic?`<span class=\"ri\" style=\"--rc:${col}\">${ic}</span>`:''}<span>${label}${hint?'<br><small>'+hint+'</small>':''}</span><button class=\"sw${cls?' '+cls:''}${P[k]?' on':''}\" data-k=\"${k}\" aria-label=\"${label}\"></button></div>`;\n const ic=p=>`<svg class=\"i\" viewBox=\"0 0 24 24\">${p}</svg>`;\n $('#set').innerHTML=`<div class=\"sec\">Бета-тест</div><div class=\"grp\"><button class=\"addb fbOpen\">💬 Залишити відгук або пропозицію</button></div>\n  <div class=\"sec\">Прогноз</div><div class=\"grp\">\n  ${tg('pred','Прогноз руху','конус ймовірного напрямку й місця, куди може полетіти. Лише ймовірність, не факт','#7d5cff',ic('<path d=\"M3 20l6-6\"/><path d=\"M9 14l3-8 3 8\"/><path d=\"M15 14l6-6\"/>'),'pv')}</div>\n  <div class=\"sec\">Мої місця</div><div class=\"grp\" id=\"plGrp\">\n  ${P.places.map((pl,k)=>`<div class=\"pl-row\"><span class=\"ri\" style=\"--rc:#3d8bff\">${HOME.replace('<svg','<svg class=\"i\"')}</span><b>${esc(pl.n)}</b><div class=\"seg\" data-pk=\"${k}\">${[1,2,3,5,10].map(r=>`<button data-r=\"${r}\" class=\"${r==pl.r?'on':''}\">${r}</button>`).join('')}</div><button class=\"x\" data-del=\"${k}\" aria-label=\"Видалити\">✕</button></div>`).join('')}\n  <button class=\"addb\" id=\"addMe\">＋ Додати моє поточне місце</button>\n  <div class=\"pst\">Або утримуй палець на карті в потрібному місці. Радіус — у км: загроза в ньому підніме рівень небезпеки й надішле сповіщення.</div></div>\n  <div class=\"sec\">Сповіщення на телефон</div><div class=\"grp\">\n  <div class=\"pst\" id=\"pushSt\">Перевіряю…</div>\n  <button class=\"addb\" id=\"pushOn\">🔔 Увімкнути сповіщення</button>\n  ${tg('pushAll','Про всі нові загрози в районі','інакше — лише біля моїх місць','#ff3d5a',ic('<path d=\"M12 4a7 7 0 0 1 7 7v5l2 3H3l2-3v-5a7 7 0 0 1 7-7z\"/>'))}\n  ${tg('pushPred','Коли рухається в бік моїх місць','за прогнозом руху','#7d5cff',ic('<path d=\"M3 20l6-6\"/><path d=\"M9 14l3-8 3 8\"/><path d=\"M15 14l6-6\"/>'),'pv')}\n  <button class=\"addb\" id=\"pushTest\" style=\"display:none\">Надіслати тестове</button></div>\n  <div class=\"sec\">${'vibrate' in navigator?'Звук і вібрація':'Звук'}</div><div class=\"grp\">\n  ${tg('sound','Звук при новій загрозі','поки карта відкрита','#ff3d5a',ic('<path d=\"M11 5L6 9H3v6h3l5 4z\"/><path d=\"M15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14\"/>'))}\n  ${'vibrate' in navigator?tg('vib','Вібрація','','#ff8a3d',ic('<rect x=\"7\" y=\"3\" width=\"10\" height=\"18\" rx=\"2\"/><path d=\"M3 8v8M21 8v8\"/>')):''}</div>\n  <div class=\"sec\">Карта</div><div class=\"grp\">\n  <div class=\"row\"><span class=\"ri\" style=\"--rc:#2f6bff\">${ic('<path d=\"M9 4L3 6v14l6-2 6 2 6-2V4l-6 2z\"/>')}</span><span>Вигляд</span><div class=\"seg\" id=\"stySeg\">${(hasV?[['vdark','Visicom темна'],['visicom','Visicom'],['sat','Супутник']]:[['dark','Темна'],['sat','Супутник'],['light','Світла']]).map(([k,n])=>`<button data-s=\"${k}\" class=\"${k===P.style||(P.style==='auto'&&k===(hasV?'vdark':'dark'))?'on':''}\">${n}</button>`).join('')}</div></div>\n  ${tg('labels','Підписи біля загроз','назва місця й час під значком','#2fb7a1',ic('<path d=\"M4 7h16M4 12h10M4 17h7\"/>'))}\n  ${tg('unc','Коло точності','чим більше коло — тим менш точно відоме місце','#4a8cff',ic('<circle cx=\"12\" cy=\"12\" r=\"8\" stroke-dasharray=\"3 3\"/><circle cx=\"12\" cy=\"12\" r=\"2\"/>'))}\n  ${tg('ended','Завершені загрози','','#6b7086',ic('<path d=\"M5 12l4 4L19 6\"/>'))}\n  <div class=\"row\"><span class=\"ri\" style=\"--rc:#8a6cff\">${ic('<circle cx=\"12\" cy=\"12\" r=\"9\"/><path d=\"M12 7v5l3 2\"/>')}</span><span>За останні</span><div class=\"seg\" id=\"ageSeg\">${[15,30,60,120].map(m=>`<button data-m=\"${m}\" class=\"${m==P.age?'on':''}\">${m<60?m+' хв':m/60+' год'}</button>`).join('')}</div></div></div>\n  <div class=\"sec\">Про карту</div><div class=\"grp\">\n  ${ADM?`<div class=\"row\"><span>Що розпізнано з каналів</span><a class=\"lnk\" href=\"debug\" target=\"_blank\" rel=\"noopener\">відкрити</a></div>\n  <div class=\"row\"><span>Невідомі місця (Excel)</span><a class=\"lnk\" href=\"points\" target=\"_blank\" rel=\"noopener\">відкрити</a></div>`:''}\n  <div class=\"row\"><span>Версія</span><small id=\"verS\">—</small></div>\n  <div class=\"row\"><span>Канали</span><small>${(cfg.channels||[]).map(c=>'@'+esc(c)).join(', ')}</small></div></div>\n  <div class=\"note\">Карта збирає повідомлення відкритих каналів і показує їх наживо. Влучання, наслідки, роботу ППО та наших сил вона свідомо не показує.\n  Можливі помилки й затримка — у разі тривоги дійте за офіційними сигналами й одразу йдіть в укриття.<br><br>Щоб карта була як застосунок: «Поділитися» → «На початковий екран».</div>`;\n fetch('api/status').then(r=>r.json()).then(s=>{const v=$('#verS');if(v)v.textContent=s.version||'стара'}).catch(()=>{});\n $('#set').querySelectorAll('.sw').forEach(b=>b.onclick=()=>{const k=b.dataset.k;P[k]=!P[k];b.classList.toggle('on',P[k]);save();\n  if(k==='sound'&&P.sound){unlockAudio();beep(1)}if(k==='pred')predUI();if(k==='pushAll'||k==='pushPred')pushSync();drawAll(true)});\n $('#addMe').onclick=()=>{if(me)addPlace(me.lat,me.lon,'Дім');else{tip('Спершу натисни кнопку «Моє місце» вгорі або утримуй палець на карті');}};\n $('#set').querySelectorAll('[data-del]').forEach(b=>b.onclick=()=>{P.places.splice(+b.dataset.del,1);save();pushSync();drawPlaces();drawLevel();drawSettings()});\n $('#set').querySelectorAll('[data-pk]').forEach(sg=>sg.querySelectorAll('button').forEach(b=>b.onclick=()=>{P.places[+sg.dataset.pk].r=+b.dataset.r;save();pushSync();drawLevel();\n  sg.querySelectorAll('button').forEach(x=>x.classList.toggle('on',x===b))}));\n pushUI();bindFb();\n $('#ageSeg').querySelectorAll('button').forEach(b=>b.onclick=()=>{P.age=+b.dataset.m;save();$('#ageSeg').querySelectorAll('button').forEach(x=>x.classList.toggle('on',x===b));drawAll(true)});\n $('#stySeg').querySelectorAll('button').forEach(b=>b.onclick=()=>{P.style=b.dataset.s;save();$('#stySeg').querySelectorAll('button').forEach(x=>x.classList.toggle('on',x===b));setTiles()});\n}\n$('#setBtn').onclick=()=>{if(view==='set'){go('list');return}drawSettings();go('set');if(sheetState==='peek')setSheet('half')};\nfunction predUI(){$('#predBtn').classList.toggle('on',P.pred)}\n$('#predBtn').onclick=()=>{P.pred=!P.pred;save();predUI();drawAll(true);\n tip(P.pred?'Прогноз руху увімкнено — фіолетовий конус показує ймовірний напрямок':'Прогноз руху вимкнено');\n if(P.pred&&!PLACES.length)loadPlaces();if(view==='det'&&sel)openDetail(sel)};\npredUI();\n\n// ===================== Веб-сповіщення =====================\nconst standalone=()=>navigator.standalone||matchMedia('(display-mode: standalone)').matches;\nconst pushOK=()=>'serviceWorker' in navigator&&'PushManager' in window&&'Notification' in window;\nconst u8=s=>{const b=atob(s.replace(/-/g,'+').replace(/_/g,'/')+'==='.slice((s.length+3)%4));return Uint8Array.from(b,c=>c.charCodeAt(0))};\nasync function curSub(){try{const r=await navigator.serviceWorker.ready;return await r.pushManager.getSubscription()}catch{return null}}\nasync function pushUI(){const st=$('#pushSt'),on=$('#pushOn'),te=$('#pushTest');if(!st)return;\n if(!pushOK()){st.className='pst bad';st.innerHTML=/iPhone|iPad/.test(navigator.userAgent)&&!standalone()?'На айфоні сповіщення працюють, лише якщо відкрити карту з початкового екрана: <b>Поділитися → На початковий екран</b>, потім відкрий іконку «Загрози» і зайди сюди знову.':'Цей браузер не підтримує сповіщення.';on.style.display='none';return}\n const s=await curSub();\n if(s&&Notification.permission==='granted'){st.className='pst ok';st.textContent='✓ Сповіщення увімкнено'+(P.places.length?' · місць: '+P.places.length:'')+(P.pushAll?' · усі нові загрози':'');on.textContent='Вимкнути сповіщення';te.style.display='';\n  on.onclick=async()=>{try{await fetch('api/push/unsub',{method:'POST',body:JSON.stringify({sub:s.toJSON()})});await s.unsubscribe()}catch{}pushUI()}}\n else{st.className='pst';st.textContent=Notification.permission==='denied'?'Сповіщення заборонені в налаштуваннях телефона (Налаштування → Сповіщення → Загрози).':(P.places.length||P.pushAll?'':'Додай свої місця вище або увімкни «Про всі нові загрози». ')+'Сповіщення прийдуть, навіть коли карта закрита.';\n  on.textContent='🔔 Увімкнути сповіщення';te.style.display='none';on.onclick=pushEnable}\n te.onclick=async()=>{const s=await curSub();if(!s)return;const r=await(await fetch('api/push/test',{method:'POST',body:JSON.stringify({sub:s.toJSON()})})).json();tip(r.ok?'Тестове сповіщення надіслано':'Не вдалося: '+(r.err||''))}}\nasync function pushEnable(){try{\n const perm=await Notification.requestPermission();if(perm!=='granted'){pushUI();pushCard();return}\n if(!P.places.length&&!P.pushAll){P.pushAll=true;save()}   // інакше сповіщення не приходили б зовсім\n const k=(await(await fetch('api/push/key')).json()).key;if(!k){tip('Сервер ще готує ключі — спробуй за хвилину');return}\n const reg=await navigator.serviceWorker.ready;const s=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:u8(k)});\n await pushSync(s);tip('Сповіщення увімкнено — прийдуть, навіть коли карта згорнута');pushUI();pushCard()}catch(e){tip('Не вдалося увімкнути: '+e.message)}}\nasync function pushCard(){const c=$('#pushCard');if(!c)return;let h='';\n try{if(ls.get('pcHide',false)){c.innerHTML='';return}\n  const ios=/iPhone|iPad/.test(navigator.userAgent);\n  if(ios&&!standalone())h='<b>Сповіщення, коли карта згорнута</b>На айфоні: <b>Поділитися → На початковий екран</b>, відкрий іконку і натисни тут «Увімкнути».';\n  else if(pushOK()&&Notification.permission==='default'){h='<b>Сповіщення, коли карта згорнута</b>Нові загрози прийдуть у шторку телефона.<button class=\"pcOn\">🔔 Увімкнути</button>'}\n  else if(pushOK()&&Notification.permission==='denied')h='<b>Сповіщення заборонені</b>'+(ios?'Налаштування айфона → Сповіщення → Загрози → дозволити.':'Налаштування сайту в браузері → Сповіщення → Дозволити.');\n  else if(pushOK()&&Notification.permission==='granted'&&!(await curSub())){h='<b>Сповіщення вимкнені</b><button class=\"pcOn\">🔔 Увімкнути знову</button>'}\n }catch{}\n c.innerHTML=h?`<div class=\"pcard\">${h}<button class=\"pcX\" aria-label=\"Сховати\">✕</button></div>`:'';\n const on=c.querySelector('.pcOn');if(on)on.onclick=pushEnable;const x=c.querySelector('.pcX');if(x)x.onclick=()=>{ls.set('pcHide',true);c.innerHTML=''}}\nasync function pushSync(s){try{s=s||await curSub();if(!s)return;\n await fetch('api/push/sub',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({sub:s.toJSON(),prefs:{all:P.pushAll,pred:P.pushPred,places:P.places,types:P.on}})})}catch{}}\n\n// ===================== Фільтри =====================\nfunction chips(){\n $('#chips').innerHTML=Object.entries(T).filter(([k])=>k!=='other').map(([k,v])=>`<button class=\"chip glass${P.on[k]===false?' off':''}\" data-k=\"${k}\" style=\"--c:${v.c}\"><span class=\"cc\">${svgT(v)}</span>${v.n}<span class=\"cn num\">0</span></button>`).join('');\n $('#chips').querySelectorAll('.chip').forEach(b=>b.onclick=()=>{const k=b.dataset.k;P.on[k]=P.on[k]===false;save();b.classList.toggle('off',P.on[k]===false);drawAll(true);pushSync()});\n}\n\n// ===================== Моє місце =====================\n$('#meBtn').onclick=()=>{\n if(watch!=null){if(me)focus([me.lat,me.lon],14);return}\n if(!navigator.geolocation){banner('Геолокація недоступна');return}\n let first=true;\n watch=navigator.geolocation.watchPosition(p=>{me={lat:p.coords.latitude,lon:p.coords.longitude};$('#meBtn').classList.add('on');\n  if(!meMk)meMk=L.marker([me.lat,me.lon],{icon:L.divIcon({className:'',html:'<div class=\"me\"></div>',iconSize:[24,24],iconAnchor:[12,12]}),zIndexOffset:3000,interactive:false}).addTo(map);\n  else meMk.setLatLng([me.lat,me.lon]);\n  if(first){focus([me.lat,me.lon],13.5);first=false}drawLevel();drawList()},\n  ()=>{banner('Немає доступу до місцезнаходження. Налаштування → Конфіденційність → Служби локації → Safari.');watch=null},\n  {enableHighAccuracy:true,maximumAge:15000});\n};\n\n// ===================== Сповіщення =====================\nfunction banner(text,info){const b=$('#banner');b.className=text?'show'+(info?' info':''):'';b.textContent=text||''}\nconst TX='<button class=\"tx\" aria-label=\"Закрити\">✕</button>',muted=new Map();\nfunction hideToast(){const el=$('#toast');el.classList.remove('show');el.style.transform='';clearTimeout(toast.h);if(el.dataset.eid)muted.set(el.dataset.eid,Date.now())}\n(function(){const el=$('#toast');let y0=null;\n el.addEventListener('touchstart',e=>{y0=e.touches[0].clientY},{passive:true});\n el.addEventListener('touchmove',e=>{if(y0==null)return;const dy=e.touches[0].clientY-y0;if(dy<0)el.style.transform=`translateY(${dy}px)`},{passive:true});\n el.addEventListener('touchend',e=>{if(y0==null)return;const dy=(e.changedTouches[0].clientY-y0);y0=null;if(dy<-30){el.dataset.swiped='1';hideToast();setTimeout(()=>delete el.dataset.swiped,400)}else el.style.transform=''});\n el.addEventListener('click',e=>{if(e.target.closest('.tx')){e.stopPropagation();hideToast()}},true)})();\nfunction tip(text){const el=$('#toast');el.dataset.eid='';el.innerHTML=`<span class=\"badge\" style=\"--c:#b78cff\">${I.pred.replace('14px','22px').replace('14px','22px')}</span><span style=\"flex:1\"><b>${esc(text)}</b></span>${TX}`;\n el.onclick=()=>{if(!el.dataset.swiped)hideToast()};el.classList.add('show');clearTimeout(toast.h);toast.h=setTimeout(()=>el.classList.remove('show'),3200)}\nfunction toast(e,title){const t=T[e.type]||T.other,last=e.pts[e.pts.length-1],el=$('#toast');\n if(muted.has(e.id)&&Date.now()-muted.get(e.id)<10*60000&&title!=='Нова загроза')return;el.dataset.eid=e.id;\n el.innerHTML=`<span class=\"badge\" style=\"--c:${t.c}\">${svgT(t)}</span><span><b>${title}: ${t.n}${e.count>1?' ×'+e.count:''}</b><small>${esc(last?last.label:'місце не вказано')}${me&&last?' · '+fmtKm(km(me,last)):''}</small></span>${TX}`;\n el.onclick=()=>{if(el.dataset.swiped)return;hideToast();openDetail(e.id)};el.classList.add('show');clearTimeout(toast.h);toast.h=setTimeout(()=>el.classList.remove('show'),6500)}\nfunction beep(lv){if(!ac)return;try{if(ac.state!=='running')ac.resume();const t0=ac.currentTime,seq=lv>=3?[[0,988],[.14,1319],[.28,988],[.42,1319]]:[[0,880],[.18,1175],[.36,1480]];\n seq.forEach(([d,f])=>{const o=ac.createOscillator(),g=ac.createGain();o.type=lv>=3?'square':'sine';o.frequency.value=f;\n g.gain.setValueAtTime(.0001,t0+d);g.gain.exponentialRampToValueAtTime(lv>=3?.14:.3,t0+d+.02);g.gain.exponentialRampToValueAtTime(.0001,t0+d+.13);o.connect(g).connect(ac.destination);o.start(t0+d);o.stop(t0+d+.15)})}catch{}}\nfunction unlockAudio(){try{ac=ac||new(window.AudioContext||window.webkitAudioContext)();ac.resume()}catch{}}\naddEventListener('touchend',unlockAudio,{once:true});addEventListener('click',unlockAudio,{once:true});\ndocument.addEventListener('visibilitychange',()=>{if(!document.hidden&&ac&&ac.state!=='running')try{ac.resume()}catch{}});\nfunction alerts(){\n const cur=new Map(data.filter(e=>e.status!=='ended').map(e=>[e.id,e.pts.length]));\n if(seen)for(const e of data){if(e.status==='ended'||P.on[e.type]===false)continue;\n  const prevN=seen.get(e.id),last=e.pts[e.pts.length-1],isNew=prevN==null,moved=prevN!=null&&e.pts.length>prevN;\n  const close=!!last&&((me&&km(me,last)<=3)||P.places.some(pl=>km(pl,last)<=(pl.r||3)));\n  if(isNew||(moved&&close)){toast(e,isNew?'Нова загроза':'Рух');if(P.sound)beep(close?3:1);if(P.vib)try{navigator.vibrate&&navigator.vibrate(close?[300,120,300,120,300]:[220,110,220])}catch{};break}}\n seen=cur;\n}\n\n// ===================== Дані наживо =====================\nlet stale=false;\nfunction drawAll(force){drawMap(force);drawList();drawLevel()}\nlet wantOpen=new URLSearchParams(location.search).get('e');\nnavigator.serviceWorker&&navigator.serviceWorker.addEventListener('message',m=>{const u=m.data&&m.data.open;if(u){wantOpen=new URL(u,location.href).searchParams.get('e');if(wantOpen&&data.find(x=>x.id===wantOpen)){openDetail(wantOpen);wantOpen=null}}});\nfunction nice(l){l=String(l||'');let m=l.match(/^(.*?) — над водосховищем навпроти: (.+)$/);if(m)return 'над водою навпроти: '+m[2];\n m=l.match(/^(.*?) — над водосховищем$/);if(m)return 'над водою · '+m[1];return l}\nfunction apply(arr){for(const e of arr){for(const p of e.pts||[])p.label=nice(p.label);for(const p of e.doubt||[])p.label=nice(p.label)}data=arr;lastOk=Date.now();hideSplash();if(!stale)banner('');alerts();drawAll();\n if(wantOpen&&data.find(x=>x.id===wantOpen)){const w=wantOpen;wantOpen=null;setTimeout(()=>openDetail(w),400)}\n if(view==='det'&&sel){if(!data.find(x=>x.id===sel))go('list');else{const h=JSON.stringify(data.find(x=>x.id===sel));if(h!==detSig){detSig=h;openDetail(sel,true)}}}}\nlet detSig='';\nlet es=null,pollT=null;\nlet esBeat=0;\nfunction connect(){\n if(es)try{es.close()}catch{}\n if(window.EventSource){try{es=new EventSource('api/stream');esBeat=Date.now();es.addEventListener('events',m=>{esBeat=Date.now();try{apply(JSON.parse(m.data))}catch{}});es.addEventListener('ping',()=>{esBeat=Date.now()});\n  es.onerror=()=>{if(!lastOk||Date.now()-lastOk>15000)banner(lastOk?'Немає зв\\'язку з сервером. Перепідключаюсь…':'Сервер прокидається (до хвилини)…',true);if(!pollT)pollT=setInterval(poll,4000)};\n  es.onopen=()=>{esBeat=Date.now();if(pollT){clearInterval(pollT);pollT=null}};return}catch{}}\n pollT=setInterval(poll,3000);poll();\n}\nasync function poll(){try{const r=await fetch('api/events',{cache:'no-store'});if(r.ok)apply(await r.json())}catch{}}\nasync function status(){\n try{const s=await(await fetch('api/status',{cache:'no-store'})).json(),live=$('#live');\n  const ok=s.health&&s.health.ok;live.className='dotl '+(ok?'ok':'bad');\n  $('#stat').textContent=!s.channels.length?'канали не вказані':ok?'наживо · '+s.channels.length+' '+plural(s.channels.length,'канал','канали','каналів'):'⚠ не всі канали';\n  stale=!ok&&s.channels.length>0;\n  if(stale)banner('Частина каналів зараз не читається ('+(s.health.bad||[]).map(c=>'@'+c).join(', ')+'). Дані можуть бути неповні.');\n  else if($('#banner').textContent.startsWith('Частина'))banner('');\n }catch{$('#live').className='dotl bad';$('#stat').textContent='немає зв\\'язку'}\n}\ndocument.addEventListener('visibilitychange',()=>{if(!document.hidden){poll();status();if(es&&(es.readyState===2||Date.now()-esBeat>30000))connect()}});\nsetInterval(()=>{if(document.hidden||!es)return;if(es.readyState===2||Date.now()-esBeat>50000)connect()},10000);\n\n// ===================== Старт =====================\nfetch('api/config').then(r=>r.json()).then(c=>{cfg=c;hasV=!!c.visicom;setTiles();if(c.title){$('#ttl').textContent=c.title;$('#spT').textContent=c.title;document.title=c.title+' — загрози'}\n if(c.tiles){customTiles=c.tiles;setTiles()}if(c.center)map.setView(c.center,c.zoom||12,{animate:false})}).catch(()=>{});\nconst areaLabel={};\nfunction loadAreas(){fetch('api/areas').then(r=>r.json()).then(a=>{\n if(!a.length){setTimeout(loadAreas,60000);return}   // межі ще вантажаться на сервері — спробуємо пізніше\n borders.clearLayers();\n for(const x of a){AREAS[x.key]=x.lines;areaLabel[x.key]=x.label;\n  x.lines.forEach(ln=>L.polyline(ln,{color:'#ffffff',weight:1.2,opacity:.2,dashArray:'4 7',interactive:false}).addTo(borders));\n  if(x.centre)LBL[x.key]=L.marker(x.centre,{icon:L.divIcon({className:'',html:'',iconSize:[0,0]}),interactive:false}).bindTooltip(esc(x.label.replace(/ (МТГ|СТГ)$/,'')),{permanent:true,direction:'center',className:'hl'}).addTo(borders)}\n drawMap(true)}).catch(()=>setTimeout(loadAreas,60000))}\nfunction loadPlaces(){fetch('api/places').then(r=>r.json()).then(a=>{PLACES=a;drawAll(true)}).catch(()=>{})}\nloadAreas();loadPlaces();setInterval(loadPlaces,30*60000);\nchips();setSheet('peek',false);drawPlaces();setTimeout(pushSync,4000);\nconnect();status();setInterval(status,15000);setTimeout(pushCard,1500);document.addEventListener('visibilitychange',()=>{if(!document.hidden)pushCard()});setTimeout(()=>{if(!lastOk){hideSplash();banner('Сервер прокидається (до хвилини)…',true)}},6000);setInterval(()=>{drawAll();if(view==='det'&&sel)openDetail(sel,true)},30000);\nif('serviceWorker' in navigator)navigator.serviceWorker.register('/sw.js').catch(()=>{});\n</script><script>['#views','#sheet'].forEach(q=>{const el=document.querySelector(q);if(el)el.addEventListener('scroll',()=>{if(el.scrollLeft)el.scrollLeft=0},{passive:true})})</script>\n</body></html>\n";
