'use strict';
const defaults=['rpm','boost','coolant','oil','gearbox','iat'];
const groups=['Silnik i układ olejowy','Temperatury','Doładowanie','Układ paliwowy','Zapłon i spalanie','Parametry jazdy'];
const items={};
function add(group,key,label,unit,min,max,every,decimals,sample,needs,extra){
    const scale={every,decimals:Number.isInteger(every)?0:1};
    const step=(max-min)/20;
    items[key]=Object.assign({key,group,label,unit,min,max,step,scale,decimals,sample,
        needs:needs || [key],color:'accent2'},extra);
}
const hot=(limit,color)=>({ramp:'hot',limit,marks:[{value:limit,color}]});
add(0,'rpm','Obroty silnika','rpm',0,8000,1000,0,2400,null,
    Object.assign(hot(7000,'crit'),{step:500,scale:{every:1000,div:1000}}));
add(0,'oilPressure','Ciśnienie oleju','bar',0,8,2,2,3.54,['oilAbs','baro']);
add(0,'oilReserve','Olej ponad minimum','l',0,2,0.5,2,0.86);
add(0,'oilLevel','Poziom oleju','mm',0,100,25,1,44);
add(0,'throttle','Przepustnica','%',0,100,25,0,47);
add(0,'pedal','Pedał gazu','%',0,100,25,0,38);
add(0,'torque','Moment obrotowy','Nm',0,800,200,0,360);
add(0,'power','Moc silnika','KM',0,600,150,0,123,['torque','rpm']);

['coolant','oil','gearbox','iat','radiator','chargeTemp'].forEach((key,i)=>{
    const air=i===3 || i===5, limit=air?50:120, crit=air?65:135, max=air?100:150;
    add(1,key,['Ciecz chłodząca','Olej silnika','Olej skrzyni','Powietrze dolotu','Wylot chłodnicy','Przed przepustnicą'][i],
        '°C',0,max,air?25:50,0,[94,102,82,36,72,42][i],null,
        {step:air?5:10,zones:[{from:limit,to:crit,color:'warn'},{from:crit,to:max,color:'crit'}],ramp:'hot',limit:air?65:120});
});
add(1,'outside','Temp. zewnętrzna','°C',-40,60,20,1,21);
add(1,'deltaTemp','Dolot – otoczenie','°C',-20,80,20,1,15,['iat','outside']);
add(2,'boost','Boost','bar',0,2.5,0.5,2,0.6,['pressure','baro'],hot(2.125,'warn'));
add(2,'target','Boost zadany','bar',0,2.5,0.5,2,0.65,['targetAbs','baro']);
add(2,'error','Odchyłka boost','bar',-1,1,0.5,2,-0.05,['actualAbs','targetAbs']);
add(2,'absolute','Ciśnienie absolutne','bar',0,4,1,2,1.61,['actualAbs']);
add(2,'baro','Ciśnienie otoczenia','hPa',700,1100,100,0,1010);
add(2,'load','Napełnienie cylindrów','%',0,200,50,0,114);
add(2,'loadReq','Napełnienie zadane','%',0,250,50,0,120);
add(3,'hpfp','Ciśnienie HPFP','bar',0,350,50,0,248,null,{step:17.5,scale:{every:70}});
add(3,'lpfp','Ciśnienie LPFP','bar',0,10,2,2,5.82);
add(3,'lambda','Lambda','',0.6,1.6,0.2,3,0.998);
add(3,'lambdaReq','Lambda zadana','',0.6,1.6,0.2,3,1);
add(3,'afr','AFR','',8,20,3,2,14.67,['lambda']);
add(3,'tank','Poziom paliwa','l',0,60,15,0,42);
add(3,'range','Zasięg','km',0,1000,250,0,386);
add(4,'angle','Kąt zapłonu','°',-20,60,20,1,12.5);
add(4,'retard','Korekta stukowa','°',-20,20,10,1,-1.5);
add(4,'adapt','Adaptacja stukowa','°',-20,20,10,1,-0.5);
const cyl=['1','2','3','4','5','6'], wheels=['FL','FR','RL','RR'];
function multi(group,key,label,unit,decimals,sample,keys){
    add(group,key,label,unit,0,1,1,decimals,sample,keys,{labels:keys.length===6?cyl.map(n=>'CYL '+n):['LP','PP','LT','PT']});
}
multi(4,'angles','Zapłon cylindrów','°',1,[12.5,13,12.5,12,13,12.5],cyl.map(n=>'ign'+n));
multi(4,'miss','Wypadanie zapłonów','',0,[0,1,0,0,2,0],cyl.map(n=>'mis'+n));
add(5,'speed','Prędkość','km/h',0,300,50,0,93,null,{step:12.5});
add(5,'gLong','Przysp. wzdłużne','g',-1.5,1.5,0.5,2,0.24,null,{step:0.125});
add(5,'gLat','Przysp. boczne','g',-1.5,1.5,0.5,2,-0.12,null,{step:0.125});
add(5,'steer','Kąt kierownicy','°',-600,600,300,0,14);
multi(5,'tyreP','Ciśnienie opon','bar',1,[2.5,2.5,2.7,2.7],wheels.map(w=>'p'+w));
multi(5,'tyreT','Temperatura opon','°C',0,[31,32,34,33],wheels.map(w=>'t'+w));

function demand(keys){
    const out=new Set(['voltage','gear','program']);
    keys.forEach(k=>{if(items[k]) items[k].needs.forEach(n=>out.add(n));});
    return out;
}
function demo(now){
    const s=now/1000%21, d={gearLabel:'5',gearMode:'D',voltage:14.4};
    Object.keys(items).forEach(k=>{d[k]=items[k].sample;});
    d.rpm=Math.round(s<3?1000+s*1600:s<5?5800-(s-3)*1700:2400);
    d.boost=s<3?0.1+s*0.5:s<5?1.6-(s-3)*0.5:0.6;
    d.target=d.boost+0.05;
    d.absolute=d.boost+d.baro/1000;
    d.power=d.torque*d.rpm/9549*1.35962;
    return d;
}
function valid(slots){
    return Array.isArray(slots) && slots.length===6 && slots.every((k,i)=>k===null ||
        (typeof k==='string' && Object.prototype.hasOwnProperty.call(items,k) && slots.indexOf(k)===i));
}
module.exports={items,groups,defaults,demand,demo,valid};
