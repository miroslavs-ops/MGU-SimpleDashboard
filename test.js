'use strict';
const assert=require('assert').strict;
const {Telemetry}=require('./dist/simple_dashboard/source/javascript/telemetry');
const {check}=require('./dist/simple_dashboard/source/javascript/kit/readonly-diag');
const base='./dist/simple_dashboard/source/javascript/';
const {fields}=require(base+'profile'),C=require(base+'catalog'),S=require(base+'car-signals');
const spec=require('./apps/simple_dashboard/app.json');
const values={'5853':'3840','F470':'0000001400','F433':'64','6000':'79','F40F':'4C','F45C':'8E'};
for(const group of Object.values(fields))for(const c of group){
    assert(!c.obd && !/^(586A|4300|4807|4402|580F|4205|4201|4650|4352|DA2E)$/.test(c.did));
    if(c.monitor)values[c.did]='0c0000030000ffff';
    else if(!values[c.did]){
        const b=Buffer.alloc(c.at+c.bytes);
        b.writeUIntBE(Math.max(0,Math.round((Math.max(c.min,Math.min(1,c.max))-c.offset)/c.factor)),c.at,c.bytes);
        values[c.did]=b.toString('hex');
    }
}
let response;const requests=[],handlers={},active=new Set();
const signals={
    watch:async (iface,id,h)=>{Object.assign(handlers,h);active.add(iface);return {shutdown:()=>active.delete(iface)};},
    proxy:async ()=>({}),onAvailable:async (p,cb)=>cb(true),
    on:async (p,n,cb)=>{assert.equal(n,'sendTasuResponse');response=cb;},
    call:async (p,n,args)=>{
        assert.equal(n,'sendTasuRequest');
        const id=args.udsData.toString('hex').toUpperCase();
        requests.push([args.targetAddress,args.serviceID,id]);
        const ecu=args.targetAddress;
        const frame=Buffer.concat([Buffer.from([0,0,0,0,0,0,ecu,0,0,0x62]),args.udsData,Buffer.from(values[id],'hex')]);
        response({udsResponse:frame});
        return 'NO_ERROR';
    }
};

async function test(){
    const t=new Telemetry({signals,settings:{get:()=>false},log:console});
    t.start();
    for(const [iface,p] of Object.entries(t.native.sources))
        for(const f in p.h)assert(spec.signals[iface][f],iface+'.'+f);
    assert.equal(requests.length,0);
    for(let i=0;i<6;i++)await t.tick();
    const d=t.data();
    assert.equal(d.voltage,14.4); assert.equal(d.boost,null);
    t.samples.pressure.v=1650;assert.equal(t.data().boost,0.65);
    t.samples.pressure.v=1600;assert.equal(t.data().boost,0.6);
    assert.equal(d.oil,102);assert.equal(d.gearbox,81);assert.equal(d.iat,36);
    t.samples.baro.end=0;assert.equal(t.data().boost,null);
    t.reset();
    const keys=Object.keys(C.items);
    await t.tick(keys);
    for(const [iface,f,v] of S.demo(Object.assign(C.demo(5000),{gear:5,throttle:0.4}),5000,{}))if(handlers[f])handlers[f](v);
    handlers.statusSwitchDriveDynamicSport2({displayBoostPressure:75});
    handlers.basicDataSet({valueTemperatureTransmissionOil:110});
    handlers.basicDataSet({valueTemperatureTransmissionOil:112});
    assert.equal(t.data().gearLabel,'5');
    handlers.dataDisplayGearbox({displayProgramGearbox:1});
    assert.equal(t.data().gearMode,'S');
    handlers.dataDisplayGearbox({displayProgramGearbox:2});
    assert.equal(t.data().gearMode,'M');
    handlers.statusGearboxDrive({statusActualStageDrive:4,statusActualGearDrive:10,selectorMode:'SPORT'});
    assert.equal(t.data().gearLabel,'8');assert.equal(t.data().gearMode,'S');
    handlers.statusGearboxDrive({statusActualStageDrive:1});
    assert.equal(t.data().gearLabel,'P');assert.equal(t.data().gearMode,'');
    const before=requests.length;
    for(let i=0;i<40;i++)await t.tick(keys);
    const live=t.data();
    assert.equal(live.rpm,2400);assert.equal(live.coolant,94);assert.equal(live.gearbox,64);
    assert.equal(live.boost,0.75);assert.deepEqual(live.miss,[3,3,3,3,3,3]);
    assert(!requests.slice(before).some(x=>['F45C','6000','F470','5814'].includes(x[2])));
    for(const k of keys)assert([].concat(live[k]).every(Number.isFinite),k);
    assert.equal(keys.length,41);assert(t.journal(keys).every(x=>x.source));
    const sent=requests.length;
    for(const sid of [1,6,0x10,0x11,0x14,0x27,0x2e,0x2f,0x31,0x3e])
        assert.throws(()=>t.reader.diag.physical(18,sid,[0x58,0x53]));
    for(const c of [{ecu:18,did:'FFFF'},{ecu:24,did:'5853'},{ecu:18,obd:'0C'}])
        assert.equal(await t.reader.read(c),null);
    assert.equal(requests.length,sent);
    assert(requests.every(([ecu,sid])=>[18,24].includes(ecu)&&sid===34));
    values['5853']='FFFF';assert.equal(await t.reader.read(fields.voltage[0]),null);
    t.reset();handlers.statusEngineSpeed2({actualValueRPMEngineCrankshaft:4000});
    assert.equal(t.data().rpm,null);
    console.log('PASS 41 live paths, SOME/IP priority, modes, UDS whitelist, stale data and reset');
}
test().catch(e=>{console.error(e);process.exitCode=1;});


