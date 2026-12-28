import {gemEncounter,heistGoal,heistUnlockLevel} from './progression.js';
import {beginExfil} from './quest.js';
import {freshFence} from './fence.js';
import {prestigeRewards} from './unlocks.js';

export const soloHeist=fence=>fence?.prestige===1&&!fence.characterTest;
export function tally(fence,slots=[]){
 const secured=Object.values(fence.claims).reduce((a,n)=>a+n,0);
 let risk=0,active=0;
 for(const slot of slots){
  if(slot?.assignment!=='heist')continue;
  risk+=Math.max(0,slot.gems-(fence.claims[slot.adventurer]??0));
  if(slot.phase==='questing')active++;
 }
 const goal=fence.characterTest?3:heistGoal(fence.kits.length);
 return {goal,secured,risk,active,occupied:secured+risk+active,won:secured>=goal};
}
export const heistUnlocked=fence=>!!fence.characterTest||
 fence.stores?.some(store=>store.level>=heistUnlockLevel(fence.prestige));
export function nextGem(fence,slots){
 if(!heistUnlocked(fence)||tally(fence).won)return null;
 return gemEncounter(fence.prestige,0,fence.hideout?.levels.slice(8,11),fence.characterTest);
}
export function nextPressGem(fence,q,levels=fence.hideout?.levels.slice(8,11)){
 if(q?.phase!=='decision')return null;
 const {secured,goal}=tally(fence);
 if(secured>=goal||secured+q.gems-(fence.claims[q.adventurer]??0)>=goal)return null;
 return gemEncounter(fence.prestige,q.gems,levels,fence.characterTest);
}
export function startHeist(q,fence,slots){
 const target=nextGem(fence,slots,q.adventurer);
 if(!target)return false;
 q.previousBest=fence.claims[q.adventurer]??0;
 q.gemTargets=[target];
 Object.assign(q,{assignment:'heist',encounter:target,gemIndices:[target.index],gems:0});
 return true;
}
export function pressOn(q,fence,slots,levels){
 if(q.phase!=='decision')return false;
 // An expedition already underway before the unlock gate can still finish.
 const target=nextPressGem(fence,q,levels);
 if(!target)return false;
 Object.assign(q,{encounter:target,phase:'questing',damage:0,heat:0,fortressMs:0,stunMs:0});
 q.gemIndices.push(target.index);
 q.gemTargets?.push(target);
 delete q.capturedAt;
 return true;
}
export function secureGems(index,fence,slots,walls,now){
 const q=slots[index];
 if(q?.phase!=='decision'||!q.gems||q.gems<=(fence.claims[q.adventurer]??0))return false;
 fence.claims[q.adventurer]=q.gems;
 q.bankedGems=q.gems;
 q.gems=0;
 const {won}=tally(fence,slots);
 slots.forEach((slot,i)=>{
  if((i!==index&&!won)||slot?.assignment!=='heist'||['returning','home'].includes(slot.phase))return;
  const delay=i===index&&won?Math.max(0,2000-(now-walls[i])):0;
  beginExfil(slot,0,true);
  if(delay)Object.assign(slot,{phase:'clearing',remaining:delay,nextTickMs:delay});
  walls[i]=now;
 });
 return true;
}
export function prestigeReset(fence){
 if(fence.characterTest)return null;
 if(!tally(fence).won)return null;
 const next=freshFence(fence.prestige+1);
 const rewards=prestigeRewards(fence.prestige);
 if(rewards.recruit||rewards.glyph||rewards.wire)next.pendingRewards=rewards;
 return next;
}
