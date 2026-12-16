'use strict';
/**
 * The theme picker on the built package itself: node selector.test.cjs <package.tgz> [<older package.tgz>]
 *
 * Unpacks the .tgz the Store serves, opens the app in the kit's head-unit stub and presses the page's own touch
 * targets. Each session is a process of its own over one data folder, so "restart" is a real one: nothing but
 * settings.json carries over. With an older package, the same choice is also made there first, then updated.
 * Node 8.16.2 is the car's. The renderer and the car's signals are fakes: this says nothing about the glass.
 */
const assert = require('assert'), fs = require('fs'), os = require('os'), path = require('path'), zlib = require('zlib');
const { spawnSync } = require('child_process');

/* ---------- one session (child process): argv = session <stage> <data folder> <steps as JSON> ---------- */
function session(stage, dataDir, steps) {
    const E = require('events'), js = path.join(stage, 'source', 'javascript');
    const quiet = { info() {}, debug() {}, warn() {}, error: (...a) => console.error(...a) };
    const hu = require('./kit/tools/hu-stub').headUnit(stage, { dataDir, live: true, log: quiet, image: (n, cv) => { if (process.env.PAGE_PNG && cv.png) fs.writeFileSync(process.env.PAGE_PNG, cv.png()); return Promise.resolve(); } });      // PAGE_PNG: a look by eye
    const Page = require(js + '/page'), Render = require(js + '/cluster_render_client').ClusterRender;
    let page = null, layers = 0;
    const start = Page.prototype.start;
    Page.prototype.start = function () { page = this; return start.call(this); };
    Render.prototype.connect = function () {
        this.sock = new E(); this.sock.destroy = () => {};
        this.backend = 'id7'; this.targets = 'map:1088x480'; this.ready = true; this.emit('ready');
    };
    Render.prototype.effect = function (o) { layers++; assert.strictEqual(o.target, 'map'); return 1; };
    Render.prototype.uniform = Render.prototype.drop = Render.prototype.close = function () {};
    if (hu.settings.get('demo') === 'on') hu.settings.values.demo = 'off';      // the stub's first run, not the car's
    hu.start();
    const draw = () => {
        const texts = [], canvas = page.ctx.canvas;
        let cv;
        page.ctx.canvas = (w, h) => {
            cv = canvas(w, h);
            const text = cv.text;
            cv.text = function (s, x, y, size, c, o) { texts.push({ s: String(s), x, y, size, w: cv.textWidth(String(s), size, o || {}) }); return text.apply(this, arguments); };
            if (!cv.targets) { cv.targets = []; cv.target = function (x, y, w2, h2, run, key) { this.targets.push({ run, key: String(key) }); return this; }; }
            return cv;
        };
        try { page.render(); } finally { page.ctx.canvas = canvas; }
        return { texts, targets: cv.targets };
    };
    const seen = () => {
        const { texts } = draw(), big = texts.find((t) => t.size === 34);
        const note = texts.find((t) => big && t.x === big.x && t.y === big.y + 26);
        let file = {};
        try { file = JSON.parse(fs.readFileSync(path.join(dataDir, 'settings.json'), 'utf8')); } catch (e) { /* nothing saved yet */ }
        return { title: page.ctx.spec.title, picked: big && big.s, note: note && note.s, noteEnd: note && note.x + note.w, saved: file.hudLayout, tab: page.tabValue('look'), layers, texts: texts.map((t) => t.s) };
    };
    const feed = (gear, speed, rpm) => {
        hu.feed('de.bmw.infrastructure.VehicleInformation', 'DataPowerTrain2', { statusGearSelectionDrive: gear });
        hu.feed('de.bmw.infotainment.vehicle.Vehicle2', 'statusCarSpeed2', { speedVehicleCentreOfGravity: speed });
        hu.feed('de.bmw.infotainment.vehicle.CDS', 'statusEngineSpeed2', { actualValueRPMEngineCrankshaft: rpm });
    };
    const wait = (ms) => new Promise((done) => setTimeout(done, ms));
    (async () => {
        await wait(300);
        const out = [];
        for (const s of steps) {
            if (s[0] === 'tap') {
                const t = draw().targets.filter((x) => x.key === s[1]).pop();
                assert(t, 'nothing to tap: ' + s[1]);
                t.run();
            } else if (s[0] === 'feed') feed(s[1], s[2], s[3]);
            else if (s[0] === 'set') hu.settings.set(s[1], s[2]);
            else if (s[0] === 'mode') hu.feed('de.bmw.infotainment.drivingexcitement.FES', 'statusFESVehicleDynamicSwitchHMI', { actualValueModeDrivingExperience: s[1] });
            else if (s[0] === 'refuse') Render.prototype.connect = function () { this.sock = null; };       // cluster-render is not there
            else if (s[0] === 'reopen') { hu.ui.home(); hu.ui.open('MAIN'); }
            else if (s[0] === 'drive') for (let t = 0; t < s[4]; t += 100) { feed(s[1], s[2], s[3]); await wait(100); }     // signals for that many ms
            out.push(seen());
        }
        if (process.env.PAGE_PNG) await wait(700);
        fs.writeSync(1, '\n@@' + JSON.stringify(out) + '\n');
        process.kill(process.pid, 'SIGKILL');           // as an iDrive restart: no goodbye
    })().catch((e) => { console.error(e.stack); process.exit(1); });
}

