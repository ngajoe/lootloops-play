import {startQuest,enableExpedition,advanceElapsed,nextActionMs,maxHeat,pendingHeat} from './quest.js';
import {gemEncounter} from './progression.js';
import {homeIcon,castle,triangle,spookedIcon} from './venture-ui.js';
import {gem} from './grand-ui.js';
import {glyphValue,attributeIcon} from './attribute-icons.js';

// Replay only to the first Spook or departure. The seed and actual Gem
// reservations reproduce rolls and other adventurers' influence without
// retaining a second-by-second history in the save.
export async function adventureRecap(run,visible=()=>true){
 const end=run.alertAt??run.returnAt;
 const heist=run.assignment==='heist',spooked=run.alertAt!=null;
 const loops=run.loops.map(({actions,soup})=>({rewards:actions,soup}));
 // Respect the original actions, including older Brock runs without Soup.
 const q=startQuest({loops,recorded:true},run.gameSpeed,run.adventurer,run);
 q.facilityHistory=run.facilityHistory;
 q.patrolStart=run.patrolStart;
 enableExpedition(q,run.patrolStart??run.level,run.prestige);
 function enterGem(){
  q.assignment='heist';
  q.encounter=run.gemTargets?.[q.defeated]??gemEncounter(q.prestige,run.gemIndices[q.defeated]);
  q.phase='questing';
  q.damage=q.heat=q.stunMs=q.fortressMs=0;
 }
 if(heist){q.gems=0;enterGem();}
 const n=Math.max(1,Math.min(60,Math.ceil(end/1000))),width=end/n;
 const bins=Array(n).fill(0),events=[],traces=[],recent=[];
 let trace,peak=0,total=0,sample=0,work=0;
 // A hit contributes its full value for exactly five seconds. Integrate
 // only its overlap with each bin. Track the unsmoothed peak separately.
 function hit(time,value){
  if(!value)return;
  while(recent.length&&recent[0].time<=time-5000+1e-6)total-=recent.shift().value;
  recent.push({time,value});
  total+=value;
  peak=Math.max(peak,total);
  const stop=Math.min(time+5000,end);
  for(let i=Math.floor(time/width);i<n&&i*width<stop;i++){
   bins[i]+=value*(Math.min(stop,(i+1)*width)-Math.max(time,i*width))/width;
  }
 }
 while(q.phase==='questing'&&q.elapsed+1e-6<end){
  if(++work%128===0){
   await new Promise(resolve=>setTimeout(resolve,0));
   if(!visible())return null;
  }
  const from=q.elapsed,ms=Math.min(nextActionMs(q),end-from);
  const level=q.level,boss=q.encounter.boss,previous=q.defeated,capacity=maxHeat(q);
  const before=boss?pendingHeat(q,ms)/capacity:0;
  if(boss&&!trace){trace=[[from,q.heat/capacity]];traces.push(trace);}
  while(sample<n&&(sample+.5)*width<from+ms-1e-6){
   const at=(sample+.5)*width;
   sample++;
   if(boss)trace.push([at,pendingHeat(q,at-from)/capacity]);
  }
  const tick=q.tick;
  advanceElapsed(q,ms);
  if(q.tick>tick)hit(q.elapsed,q.lastEffects.attack);
  const cleared=previous!==q.defeated;
  const last=from+ms+1e-6>=end;
  if(boss&&(cleared||last)){
   const value=last&&spooked?1:cleared||q.elapsed===from?before:q.heat/capacity;
   trace.push([from+ms,value]);
   trace=null;
  }
  if(cleared){
   const kind=heist?'gem':boss?'keep':'village';
   const number=heist?q.encounter.index+1:level;
   events.push({kind,time:q.elapsed,number});
   if(heist&&!last&&q.defeated<run.gemIndices.length)enterGem();
  }
  if(last||q.elapsed===from)break;
 }
 return {end,spooked,events,traces,bins,max:Math.max(50,Math.ceil(peak*11/500)*50)};
}

