'use strict';
/**
 * tyre_band.js - how a tyre's pressure is doing against the pressure it should have, for every look (Artura's in
 * gauges.js, M8 and R8 in hud.js): green, orange or red.
 *
 * Green from "tyreOrange" under the target to TYRE_HIGH over it; orange from there to "tyreRed" under it, and past
 * TYRE_HIGH over it (hot tyres read a few psi high; much more is too much air); red further under. Pressures are
 * compared as the cluster shows them (whole psi, or bar to 0.1), so a tyre that reads 35 against a 38 target is
 * 3 under, as the driver sees it. No target known: red to 1.9 bar, orange to 2.1 (as before).
 *
 * Settings (options.js, Warnings tab): tyreFront, tyreRear (bar; 0: what the car asks for), tyreOrange, tyreRed
 * (bar, whole psi steps). Plain Node 8.
 */
const PSI = 14.5038;
const TYRE_HIGH = 7 / PSI;                          // 7 psi (0.5 bar) over the target
/** The band steps, in bar: 1 to 10 psi. */
const STEPS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => Math.round(n / PSI * 10000) / 10000);
const DEF_ORANGE = STEPS[2], DEF_RED = STEPS[5];      // 3 psi, 6 psi
const isNum = (v) => typeof v === 'number' && isFinite(v);

/**
 * 'good' | 'mid' | 'low' for pressure p (bar) against target (bar, or null); null without a pressure.
 * o: { orange, red } (bar, how far under), psi (true: compared in whole psi, else bar to 0.1).
 */
function band(p, target, o) {
    if (!isNum(p)) return null;
    if (!isNum(target) || target <= 0) return p <= 1.9 ? 'low' : p <= 2.1 ? 'mid' : 'good';
    const orange = isNum(o && o.orange) ? o.orange : DEF_ORANGE, red = isNum(o && o.red) ? Math.max(o.red, orange) : DEF_RED;
    const shown = o && o.psi === false ? (v) => Math.round(v * 10) : (v) => Math.round(v * PSI);
    const d = shown(p) - shown(target);
    if (d < -shown(red)) return 'low';
    if (d < -shown(orange) || d > shown(TYRE_HIGH)) return 'mid';
    return 'good';
}

module.exports = { band, STEPS, DEF_ORANGE, DEF_RED, TYRE_HIGH, PSI };
