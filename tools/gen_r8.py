#!/usr/bin/env python3
"""
gen_r8.py - writes apps/m8_cluster/hud/layouts/r8.json, the R8-style theme (M8 Cluster 1.3.0).

An original layout in the spirit of a mid-engine supercar's sport view: one big round rev counter in the
middle with the gear and the speed inside it, the tire pressures on the left, now playing with a seek bar
on the right (the engine readouts while nothing plays or after the BC button), LEGGY in the dial's open
foot. It is drawn by the Apex backdrop shader (cdash, bimmer-lab's Cluster Themes, MIT) with its own
geometry; no maker's logo, badge or artwork.

    python3 tools/gen_r8.py
"""
import json
import math
import os

OUT = os.path.join(os.path.dirname(__file__), '..', 'apps', 'm8_cluster', 'hud', 'layouts', 'r8.json')

# the dial: centre, outer radius, band; 0 rpm at START deg (clockwise from 3 o'clock), SWEEP deg to 8000
CX, CY, R, BAND = 960, 334, 318, 44
START, SWEEP, THOUS = 130, 280, 8
NUM_R = R - 104           # the numbers' ring
LX, RX = 350, 1570        # the side panels' middles
PL, PR = 110, 1330        # the side panels' left edges (480 wide)


def text(id_, x, y, w, h, t, font, color='fg', align='center', **kw):
    d = {'id': id_, 'type': 'text', 'z': 5, 'x': int(round(x)), 'y': int(round(y)), 'w': w, 'h': h, 'text': t,
         'font': font, 'color': color, 'align': align}
    d.update(kw)
    return d


