import {attributeIcon,glyphValue} from './attribute-icons.js';
import {adventurers,specialties,prestigeRewards} from './unlocks.js';
import {tally,nextGem,heistUnlocked} from './heist.js';
import {tuning,heistUnlockLevel} from './progression.js';


export const gem=(kind='secured')=>`<svg class="gem ${kind}" viewBox="0 0 18 26" aria-hidden="true"><path fill="currentColor" stroke="#fff9" d="M9 1 17 6V20L9 25 1 20V6Z"/><path fill="#0003" stroke="#fff9" d="M9 5 13 8V18L9 21 5 18V8Z"/></svg>`;
const recruit='<svg viewBox="0 0 36 34" aria-hidden="true"><path fill="#140f1b" stroke="#b69579" stroke-width="1.3" d="M2 32q1-7 10-9C3 16 11 3 18 2c7 1 15 14 6 21q9 2 10 9z"/><path d="M14 13a4 4 0 1 1 6 3q-2 1-2 4m0 2v2" stroke="#edcd9f" stroke-width="2.5" fill="none"/><circle cx="6.5" cy="7" r="6" fill="#f9dfb1" stroke="#21181b" stroke-width="1"/><path d="M3 7h7M6.5 3.5v7" stroke="#261b1c" stroke-width="2.2" stroke-linecap="round"/></svg>'
const alert='<svg viewBox="0 0 20 20"><path d="M10 2 19 18H1Z" fill="currentColor"/><path d="M10 7v5m0 2v2" stroke="#291710" stroke-width="2"/></svg>';
const $=id=>document.getElementById(id);
const kinds=['secured','risk','active'];
const update=(el,html)=>{if(el._markup!==html){el.innerHTML=html;el._markup=html;}};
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
 if(!locked)update($('gem-summary'),gem()+secured+' / '+goal+(risk?' <span aria-label="'+risk+' at risk">'+gem('risk')+' '+risk+'</span>':''));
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
 update($('grand-body'),`<h2>Grand Heist <span>${gem()}${secured} / ${goal}</span></h2>
 <div class="gem-row">${stats.map((n,j)=>gem(kinds[j]).repeat(n)).join('')}${gem('empty').repeat(goal-secured-risk-active)}</div>
 <div class="legend">${stats.map((n,j)=>'<span>'+gem(kinds[j])+n+' '+['Secured','At risk','In progress'][j]+'</span>').join('')}</div>
 <div class="target">${won?'All Gems secured':next?'Next Gem <span>'+attributeIcon('sword')+glyphValue(next.target)+'</span><span>'+alert+' Alert '+glyphValue(next.capacity/tuning.heatSeconds)+'/s</span>':'All Gems claimed'}</div>
 <h2 class="contrib">Contributions <span>Hideout <span class="level-prefix">Lv</span>${glyphValue(fence.level)}</span></h2>
 <table><thead><tr><th>Adventurer</th><th>Secured</th><th>At risk</th><th>In progress</th></tr></thead><tbody>${rows}</tbody></table>`);
 $('prestige').disabled=!won;
 update($('reset-strip'),'<div>'+('<span>'+alert+'THIS WILL RESET YOUR ADVENTURE</span>').repeat(6)+'</div>');
 update($('prizes'),`<div>Pack Power +1 Lv</div><div>+3 Stash slots</div>${reward.glyph?'<div>New glyph</div>':''}${reward.wire||reward.forge?'<div>'+(reward.forge?'Forge':'New tile type')+'</div>':''}`);
 update($('mystery'),reward.recruit?recruit+'New adventurer':'');
}
