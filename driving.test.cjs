'use strict';
/**
 * M8 on the road, on the built package itself: node driving.test.cjs <package.tgz> [trace.json]
 *
 * The app runs in a process of its own (Node 8.16.2 is the car's) with the kit's real signals.js over a stand-in
 * SOME/IP binding, and talks over a real socket to a stand-in cluster-render. That side keeps its own clock (u_time),
 * so "does a gauge show" is asked of the renderer, never of the app. The worst case is taken for the signals: a value
 * is notified only when it changes. Software evidence only: no real signal, renderer, cluster or road is in here.
 */
const assert = require('assert'), fs = require('fs'), net = require('net'), os = require('os'), path = require('path');
const { fork } = require('child_process');
const CDS = 'de.bmw.infotainment.vehicle.CDS', VEH = 'de.bmw.infotainment.vehicle.Vehicle2', GEAR = 'de.bmw.infrastructure.VehicleInformation', COND = 'de.bmw.infrastructure.VehicleCondition';
const wait = (ms) => new Promise((done) => setTimeout(done, ms));

/* ---------- the app's process: session <stage> <data folder> ---------- */
function session(stage, dataDir) {
    const Module = require('module'), real = Module._load, values = {}, subs = {};
    let reads = true;
    const key = (i, f) => i + '/' + f;
    const someip = { buildProxy: (cfg) => Promise.resolve({
        init: () => Promise.resolve(), isAvailable: () => true, subscribeToAvailability: () => {},
        subscribe: (o) => { subs[key(cfg.iface, o.name)] = o.onReceive; },
        getValue: (f) => (reads && values[key(cfg.iface, f)] ? Promise.resolve(values[key(cfg.iface, f)]) : new Promise((a, no) => setTimeout(() => no(new Error('timeout')), 3000))),
    }) };
    Module._load = function (req) { return req === 'someip' ? someip : real.apply(this, arguments); };
    const js = path.join(stage, 'source', 'javascript'), log = { debug() {} };
    ['info', 'warn', 'error'].forEach((l) => { log[l] = (...a) => { if (process.env.APP_LOG || l === 'error') console.error('[' + l + ']', ...a); }; });
    const hu = require('./kit/tools/hu-stub').headUnit(stage, { dataDir, live: true, log, image: () => Promise.resolve() });
    hu.ctx.signals = require(js + '/kit/signals');
    if (hu.settings.get('demo') === 'on') hu.settings.values.demo = 'auto';      // the stub's first run, not the car's
    const Page = require(js + '/page'), start = Page.prototype.start;
    let page = null;
    Page.prototype.start = function () { page = this; return start.call(this); };
    hu.start();
    const targets = () => {
        const canvas = page.ctx.canvas;
        let cv;
        page.ctx.canvas = (w, h) => { cv = canvas(w, h); if (!cv.targets) { cv.targets = []; cv.target = function (x, y, a, b, run, k) { this.targets.push({ run, key: String(k) }); return this; }; } return cv; };
        try { page.render(); } finally { page.ctx.canvas = canvas; }
        return cv.targets;
    };
    process.on('message', (m) => {
        if (m.feed) m.feed.forEach(([i, f, v]) => { values[key(i, f)] = v; if (!m.quiet && subs[key(i, f)]) subs[key(i, f)](v); });
        if (m.reads !== undefined) reads = m.reads;
        if (m.tap) { const t = targets().filter((x) => x.key === m.tap).pop(); if (t) t.run(); process.send({ re: m.id, ok: !!t }); }
        if (m.ask) process.send({ re: m.id, now: page.hud.shownNow(), picked: page.layoutName(page.shownName()), keys: targets().map((x) => x.key) });
        if (m.hang) Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, m.hang);
    });
    process.send({ up: true });
}

