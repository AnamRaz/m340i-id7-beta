#!/usr/bin/env python3
"""
gen_r8.py - writes apps/m8_cluster/hud/layouts/r8.json, the R8-style theme (M8 Cluster 1.3.0).

An original layout in the spirit of a mid-engine supercar's sport view, kept dark, clean and muted: one big
round rev counter in the middle (a black centre with the speed and the gear, a wide grey scale with big
numbers, a red zone and a slim red needle), the tire pressures round a car seen from above on the left, now
playing with a seek bar on the right (the engine readouts while nothing plays or after the BC button), a
slim bottom strip with the oil temperature and boost (BMW's own strip under it has the time, range and outside
temperature), and thin upright bars for
the fuel (left) and the coolant (right). It is drawn by its own shader (lxdash, fed as the Apex dash, cdash),
in Saira (SIL OFL 1.1); no maker's logo, badge or artwork.

    python3 tools/gen_r8.py
"""
import json
import math
import os

OUT = os.path.join(os.path.dirname(__file__), '..', 'apps', 'm8_cluster', 'hud', 'layouts', 'r8.json')

# the dial: centre, outer radius, band; 0 rpm at START deg (clockwise from 3 o'clock), SWEEP deg to 8000
CX, CY, R, BAND = 960, 296, 288, 126
RI = R - BAND
START, SWEEP, THOUS = 150, 240, 8
NUM_R = R - 66            # the numbers' ring, in the band inside the marks
FOOT = 552                # the bottom strip's top: the dial is cut flat here
# 1.3.0: the whole theme sits this much lower, so it reaches down to BMW's strip instead of leaving a gap above it
DY = 44
# the rev numbers grow as the needle nears them: this much of their size at rest, full size with the needle on them,
# growing over this many rpm either side
GROW_SMALL, GROW_REACH = 0.72, 1000
# the M tricolour's top-left and scale (before DY), in the black centre above the speed; the M beside it
MARK_S = 1.15
MARK_X, MARK_Y = CX - 46, CY - 130
LX, RX = 344, 1576        # the side panels' middles
PL, PR = 110, 1344        # the side panels' outer edges (466 wide)
PW = 466

WHITE = [236, 238, 242, 255]
DIM = [146, 149, 156, 255]
FAINT = [104, 107, 114, 255]
RED = [228, 38, 30, 255]
GREEN = [104, 214, 96, 255]


# the lx_* fonts' cell heights, read from the baked fonts: a text box is as tall as its font's cell
FONTS = os.path.join(os.path.dirname(__file__), '..', 'apps', 'm8_cluster', 'hud', 'fonts')
CELL = {}
for _f in ('lx_num', 'lx_speed', 'lx_gear', 'lx_head', 'lx_small', 'lx_val', 'lx_unit', 'lx_tiny', 'lx_m'):
    with open(os.path.join(FONTS, _f + '.json')) as _fh:
        CELL[_f] = json.load(_fh)['cellHeight']


def text(id_, x, y, w, h, t, font, color=WHITE, align='center', **kw):
    h = CELL.get(font, h)
    d = {'id': id_, 'type': 'text', 'z': 5, 'x': int(round(x)), 'y': int(round(y)), 'w': w, 'h': h, 'text': t,
         'font': font, 'color': color, 'align': align}
    d.update(kw)
    return d


def icon(id_, name, x, y, w, h, color=WHITE, **kw):
    d = {'id': id_, 'type': 'icon', 'icon': name, 'z': 5, 'x': x, 'y': y, 'w': w, 'h': h, 'color': color}
    d.update(kw)
    return d


