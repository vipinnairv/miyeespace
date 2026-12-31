"""Made-up office floor plan DXF for the public demo (one floor per call). Units: mm.

Regenerate the demo plans (needs Python ezdxf, Node and Playwright):
  cd scripts/demo
  for each entry in floors-cfg.json: python3 make_floor.py <key>.dxf '<entry as JSON>'
  npx esbuild render-entry.ts --bundle --format=iife --outfile=render.js
  node render-plans.cjs   # writes out/<key>.png and out/floors.json
Then shrink the PNGs into public/demo/plans/ and copy out/floors.json to src/lib/demo/floors.json.
"""
import math, sys, ezdxf
from ezdxf.enums import TextEntityAlignment as TA

doc = ezdxf.new("R2018", setup=True)
doc.units = 4
doc.header["$LWDISPLAY"] = 1
msp = doc.modelspace()
L = {  # name: (aci, lineweight 1/100 mm, off)
    "A-WALL": (7, 50, False), "A-WALL-PRTN": (7, 35, False), "A-COLS": (7, 50, False), "A-GLAZ": (4, 18, False),
    "A-DOOR": (30, 25, False), "A-FURN": (8, 18, False), "A-FURN-CHAIR": (9, 13, False), "A-EQPM": (8, 18, False),
    "A-PLMB": (5, 18, False), "A-STRS": (7, 25, False), "A-FLOR-PATT": (9, 9, False), "A-PLNT": (3, 13, False),
    "A-TEXT": (7, 25, False), "A-SEAT-ID": (1, 13, False), "A-AREA": (6, 9, True), "A-DIMS": (2, 13, True), "S-GRID": (1, 9, False),
}
for n, (c, lw, off) in L.items():
    lay = doc.layers.add(n, color=c, lineweight=lw)
    if off: lay.off()

W, H, T, P = 32000, 20000, 230, 115   # building size, outer wall, partition
def rect(x, y, w, h, layer, close=True):
    return msp.add_lwpolyline([(x, y), (x + w, y), (x + w, y + h), (x, y + h)], close=close, dxfattribs={"layer": layer})
def solid_rect(x, y, w, h, layer):
    rect(x, y, w, h, layer)
    hh = msp.add_hatch(dxfattribs={"layer": layer}); hh.set_solid_fill(color=256)
    hh.paths.add_polyline_path([(x, y), (x + w, y), (x + w, y + h), (x, y + h)], is_closed=True)
def wall(x1, y1, x2, y2, t, gaps=(), layer="A-WALL"):
    """Axis-aligned wall centred on the line, with openings given as (offset from start, width)."""
    horiz = y1 == y2
    length = abs(x2 - x1) if horiz else abs(y2 - y1)
    s0 = min(x1, x2) if horiz else min(y1, y2)
    cuts, pos = sorted(gaps), 0
    for off, w in cuts + [(length, 0)]:
        if off > pos:
            a, b = s0 + pos, s0 + off
            if horiz: solid_rect(a, y1 - t / 2, b - a, t, layer)
            else: solid_rect(x1 - t / 2, a, t, b - a, layer)
        pos = off + w
def window(x1, y1, x2, y2):
    horiz = y1 == y2
    for d in (-T / 2, 0, T / 2):
        if horiz: msp.add_line((x1, y1 + d), (x2, y2 + d), dxfattribs={"layer": "A-GLAZ"})
        else: msp.add_line((x1 + d, y1), (x2 + d, y2), dxfattribs={"layer": "A-GLAZ"})
def door(hx, hy, w, ang, swing=1):
    """Door leaf hinged at (hx, hy), closed along angle ang (deg), opening 90° to the left (swing=1) or right."""
    a = math.radians(ang); o = a + swing * math.pi / 2
    msp.add_line((hx, hy), (hx + w * math.cos(o), hy + w * math.sin(o)), dxfattribs={"layer": "A-DOOR"})
    s, e = (ang, ang + 90) if swing == 1 else (ang - 90, ang)
    msp.add_arc((hx, hy), w, s, e, dxfattribs={"layer": "A-DOOR"})

