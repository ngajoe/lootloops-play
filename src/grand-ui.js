import {attributeIcon,glyphValue} from './attribute-icons.js';
import {adventurers,specialties,prestigeRewards} from './unlocks.js';
import {heatRate,showingCapture} from './quest.js';
import {triangle,castle,homeIcon,isSpooked,resistClock} from './venture-ui.js';
import {tally,nextGem,heistUnlocked} from './heist.js';
import {heistUnlockLevel} from './progression.js';


export const gem=(kind='secured')=>`<svg class="gem ${kind}" viewBox="0 0 18 26" aria-hidden="true"><path fill="currentColor" stroke="#fff9" d="M9 1 17 6V20L9 25 1 20V6Z"/><path fill="#0003" stroke="#fff9" d="M9 5 13 8V18L9 21 5 18V8Z"/></svg>`;
const recruit='<svg viewBox="0 0 36 34" aria-hidden="true"><path fill="#140f1b" stroke="#b69579" stroke-width="1.3" d="M2 32q1-7 10-9C3 16 11 3 18 2c7 1 15 14 6 21q9 2 10 9z"/><path d="M14 13a4 4 0 1 1 6 3q-2 1-2 4m0 2v2" stroke="#edcd9f" stroke-width="2.5" fill="none"/><circle cx="6.5" cy="7" r="6" fill="#f9dfb1" stroke="#21181b" stroke-width="1"/><path d="M3 7h7M6.5 3.5v7" stroke="#261b1c" stroke-width="2.2" stroke-linecap="round"/></svg>'
const alert='<svg viewBox="0 0 20 20"><path d="M10 2 19 18H1Z" fill="currentColor"/><path d="M10 7v5m0 2v2" stroke="#291710" stroke-width="2"/></svg>';
const $=id=>document.getElementById(id);
const kinds=['secured','risk','active'];
const update=(el,html)=>{if(el._markup!==html){el.innerHTML=html;el._markup=html;}};
function alertRate(stage){
 const value=glyphValue(stage.boss?heatRate({encounter:stage}):0);
 return `<span class="target-rate${stage.boss?'':' quiet'}" role="img" aria-label="${value} Alert per second">${value}${triangle(true)}/s</span>`;
}

export function adventureLocation(q,stage,next){
 const heist=q.assignment==='heist';
 const title=heist?'Grand Heist':`<span>Loot Patrol${isSpooked(q)?' <span class="spooked-label">· Spooked</span>':''}</span><span><span class="level-prefix">Lv</span>${glyphValue(q.level)}</span>`;
 let markup=`<strong>${title}</strong>`;
 if(q.phase==='questing'||showingCapture(q)){
  const [kind,icon,number]=heist?['Gem',gem(),stage.index+1]:
   stage.boss?['Keep',castle,q.keeps+1]:['Village',homeIcon,q.villages+1];
  const preview=next?`<span class="target-sneak">Next ${attributeIcon('sword')}${glyphValue(next.target)}</span>`:'';
  markup+=`<div class="place ${kind.toLowerCase()}-place">${icon}${kind} ${glyphValue(number)}</div>
   <div class="challenge-rate">${alertRate(stage)}${preview}${q.phase==='questing'&&q.resistMs?resistClock:''}</div>`;
 }else{
  markup+=({home:'Home',hiding:'In Hiding',returning:'Returning'})[q.phase]??'';
 }
 if(heist){
  const banked=q.bankedGems!=null,lost=q.lostGems!=null;
  const label=banked?'Secured':lost?'Lost':'Gems Captured';
  const count=q.bankedGems??q.lostGems??q.gems;
  const pursuing=q.phase==='questing'||!!next;
  const size=count+Number(pursuing);
  markup+=`<div class="capture-row">${label}<span class="capture-gems" style="--n:${Math.max(1,size)}" role="img" aria-label="${count} ${label}${pursuing?', one in pursuit':''}">
   ${gem(banked?'secured':'risk').repeat(count)}${pursuing?gem('active'):''}</span></div>`;
 }
 return markup;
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
 return `<span class="heist-lock" role="img" aria-label="Locked until Hideout level ${level}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 11V8a6 6 0 1 1 12 0v3" fill="none" stroke="currentColor" stroke-width="3"/><rect x="2" y="10" width="20" height="13" rx="3" fill="currentColor"/><path d="M12 14v5" stroke="#171828" stroke-width="3"/></svg><span class="level-prefix">Lv</span>${level}</span>`;
}
export function heistBoard(fence,slots,visible){
 const {goal,secured,risk,active,won}=tally(fence,slots);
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
 const next=nextGem(fence,slots);
 const stats=[secured,risk,active];
 const reward=prestigeRewards(fence.prestige);
 const rows=fence.kits.map((_,i)=>{
   const name=adventurers[i],q=slots[i];
   const counts=[fence.claims[name]??0,q?.gems??0,Number(q?.assignment==='heist'&&q.phase==='questing')];
   if(!counts.some(Boolean))return '';
   return '<tr><th style="color:'+specialties[name].accent+'">'+name+'</th>'+counts.map((n,j)=>
    '<td aria-label="'+n+'"><div style="--n:'+Math.max(n,1)+'">'+gem(kinds[j]).repeat(n)+'</div></td>').join('')+'</tr>';
 }).join('');
 update($('grand-body'),`<h2>Grand Heist</h2>
 <div class="gem-row">${stats.map((n,j)=>gem(kinds[j]).repeat(n)).join('')}${gem('empty').repeat(goal-secured-risk-active)}</div>
 <div class="target">${won?'All Gems secured':next?`<span>Next Gem</span><span class="target-sneak">${attributeIcon('sword')}${glyphValue(next.target)}</span>${alertRate(next)}`:'All Gems claimed'}</div>
 <h2 class="contrib">Contributions <span>Hideout <span class="level-prefix">Lv</span>${glyphValue(fence.level)}</span></h2>
 <table><thead><tr><th>Adventurer</th><th>Secured</th><th>Captured</th><th>In Pursuit</th></tr></thead><tbody>${rows}</tbody></table>`);
 $('reset-strip').hidden=$('rewards').hidden=!!fence.characterTest;
 $('prestige').disabled=!won||!!fence.characterTest;
 update($('reset-strip'),'<div>'+('<span>'+alert+'THIS WILL RESET YOUR ADVENTURE</span>').repeat(6)+'</div>');
 update($('prizes'),`<div>Pack Power +1 Lv</div><div>+3 Stash slots</div>${reward.glyph?'<div>New glyph</div>':''}${reward.wire||reward.forge?'<div>'+(reward.forge?'Forge':'New tile type')+'</div>':''}`);
 update($('mystery'),reward.recruit?recruit+'New adventurer':'');
}
