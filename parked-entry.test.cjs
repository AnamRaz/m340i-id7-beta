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
async function check(){
 assert(page);assert.strictEqual(sessions.length,0);
 const choose=()=>page.chooseLayout(page.lookKey(),'m8');
 choose();assert.strictEqual(sessions.length,0);
 gear(3);speed(0);rpm(3200);choose();assert.strictEqual(layers.length,1);
 assert.strictEqual(layers[0].target,'map');assert.strictEqual(layers[0].time_fps,10);assert(!layers[0].time);assert.deepStrictEqual([layers[0].x,layers[0].y,layers[0].w,layers[0].h],[500,180,88,120]);assert(!layers[0].contend&&!layers[0].guide_hold&&!layers[0].exclusive&&layers[0].yield);
 gear(4);assert.strictEqual(drops,1);gear(3);assert.strictEqual(sessions.length,1);
 choose();speed(320);assert.strictEqual(drops,2);speed(0);assert.strictEqual(sessions.length,2);
 choose();page.chooseLayout(page.lookKey(),'off');assert.strictEqual(drops,3);
 choose();sessions[3].sock.emit('close');assert.strictEqual(drops,4);sessions[3].emit('ready');assert.strictEqual(layers.length,4);
 preHello=true;choose();sessions[4].sock.emit('close');sessions[4].emit('ready');assert.strictEqual(layers.length,4);preHello=false;
 choose();
 for (let i=0;i<22;i++) {
   gear(3);speed(0);rpm(3200);
   await new Promise(resolve=>setTimeout(resolve,500));
 }
 assert.strictEqual(drops,4);
 // Silence from the selector must end the layer even with continued live RPM and speed.
 for (let i=0;i<4;i++) {
   speed(0);rpm(3200);
   await new Promise(resolve=>setTimeout(resolve,300));
 }
 assert.strictEqual(drops,5);assert.strictEqual(closed,6);
 console.log('PASS packaged stationary validation beyond 10s, Park silence, movement, Off, invalid gear and renderer loss');
 process.exit(0);
}
setTimeout(()=>check().catch(e=>{console.error(e.stack);process.exit(1)}),350);