/* ---------- the stand-in cluster-render ---------- */
class Renderer {
    constructor(sock) {
        this.path = sock; this.conns = new Set(); this.errors = []; this.assets = 0; this.state = 'shown'; this.holder = '';
        this.server = net.createServer((s) => this._client(s)).listen(sock);
    }
    _client(s) {
        const c = { s, layers: new Map(), assets: new Set(), app: null }; this.conns.add(c);
        let buf = Buffer.alloc(0);
        s.on('error', () => {});
        s.on('close', () => this.conns.delete(c));              // a client's layers go with its connection (PROTOCOL.md)
        s.on('data', (d) => {
            buf = Buffer.concat([buf, d]);
            while (buf.length >= 5 && buf.length >= 4 + buf.readUInt32LE(0)) {
                const n = buf.readUInt32LE(0), body = buf.slice(5, 4 + n), type = buf[4];
                buf = buf.slice(4 + n);
                if (type === 0x4a) this._op(c, JSON.parse(body.toString('utf8')));
            }
        });
    }
    _say(c, o) { const b = Buffer.from(JSON.stringify(o)), h = Buffer.alloc(5); h.writeUInt32LE(b.length + 1, 0); h[4] = 0x4a; c.s.write(Buffer.concat([h, b])); }
    targetEvent() { this.conns.forEach((c) => this._say(c, { ev: 'target', target: 'map', state: this.layers().length ? this.state : 'idle', holder: this.holder, reason: '' })); }
    _op(c, m) {
        const l = c.layers.get(m.ref);
        if (m.op === 'hello') { c.app = m.app; this._say(c, { ev: 'hello', proto: 1, backend: 'id7', targets: 'map:1088x480,panel:1920x720,hud:800x480' }); }
        else if (m.op === 'layer') {
            if (m.kind !== 'effect') this.errors.push('a layer that cannot expire: ' + m.kind);
            if (m.target !== 'map') this.errors.push('a layer on ' + m.target);
            if (m.exclusive) this.errors.push('an exclusive layer');
            if (!(m.x >= 0 && m.y >= 0 && m.x + m.w <= 1088 && m.y + m.h <= 480)) this.errors.push('off the window: ' + JSON.stringify([m.x, m.y, m.w, m.h]));
            if (!m.time_fps || !/u_time >= u_expires/.test(m.fs)) this.errors.push('a layer without an expiry');
            if (!m.contend || m.guide_hold !== 0 || m.yield !== 1) this.errors.push('wrong manners: ' + JSON.stringify([m.contend, m.guide_hold, m.yield]));
            c.layers.set(m.ref, { born: Date.now(), u: {}, fs: m.fs, fps: m.time_fps, x: m.x, w: m.w });
            if (c.layers.size > 8) this.errors.push('more than 8 layers on a connection');
            this._say(c, { ev: 'layer', ref: m.ref, state: 'shown', reason: '' }); this.targetEvent();
        } else if (m.op === 'uniform' && l) l.u[m.name] = String(m.v).split(' ').map(Number);
        else if (m.op === 'set' && l) Object.assign(l, m.x === undefined ? {} : { x: m.x });
        else if (m.op === 'drop') { if (c.layers.delete(m.ref)) this.targetEvent(); }
    }
    layers() { return [].concat(...Array.from(this.conns).map((c) => Array.from(c.layers.values()))); }
    /** The layers a driver would see: on the display, and not past their expiry on this side's clock. */
    visible() {
        if (this.state !== 'shown') return [];
        const now = Date.now();
        return this.layers().filter((l) => Math.floor((now - l.born) / 1000 * l.fps) / l.fps < (l.u.u_expires ? l.u.u_expires[0] : 0));
    }
    /** What the needle and the numbers say, or null when nothing shows. */
    read() {
        const v = this.visible(), tach = v.filter((l) => l.u.u_value), by = (n) => v.find((l) => l.u.u_text && l.u.u_cells[0] === n);
        if (!tach.length) return null;
        const text = (l, chars) => (l ? l.u.u_text.slice(0, l.u.u_cells[0]).map((k) => (k < 0 ? '' : chars[k])).join('').trim() : null);
        return { rpm: tach.map((l) => l.u.u_value[0] * 7000), speed: text(by(3), '-0123456789'.split('').sort()), gear: text(by(2), '-0123456789DMNPRS'.split('').sort()) };
    }
    drop() { this.conns.forEach((c) => c.s.destroy()); }
}

