import {CARRY_LIMIT} from "./progression.js";
import {attributeIcon,sealedPackIcon,glyphValue} from './attribute-icons.js';
import {OUTPUT_WINDOW_MS,estimateReturnMs,pendingHeat,heatRate,inFortress,maxHeat,ventureProgress} from './quest.js';
const statusIcon=path=>`<svg class="status-icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"><path d="${path}"/></svg>`;
export const homeIcon=statusIcon('M2 11 12 3 22 11 M5 9v12h5v-7h4v7h5V9');

export function carriedTreasure(value){
 return `<span class="treasure-count" aria-label="${value} treasure carried">${sealedPackIcon}${glyphValue(value)}</span>`;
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
   fill.animate([{transform:scale(previous.fraction)},{transform:scale(next.fraction)}],{duration:Math.min(550,q.nextTickMs*.82),easing:'ease-out'});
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
export const isSpooked=q=>q?.assignment==='patrol'&&q.alertAt!=null&&['hiding','questing'].includes(q.phase);
export const spookedIcon=`<svg class="spooked-icon" role="img" aria-label="Spooked" viewBox="0 0 32 32">
  <path d="M7 27Q3.6 23 4.8 16C5.6 8 8 4 16 1.8C24 4 26.4 8 27.2 16Q28.4 23 25 27Q20 28 16 30Q12 28 7 27Z" fill="#21172d"/>
  <g transform="translate(0 1.8)" fill="#ffe3aa"><ellipse cx="12" cy="14" rx="2.2" ry="3.1"/><ellipse cx="20" cy="14" rx="2.2" ry="3.1"/>
  <path d="M12 19H20V21H12Z"/></g>
  <path d="M7 27Q3.6 23 4.8 16C5.6 8 8 4 16 1.8C24 4 26.4 8 27.2 16Q28.4 23 25 27Q20 28 16 30Q12 28 7 27ZM10 24C8 22 7.3 17.8 10 15Q16 10.5 22 15C24.7 17.8 24 22 22 24Q16 28.5 10 24Z" fill="#eee0ff" fill-rule="evenodd" stroke="#241630" stroke-width="1.35" stroke-linejoin="round"/>
  <path d="M12 27C4 24 3 10 16 4C10 10 12 10 19 9C27 9 29 23 20 27Q25 23 25 17C25 13 20 11 16 11C5 12 6 21 12 27Z" fill="#be97e3"/>
  <path transform="translate(-4 0)" d="M28 1Q20 12 28 12Q35 12 28 1Z" fill="#8be2ff" stroke="#142136"/>
</svg>`;
const displays=new WeakMap();
const clearFadeMs=340;
export function updateMeter(host,q,partial){
 let view=displays.get(host);
 if(!view||view.q!==q){
  view?.meter?.remove();
  view?.spooked?.remove();
  view={q};
  displays.set(host,view);
 }
 if(!q)return;
 if(isSpooked(q)){
  if(!view.spooked){
   view.meter?.remove();view.meter=null;
   host.insertAdjacentHTML('beforeend',spookedIcon);
   view.spooked=host.lastElementChild;
  }
  return;
 }
 if(view.spooked){view.spooked.remove();view.spooked=null;}
 const time=q.elapsed+Math.max(0,partial);
 if(q.phase!=='questing'){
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
  meter.innerHTML=`<span class="alert-bar"><span class="alert-fill"></span></span>
    <span class="pips" aria-hidden="true">${triangle(true)}</span>`;
  if(view.meter&&view.level!==q.defeated){
   const old=view.meter;
   old.classList.add('cleared');
   setTimeout(()=>old.remove(),clearFadeMs);
  }else view.meter?.remove();
  host.append(meter);
  Object.assign(view,{meter,level:q.defeated,fill:meter.querySelector('.alert-fill')});
 }
 view.meter.classList.toggle('quiet',!inFortress(q));
 const progress=inFortress(q)?pendingHeat(q,Math.max(0,partial))/maxHeat(q):0;
 view.fill.style.transform=`scaleX(${Math.max(0,Math.min(1,progress))})`;
}

const outputKeys=['sneak','cover','rush'];
export function recentOutput(q){
 const totals=[0,0,0];
 const seconds=Math.min(OUTPUT_WINDOW_MS,q.elapsed)/1000;
 if(!seconds)return totals;
 for(const sample of q.output??[]){
  if(sample.at<=q.elapsed-OUTPUT_WINDOW_MS+1e-6)continue;
  for(let i=0;i<3;i++)totals[i]+=sample[outputKeys[i]];
 }
 return totals.map(value=>value/seconds);
}

export function averageFatigue(q){
 return q.loops.reduce((sum,loop)=>sum+loop.laps,0)/Math.max(1,q.loops.length);
}

// Per-second rates are the one fractional readout below 1K.
export function rateLabel(value){
 if(value>=99.95)return glyphValue(value);
 return String(Number(value.toFixed(value<9.995?2:1)));
}

function showStepGain(output,value){
 const bubble=document.createElement('span');
 bubble.className='step-gain';
 bubble.setAttribute('aria-hidden','true');
 bubble.append(output.firstElementChild.cloneNode(true),glyphValue(value));
 output.append(bubble);
 const rise=bubble.animate([
  {opacity:0,transform:'translateY(5px) scale(.85)'},
  {opacity:1,transform:'translateY(-8px)',offset:.18},
  {opacity:1,offset:.45},
  {opacity:0,transform:'translateY(-56px)'}
 ],{duration:740,easing:'ease-out'});
 rise.onfinish=()=>bubble.remove();
}

const lock='<svg viewBox="0 0 20 20"><circle cx="10" cy="10" r="9" fill="#ffe2a0" stroke="#271d18" stroke-width="1.5"/><path d="M7 9V7a3 3 0 0 1 6 0v2" stroke="#382712" stroke-width="2" fill="none"/><rect x="5" y="8" width="10" height="7" rx="1.5" fill="#382712"/></svg>';
function levels(haul){
 return Object.entries(haul).reverse().flatMap(([level,n])=>Array(Math.min(n,CARRY_LIMIT)).fill(Number(level))).slice(0,CARRY_LIMIT);
}

function pilferEffect(icon,success,reduced){
 for(const node of icon.querySelectorAll('i'))node.remove();
 for(const anim of icon.getAnimations({subtree:true}))anim.cancel();
 icon.querySelector('svg').animate([{opacity:1,filter:'drop-shadow(0 0 6px #ffd53e)'},{opacity:1,offset:.55},{opacity:.35}],{duration:520});
 if(reduced)return;
 icon.querySelector('b span').animate([{transform:'translateX(-100%)'},{transform:'translateX(100%)'}],{duration:380});
 if(!success)return;
 for(let i=0;i<14;i++){
  const star=document.createElement('i'),angle=i*2.4;
  icon.append(star);
  const x=Math.cos(angle)*(i%2?42:30),y=Math.sin(angle)*20;
  const burst=star.animate([{opacity:0},{opacity:1,offset:.22},{opacity:0,transform:`translate(${x}px,${y}px) rotate(80deg) scale(.25)`}],
   {duration:580,delay:40*(i%3),fill:'both',easing:'ease-out'});
  burst.onfinish=()=>star.remove();
 }
}

export function ventureReadout(summary,meters,reduced){
 meters.innerHTML=['sword','exfil','sprint'].map(key=>`<span class="output ${key}">${attributeIcon(key)}<span class="rate"></span></span>`).join('')+
  `<span class="pilfer">${attributeIcon('swipe')}<b><span></span></b></span>`;
 const counters=meters.querySelectorAll('.output .rate'),pilfer=meters.lastElementChild;
 let run,previousTick,previousEarned,previousValues,slots,amount,loss,label,panic,warnings=[];
 function init(){
  summary.innerHTML=`<div class="carry">${'<span class="cargo"></span>'.repeat(CARRY_LIMIT)}<em></em>
   <span class="spoils">${attributeIcon('treasure')}<b></b><strong hidden>−50%</strong></span></div><div class="stage-line"></div>`;
  slots=summary.querySelectorAll('.cargo');
  amount=summary.querySelector('.spoils b');
  loss=summary.querySelector('.spoils strong');
  label=summary.lastElementChild;
  previousValues=null;panic=false;
 }
 function frame(q,partial){
  if(run!==q.loops)return;
  // Tie the lift to the return clock so switching views or pausing stays in sync.
  if(!reduced&&q.phase==='returning'&&q.remaining-partial<=800){
   const elapsed=800-q.remaining+partial;
   let delay=0;
   function lift(item){
    const t=Math.min(1,Math.max(0,(elapsed-delay)/500));
    item.style.transform=`translateY(${-24*t}px)`;
    item.style.opacity=1-t*t;
    delay+=55;
   }
   for(const slot of slots)if(slot.firstElementChild)lift(slot.firstElementChild);
   if(q.spoils)lift(amount.parentElement);
  }
  if(q.phase==='questing'){
   const heat=inFortress(q)?pendingHeat(q,Math.max(0,partial))/maxHeat(q):0;
   for(const warning of warnings)warning.style.opacity=Math.min(1,heat);
  }else if(panic){
   const age=Math.max(0,q.elapsed+partial-q.panicAt);
   const t=reduced?1:Math.min(1,Math.max(0,(age-120)/1150));
   const value=glyphValue(q.spoils+(q.beforePanic.spoils-q.spoils)*(1-t)**2);
   if(amount.textContent!==value)amount.textContent=value;
   loss.hidden=!q.beforePanic.spoils||age>=2100;
   if(!loss.hidden)loss.style.opacity=reduced?1:Math.min(1,age/160,(2100-age)/500);
   if(age>=2100)panic=false;
  }
 }
 function render(q,stage,partial,active,idle){
  if(!q){
   run=null;summary.textContent=idle;summary.removeAttribute('aria-label');return;
  }
  const fresh=run!==q.loops;
  if(fresh){init();run=q.loops;meters.querySelectorAll('.step-gain').forEach(el=>el.remove());}
  const returning=q.phase==='returning',earned=q.earned??q.treasure;
  const gain=fresh?0:Math.min(CARRY_LIMIT,Math.max(0,earned-previousEarned));
  const startPanic=q.beforePanic&&q.panicAt!=null&&!panic&&q.elapsed+partial-q.panicAt<2100;
  const carried=levels(q.haul);
  if(fresh||gain||startPanic||returning!==summary.classList.contains('returning')){
   summary.classList.toggle('returning',returning);
   panic=Boolean(startPanic);
   const before=panic?levels(q.beforePanic.haul):[];
   // Only carried finds displace older packs. Newest wins a tie at the same level.
   const finds=gain?q.history.filter(row=>row.tick>previousTick).flatMap(row=>row.finds??[]):[];
   let shifts=0;
   slots.forEach((slot,i)=>{
    const lost=i>=carried.length&&before[i];
    const level=carried[i]??before[i];
    slot.replaceChildren();
    if(level==null)return;
    const card=document.createElement('span');
    card.innerHTML=sealedPackIcon+'<b>'+glyphValue(level)+'</b>';
    slot.append(card);
    if(lost){
     const age=q.elapsed+partial-q.panicAt;
     if(reduced||age>800){card.remove();return;}
     card.className="lost";
     const fade=card.animate([{opacity:1},{opacity:0,transform:'translateY(-7px)'}],{duration:530,delay:75*(4-i)-age,fill:'both'});
     fade.onfinish=()=>card.remove();
    }else if(gain&&active&&!reduced){
     const at=finds.indexOf(level);
     if(at>=0){finds.splice(at,1);shifts++;}
     if(!shifts)return;
     const from=at>=0?{opacity:0,transform:'scale(.75)'}:{transform:`translateX(-${shifts*35}px)`};
     card.animate([from,{opacity:1,transform:'none'}],{duration:240,easing:'ease-out'});
    }
   });
   warnings=summary.querySelectorAll('.cargo .triangle');
   amount.textContent=glyphValue(q.spoils??0);
  }
  const values=recentOutput(q);
  const step=q.history?.at(-1);
  const changed=active&&!fresh&&q.tick===previousTick+1&&!returning;
  counters.forEach((node,i)=>{
   const earned=step?.[outputKeys[i]];
   if(changed&&!reduced&&Math.round(earned)>0)showStepGain(node.parentElement,earned);
   if(previousValues?.[i]===values[i])return;
   node.textContent=rateLabel(values[i]);
  });
  if(changed&&step?.swipe)pilferEffect(pilfer,step.stolen,reduced);
  previousValues=values;previousTick=q.tick;previousEarned=earned;
  label.textContent=q.phase==='hiding'?'In Hiding · '+Math.ceil(q.remaining/1000)+'s':returning?`Returning… ${Math.ceil(estimateReturnMs(q)/1000)}s`:(stage.boss?'Keep':'Village')+' · '+glyphValue(q.damage)+' / '+glyphValue(stage.target);
  label.classList.toggle('long',!returning&&label.textContent.length>20);
  summary.setAttribute('aria-label',label.textContent+', treasure levels '+(carried.join(', ')||'none')+', '+(q.spoils??0)+' Spoils');
  meters.setAttribute('aria-label',`Average per second over the last 10 game seconds, ${rateLabel(values[0])} Sneak, ${rateLabel(values[1])} Cover, ${rateLabel(values[2])} Rush${step?.swipe?(step.stolen?', Swipe succeeded':', Swipe activated'):''}`);
  frame(q,partial);
 }
 return {render,frame};
}