function clock(ms){
 const seconds=Math.round(ms/1000);
 return Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0');
}
const back='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M3 9H15a5.5 5.5 0 0 1 0 11H9M9 3 3 9l6 6"/></svg>';
const markers={village:[homeIcon,85,'#9cdbf7'],keep:[castle,48,'#ffd27d'],gem:[gem(),72,'#d6adff']};
function icon(svg,x,y,size){
 return svg.replace(/ class="[^"]*"/,'').replace('<svg ',`<svg x="${x-size/2}" y="${y-size/2}" width="${size}" height="${size}" `);
}
export function recapMarkup({end,spooked,events,traces,bins,max}){
 const x=t=>65+546*t/(end||1),y=f=>373-239*f;
 const color=spooked?'#d0acf5':'#a9e5cb',label=spooked?'Spooked':'Return';
 const text=(x,y,value,fill)=>`<text x="${x}" y="${y}" fill="${fill}">${value}</text>`;
 const svg=[`<h2>Adventure Recap<span style="color:${color}">${label}</span> · <b>${clock(end)}</b></h2>
 <svg viewBox="0 31 705 403" font-size="17" font-weight="600" text-anchor="middle" role="img" aria-label="Sneak over five seconds and Alert, ${events.length} marked clears">
 ${icon(attributeIcon('sword'),35,102,31)}<g stroke="#ffb49d" fill="#e32c28">${icon(triangle(true),662,102,34)}</g>`];
 for(const f of [0,.5,1]){
  svg.push(`<path d="M65 ${y(f)}H611" stroke="#43575d"/>`,text(35,y(f)+6,glyphValue(max*f),'#ffab68'),text(662,y(f)+6,f*100+'%','#ff7890'));
 }
 const gap=[1000,2000,5000,10000,20000,30000,60000,120000,180000,300000,600000].find(v=>v*6>=end)??Math.ceil(end/300000)*60000;
 for(let t=0;t<end-gap*.75;t+=gap){
  svg.push(text(x(t),416,clock(t),'#aec5cd'),`<path d="M${x(t)} 134V373" stroke="#2c4148"/>`);
 }
 svg.push(text(x(end),416,clock(end),'#aec5cd'));
 // Keep stems at the exact clear times. Only spread badges when clears bunch up.
 const labels=[],leftEdge={},rightEdge={};
 const badges=events.map(({time,kind,number})=>{
  const value=glyphValue(number),width=Math.max(28,10+value.length*11);
  const left=leftEdge[kind]??65;
  leftEdge[kind]=left+width+4;
  return {time,kind,value,width,left};
 });
 for(const {time,kind,value,width,left} of badges.reverse()){
  const [art,h,ink]=markers[kind],at=x(time),half=width/2;
  const cx=Math.max(left+half,Math.min(at,(rightEdge[kind]??646)-half));
  rightEdge[kind]=cx-half-4;
  const group=`style="--at:${535+1540*time/end}ms" color="${ink}"`;
  svg.push(`<g class="marker-stem" ${group}><path d="M${cx} ${h+35}L${at} 134V373" stroke="currentColor" stroke-opacity=".4" stroke-dasharray="3 5"/></g>`);
  labels.unshift(`<g class="marker" ${group}>${icon(art,cx,h,26)}
   <rect x="${cx-half}" y="${h+15}" width="${width}" height="21" rx="10" fill="#060c10"/>
   <text x="${cx}" y="${h+31}" font-weight="850" fill="currentColor">${value}</text></g>`);
 }
 svg.push(...labels);
 svg.push('<g class="series">');
 for(const trace of traces){
  const path=trace.map(([t,v],i)=>(i?'L':'M')+x(t)+' '+y(v)).join(' ');
  svg.push(`<path d="${path} V373 H${x(trace[0][0])}Z" fill="#f53254" fill-opacity=".36"/>
   <path d="${path}" stroke="#ff4568" stroke-width="2" fill="none"/>`);
 }
 const last=y(bins.at(-1)/max);
 const path='M65 373 '+bins.map((v,i)=>'L'+x((i+.5)*end/bins.length)+' '+y(v/max)).join(' ')+' H'+x(end);
 svg.push(`<path d="${path}" stroke="#112127" stroke-width="6" fill="none"/>
 <path d="${path}" stroke="#ffab68" stroke-width="3.2" stroke-linejoin="round" fill="none"/></g>
 <g transform="translate(${x(end)} ${spooked?134:last})" color="${color}"><g class="exit">
 <circle r="19" stroke="currentColor" stroke-width="2.2" fill="${spooked?'#352842':'#1c423a'}"/>
 ${icon(spooked?spookedIcon:back,0,0,spooked?32:25)}</g></g></svg>`);
 return svg.join('');
}
