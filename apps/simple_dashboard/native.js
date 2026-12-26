'use strict';
const fs=require('fs'),path=require('path');
const SIG=require('./car-signals');
const Car=require('./kit/car');
const {STAGES,PROGRAMS,modeOf}=require('./selector');
const {Program}=require('./program');
const {scaling}=require('./profile');
const limits={rpm:[0,12000],coolant:[-40,160],oil:[-40,170],gearbox:[-40,160],boost:[-1,4],
    outside:[-50,60],speed:[0,450],pedal:[-2,102],torque:[-1024,1024]};
const number=Number.isFinite;
class Native {
    constructor(ctx){
        this.ctx=ctx;
        this.sources={};
        this.trust={};
        this.first={};
        if(ctx.dataDir){
            this.file=path.join(ctx.dataDir,'verified-signals.json');
            try{const x=JSON.parse(fs.readFileSync(this.file,'utf8'));if(x && typeof x==='object')this.trust=x;}catch(e){}
        }
        this.program=new Program({steady:()=>ctx.settings.get('programSteady')===true});
        this.reset();
    }
    reset(){
        this.samples={};
        this.still=0;
        this.zero={gLong:{n:0,z:0},gLat:{n:0,z:0}};
        this.guess=new Car.GearGuess();
        this.program.set(null);
        this.direct=false;
        this.select(new Set());
    }
    // As in M Vitals, do not trust a value which may be an unfilled constant.
    moved(key,n,threshold){
        if(!number(n)) return false;
        if(this.trust[key]===true) return true;
        if(this.first[key]===undefined) this.first[key]=n;
        if(Math.abs(this.first[key]-n)<threshold-1e-8) return false;
        this.trust[key]=true;
        if(this.file) try{fs.writeFileSync(this.file,JSON.stringify(this.trust));}catch(e){this.ctx.log.warn(String(e));}
        return true;
    }
    put(k,v,source,ttl=4000){
        if(v==null || (typeof v==='number'&&!number(v)) || (limits[k] && (v<limits[k][0]||v>limits[k][1]))){
            delete this.samples[k]; return;
        }
        this.samples[k]={v,source,end:Date.now()+ttl};
    }
    get(k){
        const s=this.samples[k];
        return s && s.end>Date.now()?s.v:null;
    }
    start(){
        const add=(iface,field,keys,fn)=>{
            const p=this.sources[iface] || (this.sources[iface]={keys:new Set(),h:{}});
            keys.forEach(k=>p.keys.add(k));
            const prev=p.h[field];
            p.h[field]=v=>{if(prev)prev(v);fn(v||{});};
        };
        add('de.bmw.infotainment.vehicle.Vehicle','statusNewCurrentUnitsStatusExt',['gear'],v=>{
            SIG.units.press=SIG.pressUnitOf(v.unitOfMeasurementAirPressure);
            this.tempUnit=({1:'C',2:'F',C:'C',F:'F'})[v.unitOfMeasurementTemperature];
        });
        const ids=['rpm','coolant','oil','torque','speed','gLong','gLat','outside','tank','range','steer','pedal','boost',
            'pFL','pFR','pRL','pRR','tFL','tFR','tRL','tRR'];
        for(const id of ids){
            const item=SIG.ITEMS[id];
            const keys=[id];
            if(id==='rpm'||id==='speed') keys.push('gear');
            for(const alt of [{}].concat(item.alt||[])){
                const src=Object.assign({},item,alt);
                add(src.i,src.f,keys,v=>this.signal(id,item,src,v));
            }
        }
        const fes=SIG.ITEMS.boost.i;
        add(fes,'statusVehicleDynamicEngine',['power'],v=>{
            if(this.direct)return;
            const pct=v.displaySportEnginePower;
            const max=Number(this.ctx.settings.get('maxPower'))||285;
            this.put('power',Number.isInteger(pct)&&pct>=0&&pct<=100?pct*max/100*1.35962:null,'FES %',5000);
        });
        add(fes,'displaySportPowertrain',['power'],v=>{
            const raw=v.displaySportPowerPowertrain;
            if(Number.isInteger(raw)&&raw>0&&raw<4095){
                this.direct=true;
                this.put('power',Math.max(0,raw-2047)*1.35962,'FES kW',5000);
            }else if(this.direct)delete this.samples.power;
        });
        add('de.bmw.infrastructure.analytics.BasicDataSet','basicDataSet',['gearbox'],v=>{
            const raw=v.valueTemperatureTransmissionOil,c=scaling.gearboxTemp;
            const n=number(raw)&&raw!==c.invalid?raw*c.factor+c.offset:null;
            if(n===null){delete this.samples.gearbox;return;}
            if(n>=-40 && n<=160 && this.moved('gearbox',n,1)) this.put('gearbox',n,'BasicDataSet',30000);
        });
        const vi='de.bmw.infrastructure.VehicleInformation';
        add(vi,'statusGearboxDrive',['gear'],v=>{
            const stage=STAGES[v.statusActualStageDrive],gear=Car.gearOf(v.statusActualGearDrive);
            this.put('primary',stage||gear!=null?{stage,gear}:null,'statusGearboxDrive',10000);
            this.put('mode',modeOf(v),'statusGearboxDrive',10000);
        });
        add(vi,'DataPowerTrain2',['gear'],v=>this.put('secondary',Car.selectionOf(v.statusGearSelectionDrive),'DataPowerTrain2',10000));
        add('de.bmw.infotainment.misc.MDrive','dataDisplayGearbox',['program'],v=>{
            this.program.set(PROGRAMS[v.displayProgramGearbox]||null);
            this.put('program',this.program.raw,'MDrive',Infinity);
        });
        add(...Car.DISPLAY_GEAR,['gear'],v=>this.put('cluster',Car.displayGearOf(v),'Powertrain',5000));
        add(...Car.DATA_GEAR,['gear'],v=>this.put('display',Car.dataGearOf(v.currentGear),'DisplayDataServer',5000));
    }
    signal(id,item,src,v){
        const raw=v[src.m],source=src.i.split('.').pop();
        let n=SIG.value(item,src,v).n;
        const pressure=/^p[A-Z]/.test(id),temperature=/^t[A-Z]/.test(id);
        if(pressure && number(n)){
            if(!SIG.units.press){
                const p=raw/10;
                this.psi=p>=7 && p<60;
                n=p>=60?p/100:this.psi?p/14.5038:p;
            }
            if(n<0.5||n>6)n=null;
        }
        if(temperature && number(raw) && raw!==65535 && (this.tempUnit?this.tempUnit==='F':this.psi)) n=(raw-72)*5/9;
        if(temperature && (n< -40 || n>150))n=null;
        if(!number(n)){delete this.samples[id];return;}
        if(id==='boost' && (n< -1||n>4||!this.moved('boostFes',n,0.03)))return;
        if(id==='torque')n=Math.max(0,n);
        if(id==='speed')this.still=n<0.5?this.still||Date.now():0;
        if(this.zero[id]){
            const z=this.zero[id];
            if(this.still && Date.now()-this.still>2000 && this.get('speed')!==null && Math.abs(n)<=1){
                z.n=Math.min(50,z.n+1); z.z+=(n-z.z)/z.n;
            }
            n-=z.z;
        }
        const slow=pressure||temperature||['tank','range','outside'].includes(id);
        this.put(id,n,source,slow?30000:id==='oil'||id==='coolant'?15000:3000);
        if(id==='speed'||id==='rpm'){
            const guess=this.guess.feed(this.get('rpm'),this.get('speed'));
            this.put('estimate',guess && guess<=8?{gear:guess}:null,'RPM / km/h',1500);
        }
    }
    gear(){
        const primary=this.get('primary');
        const parked=primary && /^[PRN]$/.test(primary.stage);
        const key=parked?'primary':['primary','secondary','cluster','display','estimate'].find(k=>{
            const s=this.get(k);
            return s && (/^[PRN]$/.test(s.stage)||s.gear===-1||(s.gear>=1&&s.gear<=8));
        });
        const s=this.get(key)||{};
        const label=/^[PRN]$/.test(s.stage)?s.stage:s.gear===-1?'R':s.gear?String(s.gear):'';
        const mode=this.get('mode'), prog=this.get('program')&&this.program.value;
        const explicit=/^[DSM]$/.test(mode)?mode:null;
        const forward=/^[1-8]$/.test(label)||(!label&&primary&&primary.stage==='D');
        return {gearLabel:label||(forward?(explicit||prog||'D'):''),gearMode:forward?(explicit||prog||'D'):'',
            gearEstimated:key==='estimate',gearSource:key?this.samples[key].source:forward?'statusGearboxDrive':'--',
            modeSource:!forward?'--':explicit?'statusGearboxDrive':prog?'MDrive':'D (domyślnie)'};
    }
    select(needed){
        for(const iface of Object.keys(this.sources)){
            const p=this.sources[iface],on=Array.from(p.keys).some(k=>needed.has(k));
            if(on&&!p.sub){
                const ms=SIG.POLL[iface];
                const token=p.token={};
                const h={};
                for(const f of Object.keys(p.h))h[f]=v=>{if(p.token===token)p.h[f](v);};
                p.sub=this.ctx.signals.watch(iface,'1',h,this.ctx.log,ms?{pollMs:ms}:undefined)
                    .catch(e=>this.ctx.log.warn(String(e)));
            }else if(!on && p.sub){
                p.token=null;
                p.sub.then(s=>s&&s.shutdown&&s.shutdown()).catch(e=>this.ctx.log.warn(String(e)));
                p.sub=null;
            }
        }
    }
}
module.exports=Native;
