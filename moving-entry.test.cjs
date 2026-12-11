'use strict';
const assert = require('assert'), path=require('path'), fs=require('fs'), E=require('events'), os=require('os');
const stage=path.resolve('dist/rawnaz_m340i_m8'), src=stage+'/source/javascript';
const hu=require('./kit/tools/hu-stub').headUnit(stage,{dataDir:fs.mkdtempSync(path.join(os.tmpdir(),'m8-bench-')),live:true,image:()=>Promise.resolve()});
const Page=require(src+'/page'), Render=require(src+'/cluster_render_client').ClusterRender;
let page, sessions=[], layers=[], drops=0, closed=0, preHello=false;
const start=Page.prototype.start;
Page.prototype.start=function(){page=this;return start.call(this)};
Render.prototype.connect=function(){assert.strictEqual(this.app,'rawnaz_m340i_m8');this.sock=new E();this.sock.destroy=()=>{};sessions.push(this);if(!preHello){this.backend='id7';this.targets='map:1088x480';this.ready=true;this.emit('ready')}};
const effect=Render.prototype.effect;
Render.prototype.effect=function(o){layers.push(o);return effect.call(this,o)};
const drop=Render.prototype.drop;
Render.prototype.drop=function(ref){drops++;return drop.call(this,ref)};
const close=Render.prototype.close;
Render.prototype.close=function(){closed++;return close.call(this)};
hu.settings.set('demo','off');hu.settings.set('byMode',true);hu.settings.set('inSport','m8');hu.settings.set('hudLayout','m8');hu.start();
const gear=g=>hu.feed('de.bmw.infrastructure.VehicleInformation','DataPowerTrain2',{statusGearSelectionDrive:g});
const speed=v=>hu.feed('de.bmw.infotainment.vehicle.Vehicle2','statusCarSpeed2',{speedVehicleCentreOfGravity:v});
const rpm=v=>hu.feed('de.bmw.infotainment.vehicle.CDS','statusEngineSpeed2',{actualValueRPMEngineCrankshaft:v});
const Hud = require(src+'/hud');
const levels = [];
const expiry = [];
Render.prototype.uniform = function(ref, name, values) {
    (name === 'u_level' ? levels : expiry).push(values[0]);
};
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
async function checkMoving() {
    assert(page);
    assert.strictEqual(sessions.length, 0);
    assert.strictEqual(page.hud.supportsContinuousMap({backend:'id7',targets:'map:1088x480'}),false);
    // Only this process's fake renderer qualifies. No physical identification is inferred from its size.
    page.hud.supportsContinuousMap = c => sessions.indexOf(c) >= 0;
    const choose = () => page.chooseLayout(page.lookKey(),'m8');
    const arm = () => { gear(3); speed(0); rpm(3200); choose(); };
    arm();
    assert.strictEqual(layers.length,1);
    gear(6);
    for (const pair of [[18,1800],[45,3200],[45,1800],[32,1200],[10,900],[0,800]]) {
        speed(pair[0]*64); rpm(pair[1]*4);
        await wait(200);
        assert(Math.abs(levels[levels.length-1]*8000-pair[1]) < 100);
        assert.strictEqual(drops,0);
    }
    // Remain armed beyond the parked timer with actual new samples, including a genuine zero.
    for(let i=0;i<21;i++){speed(0);rpm(3200);await wait(500);}
    assert.strictEqual(drops,0);
    assert(expiry[expiry.length-1]>10);
    assert.strictEqual(layers.length,1);
    assert.strictEqual(layers[0].target,'map');
    assert.deepStrictEqual([layers[0].x,layers[0].y,layers[0].w,layers[0].h],[500,180,88,120]);
    assert(!layers[0].exclusive && !layers[0].contend && !layers[0].guide_hold && layers[0].yield);
    // RPM activity cannot refresh the independent speed reading.
    for(let i=0;i<6;i++){rpm(3200);await wait(200);}
    assert.strictEqual(drops,1);
    speed(0);assert.strictEqual(layers.length,1);
    arm();rpm(65535);assert.strictEqual(drops,2);
    arm();speed(65535);assert.strictEqual(drops,3);
    arm();sessions[sessions.length-1].sock.emit('close');assert.strictEqual(drops,4);
    sessions[sessions.length-1].emit('ready');assert.strictEqual(layers.length,4);
    arm();sessions[sessions.length-1].emit('target','map','waiting','stock');assert.strictEqual(drops,5);
    arm();page.chooseLayout(page.lookKey(),'off');assert.strictEqual(drops,6);
    assert.strictEqual(closed,6);
    console.log('PASS Node 8 packaged entry: acceleration, lift at steady speed, brake, zero, >10 s, expiry, invalid RPM/speed, disconnect, stock contention, Off and no rearm');
}
setTimeout(()=>checkMoving().then(()=>process.exit(0),e=>{console.error(e.stack);process.exit(1)}),350);
