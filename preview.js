'use strict';
const fs=require('fs'),path=require('path'),assert=require('assert').strict;
const {headUnit}=require('./kit/tools/hu-stub');
const stage=path.resolve('dist/simple_dashboard'),out=path.resolve('preview080');
fs.mkdirSync(out,{recursive:true});
const C=require(stage+'/source/javascript/catalog');
let frame,targets=[],sheet;
const hu=headUnit(stage,{fresh:true,dataDir:out,image:async(name,cv)=>{frame=Buffer.isBuffer(cv)?cv:cv.png();}});
const canvas=hu.ctx.canvas;
hu.ctx.canvas=(w,h)=>{const cv=canvas(w,h);cv.own=true;targets=[];cv.target=(x,y,w,h,run,key)=>targets.push({key,run});return cv;};
hu.ctx.sheet=sh=>{sheet=sh;return false;};
hu.ui.text=async()=>{};
const save=name=>fs.writeFileSync(path.join(out,name+'.png'),frame);
const read=()=>JSON.parse(fs.readFileSync(path.join(out,'tiles.json')));
async function open(i){
    assert.equal(targets.length,6);
    targets[i].run();
    await hu.loopFn();
}
async function take(pred){
    const i=sheet.rows().findIndex(pred);
    assert.ok(i>=0);
    for(let n=0;n<i;n++) sheet.move(1);
    await hu.handlers.BTN_EDIT();
}
async function set(i,key){
    await open(i);
    await take(r=>r.group===C.items[key].group);
    await take(r=>r.key===key);
    assert.equal(read()[i],key);
}
async function run(){
    hu.start();
    await new Promise(resolve=>setImmediate(resolve));
    hu.settings.set('resetTiles',true);
    assert.deepEqual(read(),C.defaults);
    await hu.loopFn();
    save('default');
    await open(1);
    save('groups');
    await take(r=>r.group===3);
    save('fuel');
    await hu.handlers.BTN_RESET();
    await take(r=>r.clear);
    assert.equal(read()[1],null);
    save('empty');
    await open(1);
    assert.ok(!sheet.rows().some(r=>r.clear));
    await hu.handlers.BTN_RESET();
    await set(0,'boost');
    await set(1,'oilPressure');
    await set(2,'angles');
    await set(3,'miss');
    await set(4,'tyreP');
    await set(5,'tyreT');
    save('multi');
    const slots=read();
    delete require.cache[require.resolve(stage+'/source/javascript/app.js')];
    const other=headUnit(stage,{fresh:true,dataDir:out,image:async()=>{}});
    other.start();
    await other.handlers.BTN_REPORT();
    assert.deepEqual(JSON.parse(fs.readFileSync(path.join(out,'dashboard-report.json'))).slots,slots);
    console.log('PASS: layout restored after restart');
    for(let i=0;i<6;i++) {await open(i);await take(r=>r.clear);}
    for(const k of Object.keys(C.items)){
        await set(0,k);
        await open(0);
        await take(r=>r.clear);
    }
    hu.settings.set('resetTiles',true);
    await hu.loopFn();
    assert.deepEqual(read(),C.defaults);
    console.log('PASS 41 choices, clear, move, back, restore, custom layout',slots);
}
run().then(()=>process.exit(0)).catch(e=>{console.error(e);process.exit(1);});