def main():
    W = []
    bars = [
        # the song's seek bar (signal mediaPct 0..100): only while something plays and the BC view isn't the readouts
        {'x': PR + 20, 'y': 372, 'w': 440, 'signal': 'mediaPct', 'min': 0, 'max': 100, 'red': 1, 'h': 3,
         'showWhen': 'media&!bcAlt'},
        # the bottom corners: oil temperature (left) and fuel (right), small lines with a marker
        {'x': 300, 'y': 606, 'w': 200, 'signal': 'oil', 'min': 50, 'max': 150, 'red': 0.8, 'mini': 18},
        {'x': 1420, 'y': 606, 'w': 200, 'signal': 'fuel', 'min': 0, 'max': 1, 'red': 1, 'mini': 18},
    ]
    W.append({'id': 'dash', 'type': 'cdash', 'class': 'content', 'z': 1, 'x': 0, 'y': 0, 'w': 1920, 'h': 660,
              'tach': [CX, CY, R, BAND, START, SWEEP, THOUS], 'zones': [6500, 7000], 'panels': [640, 1280, 120, 660],
              'bars': bars,
              'lines': [[PL, 192, PL + 480, 192], [PL, 560, PL + 480, 560], [PR, 192, PR + 480, 192], [PR, 560, PR + 480, 560]],
              'glow': [0, 0, 0, 0], 'car': [LX, 362, 50, 112], 'carAlways': True,
              'hole': [CX - 262, CY - 262, 524, 524], 'holeWhen': 'mapUp', 'holeInset': 0, 'holeFeather': 80})

    # the rev counter's numbers, 0..8, the last two red
    for k in range(THOUS + 1):
        a = math.radians(START + SWEEP * k / THOUS)
        x, y = CX + NUM_R * math.cos(a), CY + NUM_R * math.sin(a)
        W.append(text('rpm%d' % k, x - 40, y - 24, 80, 47, str(k), 'a_tach', 'hot' if k >= 7 else 'fg', rate=2000))

    # inside the dial: the gear on top, the speed big in the middle, its unit and the drive mode under it
    W.append(text('gear', CX - 90, CY - 168, 180, 69, '{{gearnum}}', 'a_gear_m', 'hot', dx=-2, rate=45, own=True, conn=2,
                  toggle='!mapUp'))
    W.append(text('speed', CX - 150, CY - 46, 300, 76, '{{speed}}', 'a_speed', 'fg', dx=-10, rate=45, own=True, conn=2,
                  toggle='!mapUp'))
    W.append(text('speed_u', CX - 50, CY + 40, 100, 37, '{{u:speedLc}}', 'a_unit', 'dim', rate=2000, toggle='!mapUp'))
    W.append(text('mode', CX - 120, CY + 86, 240, 24, '{{mode}}', 'v_label', 'accent', toggle='!mapUp'))
    W.append(text('rpm_u', CX - 80, CY + 114, 160, 30, 'RPM x1000', 'r_label', 'faint', rate=2000, toggle='!mapUp'))
    # map view: the speed and the gear move down into the dial's foot, under the map window
    W.append(text('speed_m', CX - 170, 556, 200, 56, '{{speed}}', 'a_speed_m', 'fg', align='right', dx=-22, rate=45,
                  own=True, conn=2, toggle='mapUp'))
    W.append(text('speed_um', CX + 36, 578, 70, 37, '{{u:speedLc}}', 'a_unit', 'dim', align='left', rate=2000, toggle='mapUp'))
    W.append(text('gear_mp', CX + 100, 552, 100, 69, '{{gearnum}}', 'a_gear_m', 'hot', dx=-2, rate=45, own=True, conn=2,
                  toggle='mapUp'))
    # LEGGY in the dial's open foot, between 0 and 8
    W.append(text('badge', CX - 190, 556, 380, 60, 'LEGGY', 'm_leggy', 'fg', spacing=14, toggle='!mapUp'))

    # left: the tire pressures round the car seen from above
    W.append(text('tyre_head', PL, 139, 480, 43, 'Tires', 'a_head', 'accent', rate=2000))
    W.append({'id': 'tyre_car', 'type': 'icon', 'icon': 'carTop', 'z': 5, 'x': LX - 58, 'y': 250, 'w': 116, 'h': 224})
    for k, (dx, dy) in {'FL': (-286, -100), 'FR': (32, -100), 'RL': (-286, 34), 'RR': (32, 34)}.items():
        x, y = LX + dx, 362 + dy
        W.append(text('tp_' + k, x, y, 140, 38, '{{tyreP:%s}}' % k, 'a_tp', 'fg', align='right', rate=1000))
        W.append(text('tpu_' + k, x + 146, y + 5, 50, 32, '{{u:pressure}}', 'm_tiny', 'fg', align='left', rate=2000))
        W.append(text('tt_' + k, x, y + 43, 190, 30, '{{tyreT:%s}} {{u:temp}}' % k, 'r_label', 'faint', align='right', rate=1000))

    # right: now playing (title, artist, seek bar) while something plays; the engine readouts otherwise or after BC
    np = 'media&!bcAlt'
    W.append(text('np_head', PR, 139, 480, 43, 'Now Playing', 'a_head', 'accent', conn=1, showWhen=np, rate=2000))
    W.append(text('np_title', PR + 20, 250, 440, 32, '{{mediaTitle}}', 'm_np_title', 'fg', align='left', conn=1,
                  showWhen=np, ellipsis=True))
    W.append(text('np_artist', PR + 20, 300, 440, 27, '{{mediaArtist}}', 'm_np_small', 'dim', align='left', conn=1,
                  showWhen=np, ellipsis=True))
    eng = '!media|bcAlt'
    W.append(text('eng_head', PR, 139, 480, 43, 'Engine', 'a_head', 'accent', conn=1, showWhen=eng, rate=2000))
    rows = [('Oil', '{{oil}}', '{{u:temp}}'), ('Coolant', '{{coolant}}', '{{u:temp}}'), ('Boost', '{{boost}}', '{{u:boostLc}}')]
    for i, (lab, val, unit) in enumerate(rows):
        y = 238 + i * 96
        W.append(text('eng_l%d' % i, PR + 20, y + 8, 200, 30, lab, 'r_label', 'dim', align='left', conn=1, showWhen=eng, rate=2000))
        W.append(text('eng_v%d' % i, PR + 220, y, 160, 38, val, 'a_tp', 'fg', align='right', conn=1, showWhen=eng, rate=200))
        W.append(text('eng_u%d' % i, PR + 388, y + 5, 80, 32, unit, 'm_unit', 'fg', align='left', conn=1, showWhen=eng, rate=2000))

    # the bottom corners' readouts over their bars
    W.append(text('oil_v', 100, 584, 140, 42, '{{oil}}', 'v_title', 'fg', align='right'))
    W.append(text('oil_u', 246, 590, 50, 36, '{{u:temp}}', 'm_unit', 'fg', align='left', rate=2000))
    W.append({'id': 'oil_i', 'type': 'icon', 'z': 5, 'x': 516, 'y': 594, 'w': 38, 'h': 22, 'icon': 'oilcan', 'color': 'fg'})
    W.append({'id': 'fuel_i', 'type': 'icon', 'z': 5, 'x': 1370, 'y': 590, 'w': 32, 'h': 32, 'icon': 'fuel', 'color': 'fg', 'conn': 1})
    W.append(text('fuel_v', 1640, 584, 170, 42, '{{fuelPct}} %', 'v_title', 'fg', align='left', conn=1, rate=1000))

    # BMW's bottom strip: left clear by default ("keepStrip"); covered and redrawn with it off
    W += [
        {'id': 'strip_cover_l', 'type': 'fill', 'class': 'content', 'z': 0, 'x': 0, 'y': 660, 'w': 1214, 'h': 60, 'color': 'bg', 'stripRow': 'l'},
        {'id': 'strip_cover_r', 'type': 'fill', 'class': 'content', 'z': 0, 'x': 1525, 'y': 660, 'w': 395, 'h': 60, 'color': 'bg', 'stripRow': 'r'},
        dict(text('strip_time', 120, 670, 160, 42, '{{time}}', 'v_title', 'fg', align='right', rate=1000), z=3, stripRow='l'),
        dict(text('strip_ampm', 284, 678, 50, 32, '{{ampmLc}}', 'm_tiny', 'fg', align='left', rate=1000), z=3, stripRow='l'),
        dict(text('strip_range', 830, 670, 140, 42, '{{range}}', 'v_title', 'fg', align='right', rate=1000), z=3, stripRow='l'),
        dict(text('strip_range_u', 974, 678, 50, 32, '{{u:distLc}}', 'm_tiny', 'fg', align='left', rate=2000), z=3, stripRow='l'),
        dict(text('strip_out', 1640, 670, 110, 42, '{{ambientN}}', 'v_title', 'fg', align='right', rate=1000), z=3, stripRow='r'),
        dict(text('strip_out_u', 1754, 678, 50, 32, '{{u:temp}}', 'm_tiny', 'fg', align='left', rate=2000), z=3, stripRow='r'),
    ]

    lay = {
        'schemaVersion': 2, 'name': 'R8', 'theme': 'apex',
        '_about': 'M8 Cluster 1.3.0: the R8-style theme, made by tools/gen_r8.py (edit that, not this file). An original '
                  'layout drawn by the Apex backdrop (cdash, bimmer-lab Cluster Themes, MIT): one big round rev counter, '
                  'tires on the left, now playing with a seek bar on the right, LEGGY in the dial. No maker logos or artwork.',
        'widgets': W,
    }
    with open(OUT, 'w') as f:
        json.dump(lay, f, indent=1)
        f.write('\n')
    print('wrote', os.path.normpath(OUT), len(W), 'widgets')


if __name__ == '__main__':
    main()