/* ---------- the parent ---------- */
/** The OAP package (package/...) as the stage folder the kit's stub reads (source/...). */
function unpack(tgz) {
    const to = fs.mkdtempSync(path.join(os.tmpdir(), 'm8-pkg-')), b = zlib.gunzipSync(fs.readFileSync(tgz));
    let files = 0;
    for (let at = 0; at + 512 <= b.length && b[at];) {
        const str = (o, n) => b.toString('utf8', at + o, at + o + n).replace(/\0[\s\S]*$/, '');
        const size = parseInt(str(124, 12), 8) || 0, type = str(156, 1), name = (str(345, 155) ? str(345, 155) + '/' : '') + str(0, 100);
        if (type === '0' || type === '') {
            assert(/^package\//.test(name) && name.indexOf('..') < 0, 'unexpected path ' + name);
            const f = path.join(to, 'source', name.slice(8));
            path.relative(to, path.dirname(f)).split(path.sep).reduce((d, p) => { d = path.join(d, p); if (!fs.existsSync(d)) fs.mkdirSync(d); return d; }, to);
            fs.writeFileSync(f, b.slice(at + 512, at + 512 + size)); files++;
        }
        at += 512 + Math.ceil(size / 512) * 512;
    }
    assert(files > 50, 'not an app package');
    assert(!fs.existsSync(path.join(to, 'source', 'node_modules')), 'the package must not carry an SDK');
    return to;
}
const dataFolder = () => fs.mkdtempSync(path.join(os.tmpdir(), 'm8-data-'));
function run(stage, data, steps) {
    const r = spawnSync(process.execPath, [__filename, 'session', stage, data, JSON.stringify(steps)], { encoding: 'utf8', cwd: __dirname });
    const m = /\n@@(.*)\n/.exec(r.stdout);
    if (!m) throw new Error('session failed: ' + r.stderr + r.stdout);
    return JSON.parse(m[1]);
}

const PARK = 3, DRIVE = 6, RUNNING = 3200;
function cases(pkg, older) {
    const M8 = 'M8', STOCK = "BMW's own";
    const look = (s, name, why) => { assert.strictEqual(s.picked, name, why + ': the page marks "' + s.picked + '", saved is "' + s.saved + '"'); assert.strictEqual(s.tab, name, why + ' (tab)'); };
    return [
        ['clean install starts on Stock', () => { const s = run(pkg, dataFolder(), [['look']])[0]; look(s, STOCK, 'first start'); assert.strictEqual(s.layers, 0); }],
        ['Stock -> M8 -> reopen -> restart -> M8 -> Stock -> restart', () => {
            const d = dataFolder();
            let s = run(pkg, d, [['tap', 'look:m8'], ['reopen']]);
            look(s[0], M8, 'after the tap'); assert.strictEqual(s[0].saved, 'm8'); look(s[1], M8, 'after reopening');
            s = run(pkg, d, [['look'], ['tap', 'look:m8'], ['tap', 'look:off']]);
            look(s[0], M8, 'after a restart'); look(s[1], M8, 'M8 tapped again'); look(s[2], STOCK, 'back to Stock'); assert.strictEqual(s[2].saved, 'off');
            look(run(pkg, d, [['look']])[0], STOCK, 'Stock after a restart');
        }],
        ['the same from the Theme list and All settings', () => {
            let s = run(pkg, dataFolder(), [['tap', 'set:hudLayout'], ['tap', 'pick:hudLayout:m8']]); look(s[1], M8, 'Theme list');
            s = run(pkg, dataFolder(), [['set', 'hudLayout', 'm8']]); look(s[0], M8, 'All settings');
        }],
        ['a drive mode with its own theme still decides', () => {
            const d = dataFolder(), SPORT = 1, COMFORT = 4;
            const s = run(pkg, d, [['set', 'byMode', true], ['mode', SPORT], ['tap', 'look:m8'], ['mode', COMFORT], ['mode', SPORT], ['tap', 'look:off']]);
            look(s[2], M8, 'M8 tapped in Sport'); assert.strictEqual(s[2].saved, 'off', 'the plain theme is left alone');
            look(s[3], STOCK, 'Comfort has its own'); look(s[4], M8, 'back in Sport'); look(s[5], STOCK, 'Stock tapped in Sport');
        }],
        ['older install updated in place', () => {
            if (!older) return 'skipped, no older package given';
            const d = dataFolder();
            const was = run(older, d, [['set', 'units', 'metric'], ['tap', 'look:m8']]).pop(); assert.strictEqual(was.saved, 'm8');
            look(run(pkg, d, [['look']])[0], M8, 'after the update');
            assert.strictEqual(JSON.parse(fs.readFileSync(path.join(d, 'settings.json'), 'utf8')).units, 'metric', 'the other settings stay');
        }],
        ["0.37.1's saved M8 is kept", () => {
            const d = dataFolder();
            fs.writeFileSync(path.join(d, 'settings.json'), JSON.stringify({ hudLayout: 'm340i_m8', units: 'metric' }));
            const s = run(pkg, d, [['look']])[0]; look(s, M8, "0.37.1's name for M8"); assert.strictEqual(s.saved, 'm8'); assert.strictEqual(s.layers, 0);
        }],
        ['the parked safeguards are as before', () => {
            const d = dataFolder();
            let s = run(pkg, d, [['tap', 'look:m8'], ['feed', DRIVE, 64 * 30, RUNNING], ['tap', 'look:m8']]); assert.strictEqual(s[2].layers, 0, 'moving: no layer'); look(s[2], M8, 'moving');
            s = run(pkg, d, [['feed', PARK, 0, RUNNING], ['tap', 'look:m8']]);
            assert.strictEqual(s[0].layers, 0, 'a saved M8 draws nothing by itself'); assert.strictEqual(s[1].layers, 1, 'a tap in Park draws the tach');
        }],
        ['what is not showing says so', () => {
            const s = run(pkg, dataFolder(), [['tap', 'look:m8'], ['tap', 'look:gt3'], ['feed', PARK, 0, RUNNING], ['tap', 'look:m8'], ['refuse'], ['tap', 'look:m8']]);
            assert(/Saved.*stock cluster.*Park/i.test(s[0].note), 'M8 without Park: ' + s[0].note);
            look(s[1], 'GT3', 'a theme without a drawing'); assert(/not available/i.test(s[1].note), 'GT3: ' + s[1].note);
            assert(/tach sent/i.test(s[3].note), 'M8 in Park: ' + s[3].note);
            assert(/did not take/i.test(s[5].note), 'cluster-render gone: ' + s[5].note); look(s[5], M8, 'cluster-render gone');
            s.forEach((x) => assert(x.noteEnd <= 1584, 'the note runs off the page: ' + x.note + ' ' + x.noteEnd));
        }],
    ];
}
if (process.argv[2] === 'session') session(process.argv[3], process.argv[4], JSON.parse(process.argv[5]));
else {
    const pkg = unpack(path.resolve(process.argv[2])), older = process.argv[3] && unpack(path.resolve(process.argv[3]));
    let failed = 0;
    cases(pkg, older).forEach((c) => { try { const r = c[1](); console.log((r ? 'SKIP ' : 'PASS ') + c[0] + (r ? ': ' + r : '')); } catch (e) { failed++; console.log('FAIL ' + c[0] + '\n     ' + e.message.split('\n')[0]); } });
    console.log(process.version + ' ' + path.basename(process.argv[2]) + ': ' + (failed ? failed + ' failed' : 'all passed'));
    process.exit(failed ? 1 : 0);
}