/* ---------- a drive: [s, km/h, rpm, gear] corner points ---------- */
const DRIVE = [
    [0, 0, 750, 1], [1, 0, 750, 1], [2.2, 38, 6200, 1], [2.35, 40, 4100, 2], [4, 72, 6400, 2], [4.15, 74, 4500, 3], [6, 104, 6300, 3], [6.2, 105, 2300, 6],   // away, up the gears
    [9.5, 105, 2300, 6],                                                   // steady: nothing changes
    [9.7, 105, 2100, 6], [13, 78, 1550, 6],                                // lift, coasting
    [13.2, 76, 2900, 4], [15, 45, 1750, 4], [15.2, 42, 2600, 3], [17.5, 10, 900, 1], [18, 0, 700, 1],   // braking, down the gears
    [22, 0, 700, 1]];                                                      // stopped at a light: nothing changes
function at(t) {
    let i = 1;
    while (i < DRIVE.length - 1 && DRIVE[i][0] < t) i++;
    const a = DRIVE[i - 1], b = DRIVE[i], k = Math.max(0, Math.min(1, (t - a[0]) / (b[0] - a[0])));
    return { kmh: a[1] + (b[1] - a[1]) * k, rpm: a[2] + (b[2] - a[2]) * k, gear: k < 1 ? a[3] : b[3] };
}

