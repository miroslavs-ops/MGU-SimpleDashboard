'use strict';
// Live Data's valueSheet contract, laid out without scrolling on ID7.
const C=require('./catalog');
const {pill}=require('./kit/sheet');
const {withAlpha}=require('./kit/canvas');
const G=require('./kit/gauges');
function choices(slots,group){
    return Object.values(C.items).filter(it=>it.group===group && !slots.includes(it.key));
}
function summary(it,v){
    if (it.labels) return (v||[]).filter(Number.isFinite).length+' / '+it.labels.length;
    return G.fmt(v,it.decimals).replace('.',',')+' '+it.unit;
}
function picker(slots,slot,data,save){
    const fromGrid=slot==null;
    let group=null, focus=0, previous=0;
    function rows(){
        if(slot==null) return slots.map((key,i)=>({name:(i+1)+'   '+(key?C.items[key].label:'+ Dodaj'),slot:i}));
        if(group!==null) return choices(slots,group).map(it=>({name:it.label,key:it.key,value:summary(it,data()[it.key])}));
        const result=C.groups.map((name,i)=>({name,group:i,count:choices(slots,i).length})).filter(r=>r.count);
        if(slots[slot]) result.push({name:'Wyczyść',clear:true});
        return result;
    }
    const sh={
        title:'Kafelki',rows,
        listed:()=>group===null?[]:choices(slots,group).map(it=>it.key),
        move(d){ focus=Math.max(-1,Math.min(rows().length-1,focus+d)); },
        back(){
            if(group!==null){group=null;focus=previous;return;}
            if(fromGrid && slot!=null){focus=slot;slot=null;return;}
            return 'close';
        },
        press(){
            if(focus===-1) return this.back();
            const r=rows()[focus];
            if(!r) return;
            if(r.slot!=null){slot=r.slot;focus=0;return;}
            if(r.group!=null){group=r.group;previous=focus;focus=0;return;}
            save(slot,r.clear?null:r.key);
            return 'close';
        },
        draw(cv,t){
            cv.clear(t.bg);
            const title=slot==null?'Wybierz kafelek':group===null?'Wybierz parametr':C.groups[group];
            const sub=slot==null?'':('Kafelek '+(slot+1)+'   /   '+(slots[slot]?C.items[slots[slot]].label:'Dodaj'));
            cv.text(title,32,89,36,t.text,{font:'bold'});
            cv.text(sub,805,88,26,t.dim);
            pill(cv,t,1364,51,200,50,group!==null||fromGrid&&slot!=null?'Wróć':'Zamknij',focus===-1);
            const targets=[{x:1350,y:42,w:235,h:68,act:()=>sh.back()}];
            rows().forEach((r,i)=>{
                const x=r.clear?28:28+780*(i%2),y=121+97*Math.floor(i/2),w=r.clear?1544:764,h=84,on=i===focus;
                const ink=r.clear?t.crit:t.text;
                cv.roundRect(x,y,w,h,7,withAlpha(on?t.accent2:'#b4bccc',on?0.22:0.09));
                if(on) cv.fillRect(x,y+5,5,h-10,t.accent2);
                cv.text(r.name,x+26,y+52,28,ink,{font:'bold'});
                const right=r.value || (r.clear?'×':r.count!=null?r.count+'     ':'');
                if(!r.value && !r.clear){
                    const cx=x+w-32,cy=y+42,color=on?t.text:t.dim;
                    cv.line(cx-6,cy-9,cx+3,cy,3,color);
                    cv.line(cx+3,cy,cx-6,cy+9,3,color);
                }
                cv.text(right,x+w-26,y+52,26,r.clear?t.crit:on?t.text:t.dim,{align:'right',font:'bold'});
                targets.push({x,y,w,h,act:()=>{focus=i;return sh.press();}});
            });
            return targets;
        }
    };
    return sh;
}
module.exports={picker,choices};
