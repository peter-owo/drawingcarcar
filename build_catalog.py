"""Extract one reference thumbnail per distinct part from the scanned manual.

Run from the repository directory with Pillow installed. The source PDF lives one
directory above this repository; generated assets are committed for the website.
"""
from pathlib import Path
from PIL import Image, ImageOps
import io
import json
import re

ROOT = Path(__file__).resolve().parent
SOURCE = ROOT.parent
PDF_PATH = ROOT / 'manual.pdf' if (ROOT / 'manual.pdf').exists() else SOURCE / 'assembly_manual.pdf'
PDF = PDF_PATH.read_bytes()
JPEGS = []
for match in re.finditer(rb'/Filter\s*/DCTDecode', PDF):
    start = PDF.find(b'\xff\xd8', match.end())
    end = PDF.find(b'\xff\xd9', start) + 2
    JPEGS.append(Image.open(io.BytesIO(PDF[start:end])).convert('RGB'))
assert len(JPEGS) == 31

# id, name, group, PDF page, crop (left, top, right, bottom), optional sw2026 path
PARTS = [
 ('body', '車身控制底座', '車身與外觀', 1, (190, 5, 540, 257), None),
 ('tile-long', '車身長平板', '車身與外觀', 2, (35, 30, 137, 99), None),
 ('tile-slope', '車身斜面小板', '車身與外觀', 2, (140, 49, 195, 98), None),
 ('stud-square', '方形接點座', '車身與外觀', 2, (203, 52, 260, 105), None),
 ('wing-front-left', '前翼片（左）', '車身與外觀', 3, (19, 36, 162, 115), None),
 ('wing-front-right', '前翼片（右）', '車身與外觀', 4, (17, 53, 167, 135), None),
 ('nose-fin', '車頭導流片', '車身與外觀', 7, (628, 45, 766, 138), None),
 ('hood-panel', '曲面引擎蓋板', '車身與外觀', 18, (767, 27, 1045, 168), None),
 ('side-panel', '側邊飾板', '車身與外觀', 11, (46, 27, 180, 137), None),
 ('fender', '車輪拱板', '車身與外觀', 9, (37, 76, 204, 213), None),
 ('rear-spoiler-left', '尾翼片（左）', '車身與外觀', 27, (344, 28, 486, 111), None),
 ('rear-spoiler-right', '尾翼片（右）', '車身與外觀', 27, (490, 27, 627, 108), None),
 ('fender-trim', '輪拱弧形飾片', '車身與外觀', 28, (174, 105, 311, 195), None),
 ('steering-wheel', '方向盤', '車身與外觀', 6, (8, 539, 110, 615), None),
 ('wheelrim', '輪框', '車身與外觀', 31, (575, 636, 702, 807), 'wheels/輪框 (1).SLDPRT'),
 ('tire', '輪胎', '車身與外觀', 31, (1014, 398, 1133, 572), 'wheels/tire.SLDPRT'),
 ('headlight-lens', '透明圓形燈座 A', '燈與細節', 3, (68, 537, 143, 601), None),
 ('headlight-base', '透明圓形燈座 B', '燈與細節', 3, (144, 536, 220, 601), None),
 ('headlight-ring', '頭燈圓環', '燈與細節', 3, (226, 538, 288, 599), None),
 ('tail-light', '透明尾燈', '燈與細節', 25, (270, 527, 315, 580), None),
 ('hose', '14L 軟管', '燈與細節', 30, (22, 0, 255, 182), None),
 ('sticker', '車身貼紙', '燈與細節', 18, (1015, 125, 1144, 205), None),
 ('axle-2', '十字軸 2L', '軸與銷', 7, (755, 75, 804, 120), None),
 ('axle-3', '十字軸 3L', '軸與銷', 7, (245, 78, 302, 132), 'X_rods/X_rod_3L.SLDPRT'),
 ('axle-4', '十字軸 4L', '軸與銷', 3, (946, 41, 1021, 115), 'X_rods/X_rod_4L.SLDPRT'),
 ('axle-5', '十字軸 5L', '軸與銷', 7, (122, 65, 218, 132), 'X_rods/X_rod_5L.SLDPRT'),
 ('axle-7', '十字軸 7L', '軸與銷', 18, (38, 27, 194, 128), 'X_rods/X_rod_7L.SLDPRT'),
 ('axle-9', '十字軸 9L', '軸與銷', 6, (45, 70, 230, 149), 'X_rods/X_rod_9L.SLDPRT'),
 ('axle-11', '十字軸 11L', '軸與銷', 22, (33, 27, 272, 155), 'X_rods/X_rod_11L.SLDPRT'),
 ('axle-12', '十字軸 12L', '軸與銷', 1, (787, 901, 1295, 945), 'X_rods/X_rod_12L.SLDPRT'),
 ('pin-1', '連接銷 1L', '軸與銷', 1, (515, 192, 596, 255), 'pins/pin_1L.SLDPRT'),
 ('pin-2', '連接銷 2L', '軸與銷', 2, (1002, 66, 1057, 122), 'pins/pin_2L.SLDPRT'),
 ('pin-2-axle', '連接銷 2L／十字端', '軸與銷', 2, (1085, 55, 1161, 125), 'pins/pin_2L1x.SLDPRT'),
 ('pin-3', '連接銷 3L', '軸與銷', 2, (924, 70, 1001, 128), 'pins/pin_3L.SLDPRT'),
 ('pin-3-axle', '連接銷 3L／十字端', '軸與銷', 7, (365, 66, 449, 130), 'pins/pin_3L_1X.SLDPRT'),
 ('bush', '套筒 1L', '軸與銷', 1, (603, 214, 660, 264), 'Bushs/Bush_1L.SLDPRT'),
 ('half-bush', '半套筒', '軸與銷', 1, (649, 214, 703, 265), None),
 ('beam-2', '直樑 2L', '樑與連接件', 7, (302, 76, 366, 132), 'Liftarms/Liftarm 2L.SLDPRT'),
 ('beam-3', '直樑 3L', '樑與連接件', 2, (836, 51, 918, 121), 'Liftarms/Liftarm 3L_1TX.SLDPRT'),
 ('beam-5', '直樑 5L', '樑與連接件', 24, (107, 18, 203, 96), None),
 ('beam-9', '直樑 9L', '樑與連接件', 20, (864, 905, 1242, 954), 'Liftarms/Liftarm 9L.SLDPRT'),
 ('beam-11', '直樑 11L', '樑與連接件', 27, (901, 27, 1153, 144), 'Liftarms/Liftarm 11L.SLDPRT'),
 ('beam-l', 'L 型樑', '樑與連接件', 11, (739, 509, 860, 640), 'Liftarms/Liftarm 3x5 L-Spape.SLDPRT'),
 ('beam-angle', '雙孔短樑（灰色）', '樑與連接件', 7, (744, 522, 825, 591), None),
 ('connector-t', 'T 型連接件', '樑與連接件', 2, (753, 46, 839, 120), 'connectors/T_hat.SLDPRT'),
 ('connector-l', 'L 型連接件', '樑與連接件', 2, (760, 519, 849, 600), 'connectors/L_X_hat.SLDPRT'),
 ('connector-cross', '十字孔連接件', '樑與連接件', 6, (265, 96, 369, 158), 'connectors/2way_X_hat.SLDPRT'),
 ('connector-perp', '垂直三孔連接件', '樑與連接件', 24, (601, 29, 707, 100), 'connectors/technic pin connector perpendicular 3L with Center Axle Hole.SLDPRT'),
 ('connector-axle', '十字軸轉接件', '樑與連接件', 23, (862, 37, 938, 105), 'connectors/T_hat_X.SLDPRT'),
 ('connector-round', '圓孔轉接件', '樑與連接件', 23, (938, 37, 1010, 104), 'connectors/T_hat_circle.SLDPRT'),
 ('plate-2', '雙孔薄板', '樑與連接件', 25, (42, 515, 140, 592), None),
]

