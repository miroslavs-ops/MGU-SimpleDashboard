'use strict';
const Native=require('./native');
const {ReadOnlyDiag}=require('./kit/readonly-diag');
const {DidReader}=require('./kit/dids');
const {fields}=require('./profile');
const C=require('./catalog');
const allowed=new Set();
for(const k of Object.keys(fields))for(const c of fields[k])allowed.add(c.ecu+':'+parseInt(c.did,16));
const slow=/^(oil|gearbox|baro|voltage|radiator|mis)/;
class Telemetry {
    constructor(ctx){
        this.native=new Native(ctx);
        this.link=new ReadOnlyDiag(ctx.signals,ctx.log,{gapMs:45});
        this.gen=0;
        this.reset();
    }
    start(){this.native.start();}
    reset(){
        this.gen++;
        this.link.cancel();
        this.native.reset();
        this.samples={};this.state={};this.sleep={};this.cursor=0;
        this.reader=new DidReader({physical:(ecu,sid,b,ms,accept)=>{
            if(sid!==0x22 || b.length!==2 || !allowed.has(ecu+':'+(256*b[0]+b[1])))
                throw Error('Outside read profile');
            return this.link.physical(ecu,sid,b,650,accept);
        }});
    }
    needed(keys){
        const out=new Set(['gear','program','voltage']);
        for(const k of keys)if(C.items[k]){
            if(this.native.get(k)!=null)out.add(k);
            else for(const n of C.items[k].needs)out.add(n);
        }
        return Array.from(out);
    }
    async tick(keys=C.defaults){
        const signals=C.demand(keys);
        for(const k of keys)if(C.items[k])signals.add(k);
        this.native.select(signals);
        if(this.busy)return;
        const gen=this.gen;
        this.busy=true;
        try{
            if(!this.initialized){
                await this.link.init();
                this.initialized=true;
            }
            if(gen!==this.gen||!this.link.ready||this.link.parked)return;
            const list=this.needed(keys).filter(k=>fields[k]&&this.native.get(k)==null);
            const now=Date.now();
            for(let i=0;i<list.length;i++){
                const k=list[this.cursor++%list.length];
                const s=this.state[k]||(this.state[k]={index:0,next:0});
                if(now<s.next)continue;
                const c=fields[k][s.index];
                if(this.link.silent(c.ecu)){
                    if(!this.sleep[c.ecu])this.sleep[c.ecu]=now+30000;
                    if(now<this.sleep[c.ecu])continue;
                    this.link.wake(c.ecu);delete this.sleep[c.ecu];
                }
                s.last=c;
                let v;
                if(c.monitor){
                    const records=await this.reader.monitor(c.ecu,c.monitor,true);
                    const r=records&&records.find(x=>x.tid===c.tid&&x.value!==65535);
                    v=r?r.value:null;
                }else v=await this.reader.read(c);
                if(gen!==this.gen)return;
                const end=Date.now();
                if(Number.isFinite(v)){
                    if(c.did!=='DA12'||this.native.moved('DA12',v,1)){
                        this.samples[k]={v,c,end:end+(k==='baro'?75000:slow.test(k)?15000:4500)};
                    }
                    s.next=end+(k==='baro'?60000:slow.test(k)?2000:150);
                }else{
                    s.index=(s.index+1)%fields[k].length;
                    s.next=end+(s.index===0?5000:100);
                }
                break;
            }
        }finally{this.busy=false;}
    }
    read(k){
        const n=this.native.get(k),s=this.samples[k];
        return n!=null?n:s&&s.end>Date.now()?s.v:null;
    }
    data(){
        const d=this.native.gear();
        d.voltage=this.read('voltage');
        const calc={
            boost:(a,b)=>(a-b)/1000,target:(a,b)=>(a-b)/1000,error:(a,b)=>(a-b)/1000,
            oilPressure:(a,b)=>(a-b)/1000,absolute:a=>a/1000,deltaTemp:(a,b)=>a-b,
            power:(a,b)=>a*b/9549*1.35962,afr:a=>a*14.7
        };
        for(const k of Object.keys(C.items)){
            const it=C.items[k],v=this.read(k);
            if(v!=null){d[k]=v;continue;}
            const a=it.needs.map(n=>this.read(n));
            d[k]=it.labels?a:calc[k]&&a.every(Number.isFinite)?calc[k](...a):null;
        }
        if(d.boost!=null && this.native.get('boost')==null &&
            (d.boost< -1 || d.boost>4 || !this.native.moved('boostDme',d.boost,0.03)))d.boost=null;
        return d;
    }
    journal(keys){
        const g=this.native.gear();
        const names={gear:'Bieg',program:'Tryb',voltage:'Napięcie',pressure:'Ciśnienie',actualAbs:'Ciśnienie abs.',
            targetAbs:'Zadane abs.',oilAbs:'Ciśnienie oleju'};
        return this.needed(keys).map(k=>{
            const name=names[k]||(C.items[k]&&C.items[k].label)||k.replace('ign','Zapłon ').replace('mis','Wypadanie ');
            if(k==='gear')return {name,source:g.gearSource,detail:g.gearLabel};
            if(k==='program')return {name,source:g.modeSource,detail:g.gearMode};
            const value=this.read(k);
            if(this.native.get(k)!=null)return {name,source:this.native.samples[k].source,detail:String(+value.toFixed(3))};
            if(!fields[k])return {name,source:'SOME/IP',detail:''};
            const c=value!=null?this.samples[k].c:(this.state[k]||{}).last||fields[k][0];
            const raw=this.reader.raws[c.monitor?this.reader.monitorKey(c.ecu,c.monitor,true):this.reader.key(c)];
            return {name,source:(c.ecu===18?'DME ':'EGS ')+c.did,
                detail:raw&&!raw.ok?raw.why:value!=null?String(+value.toFixed(3))+'  '+(raw?raw.bytes:''):''};
        });
    }
}
module.exports={Telemetry};
