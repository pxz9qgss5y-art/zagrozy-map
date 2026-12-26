#!/usr/bin/env python3
"""Рівний рельєф Нікопольщини для 3D: плитки public/relief/{z}/{x}/{y}.webp (кодування terrarium, z10–11).

Навіщо: рельєф Terrain Tiles (AWS) тут — радарна зйомка SRTM 2000 року, у ній рівний степ увесь у горбках по кілька метрів,
і супутниковий знімок на такому рельєфі лежить криво. Беремо новіший Copernicus DEM GLO-30, знімаємо з нього будинки,
лісосмуги й цехи (вузькі підвищення), балки й кар'єри лишаємо, рівнину злегка згладжуємо.

Запуск (раз; сервер цього файла не потребує):
    python3 -m pip install rasterio scipy pillow
    python3 tools/relief.py ТЕКА_З_TIF
У теці — файли Copernicus_DSM_COG_10_N47_00_E033_00_DEM.tif, …E034…, …E035… з відкритого сховища copernicus-dem-30m
(https://registry.opendata.aws/copernicus-dem/). Після зміни плиток підніміть RLF.v у public/index.html.

Умови даних: produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018
provided under COPERNICUS by the European Union and ESA; all rights reserved.
"""
import concurrent.futures as cf, io, math, os, sys
import numpy as np, rasterio
from PIL import Image
from scipy import ndimage as nd

X0, X1, Y0, Y1 = 1212, 1224, 712, 720        # плитки z11: 33,05–35,16° сх. д., 47,04–48,00° пн. ш.
SRC, P, MPP = 12, 64, 25.8                    # рахуємо на z12 (≈26 м на піксель) з полями, щоб на краях не було швів
STEP = 4                                      # крок висоти 1/4 м: на око не видно, а файли малі
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'public', 'relief')
blur = lambda a, s: nd.gaussian_filter(a, s, truncate=3)


def dsm(folder):
    n, k = 256 * 2 ** SRC, 2 ** (SRC - 11)
    px = np.arange(X0 * k * 256 - P, X1 * k * 256 + P) + .5; py = np.arange(Y0 * k * 256 - P, Y1 * k * 256 + P) + .5
    lon = px / n * 360 - 180; lat = np.degrees(np.arctan(np.sinh(np.pi * (1 - 2 * py / n))))
    parts = []
    for e in (33, 34, 35):
        with rasterio.open(os.path.join(folder, f'Copernicus_DSM_COG_10_N47_00_E{e:03d}_00_DEM.tif')) as d: parts.append(d.read(1)); b = d.bounds
    a = np.hstack(parts).astype('f4'); r = (b.top - lat) * 3600 - .5; c = (lon - (b.left - 2)) * 3600 - .5
    return nd.map_coordinates(a, np.meshgrid(r, c, indexing='ij'), order=1, mode='nearest').astype('f4')


def ground(h, wins=((3, .8), (5, 1.2), (9, 1.8), (17, 3.5))):
    """Поверхня → земля: що стирчить над сусідньою землею вужче за вікно — будинок, лісосмуга чи цех."""
    cut = np.zeros(h.shape, bool); g = nd.median_filter(h, 3)
    for w, d in wins:
        o = blur(nd.grey_opening(g, size=(w, w)), 1); gy, gx = np.gradient(blur(o, 1.5))
        bad = (g - o) > d + np.hypot(gx, gy) * w * .6      # на схилах поріг вищий — балки й борти кар'єрів не зрізаємо
        cut |= bad; g = np.where(bad, o, g)
    keep = (~nd.binary_dilation(cut)).astype('f4'); val = h * keep; acc = np.zeros_like(h); wt = np.zeros_like(h)
    for s in (1.2, 2.5, 5, 10):                            # зрізане заповнюємо сусідньою землею: що ширша діра, то ширше згладжування
        a, b = blur(val, s), blur(keep, s); c = np.clip(b * 1.5, 0, 1) * (1 - wt); acc += np.where(b > 1e-3, a / np.maximum(b, 1e-3), 0) * c; wt += c
    g = acc / np.maximum(wt, 1e-6); gy, gx = np.gradient(blur(g, 2)); w = np.clip((blur(np.hypot(gx, gy) / MPP, 1) - .02) / .05, 0, 1)
    return blur(g, 2.2) * (1 - w) + blur(g, .7) * w        # рівнину згладжуємо, схили майже ні


def save(job):
    z, x, y, a = job; v = np.round((a + 32768) * STEP) / STEP; r = np.floor(v / 256); g = np.floor(v - r * 256); b = np.round((v - r * 256 - g) * 256)
    f = io.BytesIO(); Image.fromarray(np.stack([r, g, b], -1).astype('u1')).save(f, 'WEBP', lossless=True, quality=60, method=4, exact=True)
    d = os.path.join(OUT, str(z), str(x)); os.makedirs(d, exist_ok=True)
    with open(os.path.join(d, f'{y}.webp'), 'wb') as w: w.write(f.getvalue())
    return z, len(f.getvalue())


def main(folder):
    a = ground(dsm(folder))[P:-P, P:-P]; jobs = []
    for z in (11, 10):
        a = (a[::2, ::2] + a[1::2, ::2] + a[::2, 1::2] + a[1::2, 1::2]) / 4; s = 2 ** (11 - z)
        jobs += [(z, x, y, a[(y - Y0 // s) * 256:, (x - X0 // s) * 256:][:256, :256].copy()) for x in range(X0 // s, X1 // s) for y in range(Y0 // s, Y1 // s)]
    with cf.ThreadPoolExecutor() as e: r = list(e.map(save, jobs))
    for z in (11, 10): n = [b for q, b in r if q == z]; print(f'z{z}: {len(n)} плиток, {sum(n) / 1024:.0f} КБ, у середньому {sum(n) / len(n) / 1024:.1f} КБ')


if __name__ == '__main__':
    if len(sys.argv) != 2: sys.exit(__doc__)
    main(sys.argv[1])
