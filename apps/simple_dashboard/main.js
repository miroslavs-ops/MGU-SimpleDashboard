'use strict';
const mgu = require('./kit/mgu');
const G = require('./kit/gauges');
const fs = require('fs');
const path = require('path');
const {Telemetry} = require('./telemetry');
const logo = require('./logo');


const C=require('./catalog');
const {demo}=C;
const {picker}=require('./picker');


const gap=8, height=(G.BOTTOM-G.TOP-2*gap)/3;
const rowY = row => G.TOP+row*(height+gap);
const barX = i => gap+(i%2)*656;

function draw(cv,t,d,peak,slots,edit) {
    const text = cv.text.bind(cv);
    cv.text = (s,...args) => text(String(s).replace(/(\d)\.(\d)/g,'$1,$2'),...args);

    slots.forEach((key,i)=>{
        const x=barX(i),y=rowY(Math.floor(i/2)),it=C.items[key],value=d[key];
        if (!it) G.panel(cv,t,x,y,648,height,'+ Dodaj');
        else if (it.labels) {
            const box=G.panel(cv,t,x,y,648,height,it.label);
            const values=value || it.labels.map(()=>null);
            const total=key==='miss' && values.every(G.isNum) ? 'Razem '+values.reduce((a,b)=>a+b,0) : it.unit;
            cv.text(total,x+624,y+42,25,t.dim,{align:'right',font:'bold'});
            it.labels.forEach((name,j)=>{
                const cx=x+(j+0.5)*648/it.labels.length;
                const n=values[j],str=G.fmt(n,it.decimals);
                const size=Math.min(48,94*48/Math.max(1,cv.textWidth(str,48,{font:'num'})));
                cv.text(str,cx,y+box.h*0.68,size,!G.isNum(n)?t.dim:key==='miss'&&n>0?t.warn:t.text,{align:'center',font:'num'});
                cv.text(name,cx,y+box.h-12,22,t.dim,{align:'center',font:'bold'});
            });
        } else {
            const g=Object.assign({},it,{value});
            if(key==='rpm'||key==='boost') g.peak=peak(key,value);
            G.segBar(cv,t,x,y,648,height,g);
        }
        if(cv.own && cv.target) cv.target(x,y,370,66,()=>edit(i),'tile:'+i);
    });
    const x=1320,w=272,c=x+w/2;
    const center = (s,y,size,color,font) => cv.text(s,c,y,size,color,{font:font||'bold',align:'center'});
    const [badge,gear,volts]=['','Bieg','Napięcie'].map((title,row)=>
        G.panel(cv,t,x,rowY(row),w,height,title));
    logo(cv,c-78,Math.round(badge.y+(badge.h-57)/2));
    if (/^[PRNDSM1-8]$/.test(d.gearLabel)) center((d.gearEstimated?'~':'')+d.gearLabel,gear.y+gear.h*0.68,88,t.text,d.gearEstimated||/^[DSM]$/.test(d.gearLabel)?'bold':'gear');
    ['D','S','M'].forEach((mode,i)=>{
        const active=/^[DSM1-8]$/.test(d.gearLabel) && d.gearMode===mode;
        cv.text(mode,c+(i-1)*53,gear.y+gear.h-12,27,active?t.crit:t.text,{align:'center',font:'bold'});
    });
    center(G.fmt(d.voltage,1),volts.y+volts.h*0.70,57,G.isNum(d.voltage)?t.text:t.dim,'num');
    center('V',volts.y+volts.h-12,26,t.dim);
    cv.text=text;
}

function journal(cv,t,live,simulated,keys,offset,next) {
    const stats=live.link.stats;
    const headline=simulated?'DEMO · odczyty wyłączone':
        'TASU    /    Odpowiedzi '+stats.replies+'    /    Brak odpowiedzi '+stats.missed+'    /    Blokady '+stats.blocked;
    cv.text(headline,22,82,30,t.text,{font:'bold'});
    if (simulated) return;
    if(keys.length>10){
        cv.text('Dalej   '+(1+offset/10)+' / '+Math.ceil(keys.length/10)+'  >',1540,82,28,t.text,{align:'right'});
        if(cv.own && cv.target) cv.target(1250,44,330,60,next,'logNext');
    }
    keys.slice(offset,offset+10).forEach((key,i)=>{
        const {name,source,detail}=key;
        const x=12+798*Math.floor(i/5),y=105+(i%5)*81;
        G.panel(cv,t,x,y,778,73,source+'   '+name);
        cv.text((detail||'—').slice(0,27),x+755,y+43,24,detail?t.text:t.dim,{align:'right'});
    });
}

