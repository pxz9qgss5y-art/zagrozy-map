'use strict';
// ===================== Мережа ризику =====================
// Для кожної громади: чи ймовірніша поява FPV або шахеда за наступну годину, ніж зазвичай о цій порі.
// Показуємо лише «вище, ніж зазвичай». Нижчого чи звичайного рівня не показуємо ніколи: це не довідка про безпеку.
const M = require('./mlp'), P = require('./podii');
const W = 60 * P.MIN, NF = P.NB + P.HR.length;
function features(L, h, t) { const { x, u } = P.base(L, null, h, t, W), X = new Float64Array(NF); X.set(x); X[P.NB + h] = 1; return { x: X, u }; }
const outcome = (L, h, t) => L.n(null, h, t + 1, t + W + 1) > 0 ? 1 : 0;
const simpleX = (L, h, t, u) => [M.logit(u), Math.log1p(L.n(null, h, t - P.H, t + 1)), Math.log1p(L.n(null, h, t - 3 * P.H, t + 1))];
function predict(m, L, h, t) { const { x, u } = features(L, h, t); return { p: M.cal(m.cal, M.forward(m.net, x)[0]), u }; }
// «вище, ніж зазвичай»: щонайменше в R разів частіше, ніж о цій порі, і не менше ніж PMIN
const R = 1.5, PMIN = 0.35, high = (p, u) => p >= PMIN && p >= R * u;
module.exports = { W, NF, features, outcome, simpleX, predict, R, PMIN, high };
