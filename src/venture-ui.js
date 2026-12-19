import {attributeIcon,sealedPackIcon,glyphValue} from './attribute-icons.js';
import {heatRate,inFortress,maxHeat,ventureProgress} from './quest.js';
const statusIcon=path=>`<svg class="status-icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"><path d="${path}"/></svg>`;
export const homeIcon=statusIcon('M2 11 12 3 22 11 M5 9v12h5v-7h4v7h5V9');

export function carriedTreasure(value){
 return `<span class="treasure-count" aria-label="${value} treasure carried">${sealedPackIcon}${glyphValue(value)}</span>`;
}

// Use the actual winning step, including any laps it just completed.
// Only the counters interpolate. Quest timing and saved fatigue never change.
export function recoveryFrame(q,partial,reducedMotion){
 const age=q.elapsed-q.clearedAt+Math.max(0,partial);
 if(!(age>=0&&age<1900))return null;
 const last=q.run?.fortresses?.at(-1);
 const before=last?.fatigue;
 if(!before?.some(Boolean))return null;
 const opacity=reducedMotion?1:Math.min(age/90,1,(1900-age)/1150);
 const duration=Math.min(650,q.nextTickMs);
 const counting=!reducedMotion&&last.tick===q.tick&&age<duration;
 const values=counting?before.map((from,i)=>{
  const end=q.loops[i].laps;
  return end+Math.round((from-end)*(1-age/duration));
 }):null;
 return {opacity,values};
}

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
export const warning=key=>`<span class="glyph-warning" role="img" aria-label="No ${key==='sword'?'Sneak':'Cover'}">
 ${attributeIcon(key)}<svg viewBox="0 0 18 34" aria-hidden="true">
  <path fill="#ff5047" stroke="#310e17" stroke-width="2" stroke-linejoin="round" d="M5 4 17 1 9 23 4 24Z M5 25 10 28 8 33 1 32 1 28Z"/>
  <path fill="#ffb29a" d="M7 5 14 3 7 8Z"/>
 </svg></span>`;

export function kitSummary(name,count,level,best=0,active=false){
 return `<strong>${name}</strong><span class="kit-count">${count} tiles · <span class="level-prefix">Lv</span>${glyphValue(Math.round(level))}</span>
 <span class="record${active?' contributing':''}" aria-label="Best Fortress ${best}${active?', contributing to Crew Bonus':''}">${castle}${glyphValue(best)}</span>`;
}

// Keep the DOM stable between beats. Both portrait sizes use the slot's clock,
// including any fractional wait left over when the browser resumed.
const displays=new WeakMap();
const clearFadeMs=340;
export function updateMeter(host,q,partial){
 let view=displays.get(host);
 if(!view||view.q!==q){
  view?.meter?.remove();
  view={q};
  displays.set(host,view);
 }
 if(!q)return;
 const time=q.elapsed+Math.max(0,partial);
 if(!inFortress(q)){
  if(view.meter){
   const meter=view.meter;
   view.meter=null;
   if(q.clearedAt!=null&&time-q.clearedAt<clearFadeMs){
    meter.classList.add('cleared');
    setTimeout(()=>meter.remove(),clearFadeMs);
   }else meter.remove();
  }
  return;
 }
 if(!view.meter||view.level!==q.defeated){
  const meter=document.createElement('span');
  meter.className='alert-meter';
  meter.innerHTML=`<span class="alert-bar"><span class="alert-fill"></span><b>HEAT</b></span>
    <span class="pips" aria-hidden="true">${triangle(true)}</span>`;
  if(view.meter&&view.level!==q.defeated){
   const old=view.meter;
   old.classList.add('cleared');
   setTimeout(()=>old.remove(),clearFadeMs);
  }else view.meter?.remove();
  host.append(meter);
  Object.assign(view,{meter,level:q.defeated,fill:meter.querySelector('.alert-fill')});
 }
 const progress=(q.heat+Math.max(0,partial)*q.gameSpeed*heatRate(q)/1000)/maxHeat(q);
 view.fill.style.transform=`scaleX(${Math.max(0,Math.min(1,progress))})`;
}
