import {attributeIcon,glyphValue} from './attribute-icons.js';
import {adventurers,specialties,prestigeRewards} from './unlocks.js';
import {heatRate,showingCapture} from './quest.js';
import {triangle,castle,homeIcon,isSpooked,fatigueIcon,resistClock} from './venture-ui.js';
import {tally,heistUnlocked} from './heist.js';
import {gemEncounter,heistUnlockLevel} from './progression.js';


export const gem=(kind='secured')=>`<svg class="gem ${kind}" viewBox="0 0 18 26" aria-hidden="true"><path fill="currentColor" stroke="#fff9" d="M9 1 17 6V20L9 25 1 20V6Z"/><path fill="#0003" stroke="#fff9" d="M9 5 13 8V18L9 21 5 18V8Z"/></svg>`;
const recruit='<svg viewBox="0 0 36 34" aria-hidden="true"><path fill="#140f1b" stroke="#b69579" stroke-width="1.3" d="M2 32q1-7 10-9C3 16 11 3 18 2c7 1 15 14 6 21q9 2 10 9z"/><path d="M14 13a4 4 0 1 1 6 3q-2 1-2 4m0 2v2" stroke="#edcd9f" stroke-width="2.5" fill="none"/><circle cx="6.5" cy="7" r="6" fill="#f9dfb1" stroke="#21181b" stroke-width="1"/><path d="M3 7h7M6.5 3.5v7" stroke="#261b1c" stroke-width="2.2" stroke-linecap="round"/></svg>'
const alert='<svg viewBox="0 0 20 20"><path d="M10 2 19 18H1Z" fill="currentColor"/><path d="M10 7v5m0 2v2" stroke="#291710" stroke-width="2"/></svg>';
const $=id=>document.getElementById(id);
 const fire='<svg class="bigicon" viewBox="0 0 64 56" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M12 41 51 53M52 41 13 53" stroke-width="5"/><path fill="#ffb74f" d="M31 3c4 16-13 13-11 25l-5-6c-4 13 4 20 16 20 14 0 21-10 16-23l-4 7C44 15 37 9 31 3Z"/><path fill="#fff3bb" stroke="none" d="M32 19c2 8-9 12-6 18 3 6 12 4 13-3 0-5-3-9-7-15Z"/><path d="m19 10-3 5m33-8-3 5M9 31l-3-4"/></svg>'
 const glyph='<svg viewBox="0 0 40 40" class="bigicon" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linejoin="round"><path d="M20 2 36 11V29L20 38 4 29V11Z" fill="#d3985540"/><path d="m20 9 3 8 7 3-7 3-3 8-3-8-7-3 7-3Z" fill="currentColor"/></svg>'
 const wire='<svg viewBox="0 0 40 40" fill="none" stroke="currentColor" stroke-width="2.8"><rect x="3" y="4" width="34" height="32" rx="5"/><path d="M20 4Q20 20 3 20M20 36Q20 20 37 20"/></svg>'

const update=(el,html)=>{if(el._markup!==html){el.innerHTML=html;el._markup=html;}};
function alertRate(stage){
 const value=glyphValue(stage.boss?heatRate({encounter:stage}):0);
 return `<span class="target-rate${stage.boss?'':' quiet'}" role="img" aria-label="${value} Alert per second">${value}${triangle(true)}/s</span>`;
}

export function adventureLocation(q,stage,next){
 const heist=q.assignment==='heist';
 const title=heist?'Grand Heist':`Loot Patrol${isSpooked(q)?' <span class="spooked-label">· Spooked</span>':''}`;
 let markup=`<strong>${title}</strong>`;
 if(q.phase==='questing'||showingCapture(q)){
  const [kind,icon]=heist?['Gem',gem(),stage.index+1]:
   stage.boss?['Keep',castle,q.keeps+1]:['Village',homeIcon,q.villages+1];
  const preview=next?`<span class="target-sneak">Next ${attributeIcon('sword')}${glyphValue(next.target)}</span>`:'';
  markup+=`<div class="place ${kind.toLowerCase()}-place">${icon}${heist?'Gem':'<span class="level-prefix">Lv</span>'+glyphValue(q.level)+' '+kind}</div>
   <div class="challenge-rate">${alertRate(stage)}${preview}${q.phase==='questing'&&q.resistMs?resistClock:''}</div>`;
 }else{
  if(q.phase==='hiding'&&!heist&&q.hidingCount){
   const gain=glyphValue(q.hidingCount);
   markup+=`In Hiding<div class="hiding-fatigue" role="img" aria-label="+${gain} Fatigue per loop">+${gain} ${fatigueIcon} /loop</div>`;
  }else markup+=({home:'Home',hiding:'In Hiding',returning:'Returning'})[q.phase]??'';
 }
 if(heist){
  const banked=q.bankedGems!=null,lost=q.lostGems!=null;
  const label=banked?'Secured':lost?'Lost':'Gems Captured';
  const count=q.bankedGems??q.lostGems??q.gems;
  const pursuing=q.phase==='questing'||!!next;
  const size=Math.max(q.previousBest??0,count+Number(pursuing));
  markup+=`<div class="capture-row">${label}<span class="capture-gems" style="--n:${Math.max(1,size)}" role="img" aria-label="${count} ${label}${pursuing?', one in pursuit':''}">
   ${banked?gem().repeat(count):gemStrip(q.previousBest??0,count,pursuing)}</span></div>`;
 }
 return markup;
}