# ---- blocks
def chair_block(name="CHAIR"):
    b = doc.blocks.new(name)
    b.add_lwpolyline([(-230, -200, 0.25), (230, -200, 0.25), (230, 220, 0.25), (-230, 220, 0.25)], format="xyb", close=True, dxfattribs={"layer": "A-FURN-CHAIR"})
    b.add_lwpolyline([(-250, 190), (-260, 290, 0.3), (260, 290), (250, 190)], format="xyb", dxfattribs={"layer": "A-FURN-CHAIR"})
    b.add_lwpolyline([(-250, 300), (250, 300)], dxfattribs={"layer": "A-FURN-CHAIR"})
chair_block()
d = doc.blocks.new("DESK_1400")   # desk top with monitor, keyboard and chair; chair side is -y
d.add_lwpolyline([(-700, -350), (700, -350), (700, 350), (-700, 350)], close=True, dxfattribs={"layer": "A-FURN"})
d.add_lwpolyline([(-260, 200), (260, 200), (260, 260), (-260, 260)], close=True, dxfattribs={"layer": "A-EQPM"})
d.add_line((0, 200), (0, 140), dxfattribs={"layer": "A-EQPM"})
d.add_lwpolyline([(-420, -230), (-120, -230), (-120, -130), (-420, -130)], close=True, dxfattribs={"layer": "A-EQPM"})
d.add_blockref("CHAIR", (0, -620), dxfattribs={"rotation": 180, "layer": "0"})
d.add_attdef("SEATNO", (0, 0), dxfattribs={"height": 170, "layer": "A-SEAT-ID"}).set_placement((300, -60), align=TA.MIDDLE_CENTER)

def desk(x, y, label, rot=0):
    r = msp.add_blockref("DESK_1400", (x, y), dxfattribs={"layer": "A-FURN", "rotation": rot})
    r.add_auto_attribs({"SEATNO": label})

def text(x, y, s, h=300, layer="A-TEXT"):
    msp.add_text(s, dxfattribs={"layer": layer, "height": h, "style": "OpenSans"}).set_placement((x, y), align=TA.MIDDLE_CENTER)
def room_label(x, y, name, w, h):
    text(x, y, name.upper(), 260); text(x, y - 380, f"{w * h / 1e6:.1f} m²", 170)
def area(x, y, w, h):
    rect(x + P / 2, y + P / 2, w - P, h - P, "A-AREA")
def chair(x, y, rot):
    msp.add_blockref("CHAIR", (x, y), dxfattribs={"layer": "A-FURN", "rotation": rot})
def plant(x, y, r=300):
    msp.add_circle((x, y), r, dxfattribs={"layer": "A-PLNT"}); msp.add_circle((x, y), r * 0.55, dxfattribs={"layer": "A-PLNT"})
    for k in range(8):
        a = k * math.pi / 4; msp.add_line((x + r * 0.2 * math.cos(a), y + r * 0.2 * math.sin(a)), (x + r * math.cos(a), y + r * math.sin(a)), dxfattribs={"layer": "A-PLNT"})
def table_round(x, y, r, n):
    msp.add_circle((x, y), r, dxfattribs={"layer": "A-FURN"})
    for k in range(n):
        a = k * 2 * math.pi / n; chair(x + (r + 380) * math.cos(a), y + (r + 380) * math.sin(a), math.degrees(a) - 90)
def table_oval(x, y, w, h, nside, layer="A-FURN"):
    r = h / 2
    msp.add_lwpolyline([(x - w / 2 + r, y - r, 0), (x + w / 2 - r, y - r, 1), (x + w / 2 - r, y + r, 0), (x - w / 2 + r, y + r, 1)], format="xyb", close=True, dxfattribs={"layer": layer})
    step = (w - 2 * r) / max(nside - 1, 1) if nside > 1 else 0
    for k in range(nside):
        cx = x - w / 2 + r + k * step if nside > 1 else x
        chair(cx, y + r + 400, 0); chair(cx, y - r - 400, 180)
    chair(x - w / 2 - 400, y, 90); chair(x + w / 2 + 400, y, 270)

# ======================= parametric floor =======================
import json
cfg = json.loads(sys.argv[2])
LV = cfg["level"]          # 0, 1, 2 -> seat numbers 01.., 101.., 201..
num = lambda i: f"{LV * 100 + i:02d}" if LV else f"{i:02d}"