def main():
    W = []
    np, eng = 'media&!bcAlt', '!media|bcAlt'
    bars = [
        # the song's seek bar: a thin line with a dot, only while something plays and BC isn't on the readouts
        {'x': PR + 16, 'y': 396, 'w': PW - 40, 'signal': 'mediaPct', 'min': 0, 'max': 100, 'red': 1, 'h': 4,
         'style': 'seek', 'showWhen': np},
        # the bottom strip: oil temperature (left) and boost (right), segmented, on the strip's top rule
        {'x': 128, 'y': FOOT, 'w': 300, 'signal': 'oil', 'min': 50, 'max': 150, 'red': 0.8, 'h': 6},
        {'x': 1492, 'y': FOOT, 'w': 300, 'signal': 'boost', 'min': 0, 'max': 1.4, 'red': 1, 'h': 6},
        # the sides: coolant (C to H, red at the top) and fuel (E to F, red at the bottom), short dashes upright
        # (1.3.0, the owner's ask: fuel on the left, coolant on the right, both a little smaller)
        {'x': 44, 'y': 470, 'w': 210, 'signal': 'fuel', 'min': 0, 'max': 1, 'red': -0.125, 'h': 18, 'style': 'stack'},
        {'x': 1876, 'y': 470, 'w': 210, 'signal': 'coolant', 'min': 40, 'max': 130, 'red': 0.875, 'h': 18, 'style': 'stack'},
    ]
    lines = [
        [140, 64, 690, 64], [1230, 64, 1780, 64],                 # the header rule, broken round the dial
        [PL, 190, PL + PW, 190], [PL + PW + 30, 136, PL + PW + 30, 470],   # tyres: under the heading, the divider
        [PR, 190, PR + PW, 190], [PR - 30, 136, PR - 30, 470],              # now playing: the same, mirrored
        [100, FOOT, 640, FOOT], [1280, FOOT, 1820, FOOT],          # the bottom strip's top rule
    ]
    W.append({'id': 'dash', 'type': 'cdash', 'shader': 'lxdash', 'class': 'content', 'z': 1, 'x': 0, 'y': 0, 'w': 1920, 'h': 660,
              'tach': [CX, CY, R, BAND, START, SWEEP, THOUS], 'zones': [6800, 6800], 'panels': [100, 1820, 112, FOOT],
              'bars': bars, 'lines': lines, 'glow': [0, 0, 0, 0], 'car': [LX, 330, 52, 106], 'carAlways': True,
              'hole': [CX - RI + 6, CY - RI + 6, 2 * RI - 12, 2 * RI - 12], 'holeWhen': 'mapUp', 'holeInset': 0,
              'holeFeather': 24, 'holeFoot': 1,
              # the M tricolour at the top of the black centre (top-left x, y, scale; the bars are 52 x 20 at scale 1)
              'mark': [MARK_X, MARK_Y, MARK_S]})

    # the rev counter's big numbers, 0..8, in the band (the red block starts just before the 7, so the 7 sits in it, as
    # the photo's 9 does)
    for k in range(THOUS + 1):
        a = math.radians(START + SWEEP * k / THOUS)
        x, y = CX + NUM_R * math.cos(a), CY + NUM_R * math.sin(a)
        W.append(text('rpm%d' % k, x - 48, y - CELL['lx_num'] / 2, 96, 0, str(k), 'lx_num', WHITE, rate=33,
                      grow=[k * 1000, GROW_SMALL, GROW_REACH]))

    # the scale's note curved round the black centre's top, in the darker ring just outside it, as on the owner's R8 photo
    # (1.3.0; "arc" [cx, cy, r] in the box)
    hide = '!mapUp'
    W.append(dict(text('rpm_u', CX - 120, CY - RI - 34, 240, 0, '1/min x 1000', 'lx_tiny', [170, 173, 180, 255], rate=2000),
                  h=48, arc=[120, RI + 34, RI + 11], spacing=0.5))
    # the black centre: the M tricolour and an M on top (the dash draws the bars), the speed and its unit, the gear big
    # (no drive mode: BMW's strip has it)
    W.append(text('mark_m', MARK_X + 52 * MARK_S + 6, MARK_Y + 20 * MARK_S - CELL['lx_m'] + 3, 40, 0, 'M', 'lx_m', WHITE,
                  align='left', rate=2000, toggle=hide))
    W.append(text('speed_u', CX - 80, CY - 32, 160, 0, '{{u:speed}}', 'lx_small', WHITE, rate=2000, toggle=hide))
    W.append(text('speed', CX - 150, CY - 62 - CELL['lx_speed'] / 2, 300, 0, '{{speed}}', 'lx_speed', WHITE, rate=45, own=True, conn=2, toggle=hide))
    W.append(text('gear', CX - 90, CY + 44 - CELL['lx_gear'] / 2, 180, 0, '{{gearnum}}', 'lx_gear', WHITE, rate=45, own=True, conn=2, toggle=hide,
                   hotWhen='lit'))
    # map view: the map fills the centre; the speed and the gear sit in its dark foot
    W.append(text('speed_m', CX - 150, CY + RI - 80, 160, 56, '{{speed}}', 'lx_speed', WHITE, align='right', rate=45,
                  own=True, conn=2, toggle='mapUp'))
    W.append(text('gear_mp', CX + 30, CY + RI - 80, 90, 56, '{{gearnum}}', 'lx_speed', WHITE, align='left', rate=45, hotWhen='lit',
                  own=True, conn=2, toggle='mapUp'))

    # left: the tire pressures round the car seen from above
    W.append(text('tyre_head', PL, 136, PW, 41, 'Tire pressure', 'lx_head', WHITE, rate=2000))
    W.append(icon('tyre_car', 'carTop', LX - 58, 222, 116, 216))
    for k, (side, y) in {'FL': ('l', 246), 'FR': ('r', 246), 'RL': ('l', 366), 'RR': ('r', 366)}.items():
        if side == 'l':
            vx, ux, ax = LX - 210, LX - 120, 'right'
        else:
            vx, ux, ax = LX + 84, LX + 174, 'left'
        W.append(text('tp_' + k, vx, y, 86, 30, '{{tyreP:%s}}' % k, 'lx_val', GREEN, align='right', rate=1000))
        W.append(text('tpu_' + k, ux, y + 3, 50, 29, '{{u:pressure}}', 'lx_unit', GREEN, align='left', rate=2000))
        W.append(text('tt_' + k, vx, y + 34, 86, 30, '{{tyreT:%s}}' % k, 'lx_val', WHITE, align='right', rate=1000))
        W.append(text('ttu_' + k, ux, y + 37, 50, 29, '{{u:temp}}', 'lx_unit', WHITE, align='left', rate=2000))

    # right: now playing (title, artist, seek bar) while something plays; the engine readouts otherwise or after BC
    W.append(text('np_head', PR, 136, PW, 41, 'Now playing', 'lx_head', WHITE, conn=1, showWhen=np, rate=2000))
    W.append(icon('np_i', 'note', RX - 26, 226, 52, 52, DIM, conn=1, showWhen=np))
    W.append(text('np_title', PR + 16, 300, PW - 32, 36, '{{mediaTitle}}', 'lx_head', WHITE, conn=1, showWhen=np, ellipsis=True))
    W.append(text('np_artist', PR + 16, 344, PW - 32, 27, '{{mediaArtist}}', 'lx_small', DIM, conn=1, showWhen=np, ellipsis=True))
    W.append(text('eng_head', PR, 136, PW, 41, 'Engine', 'lx_head', WHITE, conn=1, showWhen=eng, rate=2000))
    rows = [('Oil', '{{oil}}', '{{u:temp}}'), ('Coolant', '{{coolant}}', '{{u:temp}}'), ('Boost', '{{boost}}', '{{u:boostLc}}')]
    for i, (lab, val, unit) in enumerate(rows):
        y = 230 + i * 70
        W.append(text('eng_l%d' % i, PR + 40, y + 2, 180, 27, lab, 'lx_small', DIM, align='left', conn=1, showWhen=eng, rate=2000))
        W.append(text('eng_v%d' % i, PR + 230, y, 120, 30, val, 'lx_val', WHITE, align='right', conn=1, showWhen=eng, rate=200))
        W.append(text('eng_u%d' % i, PR + 358, y + 3, 70, 29, unit, 'lx_unit', DIM, align='left', conn=1, showWhen=eng, rate=2000))

    # the bottom strip: oil temperature under its bar, boost under its bar (the time, range and outside temperature are
    # in BMW's own strip right under it)
    W.append(text('oil_v', 188, 568, 100, 30, '{{oil}}', 'lx_val', WHITE, align='right'))
    W.append(text('oil_u', 292, 571, 40, 29, '{{u:temp}}', 'lx_unit', WHITE, align='left', rate=2000))
    W.append(icon('oil_i', 'oilcan', 344, 568, 52, 30, DIM))
    W.append(icon('boost_i', 'turbo', 1540, 568, 32, 32, DIM))
    W.append(text('boost_v', 1584, 568, 90, 30, '{{boost}}', 'lx_val', WHITE, align='right', rate=200))
    W.append(text('boost_u', 1678, 571, 50, 29, '{{u:boostLc}}', 'lx_unit', WHITE, align='left', rate=2000))

    # the side bars' ends: E / F by the fuel (left), C / H by the coolant (right)
    W.append(text('fuel_f', 26, 226, 36, 27, 'F', 'lx_small', DIM, rate=2000))
    W.append(text('fuel_e', 26, 478, 36, 27, 'E', 'lx_small', RED, rate=2000))
    W.append(icon('fuel_i', 'fuel', 72, 340, 30, 30, DIM))
    W.append(text('cool_h', 1858, 226, 36, 27, 'H', 'lx_small', RED, rate=2000))
    W.append(text('cool_c', 1858, 478, 36, 27, 'C', 'lx_small', DIM, rate=2000))
    W.append(icon('cool_i', 'coolant', 1818, 340, 30, 30, DIM, conn=1))

    # everything above BMW's strip moves down DY
    for w in W:
        w['y'] += DY if w['type'] != 'cdash' else 0
    d = W[0]
    d['tach'][1] += DY
    d['panels'][2] += DY
    d['panels'][3] += DY
    for b in d['bars']:
        b['y'] += DY
    d['lines'] = [[l[0], l[1] + DY, l[2], l[3] + DY] for l in d['lines']]
    d['car'][1] += DY
    d['hole'][1] += DY
    d['mark'][1] += DY

    # BMW's bottom strip: left clear by default ("keepStrip"); covered and redrawn with it off
    W += [
        # BMW's drive mode words (SPORT INDIVIDUAL) beside its gear letter, covered unless "Hide BMW's drive mode words" is off
        {'id': 'mode_cover', 'type': 'fill', 'class': 'content', 'z': 0, 'x': 1214, 'y': 660, 'w': 160, 'h': 60, 'color': 'bg',
         'toggle': 'hideDriveMode'},
        {'id': 'strip_cover_l', 'type': 'fill', 'class': 'content', 'z': 0, 'x': 0, 'y': 660, 'w': 1214, 'h': 60, 'color': 'bg', 'stripRow': 'l'},
        {'id': 'strip_cover_r', 'type': 'fill', 'class': 'content', 'z': 0, 'x': 1525, 'y': 660, 'w': 395, 'h': 60, 'color': 'bg', 'stripRow': 'r'},
        dict(text('strip_time', 120, 676, 120, 30, '{{time}}', 'lx_val', WHITE, align='right', rate=1000), z=3, stripRow='l'),
        dict(text('strip_ampm', 244, 679, 40, 29, '{{ampmLc}}', 'lx_unit', WHITE, align='left', rate=1000), z=3, stripRow='l'),
        dict(text('strip_range', 830, 676, 120, 30, '{{range}}', 'lx_val', WHITE, align='right', rate=1000), z=3, stripRow='l'),
        dict(text('strip_range_u', 954, 679, 40, 29, '{{u:distLc}}', 'lx_unit', WHITE, align='left', rate=2000), z=3, stripRow='l'),
        dict(text('strip_out', 1640, 676, 90, 30, '{{ambientN}}', 'lx_val', WHITE, align='right', rate=1000), z=3, stripRow='r'),
        dict(text('strip_out_u', 1734, 679, 40, 29, '{{u:temp}}', 'lx_unit', WHITE, align='left', rate=2000), z=3, stripRow='r'),
    ]

    lay = {
        'schemaVersion': 2, 'name': 'R8', 'theme': 'apex',
        '_about': 'M8 Cluster 1.3.0: the R8-style theme, made by tools/gen_r8.py (edit that, not this file). An original '
                  'layout drawn by its own shader (lxdash, fed as the Apex dash): one big round rev counter, tires on the '
                  'left, now playing with a seek bar on the right, a slim bottom strip, fuel (left) and coolant (right) at the sides. '
                  'No maker logos or artwork.',
        'widgets': W,
    }
    with open(OUT, 'w') as f:
        json.dump(lay, f, indent=1)
        f.write('\n')
    print('wrote', os.path.normpath(OUT), len(W), 'widgets')


if __name__ == '__main__':
    main()
