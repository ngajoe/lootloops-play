import {attributeIcon,glyphValue} from './attribute-icons.js';
import {ALERT_MS,inFortress,maxAlerts,ventureProgress} from './quest.js';
import {CHARACTER_ART} from './illustrations.js';

const progressColors={sneak:'#ffcf58',fortress:'#ff6441',exfil:'#5db8ff'};
export function ventureMeter(track,reducedMotion){
 const fill=track.firstElementChild;
 let previous;
 return (q,stage)=>{
  const next=ventureProgress(q,stage);
  track.hidden=!next;
  if(!next){previous=null;return;}
  if(previous?.loops===q.loops&&previous.defeated===q.defeated&&previous.kind===next.kind&&previous.fraction===next.fraction)return;
  const color=progressColors[next.kind];
  const scale=value=>'scaleX('+value+')';
  const sameRun=previous?.loops===q.loops;
  const cleared=sameRun&&q.defeated===previous.defeated+1&&next.kind!=='exfil';
  const advancing=sameRun&&q.defeated===previous.defeated&&previous.kind===next.kind;
  fill.getAnimations().forEach(animation=>animation.cancel());
  fill.style.backgroundColor=color;
  fill.style.transform=scale(next.fraction);
  if(!reducedMotion&&cleared){
   const backgroundColor=progressColors[previous.kind];
   fill.animate([{transform:scale(previous.fraction),backgroundColor},{transform:scale(1),backgroundColor}],{duration:110,easing:'ease-out'});
  }else if(!reducedMotion&&advancing){
   fill.animate([{transform:scale(previous.fraction)},{transform:scale(next.fraction)}],{duration:Math.min(180,q.nextTickMs),easing:'ease-out'});
  }
  previous={...next,loops:q.loops,defeated:q.defeated};
 };
}

export const castle='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 20v-9H2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2Z M18 11V4H6v7 M15 22v-4a3 3 0 0 0-3-3 3 3 0 0 0-3 3v4 M22 11V9 M2 11V9 M6 4V2 M18 4V2 M10 4V2 M14 4V2"/></svg>';
export const triangle=filled=>`<svg viewBox="0 0 20 20" class="triangle ${filled?'lit':''}"><path d="M10 2 19 18H1Z" stroke-linejoin="round" stroke-width="1.6"/><path d="M10 8v4m0 3v.1" fill="none" stroke-width="2" stroke-linecap="round"/></svg>`;
export const warning=key=>`<span class="glyph-warning" role="img" aria-label="No ${key==='sword'?'Sneak':'Exfil'}">
 ${attributeIcon(key)}<svg viewBox="0 0 18 34" aria-hidden="true">
  <path fill="#ff5047" stroke="#310e17" stroke-width="2" stroke-linejoin="round" d="M5 4 17 1 9 23 4 24Z M5 25 10 28 8 33 1 32 1 28Z"/>
  <path fill="#ffb29a" d="M7 5 14 3 7 8Z"/>
 </svg></span>`;

export function kitSummary(name,count,level,best=0){
 return `<strong>${name}</strong><span class="kit-count">${count} tiles · <span class="level-prefix">Lv</span>${glyphValue(Math.round(level))}</span>
 <span class="record" aria-label="Fortress level ${best}">${castle}${glyphValue(best)}</span>`;
}

// Keep the DOM stable between beats. Both portrait sizes use the slot's clock,
// including any fractional wait left over when the browser resumed.
const displays=new WeakMap();
export function updateMeter(host,q,partial){
 let view=displays.get(host);
 if(!view||view.q!==q){
  view?.meter?.remove();
  view?.flash?.remove();
  view={q};
  displays.set(host,view);
 }
 if(!q)return;
 const time=q.elapsed+Math.max(0,partial);
 const panic=q.panicAt!=null;
 const event=panic?q.panicAt:q.lastAlert;
 if(event!=null&&view.event!==event&&(panic||inFortress(q))){
  view.event=event;
  const age=time-event;
  const duration=panic?5000:1700;
  if(age<duration){
   const flash=document.createElement('span');
   flash.className='alarm '+(panic?'panic':'alert');
   const src=CHARACTER_ART[q.adventurer]?.base.recovery[0];
   flash.innerHTML=(src?`<img src="${src}" alt="">`:'')+(panic?'<b>PANICKED!</b>':'');
   flash.style.animationDelay=-age+'ms';
   view.flash?.remove();
   view.flash=flash;
   host.append(flash);
   setTimeout(()=>flash.remove(),duration-age);
  }
 }
 if(!inFortress(q)){
  if(view.meter){
   const meter=view.meter;
   view.meter=null;
   if(q.clearedAt!=null&&time-q.clearedAt<1300){
    meter.classList.add('cleared');
    setTimeout(()=>meter.remove(),1300);
   }else meter.remove();
  }
  return;
 }
 if(!view.meter||view.level!==q.defeated||view.count!==q.alerts){
  const capacity=maxAlerts(q);
  const meter=document.createElement('span');
  meter.className='alert-meter';
  meter.innerHTML=`<span class="alert-bar"><span class="alert-fill"></span><b>ALERT ${q.alerts}</b></span>
    <span class="pips" aria-label="${q.alerts} of ${capacity} Alert">${Array.from({length:capacity},(_,i)=>triangle(i<q.alerts)).reverse().join('')}</span>`;
  if(view.meter&&view.level!==q.defeated){
   const old=view.meter;
   old.classList.add('cleared');
   setTimeout(()=>old.remove(),1300);
  }else view.meter?.remove();
  if(q.alerts&&time-q.lastAlert<1200){
   meter.firstElementChild.insertAdjacentHTML('afterbegin',`<span class="spent-fill" style="animation-delay:-${time-q.lastAlert}ms"></span>`);
  }
  host.append(meter);
  Object.assign(view,{meter,count:q.alerts,level:q.defeated,fill:meter.querySelector('.alert-fill')});
 }
 const progress=(q.fortressMs+partial*q.gameSpeed-q.alerts*ALERT_MS)/ALERT_MS;
 view.fill.style.transform=`scaleX(${Math.max(0,Math.min(1,progress))})`;
}