# ---- shell: outer walls, windows, columns, grid
top_w = [(x, 2200) for x in range(3000, 17000, 3500)]
left_w = [(y, 1800) for y in range(6000, 18000, 3000)]
front_w = [(x, 1600) for x in (10000, 13500)] if cfg.get("reception") else [(x, 1600) for x in (3000, 7000, 11000, 14500)]
wall(0, 0, W, 0, T, gaps=([(1800, 1800)] if cfg.get("reception") else []) + front_w)
wall(0, H, W, H, T, gaps=top_w); wall(0, 0, 0, H, T, gaps=left_w); wall(W, 0, W, H, T)
for x, w in top_w: window(x, H, x + w, H)
for y, w in left_w: window(0, y, 0, y + w)
for x, w in front_w: window(x, 0, x + w, 0)
for x in range(0, W + 1, 8000):
    for y in (0, 10000, H):
        cx, cy = min(max(x, 300), W - 300), min(max(y, 300), H - 300)
        solid_rect(cx - 225, cy - 225, 450, 450, "A-COLS")
for i, x in enumerate(range(0, W + 1, 8000)):
    msp.add_line((x, -1500), (x, H + 1500), dxfattribs={"layer": "S-GRID", "linetype": "DASHDOT"})
    msp.add_circle((x, H + 1900), 400, dxfattribs={"layer": "S-GRID"}); text(x, H + 1900, "ABCDE"[i], 350, "S-GRID")

CX, RX = 18000, 24000
wall(CX, 0, CX, H, P, gaps=[(4500, 1000), (9200, 1000)] if cfg["middle"] == "small4" else [(400, 1000)], layer="A-WALL-PRTN")
wall(RX, 0, RX, H, P, gaps=[(2200, 1000), (6800, 1000)], layer="A-WALL-PRTN")

# ---- left zone: reception (ground floor) and benches of 6 desks
n = 0
if cfg.get("reception"):
    wall(0, 4200, 8000, 4200, P, gaps=[(5200, 1600)], layer="A-WALL-PRTN"); wall(8000, 0, 8000, 4200, P, gaps=[(1400, 1000)], layer="A-WALL-PRTN")
    hh = msp.add_hatch(dxfattribs={"layer": "A-FLOR-PATT"}); hh.set_pattern_fill("ANSI37", scale=40, color=256)
    hh.paths.add_polyline_path([(P, P), (8000 - P, P), (8000 - P, 4200 - P), (P, 4200 - P)], is_closed=True)
    msp.add_arc((4200, 2600), 1600, 200, 340, dxfattribs={"layer": "A-FURN"}); msp.add_arc((4200, 2600), 1000, 200, 340, dxfattribs={"layer": "A-FURN"})
    for a in (200, 340):
        r = math.radians(a); msp.add_line((4200 + 1000 * math.cos(r), 2600 + 1000 * math.sin(r)), (4200 + 1600 * math.cos(r), 2600 + 1600 * math.sin(r)), dxfattribs={"layer": "A-FURN"})
    chair(4200, 2300, 0)
    msp.add_lwpolyline([(600, 2600), (2600, 2600), (2600, 3500), (600, 3500)], close=True, dxfattribs={"layer": "A-FURN"})
    for k in range(3): rect(650 + k * 650, 2650, 600, 600, "A-FURN-CHAIR")
    plant(700, 700); plant(7300, 3500)
    room_label(5400, 3700, cfg.get("reception_name", "Reception"), 8000, 4200)