function gemStrip(best,count,pursuing){
 const replayed=Math.min(best,count);
 return gem().repeat(replayed)+gem('faint').repeat(best-replayed)+
   gem('risk').repeat(count-replayed)+(pursuing&&count>=best?gem('active'):'');
}

export function guarded(id,action){
 const button=$(id);
 button.onclick=()=>{
   if(button.classList.contains('uncovered')){
     closeGuards();action();
   }else{
     closeGuards();button.classList.add('uncovered');
     button.setAttribute('aria-expanded','true');
   }
 };
}
export function closeGuards(){
 for(const el of document.querySelectorAll('.guard.uncovered')){
  el.classList.remove('uncovered');el.setAttribute('aria-expanded','false');
 }
}
export function heistLock(fence){
 const level=glyphValue(heistUnlockLevel(fence.prestige));
 return `<span class="heist-lock" role="img" aria-label="Locked until Patrol level ${level}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 11V8a6 6 0 1 1 12 0v3" fill="none" stroke="currentColor" stroke-width="3"/><rect x="2" y="10" width="20" height="13" rx="3" fill="currentColor"/><path d="M12 14v5" stroke="#171828" stroke-width="3"/></svg><span class="level-prefix">Lv</span>${level}</span>`;
}
export function heistBoard(fence,slots,visible){
 const {goal,secured,won}=tally(fence,slots);
 const locked=!won&&!heistUnlocked(fence);
 const tab=$('show-grand');
 tab.classList.toggle('prestige-ready',won);
 if(tab.disabled!==locked){
  tab.disabled=locked;
  update($('heist'),'Grand Heist'+(locked?heistLock(fence):''));
  $('heist').classList.toggle('level-locked',locked);
 }
 if(!locked)update($('gem-summary'),gem()+secured+' / '+goal);
 else update($('gem-summary'),heistLock(fence));
 if(!visible)return;
 if(!$('grand-view').style.getPropertyValue('--table')){
  const table=new URL('./art/concepts/grand-heist-table.webp',document.baseURI);
  $('grand-view').style.setProperty('--table','url("'+table.href+'")');
 }
 const reward=prestigeRewards(fence.prestige);
 let strip='',used=0;
 const rows=fence.kits.map((_,i)=>{
   const name=adventurers[i],q=slots[i]?.assignment==='heist'?slots[i]:null;
   const best=fence.claims[name]??0,count=q?.gems??0,pursuing=q?.phase==='questing';
   const size=Math.max(best,count+Number(pursuing));
   const icons=gemStrip(best,count,pursuing);
   strip+=icons;used+=size;
   const stage=pursuing?q.encounter:gemEncounter(fence.prestige,Math.max(best,count),fence.hideout?.levels.slice(8,11),fence.characterTest);
   return `<tr><th style="color:${specialties[name].accent}">${name}</th><td aria-label="${best} secured, ${count} captured"><div style="--n:${Math.max(1,size)}">${icons||'—'}</div></td>
    <td><span class="target-sneak">${attributeIcon('sword')}${glyphValue(stage.target)}</span></td><td>${alertRate(stage)}</td></tr>`;
 }).join('');
 const free=Math.max(0,goal-used);
 update($('grand-body'),`<h2>Grand Heist</h2>
 <div class="gem-row">${strip}${gem('untouched').repeat(free)}</div>
 <h2 class="contrib">Contributions</h2>
 <table><thead><tr><th>Adventurer</th><th>Gems</th><th>Sneak</th><th>Alert</th></tr></thead><tbody>${rows}</tbody></table>`);
 $('reset-strip').hidden=$('rewards').hidden=!!fence.characterTest;
 $('prestige').disabled=!won||!!fence.characterTest;
 update($('reset-strip'),'<div>'+('<span>'+alert+'THIS WILL RESET YOUR ADVENTURE</span>').repeat(6)+'</div>');
 update($('prizes'),`<div class="award duo">${reward.glyph?'<div>'+glyph+'New Glyph</div>':''}${reward.wire?'<div>'+wire+'New Wire</div>':''}</div>
 <div class="award">${fence.prestige===1?fire+'<span class="long">Hideout Management</span>':'<span class="big">'+attributeIcon('treasure')+'×3</span>Pack Value'}</div>`);
 update($('mystery'),reward.recruit?recruit+'New Adventurer':'');
}