mgu.run({
    async start(ctx) {
        const {ui,settings}=ctx;
        const live=new Telemetry(ctx);
        let stopped=false, peaks={}, started=Date.now(), page=0, notice='', until=0;
        const isDemo=()=>settings.get('demo')==='on';
        let slots=C.defaults.slice(), menu=null,inline=false,latest={},offset=0;
        const file=path.join(ctx.dataDir,'tiles.json');
        try {
            const saved=JSON.parse(fs.readFileSync(file,'utf8'));
            if(C.valid(saved)) slots=saved;
        } catch(e){if(e.code!=='ENOENT') ctx.log.warn(String(e));}
        function store(next){
            if(!C.valid(next)) return;
            try {
                fs.writeFileSync(file+'.tmp',JSON.stringify(next));
                fs.renameSync(file+'.tmp',file);
                slots=next;
                offset=0;
                peaks={};
                clearBars();
            } catch(e){
                ctx.log.warn(String(e)); notice='Błąd zapisu'; until=Date.now()+3500;
            }
        }
        function buttons(active){
            const names=active?['Dalej','Wybierz','Poprzedni','Wróć']:['Zmień widok','Kafelki','Zapisz raport','Reset szczytów'];
            ['BTN_PAGE','BTN_EDIT','BTN_REPORT','BTN_RESET'].forEach((id,i)=>ui.text(id,names[i]));
        }
        function edit(i){
            if(menu) return;
            menu=picker(slots,i,()=>latest,(index,key)=>{
                const next=slots.slice(); next[index]=key; store(next);
            });
            menu.onClose=()=>{if(inline) buttons(false);menu=null;inline=false;};
            inline=!(ctx.sheet && ctx.sheet(menu));
            if(inline) buttons(true);
        }
        function action(result){
            if(result==='close') menu.onClose();
            return render();
        }
        function logKeys(){
            return live.journal?live.journal(slots):[];
        }
        function nextLog(){offset=offset+10<logKeys().length?offset+10:0;return render();}
        function peak(key,v) {
            if (!G.isNum(v)) { delete peaks[key]; return null; }
            const p=peaks[key], now=Date.now();
            if (!p || v>=p.value || now-p.at>15000) peaks[key]={value:v,at:now};
            return peaks[key].value;
        }
        function reset() {
            peaks={};
            started=Date.now();
            live.reset();
            clearBars();
        }
        function clearBars(){
            for(let i=0;i<6;i++) G.smooth('seg|'+barX(i)+'|'+rowY(Math.floor(i/2)),null);
        }
        async function render() {
            const simulated=isDemo();
            if (!stopped && !simulated && ui.isVisible('MAIN')) live.tick(slots.concat(menu?menu.listed():[])).catch(e=>ctx.log.warn(String(e)));
            const d=simulated?demo(Date.now()-started):stopped?{}:live.data();
            latest=d;
            const active=slots.filter(Boolean).concat('voltage');
            const total=active.length+1;
            const count=active.filter(k=>Array.isArray(d[k])?d[k].every(G.isNum):G.isNum(d[k])).length+(d.gearLabel?1:0);
            const status=simulated?'DEMO':stopped?'Wstrzymano':count===total?'MGU połączone':count?'Dane '+count+'/'+total:'Brak danych';
            const cv=ctx.canvas(1600,520).clear(ctx.theme().bg);
            const t=ctx.theme();
            if(inline) menu.draw(cv,t);
            else if (page===0) draw(cv,t,d,peak,slots,edit);
            else {
                const rows=logKeys();
                if(offset>=rows.length)offset=0;
                journal(cv,t,live,simulated,rows,offset,nextLog);
            }
            G.frame(cv,t,['Wskaźniki','Dziennik'],page,[
                {text:status,color:!simulated && count===total ? 'text' : 'warn'},
                Date.now()<until && {text:notice}
            ]);
            await ui.image('MAIN_GFX',cv);
        }
        if (ctx.onPanic) ctx.onPanic(on=>{stopped=on; reset();});
        live.start();
        if(ctx.hideButton) ctx.hideButton('BTN_EDIT');
        ui.onVisible((name,on)=>{ if(name==='MAIN' && !on){ if(inline) menu.onClose();reset(); } });
        settings.onChange(k=>{
            if(k==='demo'||k==='programSteady'||k==='maxPower'){offset=0;reset();}
            if(k==='resetTiles' && settings.get(k)){
                store(C.defaults.slice());
                settings.set(k,false);
            }
        });
        ui.onClick('BTN_EDIT',()=>{
            if(inline) return action(menu.press());
            page=0; edit(null);return render();
        });
        ui.onClick('BTN_RESET',()=>{if(inline) return action(menu.back());peaks={};return render();});
        ui.onClick('BTN_PAGE',()=>{
            if(inline) return action(menu.move(1));
            if(page===1 && !isDemo() && offset+10<logKeys().length) return nextLog();
            page=1-page;offset=0;return render();
        });
        ui.onClick('BTN_REPORT',()=>{
            if(inline) return action(menu.move(-1));
            const simulated=isDemo();
            const report={time:new Date().toISOString(), demo:simulated, version:ctx.spec.version,slots,
                data:simulated?demo(Date.now()-started):live.data(),
                sources:simulated?[]:logKeys(), reads:simulated?{}:live.reader.raws, stats:simulated?{}:live.link.stats};
            try {
                fs.writeFileSync(path.join(ctx.dataDir,'dashboard-report.json'),JSON.stringify(report,null,2));
                notice='Raport zapisany';
            } catch(e) { notice='Błąd zapisu'; ctx.log.warn(String(e)); }
            until=Date.now()+3500;
            return render();
        });
        ctx.onTab(i=>{offset=0;page=i===1?1:0;return render();});
        ctx.loop('MAIN',10,render);
        await render();
    }
});
