'use strict';
// ===================== Мережа хвиль =====================
// Після появи чи завершення цілі: чи зазвичай у цій громаді за наступні 30 хв з'являється ще одна такого ж типу.
// На історії 2026 року мережа вгадувала не краще за простий підрахунок (скільки цілей було за останню годину + як зазвичай о цій порі),
// тож підказку дає простий підрахунок ("khvyli": "prosto" у vymykachi.json); true — мережа, false — вимкнено.
// Показуємо лише «можуть летіти ще». Якщо ймовірність мала, карта мовчить: тиша не означає, що загроза минула.
const M = require('./mlp'), P = require('./podii');
const W = 30 * P.MIN, NF = P.NB + P.HR.length + 1;
function features(L, g, h, t) { const { x, u } = P.base(L, g, h, t, W), X = new Float64Array(NF); X.set(x); X[P.NB + h] = 1; X[NF - 1] = g === 0 ? 1 : 0; return { x: X, u }; }
const n60 = (L, g, h, t) => L.n(g, h, t - P.H, t + 1);
const outcome = (L, g, h, t) => L.n(g, h, t + 1, t + W + 1) > 0 ? 1 : 0;
// прості розрахунки, з якими порівнюємо: таблиця «скільки було за останню годину» і вона ж разом зі звичайною частотою громади й години
const tabKey = (g, n) => g + ':' + Math.min(6, n);
const simpleX = (u, n, g) => [M.logit(u), Math.log1p(n), g === 0 ? 1 : 0];
const predict = (m, L, g, h, t, simple) => simple ? M.cal(m.simple.cal, M.forward(m.simple.net, simpleX(P.usual(L, g, h, t, W), n60(L, g, h, t), g))[0]) : M.cal(m.cal, M.forward(m.net, features(L, g, h, t).x)[0]);
module.exports = { W, NF, features, n60, outcome, tabKey, simpleX, predict };