assets = ROOT / 'assets' / 'parts'
assets.mkdir(parents=True, exist_ok=True)
valid_images = {f'{key}.webp' for key, *_ in PARTS}
for old_image in assets.glob('*.webp'):
    if old_image.name not in valid_images:
        old_image.unlink()
catalog = []
for index, (key, name, group, page, box, cad) in enumerate(PARTS, 1):
    crop = JPEGS[page - 1].crop(box)
    # Crop out the photographed paper while retaining the manual's original part art.
    crop.thumbnail((260, 165), Image.Resampling.LANCZOS)
    scale = min(260 / crop.width, 165 / crop.height)
    crop = crop.resize((round(crop.width * scale), round(crop.height * scale)), Image.Resampling.LANCZOS)
    canvas = Image.new('RGB', (300, 200), '#d9edf4')
    canvas.paste(crop, ((300 - crop.width)//2, (200 - crop.height)//2))
    canvas.save(assets / f'{key}.webp', 'WEBP', quality=86)
    if cad and (SOURCE / 'sw2026').exists():
        assert (SOURCE / 'sw2026' / cad).exists(), cad
    catalog.append(dict(id=key, number=f'{index:03}', name=name, group=group,
                        image=f'assets/parts/{key}.webp', page=page,
                        cad=f'sw2026/{cad}' if cad else None,
                        initiallyDone=bool(cad)))
(ROOT / 'parts.json').write_text(json.dumps(catalog, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
print(f'{len(catalog)} parts; {sum(p["initiallyDone"] for p in catalog)} with existing CAD')
