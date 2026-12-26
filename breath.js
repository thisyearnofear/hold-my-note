export function createBreath() {
 let ok=false, hint='Centre your face and chest', stamp=-Infinity, last=-Infinity, points=[], lead=null;
 function clear(){points=[];lead=null;}
 function read(now){
   if(now-last>1400) clear();
   return {ready:ok && lead!==null, lead, points:points.map(p=>p.v),
     hint:!ok?hint:now-last>1400&&last!==-Infinity?'Waiting for a fresh signal':lead===null?'Listening for movement':lead==='friend'?'Trace rising':'Trace falling'};
 }
 function ingest(e,now){
   read(now);
   if(e.type==='validation'){ok=e.ok===true;hint=e.hint||'Centre your face and chest';if(!ok)clear();}
   if(e.type==='chest'&&Number.isFinite(e.stamp)&&e.stamp>stamp){
     stamp=e.stamp;
     if(!ok||!e.stable||!Number.isFinite(e.value)){clear();return read(now);}
     last=now;
     points.push({t:now,v:e.value});
     points=points.filter(p=>now-p.t<=6000).slice(-240);
     const previous=points.findLast(p=>now-p.t>=300);
     if(previous && points.length>=4){
       const values=points.map(p=>p.v), range=Math.max(...values)-Math.min(...values);
       const delta=e.value-previous.v;
       if(range>0 && Math.abs(delta)>range*.07) lead=delta>0?'friend':'you';
     }
   }
   return read(now);
 }
 return {read,ingest};
}