(async () => {
    if (process.argv[2] === 'session') return session(process.argv[3], process.argv[4]);
    const stage = require('./selector.test.cjs').unpack(path.resolve(process.argv[2])), dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'm8-data-'));
    const spec = JSON.parse(fs.readFileSync(path.join(__dirname, 'apps', 'rawnaz_m340i_m8', 'app.json'), 'utf8')), defs = path.join(stage, 'source', 'someipdefs');       // where kit/signals.js looks
    if (!fs.existsSync(defs)) fs.mkdirSync(defs);
    Object.keys(spec.signals).forEach((i) => {
        const fields = {};
        Object.keys(spec.signals[i]).filter((f) => f[0] !== '_').forEach((f) => { fields[f] = { getter: /r/.test(spec.signals[i][f]) }; });
        fs.writeFileSync(path.join(defs, i.replace(/\./g, '_') + '.json'), JSON.stringify({ iface: i, fields }));
    });
    const r = new Renderer(process.platform === 'win32' ? '\\\\.\\pipe\\m8-' + process.pid : path.join(os.tmpdir(), 'm8-' + process.pid + '.sock'));
    let app = null, last = {}, id = 0;
    const boot = () => new Promise((up) => {
        app = fork(__filename, ['session', stage, dataDir], { cwd: __dirname, env: Object.assign({}, process.env, { HUD_CLUSTER_SOCKET: r.path, SCREEN_DIR: dataDir }) });
        app.setMaxListeners(0);
        last = {};
        app.on('message', (m) => { if (m.up) up(); });
    });
    const ask = (m) => new Promise((done) => { const me = ++id, on = (x) => { if (x.re === me) { app.removeListener('message', on); done(x); } }; app.on('message', on); app.send(Object.assign({ id: me }, m)); });
    const car = (s) => {            // notified only when the raw value changes
        const raw = [[VEH, 'statusCarSpeed2', { speedVehicleCentreOfGravity: s.speedRaw === undefined ? Math.round(s.kmh * 64) : s.speedRaw }], [CDS, 'statusEngineSpeed2', { actualValueRPMEngineCrankshaft: s.rpmRaw === undefined ? Math.round(s.rpm * 4) : s.rpmRaw }],
            [GEAR, 'DataPowerTrain2', { statusGearSelectionDrive: s.park ? 3 : 4 + s.gear }]].filter((x) => { const k = JSON.stringify(x[2]); if (last[x[0]] === k) return false; last[x[0]] = k; return true; });
        if (raw.length) app.send({ feed: raw });
    };
    const until = async (what, ms, fn) => { const t = Date.now(); while (!fn()) { if (Date.now() - t > ms) throw new Error(what + ': not within ' + ms + ' ms'); await wait(20); } return Date.now() - t; };
    const shows = () => r.read() !== null, dark = () => r.visible().length === 0, gone = () => r.layers().length === 0;
    const CRUISE = { kmh: 100, rpm: 2200, gear: 6 }, PARK = { kmh: 0, rpm: 700, park: true };
    let failed = 0;
    const test = async (name, fn) => { try { const note = await fn(); assert.deepStrictEqual(r.errors, []); console.log('PASS ' + name + (note ? ': ' + note : '')); } catch (e) { failed++; r.errors = []; console.log('FAIL ' + name + '\n     ' + e.message.split('\n')[0]); } };

    await boot();
    await test('nothing is drawn on a clean install', async () => { car(CRUISE); await wait(2500); assert(gone()); assert.strictEqual((await ask({ ask: 1 })).picked, "BMW's own"); });
    await test('M8 picked while driving shows', async () => {
        assert((await ask({ tap: 'look:m8' })).ok); const ms = await until('M8', 3000, shows);
        const s = await ask({ ask: 1 }); assert.strictEqual(s.picked, 'M8'); assert(s.now.on, s.now.text); assert(s.keys.indexOf('freeze:check') < 0);
        return r.layers().length + ' layers after ' + ms + ' ms, all on the middle window, all with an expiry';
    });
    await test('replay: away, steady, coasting, braking, stopped', async () => {
        const t0 = Date.now(), hist = [], trace = []; let worst = 0, blank = 0, n = 0, over = 0, fed = 0;
        for (let t = 0; t < 22; t = (Date.now() - t0) / 1000) {
            const s = at(t);
            if (t >= fed) { car(s); fed += 0.1; hist.push({ t, mph: Math.round(s.kmh * 0.621371), rpm: s.rpm, gear: 'D' + s.gear }); }
            if (t > 1) {
                const d = r.read(), was = hist.filter((h) => h.t >= t - 0.5); n++;
                if (!d) blank++;
                else {
                    const eng = hist.filter((h) => h.t >= t - 0.7).map((h) => h.rpm), lo = Math.min(...eng), hi = Math.max(...eng),      // the upstream tach's 120 ms filter settles in 0.6 s after a gear change
                        off = Math.max(...d.rpm.map((x) => Math.max(lo - x, x - hi, 0)));       // each blade: they are on two connections
                    over = Math.max(over, off); worst = Math.max(worst, Math.abs(d.rpm[0] - s.rpm));
                    const slack = was.map((h) => h.mph);
                    assert(Number(d.speed) >= Math.min(...slack) - 1 && Number(d.speed) <= Math.max(...slack) + 1, 'speed ' + d.speed + ' at ' + t.toFixed(1) + ' s, the car had ' + slack);
                    assert(was.some((h) => h.gear === d.gear), 'gear ' + d.gear + ' at ' + t.toFixed(1) + ' s');
                    trace.push([+t.toFixed(2), Math.round(s.rpm), Math.round(d.rpm[0]), Math.round(s.kmh * 0.621371), Number(d.speed), d.gear]);
                }
            }
            await wait(40);
        }
        if (process.argv[3]) fs.writeFileSync(process.argv[3], JSON.stringify(trace));
        assert.strictEqual(blank, 0, 'M8 was off in ' + blank + ' of ' + n + ' looks'); assert(over <= 60, 'the needle read ' + Math.round(over) + ' rpm outside the last 0.7 s of the engine');
        const steady = trace.filter((x) => x[0] > 21)[0]; assert(steady[4] === 0 && Math.abs(steady[2] - 700) < 30, 'at the light: ' + steady);
        return n + ' looks, never blank; needle within ' + Math.round(over) + ' rpm of the engine\'s last 0.7 s, at most ' + Math.round(worst) + ' rpm behind the instant (gear changes)';
    });
    const silent = async (what, quiet, back) => {
        car(CRUISE); await until('M8', 4000, shows); await wait(400); quiet();
        const ms = await until(what, 2600, dark); await until('the window given back', 600, gone);
        const s = await ask({ ask: 1 }); assert(!s.now.on && s.picked === 'M8'); back();
        const t = setInterval(() => car({ kmh: 100 + Math.random(), rpm: 2200 + Math.random() * 9, gear: 6 }), 100);
        try { const b = await until('M8 back', 4000, shows); return 'cleared after ' + ms + ' ms, back ' + b + ' ms after the signal'; } finally { clearInterval(t); }
    };
    await test('both signals fall silent', () => silent('cleared', () => app.send({ reads: false }), () => app.send({ reads: true })));
    await test('speed alone falls silent', async () => {
        let t; try { return await silent('cleared', () => { app.send({ reads: false }); t = setInterval(() => app.send({ feed: [[CDS, 'statusEngineSpeed2', { actualValueRPMEngineCrankshaft: 8800 + Math.round(Math.random() * 40) }]] }), 100); }, () => { clearInterval(t); app.send({ reads: true }); }); } finally { clearInterval(t); }
    });
    await test('the car says "no value"', async () => { car(CRUISE); await until('M8', 4000, shows); car({ speedRaw: 65535, rpm: 2200, gear: 6 }); const ms = await until('cleared', 400, gone); car(CRUISE); await until('M8 back', 4000, shows); return 'given back after ' + ms + ' ms'; });
    await test('the app hangs', async () => {
        car(CRUISE); await until('M8', 4000, shows); await wait(500);
        app.send({ hang: 6000 }); const t = Date.now(), ms = await until('cleared', 2300, dark);
        while (Date.now() - t < 5800) { assert(dark(), 'a gauge came back while the app hung'); await wait(20); }
        const b = await until('M8 back', 5000, shows); return 'no gauge on screen after ' + ms + ' ms, back by itself ' + (5800 + b) + ' ms after the hang began';
    });
    await test('the renderer goes away and comes back', async () => { r.drop(); const off = await until('cleared', 300, dark), ms = await until('M8 back', 6000, shows); return 'gone after ' + off + ' ms, back after ' + ms + ' ms'; });
    await test('BMW takes the window (a warning, its map)', async () => {
        await wait(500); r.state = 'waiting'; r.holder = 'stock'; r.targetEvent(); await wait(200);
        const s = await ask({ ask: 1 }); r.state = 'shown'; r.holder = ''; assert(!s.now.on && /the car is using/.test(s.now.text), s.now.text); assert.strictEqual(s.picked, 'M8');
        r.targetEvent(); await wait(200); assert((await ask({ ask: 1 })).now.on);
    });
    await test('the car switches off and on', async () => {
        app.send({ feed: [[COND, 'VehicleCondition', { statusConditionVehicle: 12 }]] }); const ms = await until('cleared', 500, gone);
        app.send({ feed: [[COND, 'VehicleCondition', { statusConditionVehicle: 10 }]] }); await until('M8 back', 3000, shows); return 'given back after ' + ms + ' ms';
    });
    await test('the app is killed, then the unit restarts: M8 by itself, on the move, no tap', async () => {
        app.kill('SIGKILL'); const off = await until('cleared', 500, gone); await wait(300); await boot(); car(CRUISE);
        const ms = await until('M8 back', 8000, shows); assert.strictEqual((await ask({ ask: 1 })).picked, 'M8'); return 'given back after ' + off + ' ms, M8 ' + ms + ' ms after the restart';
    });
    await test('freeze check: Park only, clears, gives the window back, comes back', async () => {
        await ask({ tap: 'tab:settings' }); assert(!(await ask({ tap: 'freeze:check' })).ok, 'offered on the move');
        // Park has to be a live report (kit/car.js parkedAtRest), so the car keeps saying it, as at each change
        const t = setInterval(() => { last = {}; car(PARK); }, 300);
        try {
            await wait(1500); assert((await ask({ tap: 'freeze:check' })).ok, 'not offered in Park');
            const ms = await until('cleared', 2700, dark), g = await until('the window given back', 6000, gone); await wait(3000); assert(gone());
            const b = await until('M8 back', 8000, shows); return 'cleared after ' + ms + ' ms, window given back ' + (ms + g) + ' ms, M8 back ' + (ms + g + 3000 + b) + ' ms after the tap';
        } finally { clearInterval(t); }
    });
    await test('Stock again, also after a restart', async () => {
        await ask({ tap: 'tab:look' }); assert((await ask({ tap: 'look:off' })).ok); const ms = await until('cleared', 500, gone);
        app.kill('SIGKILL'); await wait(300); await boot(); car(CRUISE); await wait(3000); assert(gone()); assert.strictEqual((await ask({ ask: 1 })).picked, "BMW's own"); return 'given back after ' + ms + ' ms';
    });
    app.kill('SIGKILL');
    console.log(process.version + ' ' + path.basename(process.argv[2]) + ': ' + (failed ? failed + ' failed' : 'all passed'));
    process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e.stack); process.exit(1); });