cols = [1600, 7400, 13200]
nb = cfg["benches"]
slots = [16400, 13200, 6800] if cfg.get("reception") else [16400, 13200, 6600, 3400]
used = slots[: -(-nb // 3)]
spots = [(x, y) for y in used for x in cols][:nb]
for x0, y0 in spots:
    msp.add_line((x0 - 700, y0 + 350), (x0 + 3 * 1400 - 700, y0 + 350), dxfattribs={"layer": "A-FURN"})
    for yy, rot in [(y0, 0), (y0 + 700, 180)]:
        for c in range(3):
            n += 1
            desk(x0 + c * 1400, yy, f"WS_{num(n)}", rot)
def lounge(y):
    table_round(2500, y + 300, 600, 5); table_round(5600, y + 300, 600, 5)
    msp.add_lwpolyline([(10800, y - 300), (15400, y - 300), (15400, y + 600), (10800, y + 600)], close=True, dxfattribs={"layer": "A-FURN"})
    for k in range(5): rect(10900 + k * 900, y - 250, 840, 800, "A-FURN-CHAIR")
    plant(9400, y + 300, 350); text(4000, y + 1700, "BREAKOUT", 240)
def collab(y):
    for x0 in (1600, 10200):
        msp.add_lwpolyline([(x0, y), (x0 + 5600, y), (x0 + 5600, y + 1300), (x0, y + 1300)], close=True, dxfattribs={"layer": "A-FURN"})
        for k in range(4): chair(x0 + 700 + k * 1400, y + 1700, 0); chair(x0 + 700 + k * 1400, y - 400, 180)
        msp.add_line((x0, y + 2500), (x0 + 5600, y + 2500), dxfattribs={"layer": "A-EQPM"})
    text(9000, y - 1300, "COLLABORATION", 240)
def pods(y, x_from=1200):
    for k in range(int((17000 - x_from) // 2600)):
        x0 = x_from + k * 2600
        rect(x0, y - 400, 1800, 1800, "A-FURN"); chair(x0 + 900, y + 300, 0)
        msp.add_lwpolyline([(x0 + 300, y + 900), (x0 + 1500, y + 900), (x0 + 1500, y + 1250), (x0 + 300, y + 1250)], close=True, dxfattribs={"layer": "A-FURN"})
    text(x_from + 2600, y - 1000, "FOCUS PODS", 220)
feats = [lounge, collab, pods]
free = [10000] + [y for y in slots if y not in used]
for i, y in enumerate(sorted(free, reverse=True)):
    feats[i % 3](y)
if nb % 3:   # finish a part-filled desk row with focus pods
    pods(used[-1], cols[nb % 3] - 200)
room_label(9000, H - 900, cfg.get("open_name", "Open Workstations"), CX, H - (4200 if cfg.get("reception") else 0))
plant(17400, 18900); plant(17400, 1200)

# ---- middle column
mid = cfg["middle"]
if mid == "small4":
    corr_y = 10400
    wall(CX, corr_y, RX, corr_y, P, gaps=[(1000, 900), (4000, 900)], layer="A-WALL-PRTN")
    wall(CX + 3000, corr_y, CX + 3000, H, P, layer="A-WALL-PRTN")
    wall(CX, corr_y + 4800, RX, corr_y + 4800, P, gaps=[(1000, 900), (4000, 900)], layer="A-WALL-PRTN")
    k = 0
    for y0 in (corr_y, corr_y + 4800):
        for col in range(2):
            x0 = CX + col * 3000; area(x0, y0, 3000, 4800); k += 1
            msp.add_lwpolyline([(x0 + 600, y0 + 2600), (x0 + 2400, y0 + 2600), (x0 + 2400, y0 + 3400), (x0 + 600, y0 + 3400)], close=True, dxfattribs={"layer": "A-FURN"})
            msp.add_lwpolyline([(x0 + 1240, y0 + 3200), (x0 + 1760, y0 + 3200), (x0 + 1760, y0 + 3260), (x0 + 1240, y0 + 3260)], close=True, dxfattribs={"layer": "A-EQPM"})
            chair(x0 + 1500, y0 + 3900, 0); chair(x0 + 1100, y0 + 2050, 180); chair(x0 + 1900, y0 + 2050, 180)
            msp.add_lwpolyline([(x0 + 300, y0 + 4300), (x0 + 2700, y0 + 4300), (x0 + 2700, y0 + 4650), (x0 + 300, y0 + 4650)], close=True, dxfattribs={"layer": "A-FURN"})
            plant(x0 + 2500, y0 + 800, 250); door(x0 + 1000, y0, 900, 0, 1)
            text(x0 + 1500, y0 + 1450, f"CAB_{num(k)}", 220, "A-SEAT-ID"); room_label(x0 + 1500, y0 + 900, "Cabin", 3000, 4800)
    plant(CX + 3000, 5000, 400); text(CX + 3000, 7600, "LOBBY", 240)
elif mid == "team4":   # four 6-seat team cabins, doors from the open office
    for k in range(4):
        y0 = k * 5000; area(CX, y0, RX - CX, 5000)
        if k: wall(CX, y0, RX, y0, P, layer="A-WALL-PRTN")
        table_oval(CX + 3000, y0 + 2500, 2800, 1100, 3)
        door(CX, y0 + 600 + (400 if k == 0 else 0), 900, 90, -1)
        text(CX + 3000, y0 + 4300, f"CAB_{num(k + 1)}", 220, "A-SEAT-ID"); room_label(CX + 3000, y0 + 600, "Team cabin", 6000, 5000)
else:                  # suite2: two 22-seat suites with their own desks
    for k in range(2):
        y0 = k * 10000; area(CX, y0, RX - CX, 10000)
        if k: wall(CX, y0, RX, y0, P, layer="A-WALL-PRTN")
        for r in range(3):
            yy = y0 + 2200 + r * 2600
            for c in range(2):
                msp.add_blockref("DESK_1400", (CX + 1500 + c * 3000, yy), dxfattribs={"layer": "A-FURN"})
        door(CX, y0 + 900, 900, 90, -1)
        text(CX + 3000, y0 + 9300, f"SU_{num(k + 1)}", 240, "A-SEAT-ID"); room_label(CX + 3000, y0 + 1000, "Team suite", 6000, 10000)

# ---- right block: rooms above the fixed core (pantry, WCs, stairs, lift)
right = cfg["right"]
if right == "board":
    wall(RX, 13000, W, 13000, P, gaps=[(800, 1000)], layer="A-WALL-PRTN"); area(RX, 13000, W - RX, H - 13000)
    table_oval(RX + 4000, 16600, 5200, 1500, 5); msp.add_line((W - 400, 15200), (W - 400, 18000), dxfattribs={"layer": "A-EQPM"})
    door(RX + 800, 13000, 1000, 0, 1)
    room_label(RX + 4000, 14600, "Boardroom", W - RX, H - 13000); text(RX + 4000, 13800, f"BR_{num(1)}", 200, "A-SEAT-ID")
    wall(RX, 8200, W, 8200, P, gaps=[(800, 1000)], layer="A-WALL-PRTN"); area(RX, 8200, 5600, 4800)
    wall(RX + 5600, 8200, RX + 5600, 13000, P, layer="A-WALL-PRTN")
    table_oval(RX + 2800, 10700, 2800, 1200, 2); door(RX + 800, 8200, 1000, 0, 1)
    room_label(RX + 3300, 12500, "Meeting room", 5600, 4800); text(RX + 2800, 9000, f"MR_{num(1)}", 200, "A-SEAT-ID")
    area(RX + 5600, 8200, W - RX - 5600, 4800)
    chair(RX + 6800, 10600, 0); msp.add_lwpolyline([(RX + 6300, 11100), (RX + 7300, 11100), (RX + 7300, 11500), (RX + 6300, 11500)], close=True, dxfattribs={"layer": "A-FURN"})
    door(RX + 5900, 8200, 800, 0, 1); text(RX + 6800, 12300, "BOOTH", 160); text(RX + 6800, 9200, f"PB_{num(1)}", 170, "A-SEAT-ID")
elif right == "training":
    wall(RX, 8200, W, 8200, P, gaps=[(800, 1200), (5600, 1200)], layer="A-WALL-PRTN"); area(RX, 8200, W - RX, H - 8200)
    msp.add_lwpolyline([(RX + 2500, H - 900), (RX + 5500, H - 900), (RX + 5500, H - 500), (RX + 2500, H - 500)], close=True, dxfattribs={"layer": "A-EQPM"})
    for r in range(6):
        for c in range(6):
            chair(RX + 1300 + c * 1100, 9800 + r * 1400, 0)
    door(RX + 800, 8200, 1200, 0, 1)
    room_label(RX + 4000, 18200, cfg.get("hall_name", "Training room"), W - RX, H - 8200); text(RX + 4000, 17500, f"TR_{num(1)}", 220, "A-SEAT-ID")
else:   # meet3: three meeting rooms and two phone booths
    for k, (y0, h) in enumerate([(8200, 3900), (12100, 3900)]):
        wall(RX, y0, W, y0, P, gaps=[(800, 1000), (5700, 800)], layer="A-WALL-PRTN")
        area(RX, y0, 5600, h); table_oval(RX + 2800, y0 + 2000, 2400, 1100, 2); door(RX + 800, y0, 1000, 0, 1)
        text(RX + 2800, y0 + 3300, f"MR_{num(k + 1)}", 200, "A-SEAT-ID")
        area(RX + 5600, y0, W - RX - 5600, h); chair(RX + 6800, y0 + 1700, 0)
        msp.add_lwpolyline([(RX + 6300, y0 + 2200), (RX + 7300, y0 + 2200), (RX + 7300, y0 + 2600), (RX + 6300, y0 + 2600)], close=True, dxfattribs={"layer": "A-FURN"})
        door(RX + 5700, y0, 800, 0, 1); text(RX + 6800, y0 + 3300, f"PB_{num(k + 1)}", 170, "A-SEAT-ID")
    wall(RX + 5600, 8200, RX + 5600, 16000, P, layer="A-WALL-PRTN")
    wall(RX, 16000, W, 16000, P, gaps=[(800, 1000)], layer="A-WALL-PRTN"); area(RX, 16000, W - RX, H - 16000)
    table_oval(RX + 4000, 18000, 3600, 1200, 3); door(RX + 800, 16000, 1000, 0, 1)
    text(RX + 4000, 16700, f"MR_{num(3)}", 200, "A-SEAT-ID")

# fixed core
wall(RX, 3600, RX + 4600, 3600, P, layer="A-WALL-PRTN"); wall(RX + 4600, 0, RX + 4600, 8200, P, gaps=[(4400, 1000)], layer="A-WALL-PRTN")
if right not in ("board", "training", "meet3"): wall(RX, 8200, W, 8200, P, layer="A-WALL-PRTN")
msp.add_lwpolyline([(RX + 150, 7600), (RX + 4450, 7600), (RX + 4450, 8050), (RX + 150, 8050)], close=True, dxfattribs={"layer": "A-FURN"})
msp.add_ellipse((RX + 1200, 7830), (300, 0), 0.6, dxfattribs={"layer": "A-PLMB"})
for hx in (RX + 3000, RX + 3500): msp.add_circle((hx, 7830), 140, dxfattribs={"layer": "A-EQPM"})
table_round(RX + 1150, 5500, 400, 4); table_round(RX + 3450, 5500, 400, 4)
room_label(RX + 2300, 7000, "Pantry", 4600, 4600)
wall(RX + 2300, 0, RX + 2300, 3600, P, layer="A-WALL-PRTN")
for tx0 in (RX, RX + 2300):
    msp.add_ellipse((tx0 + 1150, 700), (0, 300), 0.7, dxfattribs={"layer": "A-PLMB"})
    msp.add_lwpolyline([(tx0 + 900, 250), (tx0 + 1400, 250), (tx0 + 1400, 420), (tx0 + 900, 420)], close=True, dxfattribs={"layer": "A-PLMB"})
    msp.add_lwpolyline([(tx0 + 300, 2600), (tx0 + 800, 2600), (tx0 + 800, 3000), (tx0 + 300, 3000)], close=True, dxfattribs={"layer": "A-PLMB"})
    msp.add_ellipse((tx0 + 550, 2780), (180, 0), 0.65, dxfattribs={"layer": "A-PLMB"})
    door(tx0 + 2200 - 100, 3600, 800, 180, -1); text(tx0 + 1150, 1800, "WC", 220)
SX = RX + 4600
for k in range(14):
    y = 600 + k * 280; msp.add_line((SX + 400, y), (SX + 1600, y), dxfattribs={"layer": "A-STRS"}); msp.add_line((SX + 1800, y), (SX + 3000, y), dxfattribs={"layer": "A-STRS"})
rect(SX + 400, 600, 2600, 13 * 280, "A-STRS"); msp.add_line((SX + 1700, 600), (SX + 1700, 600 + 13 * 280), dxfattribs={"layer": "A-STRS"})
text(SX + 1000, 4700, "UP", 200); text(SX + 2300, 4700, "STAIRS", 220)
rect(SX + 400, 5600, 2200, 2200, "A-EQPM"); msp.add_line((SX + 400, 5600), (SX + 2600, 7800), dxfattribs={"layer": "A-EQPM"}); msp.add_line((SX + 400, 7800), (SX + 2600, 5600), dxfattribs={"layer": "A-EQPM"})
text(SX + 1500, 5300, "LIFT", 220)

dim = msp.add_linear_dim(base=(0, -1200), p1=(0, 0), p2=(W, 0), dxfattribs={"layer": "A-DIMS"}); dim.render()
text(W / 2, -2400, f"{cfg['title']} · SAMPLE PLAN (NOT TO SCALE)", 300, "A-TEXT")
doc.saveas(sys.argv[1])
print(cfg["key"], "desks", n)
